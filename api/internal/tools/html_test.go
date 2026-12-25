package tools

import (
	"encoding/base64"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestHTMLAccepts(t *testing.T) {
	tests := map[string]bool{
		"<!DOCTYPE html><p>x":                    true,
		"<html lang=\"hi\">":                     true,
		"\ufeff\n<!-- saved from -->":            true,
		"\xff\xfe<\x00h\x00t\x00m\x00l\x00>\x00": true,
		"From: <Saved by Blink>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/related;\r\n": true,
		"%PDF-1.7":              false,
		"PK\x03\x04":            false,
		"just some words":       false,
		`<svg xmlns="x"></svg>`: false,
	}
	for start, want := range tests {
		if got := HTMLToPDF.Accepts([]byte(start)); got != want {
			t.Errorf("Accepts(%q) = %v", start, got)
		}
	}
}

func TestHTMLOptions(t *testing.T) {
	for options, valid := range map[string]bool{
		`{}`: true, `{"paper":"letter","landscape":true}`: true, `{"paper":"a0"}`: false, `{"url":"x"}`: false,
	} {
		if err := HTMLToPDF.CheckOptions([]byte(options)); (err == nil) != valid {
			t.Errorf("CheckOptions(%s) = %v", options, err)
		}
	}
}

// textOf reads the words of a PDF, where Poppler is installed.
func textOf(t *testing.T, pdf []byte) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "a.pdf")
	if err := os.WriteFile(path, pdf, 0o600); err != nil {
		t.Fatal(err)
	}
	text, err := exec.Command("pdftotext", "-layout", path, "-").Output()
	if err != nil {
		t.Fatal(err)
	}
	return string(text)
}

// A page may not show files of the computer that prints it, and may not run scripts.
func TestChromium(t *testing.T) {
	needPrograms(t, "chrome-headless-shell")
	secret := filepath.Join(t.TempDir(), "secret.txt")
	if err := os.WriteFile(secret, []byte("OUR-SECRET"), 0o600); err != nil {
		t.Fatal(err)
	}
	body := `<h1>Hello from Jaipur</h1><p>नमस्ते</p><iframe src="file://` + secret + `"></iframe>` +
		`<object data="file://` + secret + `"></object><script>document.body.append("SCRIPT-RAN")</script>` +
		`<noscript>NO-SCRIPT</noscript>`
	page := "<!doctype html><meta charset=utf-8><title>t</title>" + body
	archive := strings.ReplaceAll("From: <Saved by Blink>\nMIME-Version: 1.0\nContent-Type: multipart/related;\n\ttype=\"text/html\";\n\tboundary=\"b\"\n\n"+
		"--b\nContent-Type: text/html\nContent-ID: <f@mhtml.blink>\nContent-Transfer-Encoding: base64\nContent-Location: https://example.com/\n\n"+
		base64.StdEncoding.EncodeToString([]byte(page))+"\n--b--\n", "\n", "\r\n")
	for name, content := range map[string]string{"page": page, "archive": archive} {
		t.Run(name, func(t *testing.T) {
			pdf, err := run(t, HTMLToPDF, []byte(content), `{}`)
			if err != nil || !isPDF(pdf) {
				t.Fatalf("%d bytes, %v", len(pdf), err)
			}
			if _, err := exec.LookPath("pdftotext"); err != nil {
				t.Skip("pdftotext isn't installed")
			}
			text := textOf(t, pdf)
			if !strings.Contains(text, "Hello from Jaipur") {
				t.Errorf("the words are missing: %q", text)
			}
			for _, bad := range []string{"OUR-SECRET", "SCRIPT-RAN"} {
				if strings.Contains(text, bad) {
					t.Errorf("%s is in the PDF", bad)
				}
			}
		})
	}
}
