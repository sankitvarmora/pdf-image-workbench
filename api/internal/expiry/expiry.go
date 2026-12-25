// Package expiry deletes the files of jobs that have expired. The API and every worker do it, so
// files go even when no worker runs.
package expiry

import (
	"context"
	"log/slog"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
)

const (
	// Every is how often to look for expired files.
	Every = time.Minute
	// overdue is how late a file can be before something must be wrong.
	overdue = 10 * time.Minute
)

// Sweep deletes every file older than the limit. It goes by the time in the storage key, so it
// also finds files of stopped uploads and of jobs that Redis has lost.
func Sweep(ctx context.Context, files storage.Store, now time.Time, ttl time.Duration) (int, error) {
	keys, err := files.List(ctx, jobs.Root)
	if err != nil {
		return 0, err
	}
	var expired []string
	late, unknown := 0, 0
	for _, key := range keys {
		made, ok := jobs.KeyTime(key)
		age := now.Sub(made)
		switch {
		case !ok:
			unknown++
		case age >= ttl:
			expired = append(expired, key)
			if age >= ttl+overdue {
				late++
			}
		}
	}
	if late > 0 {
		slog.Error("files stayed longer than we promise. Did deleting stop for a while?", "count", late)
	}
	if unknown > 0 {
		slog.Error("files without a time in their key are never deleted", "count", unknown)
	}
	return len(expired), files.Delete(ctx, expired)
}

// Run sweeps until ctx ends.
func Run(ctx context.Context, files storage.Store, now func() time.Time, ttl time.Duration) {
	ticker := time.NewTicker(Every)
	defer ticker.Stop()
	for {
		if deleted, err := Sweep(ctx, files, now(), ttl); err != nil && ctx.Err() == nil {
			slog.Error("delete expired files", "error", err)
		} else if deleted > 0 {
			slog.Info("deleted expired files", "count", deleted)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
