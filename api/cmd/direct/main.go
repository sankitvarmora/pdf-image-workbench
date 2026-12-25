// Command direct runs the server tools without a queue or storage, one visitor at a time. It is
// the server of the website on Vercel, from the `direct` image in api/Dockerfile.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/direct"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/worker"
)

// maxFileBytes is the largest file that a tool can write. The disk of a Vercel container has 512 MB.
const maxFileBytes = 400 << 20

func main() {
	if len(os.Args) == 2 && os.Args[1] == worker.RunToolArg {
		if err := worker.LimitTool(maxFileBytes); err != nil {
			slog.Error("limit tool", "error", err)
			os.Exit(1)
		}
		os.Exit(worker.RunTool(tools.Direct()))
	}
	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.LoadDirect()
	if err != nil {
		return err
	}
	// Left over from a crash.
	old, _ := filepath.Glob(filepath.Join(cfg.WorkDir, direct.WorkDirPrefix+"*"))
	for _, dir := range old {
		_ = os.RemoveAll(dir)
	}
	jobs := &direct.Server{
		Tools: tools.Direct(), Limits: cfg.Limits, WorkDir: cfg.WorkDir,
		JobTimeout: cfg.JobTimeout, ConnectionTimeout: cfg.ConnectionTimeout,
		Rate: cfg.Rate, MaxWaiting: cfg.MaxWaiting, Origins: cfg.Origins, RunTool: worker.RunAlone,
	}
	server := &http.Server{Addr: ":" + cfg.Port, Handler: jobs.Handler(), ReadHeaderTimeout: 10 * time.Second}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		stopCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = server.Shutdown(stopCtx)
	}()
	slog.Info("server started", "port", cfg.Port)
	if err := server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
