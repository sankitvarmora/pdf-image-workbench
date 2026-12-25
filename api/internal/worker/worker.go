// Package worker takes jobs from the queue and runs them.
package worker

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/expiry"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/scan"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

const (
	// A worker that doesn't report for this long has lost its job.
	lease        = 30 * time.Second
	pollInterval = 500 * time.Millisecond
	// How long running jobs may go on after the worker is told to stop.
	stopGrace = 20 * time.Second
	// How long the last steps of a job may take, such as saving its result.
	cleanupTime = 10 * time.Second
	// How much larger than twice its files a result may be, in bytes.
	spareResult = 200 << 20
)

var errTimeout = errors.New("job timed out")

// Worker runs jobs. Set every exported field.
type Worker struct {
	Jobs    *jobs.Store
	Storage storage.Store
	Scanner scan.Scanner
	Tools   tools.Set
	Now     func() time.Time

	Limits      config.Limits
	FileTTL     time.Duration
	JobTimeout  time.Duration
	Concurrency int
	WorkDir     string

	// Engine is the queue to take jobs from.
	Engine string
	// Sandbox is the socket of the container that runs the tools. Without it, they run here.
	Sandbox string
}

// Run works until ctx ends. Then it lets running jobs finish, for a short time.
func (w *Worker) Run(ctx context.Context) {
	jobCtx, stopJobs := context.WithCancel(context.WithoutCancel(ctx))
	defer stopJobs()

	var group sync.WaitGroup
	for range w.Concurrency {
		group.Go(func() {
			every(ctx, pollInterval, func() {
				for ctx.Err() == nil && w.RunNext(jobCtx) {
				}
			})
		})
	}
	group.Go(func() {
		every(ctx, lease/3, func() {
			if found, err := w.Jobs.Recover(ctx); err != nil && ctx.Err() == nil {
				slog.Error("recover jobs", "error", err)
			} else if found > 0 {
				slog.Warn("recovered jobs", "count", found)
			}
		})
	})
	group.Go(func() {
		every(ctx, expiry.Every, func() {
			if deleted, err := w.Sweep(ctx); err != nil && ctx.Err() == nil {
				slog.Error("delete expired files", "error", err)
			} else if deleted > 0 {
				slog.Info("deleted expired files", "count", deleted)
			}
		})
	})

	<-ctx.Done()
	grace := time.AfterFunc(stopGrace, stopJobs)
	defer grace.Stop()
	group.Wait()
}

// every runs the function now, and again after each interval, until ctx ends.
func every(ctx context.Context, interval time.Duration, run func()) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		run()
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// RunNext runs one job. It returns false when none waits.
func (w *Worker) RunNext(ctx context.Context) bool {
	job, found, err := w.Jobs.Claim(ctx, w.Engine, lease)
	if err != nil {
		if ctx.Err() == nil {
			slog.Error("claim job", "error", err)
		}
		return false
	}
	if found {
		w.run(ctx, job)
	}
	return found
}

func (w *Worker) run(ctx context.Context, job jobs.Job) {
	log := slog.With("job", job.ID, "tool", job.Tool, "attempt", job.Attempt)
	start := w.Now()

	timeLimit := min(w.JobTimeout, job.ExpiresAt.Sub(start))
	timedCtx, cancelTime := context.WithTimeoutCause(ctx, timeLimit, errTimeout)
	defer cancelTime()
	jobCtx, cancel := context.WithCancelCause(timedCtx)
	var progress atomic.Int64
	var heartbeat sync.WaitGroup
	heartbeat.Go(func() { w.keep(jobCtx, cancel, job, &progress) })

	err := w.process(jobCtx, job, func(percent int) { progress.Store(int64(percent)) })
	cause := context.Cause(jobCtx)
	cancel(nil)
	heartbeat.Wait()

	// The job may have used all its time, but its end must still be saved.
	endCtx, cancelEnd := context.WithTimeout(context.WithoutCancel(ctx), cleanupTime)
	defer cancelEnd()

	var failure jobs.Failure
	switch {
	case err == nil:
		err = w.Jobs.Complete(endCtx, job)
	case errors.Is(cause, jobs.ErrLost):
		err = jobs.ErrLost
	case errors.Is(cause, errTimeout):
		failure.Code = jobs.CodeTimeout
	case ctx.Err() != nil:
		log.Info("worker is stopping, job goes back to the queue")
		w.logError(log, w.Jobs.Retry(endCtx, job, 0))
		return
	case !errors.As(err, &failure):
		// Not the fault of the files. The storage or the scanner may be back soon.
		log.Error("job will be tried again", "error", err)
		w.logError(log, w.Jobs.Retry(endCtx, job, time.Duration(job.Attempt)*5*time.Second))
		return
	}
	seconds := w.Now().Sub(start).Seconds()
	if failure.Code != "" {
		log.Info("job failed", "seconds", seconds, "code", failure.Code, "error", err)
		err = w.Jobs.Fail(endCtx, job, failure)
	}
	if errors.Is(err, jobs.ErrLost) {
		log.Info("another worker has the job, or it was deleted")
		// A deleted job has no other worker, and its result may have been saved just now.
		if _, err := w.Jobs.Get(endCtx, job.ID); errors.Is(err, jobs.ErrNotFound) {
			w.logError(log, storage.DeletePrefix(endCtx, w.Storage, job.Prefix()))
		}
		return
	}
	if err != nil {
		// Its lease will end, and then it runs again.
		w.logError(log, err)
		return
	}
	if failure.Code == "" {
		log.Info("job done", "seconds", seconds)
	}
	// Not needed any more. If this fails, the sweep deletes them later.
	w.logError(log, storage.DeletePrefix(endCtx, w.Storage, job.InputPrefix()))
}

func (w *Worker) logError(log *slog.Logger, err error) {
	if err != nil {
		log.Error("end job", "error", err)
	}
}

// keep reports the progress until ctx ends. It cancels the job if it isn't ours any more.
func (w *Worker) keep(ctx context.Context, cancel context.CancelCauseFunc, job jobs.Job, progress *atomic.Int64) {
	// Often, because people watch the progress.
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			err := w.Jobs.Heartbeat(ctx, job, int(progress.Load()), lease)
			if errors.Is(err, jobs.ErrLost) {
				cancel(err)
				return
			}
		}
	}
}

// process does the work: download, scan, run the tool, upload.
func (w *Worker) process(ctx context.Context, job jobs.Job, progress func(int)) error {
	tool, found := w.Tools[job.Tool]
	if !found {
		return errors.New("unknown tool")
	}
	dir, err := os.MkdirTemp(w.WorkDir, workDirPrefix)
	if err != nil {
		return err
	}
	defer os.RemoveAll(dir)

	for i := range job.Files {
		if err := w.fetch(ctx, job.InputKey(i), filepath.Join(dir, InputFile(i))); err != nil {
			if errors.Is(err, scan.ErrInfected) {
				return jobs.Failure{Code: jobs.CodeVirus, File: i + 1}
			}
			return err
		}
	}
	// The tool gets most of the bar. The rest is for getting and saving the files.
	if err := w.runTool(ctx, dir, job, func(percent int) { progress(10 + percent*8/10) }); err != nil {
		return err
	}
	return w.save(ctx, job, tool, dir)
}

// fetch downloads a file and scans it.
func (w *Worker) fetch(ctx context.Context, key, path string) error {
	file, err := os.OpenFile(path, os.O_RDWR|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return err
	}
	defer file.Close()
	if err := w.Storage.Get(ctx, key, file); err != nil {
		return err
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return err
	}
	return w.Scanner.Scan(ctx, file)
}

// save uploads the result.
func (w *Worker) save(ctx context.Context, job jobs.Job, tool tools.Tool, dir string) error {
	file, size, err := OpenResult(dir, job.Bytes)
	if err != nil {
		return err
	}
	defer file.Close()
	_, contentType := tool.Output(job.Options)
	return w.Storage.Put(ctx, job.OutputKey(), file, size, contentType)
}

// OpenResult opens the result of a job whose files had this many bytes. A tool may have been taken
// over by a bad file, so the result must be a plain file in dir, not a link to one of ours.
func OpenResult(dir string, inputBytes int64) (file *os.File, size int64, err error) {
	root, err := os.OpenRoot(filepath.Dir(dir))
	if err != nil {
		return nil, 0, err
	}
	defer root.Close()
	path := filepath.Join(filepath.Base(dir), OutputFile)
	// Without O_NONBLOCK, opening a pipe would wait for ever.
	file, err = root.OpenFile(path, os.O_RDONLY|syscall.O_NONBLOCK, 0)
	if err != nil {
		// The tool said it was done, so another try won't help.
		return nil, 0, fmt.Errorf("%w: open result: %w", jobs.Failure{Code: jobs.CodeInternal}, err)
	}
	info, err := file.Stat()
	switch {
	case err != nil:
	case !info.Mode().IsRegular():
		err = jobs.Failure{Code: jobs.CodeInternal}
	// Results are about as large as their files. This stops a small bad file from filling the
	// storage, and the visitor's phone.
	case info.Size() > 2*inputBytes+spareResult:
		err = jobs.Failure{Code: jobs.CodeUnpacked}
	default:
		return file, info.Size(), nil
	}
	_ = file.Close()
	return nil, 0, err
}
