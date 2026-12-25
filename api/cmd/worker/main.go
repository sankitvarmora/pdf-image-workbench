// Command worker runs the jobs that the API puts in the queue.
package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/scan"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/worker"
)

// maxFileBytes is the largest file that a tool can write. 20 files of 100 MB can be merged.
const maxFileBytes = 3 << 30

func main() {
	if len(os.Args) == 2 && os.Args[1] == worker.RunToolArg {
		if err := worker.LimitTool(maxFileBytes); err != nil {
			slog.Error("limit tool", "error", err)
			os.Exit(1)
		}
		os.Exit(worker.RunTool(tools.All()))
	}
	if err := run(); err != nil {
		slog.Error("worker stopped", "error", err)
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
	var scanner scan.Scanner = scan.Off{}
	if cfg.ScanAddr != "" {
		scanner = scan.Clamd{Addr: cfg.ScanAddr}
	} else {
		slog.Warn("virus scan is off, set CLAMD_ADDR to turn it on")
	}

	w := &worker.Worker{
		Jobs:        jobs.NewStore(client, time.Now),
		Storage:     files,
		Scanner:     scanner,
		Tools:       tools.All(),
		Now:         time.Now,
		Limits:      cfg.Limits,
		FileTTL:     cfg.FileTTL,
		JobTimeout:  cfg.JobTimeout,
		Concurrency: cfg.Concurrency,
		WorkDir:     cfg.WorkDir,
		Engine:      cfg.Engine,
		Sandbox:     cfg.Sandbox,
	}
	slog.Info("worker started", "engine", cfg.Engine, "concurrency", cfg.Concurrency)
	w.Run(ctx)
	return nil
}
