// Command api serves the Papertuck HTTP API.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/alert"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/botcheck"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/expiry"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/httpx"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

func main() {
	if err := run(); err != nil {
		slog.Error("api stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	options, err := redis.ParseURL(cfg.RedisURL)
	if err != nil {
		return err
	}
	client := redis.NewClient(options)
	defer client.Close()
	files, err := storage.NewS3(ctx, cfg.S3)
	if err != nil {
		return err
	}

	if err := files.CheckVersions(ctx); err != nil {
		return err
	}
	// The workers do this too, but files must also go when none runs.
	go expiry.Run(ctx, files, time.Now, cfg.FileTTL)

	var bots botcheck.Checker = botcheck.Off{}
	if cfg.TurnstileSecret != "" {
		var hosts []string
		if cfg.Public {
			hosts = cfg.Hosts()
		}
		bots = botcheck.NewTurnstile(cfg.TurnstileSecret, hosts...)
	} else {
		slog.Warn("bot check is off, set TURNSTILE_SECRET_KEY to turn it on")
	}

	if cfg.Public && len(cfg.TrustedProxies) == 0 {
		slog.Warn("TRUSTED_PROXIES is empty. Behind a proxy, all visitors share one rate limit")
	}

	offered := tools.All()
	if !cfg.ServerMerge {
		// The website merges in the browser, which costs us nothing.
		delete(offered, tools.MergePDF.Slug)
	}
	store := jobs.NewStore(client, time.Now)

	alertsOn := cfg.Alerts.TelegramToken != ""
	if alertsOn {
		watcher := alert.Watcher{
			Jobs:       store,
			Send:       alert.NewTelegram(cfg.Alerts.TelegramToken, cfg.Alerts.TelegramChat).Send,
			JobsPerDay: cfg.Alerts.JobsPerDay,
			AISpendINR: cfg.Alerts.AISpendINR,
		}
		go watcher.Run(ctx)
	} else {
		slog.Warn("alerts are off, set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to turn them on")
	}

	api := &httpx.Server{
		Jobs:            store,
		Storage:         files,
		Bots:            bots,
		Tools:           offered,
		Now:             time.Now,
		Limits:          cfg.Limits,
		FileTTL:         cfg.FileTTL,
		LinkTTL:         cfg.LinkTTL,
		UploadTimeout:   cfg.UploadTimeout,
		MaxQueue:        cfg.MaxQueue,
		MaxRunning:      cfg.MaxRunning,
		MaxRunningRange: cfg.MaxRunningRange,
		MaxUploads:      cfg.MaxUploads,
		JobRate:         cfg.JobRate,
		RangeRate:       cfg.RangeRate,
		ReadRate:        cfg.ReadRate,
		AllowedOrigins:  cfg.AllowedOrigins,
		TrustedProxies:  cfg.TrustedProxies,
		AdminKey:        cfg.AdminKey,
		AlertJobs:       cfg.Alerts.JobsPerDay,
		AlertAISpend:    cfg.Alerts.AISpendINR,
		AlertsOn:        alertsOn,
	}
	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           api.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
		// An upload allows itself more time.
		ReadTimeout: 30 * time.Second,
		// Long enough for an answer after a slow request.
		WriteTimeout: time.Minute,
		IdleTimeout:  2 * time.Minute,
		// Our requests have a token and little else.
		MaxHeaderBytes: 32 << 10,
	}

	serveErr := make(chan error, 1)
	go func() { serveErr <- srv.ListenAndServe() }()
	slog.Info("api listening", "addr", srv.Addr)

	select {
	case err := <-serveErr:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	case <-ctx.Done():
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return srv.Shutdown(shutdownCtx)
}
