package tools

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"time"

	"golang.org/x/net/html/charset"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

// HTMLToPDF prints a saved web page with Chromium. The page can't run scripts, and it gets
// nothing from the internet or from our disk: only what is in the file itself.
var HTMLToPDF = Tool{
	Slug:         "html-to-pdf",
	Accepts:      func(start []byte) bool { return isArchive(start) || isHTML(start) },
	AcceptsLabel: "web page",
	MinFiles:     1,
	MaxFiles:     1,
	Engine:       OfficeEngine,
	MaxQueue:     officeMaxQueue,
	CheckOptions: func(options json.RawMessage) error {
		_, err := readHTMLOptions(options)
		return err
	},
	Output: always("web-page.pdf", pdfType),
	Run:    htmlToPDF,
}

type htmlOptions struct {
	// Paper is "a4", or "letter" for the American size.
	Paper     string `json:"paper"`
	Landscape bool   `json:"landscape"`
}

// Inches. Chromium takes no other unit.
var papers = map[string][2]float64{"a4": {8.27, 11.69}, "letter": {8.5, 11}}

const htmlMargin = 0.4

func readHTMLOptions(data json.RawMessage) (htmlOptions, error) {
	options := htmlOptions{Paper: "a4"}
	if err := decodeOptions(data, &options); err != nil {
		return options, err
	}
	if _, found := papers[options.Paper]; !found {
		return options, errors.New(`paper must be "a4" or "letter"`)
	}
	return options, nil
}

var (
	htmlTag = regexp.MustCompile(`(?i)<(!doctype html|!--|(html|head|body|meta|title|style|link|div|span|p|h[1-6]|table|ul|ol|a|img|br|main|article|section|header)[\s/>])`)
	// The start of a page that a browser saved with its pictures in one file.
	archiveType = regexp.MustCompile(`(?i)content-type:\s*multipart/related`)
)

func isHTML(start []byte) bool {
	// Pages in UTF-16 have a zero in every other byte.
	return htmlTag.Match(bytes.ReplaceAll(start, []byte{0}, nil))
}

func isArchive(start []byte) bool { return archiveType.Match(start) }

func htmlToPDF(ctx context.Context, task Task) error {
	options, err := readHTMLOptions(task.Options)
	if err != nil {
		return err
	}
	content, err := os.ReadFile(task.Inputs[0])
	if err != nil {
		return err
	}
	unread := jobs.Failure{Code: jobs.CodeUnread, File: 1}
	dir := filepath.Dir(task.Inputs[0])
	browser, err := startBrowser(ctx, dir)
	if err != nil {
		return err
	}
	defer browser.stop()
	if err := browser.openTab(); err != nil {
		return err
	}
	if isArchive(content[:min(len(content), SniffSize)]) {
		// Chromium opens this kind only from a file. It then loads nothing from outside the file.
		path := filepath.Join(dir, "page.mhtml")
		if err := os.Rename(task.Inputs[0], path); err != nil {
			return err
		}
		var opened struct {
			ErrorText string `json:"errorText"`
		}
		if err := browser.call("Page.navigate", object{"url": "file://" + path}, &opened); err != nil {
			return err
		}
		if opened.ErrorText != "" {
			return unread
		}
	} else {
		// Written into an empty page, which may not open files. A page that is opened from a file
		// may, and could show ours.
		text, err := decodeHTML(content)
		if err != nil {
			return unread
		}
		var tree struct {
			FrameTree struct {
				Frame struct {
					ID string `json:"id"`
				} `json:"frame"`
			} `json:"frameTree"`
		}
		if err := browser.call("Page.getFrameTree", object{}, &tree); err != nil {
			return err
		}
		if err := browser.call("Page.setDocumentContent",
			object{"frameId": tree.FrameTree.Frame.ID, "html": text}, nil); err != nil {
			return err
		}
	}
	if err := browser.waitFor("Page.loadEventFired"); err != nil {
		return err
	}
	paper := papers[options.Paper]
	var printed struct {
		Data string `json:"data"`
	}
	if err := browser.call("Page.printToPDF", object{
		"paperWidth": paper[0], "paperHeight": paper[1], "landscape": options.Landscape,
		"marginTop": htmlMargin, "marginBottom": htmlMargin, "marginLeft": htmlMargin, "marginRight": htmlMargin,
		"printBackground": true, "generateTaggedPDF": true,
	}, &printed); err != nil {
		return err
	}
	pdf, err := base64.StdEncoding.DecodeString(printed.Data)
	if err != nil || !isPDF(pdf) {
		return errors.Join(unread, err)
	}
	return os.WriteFile(task.Output, pdf, 0o600)
}

// decodeHTML turns the page into UTF-8. Old Indian websites use other encodings too.
func decodeHTML(content []byte) (string, error) {
	reader, err := charset.NewReader(bytes.NewReader(content), "text/html")
	if err != nil {
		return "", err
	}
	text, err := io.ReadAll(reader)
	return string(text), err
}

type object map[string]any

// browser is a Chromium that we talk to with its DevTools protocol, over two pipes.
type browser struct {
	// Asks end with a zero byte, and so do its answers.
	asks    io.WriteCloser
	answers chan browserMessage
	stop    func()
	session string
	lastID  int
	events  map[string]bool
}

type browserMessage struct {
	ID     int             `json:"id"`
	Method string          `json:"method"`
	Result json.RawMessage `json:"result"`
	Error  *struct {
		Message string `json:"message"`
	} `json:"error"`
}

// maxAnswer is more than the PDF of a web page needs.
const maxAnswer = 256 << 20

var errBrowserStopped = errors.New("the browser stopped")

func (b *browser) openTab() error {
	var tab struct {
		TargetID string `json:"targetId"`
	}
	if err := b.call("Target.createTarget", object{"url": "about:blank"}, &tab); err != nil {
		return err
	}
	var attached struct {
		SessionID string `json:"sessionId"`
	}
	if err := b.call("Target.attachToTarget", object{"targetId": tab.TargetID, "flatten": true}, &attached); err != nil {
		return err
	}
	b.session = attached.SessionID
	if err := b.call("Emulation.setScriptExecutionDisabled", object{"value": true}, nil); err != nil {
		return err
	}
	return b.call("Page.enable", object{}, nil)
}

// call sends one command and waits for its answer.
func (b *browser) call(method string, params object, into any) error {
	b.lastID++
	message := object{"id": b.lastID, "method": method, "params": params}
	if b.session != "" {
		message["sessionId"] = b.session
	}
	text, err := json.Marshal(message)
	if err != nil {
		return err
	}
	if _, err := b.asks.Write(append(text, 0)); err != nil {
		return err
	}
	for answer := range b.answers {
		if answer.Method != "" {
			b.events[answer.Method] = true
		}
		if answer.ID != b.lastID {
			continue
		}
		if answer.Error != nil {
			// Not its message, which can have words from the page.
			return fmt.Errorf("%s was refused", method)
		}
		if into == nil {
			return nil
		}
		return json.Unmarshal(answer.Result, into)
	}
	return errBrowserStopped
}

// waitFor returns when the event has happened, or after some time: the page is there then, and
// only something in it is slow.
func (b *browser) waitFor(event string) error {
	limit := time.After(10 * time.Second)
	for !b.events[event] {
		select {
		case answer, open := <-b.answers:
			if !open {
				return errBrowserStopped
			}
			b.events[answer.Method] = true
		case <-limit:
			return nil
		}
	}
	return nil
}
