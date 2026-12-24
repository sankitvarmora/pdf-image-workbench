package tools

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

// These tools use LibreOffice. It can't report progress.

// officeKind is one of the three Office programs.
type officeKind struct {
	label string
	// folder is in every new file of this kind, which is a ZIP.
	folder string
	// The extensions of new files and of those from before 2007.
	extension, oldExtension string
	// oldParts are names inside an old file. It has one of them.
	oldParts []string
	// The LibreOffice filters that open them.
	filter, oldFilter string
}

var (
	word = officeKind{"Word", "word/", ".docx", ".doc", []string{"WordDocument"},
		"MS Word 2007 XML", "MS Word 97"}
	excel = officeKind{"Excel", "xl/", ".xlsx", ".xls", []string{"Workbook", "Book"},
		"Calc MS Excel 2007 XML", "MS Excel 97"}
	powerPoint = officeKind{"PowerPoint", "ppt/", ".pptx", ".ppt", []string{"PowerPoint Document"},
		"Impress MS PowerPoint 2007 XML", "MS PowerPoint 97"}
)

// WordToPDF, ExcelToPDF and PowerPointToPDF each turn one Office file into a PDF.
var (
	WordToPDF       = officeToPDF("word-to-pdf", word)
	ExcelToPDF      = officeToPDF("excel-to-pdf", excel)
	PowerPointToPDF = officeToPDF("powerpoint-to-pdf", powerPoint)
)

// PDFToWord makes a Word file that looks like the PDF. LibreOffice puts every line in a text
// box of its own, and mixes up the letters of Indian languages. See ADR-1.
var PDFToWord = Tool{
	Slug:         "pdf-to-word",
	Accepts:      isPDF,
	AcceptsLabel: "PDF",
	MinFiles:     1,
	MaxFiles:     1,
	Engine:       OfficeEngine,
	CheckOptions: noOptions,
	Output:       always("converted.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
	Run: func(ctx context.Context, task Task) error {
		if _, err := openPDF(ctx, task.Inputs[0], 1, task.Limits); err != nil {
			return err
		}
		return convert(ctx, task, ".pdf", "writer_pdf_import", "docx")
	},
}

var (
	zipStart = []byte("PK\x03\x04")
	oldStart = []byte("\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1")
)

// lockedPart holds a new Office file with a password, inside an old one.
const lockedPart = "EncryptedPackage"

// maxUnzipped stops ZIP bombs. It is far more than a real document needs.
const maxUnzipped = 2 << 30

func officeToPDF(slug string, kind officeKind) Tool {
	return Tool{
		Slug: slug,
		Accepts: func(start []byte) bool {
			return bytes.HasPrefix(start, zipStart) || bytes.HasPrefix(start, oldStart)
		},
		AcceptsLabel: kind.label,
		MinFiles:     1,
		MaxFiles:     1,
		Engine:       OfficeEngine,
		CheckOptions: noOptions,
		Output:       always("converted.pdf", pdfType),
		Run: func(ctx context.Context, task Task) error {
			extension, err := kind.check(task.Inputs[0])
			if err != nil {
				return err
			}
			filter := kind.filter
			if extension == kind.oldExtension {
				filter = kind.oldFilter
			}
			return convert(ctx, task, extension, filter, "pdf")
		},
	}
}

// check looks inside the file, and returns the extension that fits it.
func (k officeKind) check(path string) (string, error) {
	unreadable := jobs.Failure{Code: jobs.CodeUnread, File: 1}
	content, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	if bytes.HasPrefix(content, oldStart) {
		if hasPart(content, lockedPart) {
			return "", jobs.Failure{Code: jobs.CodeLocked, File: 1}
		}
		for _, part := range k.oldParts {
			if hasPart(content, part) {
				return k.oldExtension, nil
			}
		}
		return "", unreadable
	}
	archive, err := zip.NewReader(bytes.NewReader(content), int64(len(content)))
	if err != nil {
		return "", unreadable
	}
	found, size := false, uint64(0)
	for _, entry := range archive.File {
		found = found || strings.HasPrefix(entry.Name, k.folder)
		size += min(entry.UncompressedSize64, maxUnzipped)
		if size > maxUnzipped {
			return "", unreadable
		}
	}
	if !found {
		return "", unreadable
	}
	return k.extension, nil
}

// hasPart looks for the name of a part in an old Office file, which is in UTF-16.
func hasPart(content []byte, name string) bool {
	return bytes.Contains(content, partName(name))
}

func partName(name string) []byte {
	encoded := make([]byte, 0, 2*len(name))
	for _, letter := range []byte(name) {
		encoded = append(encoded, letter, 0)
	}
	return encoded
}

// convert runs LibreOffice. Without a filter, it opens a damaged file as plain text and makes
// a PDF of that. It says it worked even when it didn't, so only a result counts.
func convert(ctx context.Context, task Task, extension, filter, to string) error {
	dir := filepath.Dir(task.Inputs[0])
	input := filepath.Join(dir, "document"+extension)
	if err := os.Rename(task.Inputs[0], input); err != nil {
		return err
	}
	outDir := filepath.Join(dir, "converted")
	_, runErr := runProgram(ctx, "soffice", "--headless", "--norestore", "--nologo",
		// A new profile each time, so nothing stays from the job before.
		"-env:UserInstallation=file://"+filepath.Join(dir, "profile"),
		"--infilter="+filter, "--convert-to", to, "--outdir", outDir, input)
	err := os.Rename(filepath.Join(outDir, "document."+to), task.Output)
	if errors.Is(err, os.ErrNotExist) {
		return errors.Join(jobs.Failure{Code: jobs.CodeUnread, File: 1}, runErr)
	}
	return err
}
