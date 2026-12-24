package tools

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"math"
	"os"

	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/types"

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
	if pdf.PageCount > limits.MaxPages || !fewPages(pdf, limits.MaxPages) {
		return nil, jobs.Failure{Code: jobs.CodePages, File: number}
	}
	if largestPicture(pdf) > limits.MaxPixels() {
		return nil, jobs.Failure{Code: jobs.CodePicture, File: number}
	}
	return pdf, nil
}

// fewPages counts the pages one by one, because the total in the file can lie. The pages are
// a tree, whose branches may be shared to make a small file endless.
func fewPages(pdf *model.Context, most int) bool {
	root, err := pdf.Pages()
	if err != nil || root == nil {
		return true
	}
	pages, visited := 0, 0
	// Kids still to visit. A page tree of real files has far fewer branches than pages.
	waiting := []types.Object{*root}
	for len(waiting) > 0 {
		last := len(waiting) - 1
		node, err := pdf.DereferenceDict(waiting[last])
		waiting = waiting[:last]
		if visited++; visited > 20*(most+1) {
			return false
		}
		if err != nil || node == nil {
			continue
		}
		kids, found := node.Find("Kids")
		if !found {
			if pages++; pages > most {
				return false
			}
			continue
		}
		list, err := pdf.DereferenceArray(kids)
		if err != nil {
			continue
		}
		if len(list) > 20*(most+1) {
			return false
		}
		waiting = append(waiting, list...)
	}
	return true
}

// largestPicture returns the pixels of the largest picture in the file.
func largestPicture(pdf *model.Context) int64 {
	largest := int64(0)
	for _, entry := range pdf.Table {
		if entry == nil || entry.Free {
			continue
		}
		stream, ok := entry.Object.(types.StreamDict)
		if !ok {
			continue
		}
		if kind := stream.Subtype(); kind == nil || *kind != "Image" {
			continue
		}
		largest = max(largest, pixelCount(sideOf(pdf, stream, "Width"), sideOf(pdf, stream, "Height")))
		// Readers believe the picture's own header, not the PDF around it.
		if len(stream.FilterPipeline) == 1 {
			largest = max(largest, pixelsOf(bytes.NewReader(stream.Raw)))
		}
	}
	return largest
}

func sideOf(pdf *model.Context, stream types.StreamDict, name string) int64 {
	value, found := stream.Find(name)
	if !found {
		return 0
	}
	number, err := pdf.DereferenceNumber(value)
	if err != nil {
		return 0
	}
	return int64(min(max(number, 0), math.MaxInt32))
}
