package tools

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync"
	"unicode"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

// OCRPDF reads the words in a scan. It uses Tesseract for the words, Poppler to draw the
// pages and qpdf to put the words on them. The pages themselves don't change.
var OCRPDF = Tool{
	Slug:         "ocr-pdf",
	Accepts:      isPDF,
	AcceptsLabel: "PDF",
	MinFiles:     1,
	MaxFiles:     1,
	Engine:       OCREngine,
	// A long scan takes many minutes, and files are deleted after an hour.
	MaxQueue: 20,
	CheckOptions: func(options json.RawMessage) error {
		_, err := readOCROptions(options)
		return err
	},
	Output: func(options json.RawMessage) (string, string) {
		if parsed, _ := readOCROptions(options); parsed.Output == "text" {
			return "text.txt", "text/plain; charset=utf-8"
		}
		return "searchable.pdf", pdfType
	},
	Run: ocrPDF,
}

type ocrOptions struct {
	// Language is "en", "hi" or "en+hi".
	Language string `json:"language"`
	// Output is "pdf" for the same pages with text that can be selected, or "text".
	Output string `json:"output"`
}

// English comes first: the other way round, Tesseract reads more English wrong.
var ocrLanguages = map[string]string{"en": "eng", "hi": "hin", "en+hi": "eng+hin"}

func readOCROptions(data json.RawMessage) (ocrOptions, error) {
	options := ocrOptions{Language: "en+hi", Output: "pdf"}
	if err := decodeOptions(data, &options); err != nil {
		return options, err
	}
	if _, found := ocrLanguages[options.Language]; !found {
		return options, errors.New(`language must be "en", "hi" or "en+hi"`)
	}
	if options.Output != "pdf" && options.Output != "text" {
		return options, errors.New(`output must be "pdf" or "text"`)
	}
	return options, nil
}

const (
	ocrDPI = 300
	// Keeps very large pages, such as posters, from filling the memory.
	maxOCRPixels = 7000
	// A page with fewer letters is still a scan. Scanner apps print their name on each page.
	minPageLetters = 50
)

type ocrPage struct {
	number int
	dpi    int
	text   string
	// scan is true when the text must come from the picture.
	scan bool
}

func ocrPDF(ctx context.Context, task Task) error {
	options, err := readOCROptions(task.Options)
	if err != nil {
		return err
	}
	pages, err := readPages(ctx, task)
	if err != nil {
		return err
	}
	var scans []*ocrPage
	for i := range pages {
		if pages[i].scan {
			scans = append(scans, &pages[i])
		}
	}
	if len(scans) == 0 && options.Output == "pdf" {
		return jobs.Failure{Code: jobs.CodeHasText, File: 1}
	}

	reader := pageReader{
		input: task.Inputs[0], dir: filepath.Dir(task.Inputs[0]),
		language: ocrLanguages[options.Language], layer: options.Output == "pdf",
	}
	if err := reader.readAll(ctx, scans, task.Progress); err != nil {
		return err
	}
	if !slices.ContainsFunc(pages, func(page ocrPage) bool { return countLetters(page.text) > 0 }) {
		return jobs.Failure{Code: jobs.CodeNoText, File: 1}
	}
	if options.Output == "text" {
		return writeText(task.Output, pages)
	}
	return reader.addLayers(ctx, scans, task.Output)
}

// readPages finds the size of each page, and the text it has already.
func readPages(ctx context.Context, task Task) ([]ocrPage, error) {
	pdf, err := openPDF(ctx, task.Inputs[0], 1, task.Limits)
	if err != nil {
		return nil, err
	}
	sizes, err := pdf.PageDims(ctx)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", jobs.Failure{Code: jobs.CodeDamaged, File: 1}, err)
	}
	output, err := runProgram(ctx, "pdftotext", "-q", task.Inputs[0], "-")
	if errors.Is(err, errMuchOutput) {
		return nil, jobs.Failure{Code: jobs.CodeUnpacked, File: 1}
	}
	if err != nil {
		return nil, fmt.Errorf("%w: %w", jobs.Failure{Code: jobs.CodeDamaged, File: 1}, err)
	}
	// Every page ends with a form feed.
	texts := strings.Split(string(output), "\f")

	pages := make([]ocrPage, pdf.PageCount)
	for i := range pages {
		page := ocrPage{number: i + 1, dpi: ocrDPI, scan: true}
		if i < len(sizes) {
			page.dpi = pageDPI(max(sizes[i].Width, sizes[i].Height))
		}
		if i < len(texts) && countLetters(texts[i]) >= minPageLetters {
			page.text, page.scan = texts[i], false
		}
		pages[i] = page
	}
	return pages, nil
}

// pageDPI takes the longest side in points, of which 72 make an inch.
func pageDPI(side float64) int {
	if side <= 0 {
		return ocrDPI
	}
	return max(1, min(ocrDPI, int(maxOCRPixels*72/side)))
}

func countLetters(text string) int {
	count := 0
	for _, r := range text {
		if unicode.IsLetter(r) || unicode.IsNumber(r) {
			count++
		}
	}
	return count
}

func writeText(path string, pages []ocrPage) error {
	var text strings.Builder
	for i, page := range pages {
		if i > 0 {
			text.WriteString("\n\n")
		}
		text.WriteString(strings.TrimSpace(page.text))
	}
	text.WriteString("\n")
	return os.WriteFile(path, []byte(text.String()), 0o600)
}

type pageReader struct {
	input, dir, language string
	// layer also makes a PDF with only the words of each page.
	layer bool
}

// readAll reads several pages at the same time, one on each processor.
func (r pageReader) readAll(ctx context.Context, pages []*ocrPage, progress func(int)) error {
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)
	next := make(chan *ocrPage)
	var (
		group sync.WaitGroup
		mu    sync.Mutex
		done  int
	)
	for range runtime.GOMAXPROCS(0) {
		group.Go(func() {
			for page := range next {
				if err := r.read(ctx, page); err != nil {
					cancel(fmt.Errorf("page %d: %w", page.number, err))
					return
				}
				mu.Lock()
				done++
				progress(done * 95 / len(pages))
				mu.Unlock()
			}
		})
	}
	for _, page := range pages {
		select {
		case next <- page:
		case <-ctx.Done():
		}
	}
	close(next)
	group.Wait()
	return context.Cause(ctx)
}

func (r pageReader) path(page *ocrPage, extension string) string {
	return filepath.Join(r.dir, "page-"+strconv.Itoa(page.number)+extension)
}

func (r pageReader) read(ctx context.Context, page *ocrPage) error {
	number, dpi := strconv.Itoa(page.number), strconv.Itoa(page.dpi)
	base, picture := r.path(page, ""), r.path(page, ".pgm")
	if _, err := runProgram(ctx, "pdftoppm", "-q", "-gray", "-cropbox", "-r", dpi,
		"-f", number, "-l", number, "-singlefile", r.input, base); err != nil {
		return err
	}
	args := []string{picture, base, "-l", r.language, "--dpi", dpi, "-c", "tessedit_create_txt=1"}
	if r.layer {
		args = append(args, "-c", "tessedit_create_pdf=1", "-c", "textonly_pdf=1")
	}
	if _, err := runProgram(ctx, "tesseract", args...); err != nil {
		return err
	}
	text, err := os.ReadFile(r.path(page, ".txt"))
	if err != nil {
		return err
	}
	page.text = string(bytes.TrimRight(text, "\f"))
	// 500 pictures would fill the disk.
	return os.Remove(picture)
}

// addLayers puts the words on the pages they came from, invisible but there to select.
func (r pageReader) addLayers(ctx context.Context, pages []*ocrPage, output string) error {
	layers := filepath.Join(r.dir, "layers.pdf")
	join := []string{"--empty", "--pages"}
	numbers := make([]string, len(pages))
	for i, page := range pages {
		join = append(join, r.path(page, ".pdf"))
		numbers[i] = strconv.Itoa(page.number)
	}
	if err := runQPDF(ctx, append(join, "--", layers)...); err != nil {
		return err
	}
	joined := filepath.Join(r.dir, "joined.pdf")
	if err := runQPDF(ctx, r.input, "--overlay", layers, "--to="+strings.Join(numbers, ","), "--", joined); err != nil {
		return err
	}
	return removeScripts(ctx, joined, output)
}

// runQPDF accepts exit code 3, which means that it worked with warnings.
func runQPDF(ctx context.Context, args ...string) error {
	_, err := runProgram(ctx, "qpdf", append([]string{"--no-warn"}, args...)...)
	var exit *exec.ExitError
	if errors.As(err, &exit) && exit.ExitCode() == 3 {
		return nil
	}
	return err
}
