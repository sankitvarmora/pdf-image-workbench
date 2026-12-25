package config

import (
	"encoding/json"
	"errors"
	"os"
	"time"
)

// Direct has the settings of cmd/direct.
type Direct struct {
	Limits            Limits
	Port              string
	WorkDir           string
	JobTimeout        time.Duration
	ConnectionTimeout time.Duration
	Rate              Rate
	MaxWaiting        int
	Origins           []string
}

// LoadDirect reads the environment and reports every problem at once.
func LoadDirect() (Direct, error) {
	r := reader{}
	cfg := Direct{
		Port:    r.text("PORT", "8090"),
		WorkDir: r.text("WORK_DIR", os.TempDir()),
		// Vercel ends a connection after 5 minutes on the free plan.
		JobTimeout:        r.duration("JOB_TIMEOUT", 2*time.Minute),
		ConnectionTimeout: r.duration("CONNECTION_TIMEOUT", 285*time.Second),
		// Lower than in the job service, because the free plan has only 4 hours of processor time a
		// month. After that, Vercel stops the whole website.
		Rate:       Rate{r.number("RATE_LIMIT_JOBS", 20), r.duration("RATE_LIMIT_JOBS_WINDOW", 10*time.Minute)},
		MaxWaiting: r.number("MAX_WAITING", 6),
		Origins:    r.list("ALLOWED_HOSTS", ""),
	}
	if err := json.Unmarshal(limitsJSON, &cfg.Limits); err != nil {
		r.fail("limits.json", err)
	}
	return cfg, errors.Join(r.problems...)
}
