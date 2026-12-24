package tools

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

func zipOf(t *testing.T, entries map[string]string) []byte {
	t.Helper()
	var content bytes.Buffer
	archive := zip.NewWriter(&content)
	for name, text := range entries {
		entry, err := archive.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = entry.Write([]byte(text))
	}
	if err := archive.Close(); err != nil {
		t.Fatal(err)
	}
	return content.Bytes()
}

func oldFile(part string) []byte { return slices.Concat(oldStart, partName(part)) }

func TestOfficeCheck(t *testing.T) {
	document := zipOf(t, map[string]string{"word/document.xml": "x"})
	tests := []struct {
		name    string
		kind    officeKind
		content []byte
		want    string
		code    string
	}{
		{"docx", word, document, ".docx", ""},
		{"docx in the Excel tool", excel, document, "", jobs.CodeUnread},
		{"other ZIP", word, zipOf(t, map[string]string{"photo.jpg": "x"}), "", jobs.CodeUnread},
		{"cut off", word, document[:20], "", jobs.CodeUnread},
		{"old file", powerPoint, oldFile("PowerPoint Document"), ".ppt", ""},
		{"old file of another program", word, oldFile("Workbook"), "", jobs.CodeUnread},
		{"password", word, oldFile(lockedPart), "", jobs.CodeLocked},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "in-0")
			if err := os.WriteFile(path, tt.content, 0o600); err != nil {
				t.Fatal(err)
			}
			got, err := tt.kind.check(path)
			var failure jobs.Failure
			errors.As(err, &failure)
			if got != tt.want || failure.Code != tt.code {
				t.Errorf("check = %q, %v, want %q, %q", got, err, tt.want, tt.code)
			}
		})
	}
}

// needPrograms skips a test of a real engine where it isn't installed. The images have them.
func needPrograms(t *testing.T, names ...string) {
	t.Helper()
	for _, name := range names {
		if _, err := exec.LookPath(name); err != nil {
			t.Skipf("%s isn't installed", name)
		}
	}
}

// run gives a tool a directory with the input, as the worker does.
func run(t *testing.T, tool Tool, content []byte, options string) ([]byte, error) {
	t.Helper()
	dir := t.TempDir()
	input, output := filepath.Join(dir, "in-0"), filepath.Join(dir, "out")
	if err := os.WriteFile(input, content, 0o600); err != nil {
		t.Fatal(err)
	}
	err := tool.Run(context.Background(), Task{
		Inputs: []string{input}, Output: output, Options: []byte(options),
		Limits: config.Limits{MaxPages: 5}, Progress: func(int) {},
	})
	result, _ := os.ReadFile(output)
	return result, err
}

func TestLibreOffice(t *testing.T) {
	needPrograms(t, "soffice")
	document := zipOf(t, map[string]string{
		"[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
			`<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
			`<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
		"_rels/.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
			`<Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
		"word/document.xml": `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
			`<w:body><w:p><w:r><w:t>Hello from Jaipur</w:t></w:r></w:p></w:body></w:document>`,
	})
	pdf, err := run(t, WordToPDF, document, "{}")
	if err != nil || !isPDF(pdf) {
		t.Fatalf("Word to PDF: %d bytes, %v", len(pdf), err)
	}
	back, err := run(t, PDFToWord, pdf, "{}")
	if err != nil {
		t.Fatal(err)
	}
	archive, err := zip.NewReader(bytes.NewReader(back), int64(len(back)))
	if err != nil {
		t.Fatal(err)
	}
	part, err := archive.Open("word/document.xml")
	if err != nil {
		t.Fatal(err)
	}
	var text bytes.Buffer
	_, _ = text.ReadFrom(part)
	if !strings.Contains(text.String(), "Jaipur") {
		t.Error("the Word file has lost its text")
	}

	var failure jobs.Failure
	_, err = run(t, PowerPointToPDF, oldFile("PowerPoint Document"), "{}")
	if !errors.As(err, &failure) || failure.Code != jobs.CodeUnread {
		t.Errorf("broken file: %v, want %s", err, jobs.CodeUnread)
	}
}
