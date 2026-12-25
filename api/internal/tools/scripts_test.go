package tools

import (
	"bytes"
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestOCRRemovesScripts(t *testing.T) {
	needPrograms(t, "qpdf")
	path := filepath.Join(t.TempDir(), "x.pdf")
	writeObjects(t, path, []string{
		"<</Type/Catalog/Pages 2 0 R/OpenAction 5 0 R/Names<</JavaScript<</Names[(a) 5 0 R]>>>>>>",
		"<</Type/Pages/Count 1/Kids[3 0 R]>>",
		"<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Resources<</Font<</AA 6 0 R>>>>/Contents 7 0 R" +
			"/AA<</O<</S/JavaScript/JS(bad-page)>>>>/Annots[4 0 R<</Type/Annot/Subtype/Link/Rect[0 0 9 9]/A<</S/URI/URI(good-link)>>>>]>>",
		"<</Type/Annot/Subtype/Link/Rect[0 0 9 9]/A<</S/Launch/F(bad-program)>>>>",
		"<</S/JavaScript/JS(bad-open)>>",
		"<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
		"<</Length 36>>stream\nBT /AA 20 Tf 9 99 Td (Hello) Tj ET    \nendstream",
	})
	output := path + ".out"
	if err := removeScripts(context.Background(), path, output); err != nil {
		t.Fatal(err)
	}
	// Without compression, so its text can be searched.
	plain, err := exec.Command("qpdf", "--qdf", "--object-streams=disable", output, "-").Output()
	if err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{"bad-", "JavaScript", "Launch", "OpenAction"} {
		if bytes.Contains(plain, []byte(bad)) {
			t.Errorf("the result has %s", bad)
		}
	}
	for _, good := range []string{"good-link", "(Hello)", "/AA ", "Helvetica"} {
		if !bytes.Contains(plain, []byte(good)) {
			t.Errorf("the result has no %s", good)
		}
	}
}

func TestProgramPrintsTooMuch(t *testing.T) {
	needPrograms(t, "head")
	if _, err := runProgram(context.Background(), "head", "-c", "70000000", "/dev/zero"); !errors.Is(err, errMuchOutput) {
		t.Errorf("err = %v, want %v", err, errMuchOutput)
	}
	output, err := runProgram(context.Background(), "head", "-c", "1000000", "/dev/zero")
	if err != nil || len(output) != 1_000_000 {
		t.Errorf("%d bytes, %v", len(output), err)
	}
}

func TestOfficeSettings(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "profile")
	if err := makeProfile(dir); err != nil {
		t.Fatal(err)
	}
	text, err := os.ReadFile(filepath.Join(dir, "user", "registrymodifications.xcu"))
	if err != nil || !strings.Contains(string(text), "DisableMacrosExecution") {
		t.Errorf("settings = %q, %v", text, err)
	}
}
