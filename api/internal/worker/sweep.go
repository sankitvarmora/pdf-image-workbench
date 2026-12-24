package worker

import (
	"context"
	"os"
	"path/filepath"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

const workDirPrefix = "papertuck-job-"

// Sweep deletes every file of jobs that have expired. It goes by the time in the storage
// key, so it also finds files of stopped uploads and of jobs that Redis has lost.
func (w *Worker) Sweep(ctx context.Context) (int, error) {
	now := w.Now()
	w.sweepWorkDir(now)
	keys, err := w.Storage.List(ctx, jobs.Root)
	if err != nil {
		return 0, err
	}
	var expired []string
	for _, key := range keys {
		if made, ok := jobs.KeyTime(key); ok && !now.Before(made.Add(w.FileTTL)) {
			expired = append(expired, key)
		}
	}
	return len(expired), w.Storage.Delete(ctx, expired)
}

// sweepWorkDir deletes what a crashed worker left on the local disk. It goes by age,
// because another worker can use the same directory.
func (w *Worker) sweepWorkDir(now time.Time) {
	left, _ := filepath.Glob(filepath.Join(w.WorkDir, workDirPrefix+"*"))
	for _, dir := range left {
		if info, err := os.Stat(dir); err == nil && now.Sub(info.ModTime()) >= w.FileTTL {
			_ = os.RemoveAll(dir)
		}
	}
}
