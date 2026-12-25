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
