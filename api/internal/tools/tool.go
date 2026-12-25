// Package tools has the tools that run on the server.
package tools

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
)

// Tool turns uploaded files into one result. Its slug is the one in web/lib/tools.ts.
type Tool struct {
	Slug string
	// Accepts checks the first bytes of a file. Names and types from the browser can lie.
	Accepts func(start []byte) bool
	// AcceptsLabel names the accepted types, such as "PDF".
	AcceptsLabel string
	MinFiles     int
	// MaxFiles can be lower than the limit for the site. 0 means that limit.
	MaxFiles int
	// Engine names the queue and the workers of the tool.
	Engine string
	// MaxQueue can be lower than the limit of the service, for a slow tool. 0 means that limit.
	MaxQueue int64
	// CheckOptions returns an error that says what to change.
	CheckOptions func(options json.RawMessage) error

	// Output gives the name and the type of the result. The options are checked before.
	Output func(options json.RawMessage) (name, contentType string)

	// Run does the work. It runs in a process of its own that is stopped after the time
	// limit. It returns a jobs.Failure when the person can fix the problem.
	Run func(ctx context.Context, task Task) error
}

// Task is the input of one run. Files are on the local disk.
type Task struct {
	Inputs  []string
	Output  string
	Options json.RawMessage
	Limits  config.Limits
	// Progress takes a real percentage, from 0 to 100.
	Progress func(percent int)
}

// The engines. GoEngine tools are Go code in the worker's own image. The others start
// programs that open untrusted files, so they run in a container without a network.
const (
	GoEngine     = "go"
	OfficeEngine = "office"
	OCREngine    = "ocr"
)

// Set finds a tool by its slug.
type Set map[string]Tool

// NewSet makes a Set.
func NewSet(tools ...Tool) Set {
	set := Set{}
	for _, tool := range tools {
		set[tool.Slug] = tool
	}
	return set
}

// All has every tool the service offers.
func All() Set {
	return NewSet(MergePDF, WordToPDF, ExcelToPDF, PowerPointToPDF, PDFToWord,
		HTMLToPDF, OCRPDF)
}

// Direct has the tools of cmd/direct. OCR isn't one: it runs in the visitor's browser.
func Direct() Set {
	return NewSet(WordToPDF, ExcelToPDF, PowerPointToPDF, PDFToWord, HTMLToPDF)
}

// noOptions is the check for a tool without settings.
func noOptions(options json.RawMessage) error { return decodeOptions(options, &struct{}{}) }

// always is the Output of a tool that makes one type of file.
func always(name, contentType string) func(json.RawMessage) (string, string) {
	return func(json.RawMessage) (string, string) { return name, contentType }
}

// decodeOptions reads options into a struct, and refuses fields it doesn't have.
func decodeOptions(options json.RawMessage, into any) error {
	decoder := json.NewDecoder(bytes.NewReader(options))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(into); err != nil {
		return err
	}
	if decoder.More() {
		return errors.New("only one JSON object is allowed")
	}
	return nil
}

// isPDF looks for the header in the first 1,024 bytes, as PDF readers do.
func isPDF(start []byte) bool {
	return bytes.Contains(start[:min(len(start), SniffSize)], []byte("%PDF-"))
}

// SniffSize is how many bytes Accepts needs.
const SniffSize = 1024
