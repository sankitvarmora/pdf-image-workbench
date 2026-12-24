package tools

import (
	"archive/zip"
	"bytes"
	"compress/flate"
	"context"
	"encoding/binary"
	"errors"
	"hash/crc32"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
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

// bomb is a ZIP with one part of 10 MB of zeros, which says that it has another size.
func bomb(t *testing.T, says uint64) []byte {
	t.Helper()
	zeros := make([]byte, 10<<20)
	var packed bytes.Buffer
	writer, _ := flate.NewWriter(&packed, flate.BestSpeed)
	_, _ = writer.Write(zeros)
	_ = writer.Close()
	var content bytes.Buffer
	archive := zip.NewWriter(&content)
	entry, err := archive.CreateRaw(&zip.FileHeader{
		Name: "word/document.xml", Method: zip.Deflate, CRC32: crc32.ChecksumIEEE(zeros),
		CompressedSize64: uint64(packed.Len()), UncompressedSize64: says,
	})
	if err != nil {
		t.Fatal(err)
	}
	_, _ = entry.Write(packed.Bytes())
	_ = archive.Close()
	return content.Bytes()
}

func manyParts(t *testing.T) []byte {
	t.Helper()
	var content bytes.Buffer
	archive := zip.NewWriter(&content)
	for i := range maxEntries + 1 {
		if _, err := archive.CreateHeader(&zip.FileHeader{Name: "word/" + strconv.Itoa(i)}); err != nil {
			t.Fatal(err)
		}
	}
	_ = archive.Close()
	return content.Bytes()
}

// pngHeader is the start of a picture. Its size is there, but its pixels aren't.
func pngHeader(width, height uint32) string {
	header := []byte("IHDR")
	header = binary.BigEndian.AppendUint32(header, width)
	header = binary.BigEndian.AppendUint32(header, height)
	header = append(header, 8, 2, 0, 0, 0)
	content := append([]byte("\x89PNG\r\n\x1a\n\x00\x00\x00\x0d"), header...)
	return string(binary.BigEndian.AppendUint32(content, crc32.ChecksumIEEE(header)))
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
		{"picture", word, zipOf(t, map[string]string{"word/a.xml": "x", "word/media/a.png": pngHeader(1000, 1000)}), ".docx", ""},
		{"huge picture", word, zipOf(t, map[string]string{"word/a.xml": "x", "word/media/a.png": pngHeader(50_000, 50_000)}),
			".docx", jobs.CodePicture},
		{"ZIP bomb", word, bomb(t, maxUnzipped), ".docx", jobs.CodeUnpacked},
		{"ZIP bomb that lies", word, bomb(t, 10), ".docx", jobs.CodeUnread},
		{"too many parts", word, manyParts(t), ".docx", jobs.CodeUnpacked},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			path := filepath.Join(t.TempDir(), "in-0")
			if err := os.WriteFile(path, tt.content, 0o600); err != nil {
				t.Fatal(err)
			}
			got, err := tt.kind.check(path, 1_000_000)
			var failure jobs.Failure
			errors.As(err, &failure)
			if err == nil && got != tt.want || failure.Code != tt.code {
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
		Limits: config.Limits{MaxPages: 5, MaxMegapixels: 100}, Progress: func(int) {},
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
