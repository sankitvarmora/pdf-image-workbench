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

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/botcheck"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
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

	var bots botcheck.Checker = botcheck.Off{}
	if cfg.TurnstileSecret != "" {
		bots = botcheck.NewTurnstile(cfg.TurnstileSecret)
	} else {
		slog.Warn("bot check is off, set TURNSTILE_SECRET_KEY to turn it on")
	}

	api := &httpx.Server{
		Jobs:           jobs.NewStore(client, time.Now),
		Storage:        files,
		Bots:           bots,
		Tools:          tools.All(),
		Now:            time.Now,
		Limits:         cfg.Limits,
		FileTTL:        cfg.FileTTL,
		LinkTTL:        cfg.LinkTTL,
		UploadTimeout:  cfg.UploadTimeout,
		MaxQueue:       cfg.MaxQueue,
		MaxRunning:     cfg.MaxRunning,
		JobRate:        cfg.JobRate,
		RangeRate:      cfg.RangeRate,
		ReadRate:       cfg.ReadRate,
		AllowedOrigins: cfg.AllowedOrigins,
		TrustedProxies: cfg.TrustedProxies,
	}
	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           api.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
		// An upload allows itself more time.
		ReadTimeout: 30 * time.Second,
		IdleTimeout: 2 * time.Minute,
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
