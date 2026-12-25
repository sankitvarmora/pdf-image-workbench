package tools

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

// These tools use LibreOffice. It can't report progress.

// officeMaxQueue keeps the others from waiting so long that their files expire.
const officeMaxQueue = 200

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
	MaxQueue:     officeMaxQueue,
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

// These stop ZIP bombs. They are far more than a real document needs, and a sandbox has 2 GB.
const (
	maxUnzipped = 600 << 20
	maxEntries  = 20_000
)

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
		MaxQueue:     officeMaxQueue,
		CheckOptions: noOptions,
		Output:       always("converted.pdf", pdfType),
		Run: func(ctx context.Context, task Task) error {
			extension, err := kind.check(task.Inputs[0], task.Limits.MaxPixels())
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
func (k officeKind) check(path string, maxPixels int64) (string, error) {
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
	if !slices.ContainsFunc(archive.File, func(entry *zip.File) bool {
		return strings.HasPrefix(entry.Name, k.folder)
	}) {
		return "", unreadable
	}
	return k.extension, checkUnzipped(archive, maxPixels)
}

// checkUnzipped unpacks everything once, without keeping it. The sizes in a ZIP can lie, so
// adding them up isn't enough. A part that is larger than it says can't be read.
func checkUnzipped(archive *zip.Reader, maxPixels int64) error {
	tooMuch := jobs.Failure{Code: jobs.CodeUnpacked, File: 1}
	if len(archive.File) > maxEntries {
		return tooMuch
	}
	// Most bombs are honest, and need no unpacking to find out.
	announced := uint64(0)
	for _, entry := range archive.File {
		if announced += min(entry.UncompressedSize64, maxUnzipped); announced >= maxUnzipped {
			return tooMuch
		}
	}
	left := int64(maxUnzipped)
	for _, entry := range archive.File {
		read, pixels, err := unzip(entry, left)
		if err != nil {
			return fmt.Errorf("%w: %w", jobs.Failure{Code: jobs.CodeUnread, File: 1}, err)
		}
		left -= read
		if pixels > maxPixels {
			return jobs.Failure{Code: jobs.CodePicture, File: 1}
		}
	}
	return nil
}

// unzip reads one part, up to `most` bytes. It also returns how many pixels a picture has.
func unzip(entry *zip.File, most int64) (read, pixels int64, err error) {
	reader, err := entry.Open()
	if err != nil {
		return 0, 0, err
	}
	defer reader.Close()
	counter := &countingReader{reader: io.LimitReader(reader, most)}
	pixels = pixelsOf(counter)
	_, err = io.Copy(io.Discard, counter)
	return counter.read, pixels, err
}

type countingReader struct {
	reader io.Reader
	read   int64
}

func (c *countingReader) Read(p []byte) (int, error) {
	n, err := c.reader.Read(p)
	c.read += int64(n)
	return n, err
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
	profile := filepath.Join(dir, "profile")
	if err := makeProfile(profile); err != nil {
		return err
	}
	outDir := filepath.Join(dir, "converted")
	_, runErr := runProgram(ctx, "soffice", "--headless", "--norestore", "--nologo",
		// A new profile each time, so nothing stays from the job before.
		"-env:UserInstallation=file://"+profile,
		"--infilter="+filter, "--convert-to", to, "--outdir", outDir, input)
	err := os.Rename(filepath.Join(outDir, "document."+to), task.Output)
	if errors.Is(err, os.ErrNotExist) {
		return errors.Join(jobs.Failure{Code: jobs.CodeUnread, File: 1}, runErr)
	}
	return err
}

// officeSettings turns off what a file could make LibreOffice do. It runs in a sandbox and has
// macros off for files it doesn't know, so this is only one more wall.
const officeSettings = `<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry">
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="BlockUntrustedRefererLinks" oor:op="fuse"><value>true</value></prop></item>
</oor:items>
`

func makeProfile(dir string) error {
	user := filepath.Join(dir, "user")
	if err := os.MkdirAll(user, 0o700); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(user, "registrymodifications.xcu"), []byte(officeSettings), 0o600)
}
