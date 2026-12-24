package tools

import (
	"context"
	"errors"
	"fmt"
	"os"

	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu"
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
	CheckOptions: noOptions,
	OutputName:   "merged.pdf",
	OutputType:   "application/pdf",
	Run:          mergePDF,
}

func mergePDF(ctx context.Context, task Task) error {
	// pdfcpu writes a config directory to the home directory without this.
	api.DisableConfigDir()

	for i, path := range task.Inputs {
		if err := checkPDF(ctx, path, i+1, task.Limits); err != nil {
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

// checkPDF refuses what the website refuses: damaged files, any password, too many pages.
func checkPDF(ctx context.Context, path string, number int, limits config.Limits) error {
	file, err := os.Open(path)
	if err != nil {
		return err
	}
	defer file.Close()
	pdf, err := api.ReadContext(ctx, file, model.NewDefaultConfiguration())
	if errors.Is(err, pdfcpu.ErrWrongPassword) || errors.Is(err, pdfcpu.ErrEncrypted) ||
		err == nil && pdf.Encrypt != nil {
		return jobs.Failure{Code: jobs.CodeLocked, File: number}
	}
	if err == nil {
		err = api.ValidateContext(ctx, pdf)
	}
	if err != nil {
		return fmt.Errorf("%w: %w", jobs.Failure{Code: jobs.CodeDamaged, File: number}, err)
	}
	if pdf.PageCount > limits.MaxPages {
		return jobs.Failure{Code: jobs.CodePages, File: number}
	}
	return nil
}
