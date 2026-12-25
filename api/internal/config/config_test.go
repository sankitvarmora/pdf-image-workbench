package config

import (
	"strings"
	"testing"
	"time"
)

func TestLoadDefaults(t *testing.T) {
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Limits.MaxFileBytes() < 1 || cfg.Limits.MaxFiles < 1 || cfg.Limits.MaxPages < 1 ||
		cfg.Limits.MaxPixels() < 1 {
		t.Errorf("limits = %+v, want them from limits.json", cfg.Limits)
	}
	if cfg.FileTTL != time.Hour {
		t.Errorf("FileTTL = %v, want 1h", cfg.FileTTL)
	}
}

func TestLoadRejectsBadValues(t *testing.T) {
	tests := []struct{ name, value string }{
		{"FILE_TTL", "2h"},
		{"FILE_TTL", "soon"},
		{"RATE_LIMIT_JOBS", "0"},
		{"JOB_TIMEOUT", "-1s"},
		{"MAX_RUNNING_JOBS", "none"},
		{"TRUSTED_PROXIES", "10.0.0.0"},
		{"ADMIN_KEY", "too-short"},
		{"TELEGRAM_BOT_TOKEN", "without-a-chat"},
		{"TELEGRAM_CHAT_ID", "1"},
		{"ALERT_JOBS_PER_DAY", "0"},
		{"ALLOWED_ORIGINS", "*"},
		{"ALLOWED_ORIGINS", "https://example.com/"},
	}
	for _, tt := range tests {
		t.Run(tt.name+"="+tt.value, func(t *testing.T) {
			t.Setenv(tt.name, tt.value)
			if _, err := Load(); err == nil || !strings.Contains(err.Error(), tt.name) {
				t.Errorf("err = %v, want one that names %s", err, tt.name)
			}
		})
	}
}

func TestPublicServiceNeedsItsOwnKeys(t *testing.T) {
	good := map[string]string{
		"ALLOWED_ORIGINS": "https://papertuck.example", "TURNSTILE_SECRET_KEY": "0x4AAAreal",
		"ADMIN_KEY": strings.Repeat("k", 32), "S3_SECRET_KEY": "own",
	}
	tests := []struct{ name, value, problem string }{
		{"", "", ""},
		{"ALLOWED_ORIGINS", "http://papertuck.example", "ALLOWED_ORIGINS"},
		{"ADMIN_KEY", "local-admin-key-for-this-computer", "ADMIN_KEY"},
		{"S3_SECRET_KEY", "local-secret", "S3_SECRET_KEY"},
		{"TURNSTILE_SECRET_KEY", "", "TURNSTILE_SECRET_KEY"},
		{"TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA", "TURNSTILE_SECRET_KEY"},
	}
	for _, tt := range tests {
		t.Run(tt.name+"="+tt.value, func(t *testing.T) {
			for name, value := range good {
				t.Setenv(name, value)
			}
			if tt.name != "" {
				t.Setenv(tt.name, tt.value)
			}
			cfg, err := Load()
			if tt.problem == "" {
				if err != nil || !cfg.Public || cfg.Hosts()[0] != "papertuck.example" {
					t.Errorf("config = %v, %v, %v", cfg.Public, cfg.Hosts(), err)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), tt.problem) {
				t.Errorf("err = %v, want one that names %s", err, tt.problem)
			}
		})
	}

	t.Run("bot check off on purpose", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGINS", "https://papertuck.example")
		t.Setenv("BOT_CHECK", "off")
		if _, err := Load(); err != nil {
			t.Error(err)
		}
	})
	// The keys of docker-compose.yml work on one's own computer.
	t.Run("local", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
		t.Setenv("ADMIN_KEY", "local-admin-key-for-this-computer")
		t.Setenv("S3_SECRET_KEY", "local-secret")
		if cfg, err := Load(); err != nil || cfg.Public {
			t.Errorf("Load = %v, %v", cfg.Public, err)
		}
	})
}
