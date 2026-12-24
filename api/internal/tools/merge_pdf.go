package tools

import (
	"context"
	"fmt"

	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

// MergePDF joins PDFs in the order they were sent. The website merges in the browser. This
// is for files that are too big for a phone.
var MergePDF = Tool{
	Slug:         "merge-pdf",
	Accepts:      isPDF,
	AcceptsLabel: "PDF",
	MinFiles:     2,
	Engine:       GoEngine,
	CheckOptions: noOptions,
	Output:       always("merged.pdf", pdfType),
	Run:          mergePDF,
}

func mergePDF(ctx context.Context, task Task) error {
	for i, path := range task.Inputs {
		if err := mergeable(ctx, path, i+1, task.Limits); err != nil {
			return err
		}
		task.Progress((i + 1) * 50 / len(task.Inputs))
	}
	// pdfcpu can't report progress while it merges, so the number stays at 50 until the end.
	conf := model.NewDefaultConfiguration()
	conf.CreateBookmarks = false
	if err := api.MergeCreateFile(ctx, task.Inputs, task.Output, false, conf); err != nil {
		return err
	}
	task.Progress(100)
	return nil
}

func mergeable(ctx context.Context, path string, number int, limits config.Limits) error {
	pdf, err := openPDF(ctx, path, number, limits)
	if err != nil {
		return err
	}
	if err := api.ValidateContext(ctx, pdf); err != nil {
		return fmt.Errorf("%w: %w", jobs.Failure{Code: jobs.CodeDamaged, File: number}, err)
	}
	return nil
}
