package worker

import (
	"context"
	"os"
	"path/filepath"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/expiry"
)

const workDirPrefix = "papertuck-job-"

// Sweep deletes every file of jobs that have expired, in the storage and on the local disk.
func (w *Worker) Sweep(ctx context.Context) (int, error) {
	now := w.Now()
	w.sweepWorkDir(now)
	return expiry.Sweep(ctx, w.Storage, now, w.FileTTL)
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
