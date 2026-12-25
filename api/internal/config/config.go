// Package config reads the service's settings from the environment. Every setting has a
// default that works with docker-compose.yml, and .env.example lists them all.
package config

import (
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"net/netip"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

// limitsJSON comes from web/src/config/limits.ts. Change the numbers there, then run
// `npm run export-limits` in web/.
//
//go:embed limits.json
var limitsJSON []byte

// Limits are the same for every visitor and every tool.
type Limits struct {
	MaxFileMB int64 `json:"maxFileMB"`
	MaxFiles  int   `json:"maxFiles"`
	MaxPages  int   `json:"maxPages"`
	// MaxMegapixels is the largest single picture, on its own or inside another file.
	MaxMegapixels int64 `json:"maxMegapixels"`
}

// MaxFileBytes is the largest single file.
func (l Limits) MaxFileBytes() int64 { return l.MaxFileMB << 20 }

// MaxPixels is the largest single picture.
func (l Limits) MaxPixels() int64 { return l.MaxMegapixels * 1_000_000 }

// Rate allows Count requests from one address in each Window.
type Rate struct {
	Count  int
	Window time.Duration
}

// S3 says where files are stored.
type S3 struct {
	Endpoint string
	// PublicEndpoint is the address in signed URLs, when browsers reach the storage at
	// another address than this service does.
	PublicEndpoint string
	Region         string
	Bucket         string
	AccessKey      string
	SecretKey      string
	CreateBucket   bool
}

// Alerts says when to send a message to the site's owner, and where.
type Alerts struct {
	TelegramToken string
	TelegramChat  string
	// JobsPerDay is for all server tools together.
	JobsPerDay int64
	// AISpendINR is in rupees a month.
	AISpendINR int64
}

// Config is used by both the API and the worker.
type Config struct {
	Limits   Limits
	RedisURL string
	S3       S3
	// FileTTL is how long after its start a job and its files are kept.
	FileTTL time.Duration

	// API only.
	Port           string
	AllowedOrigins []string
	TrustedProxies []netip.Prefix
	JobRate        Rate
	RangeRate      Rate
	ReadRate       Rate
	UploadTimeout  time.Duration
	LinkTTL        time.Duration
	MaxQueue       int64
	MaxRunning     int
	// MaxRunningRange is for a range of addresses together.
	MaxRunningRange int
	MaxUploads      int
	// TurnstileSecret turns the bot check on.
	TurnstileSecret string
	// Public is true when a website on the internet may call the API.
	Public bool
	// AdminKey opens the status page. Without it, there is none.
	AdminKey string
	Alerts   Alerts
	// ServerMerge offers merge-pdf here too. The website doesn't use it.
	ServerMerge bool

	// Worker only.
	JobTimeout  time.Duration
	Concurrency int
	WorkDir     string
	ScanAddr    string
	Engine      string
	Sandbox     string
}

// Hosts are those of the websites that may call the API.
func (c Config) Hosts() []string {
	var hosts []string
	for _, origin := range c.AllowedOrigins {
		if address, err := url.Parse(origin); err == nil {
			hosts = append(hosts, address.Hostname())
		}
	}
	return hosts
}

// Load reads the environment and reports every problem at once.
func Load() (Config, error) {
	r := reader{}
	cfg := Config{
		RedisURL: r.text("REDIS_URL", "redis://localhost:6379/0"),
		S3: S3{
			Endpoint:     r.text("S3_ENDPOINT", "http://localhost:8333"),
			Region:       r.text("S3_REGION", "us-east-1"),
			Bucket:       r.text("S3_BUCKET", "papertuck-jobs"),
			AccessKey:    r.text("S3_ACCESS_KEY", ""),
			SecretKey:    r.text("S3_SECRET_KEY", ""),
			CreateBucket: r.text("S3_CREATE_BUCKET", "false") == "true",
		},
		FileTTL:        r.duration("FILE_TTL", time.Hour),
		Port:           r.text("PORT", "8080"),
		AllowedOrigins: r.list("ALLOWED_ORIGINS", "http://localhost:3000"),
		// Generous, because Indian mobile networks put many people behind one address.
		JobRate:         Rate{r.number("RATE_LIMIT_JOBS", 60), r.duration("RATE_LIMIT_JOBS_WINDOW", 10*time.Minute)},
		RangeRate:       Rate{r.number("RATE_LIMIT_RANGE", 300), r.duration("RATE_LIMIT_RANGE_WINDOW", 10*time.Minute)},
		ReadRate:        Rate{r.number("RATE_LIMIT_READS", 600), r.duration("RATE_LIMIT_READS_WINDOW", time.Minute)},
		UploadTimeout:   r.duration("UPLOAD_TIMEOUT", 15*time.Minute),
		LinkTTL:         r.duration("DOWNLOAD_LINK_TTL", 15*time.Minute),
		MaxQueue:        int64(r.number("MAX_QUEUE", 500)),
		MaxRunning:      r.number("MAX_RUNNING_JOBS", 3),
		MaxRunningRange: r.number("MAX_RUNNING_JOBS_RANGE", 15),
		MaxUploads:      r.number("MAX_UPLOADS", 20),
		TurnstileSecret: r.text("TURNSTILE_SECRET_KEY", ""),
		AdminKey:        r.text("ADMIN_KEY", ""),
		Alerts: Alerts{
			TelegramToken: r.text("TELEGRAM_BOT_TOKEN", ""),
			TelegramChat:  r.text("TELEGRAM_CHAT_ID", ""),
			JobsPerDay:    int64(r.number("ALERT_JOBS_PER_DAY", 1000)),
			AISpendINR:    int64(r.number("ALERT_AI_SPEND_INR", 500)),
		},
		ServerMerge: r.text("SERVER_MERGE_PDF", "false") == "true",
		JobTimeout:  r.duration("JOB_TIMEOUT", 2*time.Minute),
		Concurrency: r.number("WORKER_CONCURRENCY", 2),
		WorkDir:     r.text("WORK_DIR", os.TempDir()),
		ScanAddr:    r.text("CLAMD_ADDR", ""),
		Engine:      r.text("WORKER_ENGINE", "go"),
		Sandbox:     r.text("SANDBOX_SOCKET", ""),
	}
	cfg.S3.PublicEndpoint = r.text("S3_PUBLIC_ENDPOINT", cfg.S3.Endpoint)
	for _, text := range r.list("TRUSTED_PROXIES", "") {
		prefix, err := netip.ParsePrefix(text)
		if err != nil {
			r.fail("TRUSTED_PROXIES", err)
		}
		cfg.TrustedProxies = append(cfg.TrustedProxies, prefix)
	}
	if err := json.Unmarshal(limitsJSON, &cfg.Limits); err != nil {
		r.fail("limits.json", err)
	}
	// The site promises this, so no setting may break it.
	if cfg.FileTTL > time.Hour {
		r.fail("FILE_TTL", errors.New("files must be deleted within 1 hour"))
	}
	// Long enough that nobody can guess it.
	if cfg.AdminKey != "" && len(cfg.AdminKey) < minAdminKey {
		r.fail("ADMIN_KEY", fmt.Errorf("must have %d characters or more", minAdminKey))
	}
	if (cfg.Alerts.TelegramToken == "") != (cfg.Alerts.TelegramChat == "") {
		r.fail("TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID", errors.New("set both or neither"))
	}
	for _, origin := range cfg.AllowedOrigins {
		address, err := url.Parse(origin)
		if err != nil || address.Host == "" || origin != address.Scheme+"://"+address.Host {
			r.fail("ALLOWED_ORIGINS", errors.New("use the form https://example.com, without a path"))
			continue
		}
		if !isLocal(address.Hostname()) {
			cfg.Public = true
			if address.Scheme != "https" {
				r.fail("ALLOWED_ORIGINS", errors.New("a public website must use https"))
			}
		}
	}
	if cfg.Public {
		r.checkPublic(cfg)
	}
	return cfg, errors.Join(r.problems...)
}

const minAdminKey = 32

// checkPublic refuses to start a service on the internet that anyone could abuse. The local keys
// are in docker-compose.yml, which everyone can read.
func (r *reader) checkPublic(cfg Config) {
	local := errors.New("is the value for local use, which is public. Make your own")
	if strings.HasPrefix(cfg.AdminKey, "local-") {
		r.fail("ADMIN_KEY", local)
	}
	if strings.HasPrefix(cfg.S3.SecretKey, "local-") {
		r.fail("S3_SECRET_KEY", local)
	}
	botCheck := r.text("BOT_CHECK", "on")
	switch {
	case cfg.TurnstileSecret == "" && botCheck != "off":
		r.fail("TURNSTILE_SECRET_KEY", errors.New("is missing. To go without a bot check, set BOT_CHECK=off"))
	// Cloudflare's test keys, which pass everyone or nobody.
	case len(cfg.TurnstileSecret) > 4 && cfg.TurnstileSecret[1:4] == "x00":
		r.fail("TURNSTILE_SECRET_KEY", errors.New("is a test key"))
	}
}

func isLocal(host string) bool {
	address, err := netip.ParseAddr(host)
	return host == "localhost" || err == nil && address.IsLoopback()
}

type reader struct{ problems []error }

func (r *reader) fail(name string, err error) {
	r.problems = append(r.problems, fmt.Errorf("%s: %w", name, err))
}

func (r *reader) text(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func (r *reader) list(name, fallback string) []string {
	return strings.FieldsFunc(r.text(name, fallback), func(c rune) bool { return c == ',' || c == ' ' })
}

func (r *reader) number(name string, fallback int) int {
	value, err := strconv.Atoi(r.text(name, strconv.Itoa(fallback)))
	if err == nil && value < 1 {
		err = errors.New("must be 1 or more")
	}
	if err != nil {
		r.fail(name, err)
	}
	return value
}

func (r *reader) duration(name string, fallback time.Duration) time.Duration {
	value, err := time.ParseDuration(r.text(name, fallback.String()))
	if err == nil && value <= 0 {
		err = errors.New("must be more than 0")
	}
	if err != nil {
		r.fail(name, err)
	}
	return value
}
