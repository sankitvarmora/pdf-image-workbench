package tools

import (
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

func TestOCROptions(t *testing.T) {
	tests := []struct {
		options, name string
		ok            bool
	}{
		{`{}`, "searchable.pdf", true},
		{`{"language":"hi","output":"text"}`, "text.txt", true},
		{`{"language":"../eng"}`, "", false},
		{`{"output":"docx"}`, "", false},
		{`{"dpi":9000}`, "", false},
	}
	for _, tt := range tests {
		if err := OCRPDF.CheckOptions(json.RawMessage(tt.options)); (err == nil) != tt.ok {
			t.Errorf("%s: err = %v", tt.options, err)
		}
		if name, _ := OCRPDF.Output(json.RawMessage(tt.options)); tt.ok && name != tt.name {
			t.Errorf("%s: name = %s, want %s", tt.options, name, tt.name)
		}
	}
}

func TestPageDPI(t *testing.T) {
	// A4, A0 and the largest page a PDF can have.
	for side, want := range map[float64]int{842: 300, 3370: 149, 14400: 35, 0: 300} {
		if got := pageDPI(side); got != want {
			t.Errorf("pageDPI(%v) = %d, want %d", side, got, want)
		}
	}
}

// Testdata has three pages: a scan in English and Hindi, a page of real text, and the same
// scan turned by 90 degrees.
func TestOCR(t *testing.T) {
	needPrograms(t, "tesseract", "pdftoppm", "pdftotext", "qpdf")
	input, err := os.ReadFile("testdata/scan.pdf")
	if err != nil {
		t.Fatal(err)
	}
	pageText := func(pdf []byte, page string) string {
		t.Helper()
		path := filepath.Join(t.TempDir(), "x.pdf")
		if err := os.WriteFile(path, pdf, 0o600); err != nil {
			t.Fatal(err)
		}
		text, err := exec.Command("pdftotext", "-f", page, "-l", page, path, "-").Output()
		if err != nil {
			t.Fatal(err)
		}
		return string(text)
	}
	if got := pageText(input, "1"); strings.TrimSpace(got) != "" {
		t.Fatalf("the scan has text already: %q", got)
	}

	output, err := run(t, OCRPDF, input, `{"language":"en+hi"}`)
	if err != nil {
		t.Fatal(err)
	}
	for page, words := range map[string][]string{
		"1": {"Quarterly report", "भारत"},
		"2": {"real text"},
		"3": {"Quarterly report"},
	} {
		text := pageText(output, page)
		for _, word := range words {
			if strings.Count(text, word) != 1 {
				t.Errorf("page %s has %q %d times, want once", page, word, strings.Count(text, word))
			}
		}
	}

	text, err := run(t, OCRPDF, input, `{"language":"en+hi","output":"text"}`)
	if err != nil || !strings.Contains(string(text), "भारत") || !strings.Contains(string(text), "real text") {
		t.Errorf("text = %q, %v", text, err)
	}

	var failure jobs.Failure
	if _, err := run(t, OCRPDF, output, `{}`); !errors.As(err, &failure) || failure.Code != jobs.CodeHasText {
		t.Errorf("second time: %v, want %s", err, jobs.CodeHasText)
	}
	blank, err := os.ReadFile(writePDF(t, t.TempDir(), 1))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := run(t, OCRPDF, blank, `{}`); !errors.As(err, &failure) || failure.Code != jobs.CodeNoText {
		t.Errorf("blank page: %v, want %s", err, jobs.CodeNoText)
	}
}
