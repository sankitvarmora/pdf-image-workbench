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

const pdfType = "application/pdf"

func init() {
	// pdfcpu writes a config directory to the home directory without this.
	api.DisableConfigDir()
}

// openPDF refuses what the website refuses: damaged files, any password, too many pages.
func openPDF(ctx context.Context, path string, number int, limits config.Limits) (*model.Context, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	pdf, err := api.ReadContext(ctx, file, model.NewDefaultConfiguration())
	if errors.Is(err, pdfcpu.ErrWrongPassword) || errors.Is(err, pdfcpu.ErrEncrypted) ||
		err == nil && pdf.Encrypt != nil {
		return nil, jobs.Failure{Code: jobs.CodeLocked, File: number}
	}
	if err == nil {
		err = pdf.EnsurePageCount()
	}
	if err != nil {
		return nil, fmt.Errorf("%w: %w", jobs.Failure{Code: jobs.CodeDamaged, File: number}, err)
	}
	if pdf.PageCount > limits.MaxPages {
		return nil, jobs.Failure{Code: jobs.CodePages, File: number}
	}
	return pdf, nil
}
