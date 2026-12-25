// Package alert tells the site's owner when the server gets more work, or costs more, than
// they expect. Messages have counts only, nothing about visitors or files.
package alert

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

const checkEvery = time.Minute

// Watcher compares the counts with the limits. Set every field.
type Watcher struct {
	Jobs *jobs.Store
	Send func(ctx context.Context, text string) error
	// JobsPerDay is for all server tools together.
	JobsPerDay int64
	// AISpendINR is in rupees a month.
	AISpendINR int64
}

// Run checks every minute until ctx ends.
func (w *Watcher) Run(ctx context.Context) {
	ticker := time.NewTicker(checkEvery)
	defer ticker.Stop()
	for {
		if err := w.Check(ctx); err != nil && ctx.Err() == nil {
			slog.Error("send alerts", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// Check sends one message a day about jobs, and one a month about AI spend, however many
// servers check. A new limit can send another one.
func (w *Watcher) Check(ctx context.Context) error {
	return errors.Join(w.checkJobs(ctx), w.checkSpend(ctx))
}

func (w *Watcher) checkJobs(ctx context.Context) error {
	_, days, err := w.Jobs.Days(ctx)
	if err != nil {
		return err
	}
	today := days[0]
	if today.Jobs < w.JobsPerDay {
		return nil
	}
	return w.Jobs.Once(ctx, fmt.Sprintf("jobs:%s:%d", today.Date, w.JobsPerDay), func() error {
		return w.Send(ctx, fmt.Sprintf(
			"Papertuck: %d server jobs today, %s. Your limit for this message is %d.\n%s\nThe tools still work. This is the only message about it today.",
			today.Jobs, today.Date, w.JobsPerDay, byTool(today.Tools)))
	})
}

func (w *Watcher) checkSpend(ctx context.Context) error {
	month, paise, err := w.Jobs.AISpend(ctx)
	if err != nil || paise < w.AISpendINR*100 {
		return err
	}
	return w.Jobs.Once(ctx, fmt.Sprintf("ai-spend:%s:%d", month, w.AISpendINR), func() error {
		return w.Send(ctx, fmt.Sprintf(
			"Papertuck: AI services cost ₹%d.%02d this month, %s. Your limit for this message is ₹%d.\nThe tools still work. This is the only message about it this month.",
			paise/100, paise%100, month, w.AISpendINR))
	})
}

// byTool lists the tools, the busiest first.
func byTool(tools map[string]int64) string {
	names := slices.SortedFunc(maps.Keys(tools), func(a, b string) int {
		if tools[a] != tools[b] {
			return int(tools[b] - tools[a])
		}
		return strings.Compare(a, b)
	})
	for i, name := range names {
		names[i] = fmt.Sprintf("%s: %d", name, tools[name])
	}
	return strings.Join(names, "\n")
}
