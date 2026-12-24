package tools

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"testing"

	"github.com/pdfcpu/pdfcpu/pkg/api"
	"github.com/pdfcpu/pdfcpu/pkg/pdfcpu/model"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

func TestMergePDF(t *testing.T) {
	dir := t.TempDir()
	one, three := writePDF(t, dir, 1), writePDF(t, dir, 3)
	long := writePDF(t, dir, 6)
	needsPassword := encrypt(t, one, "open", "owner")
	blocksEditing := encrypt(t, one, "", "owner")
	damaged := filepath.Join(dir, "damaged.pdf")
	if err := os.WriteFile(damaged, []byte("%PDF-1.7\nnothing here"), 0o600); err != nil {
		t.Fatal(err)
	}

	tests := []struct {
		name   string
		inputs []string
		pages  int
		want   jobs.Failure
	}{
		{"merges", []string{one, three}, 4, jobs.Failure{}},
		{"same file twice", []string{three, three}, 6, jobs.Failure{}},
		{"damaged", []string{one, damaged}, 0, jobs.Failure{Code: jobs.CodeDamaged, File: 2}},
		{"password", []string{needsPassword, one}, 0, jobs.Failure{Code: jobs.CodeLocked, File: 1}},
		{"password for editing", []string{one, blocksEditing}, 0, jobs.Failure{Code: jobs.CodeLocked, File: 2}},
		{"too many pages", []string{one, one, long}, 0, jobs.Failure{Code: jobs.CodePages, File: 3}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			output := filepath.Join(t.TempDir(), "out")
			last := 0
			err := MergePDF.Run(context.Background(), Task{
				Inputs: tt.inputs, Output: output, Limits: config.Limits{MaxPages: 5},
				Progress: func(percent int) {
					if percent < last {
						t.Errorf("progress went from %d to %d", last, percent)
					}
					last = percent
				},
			})
			if tt.want.Code != "" {
				var failure jobs.Failure
				if !errors.As(err, &failure) || failure != tt.want {
					t.Fatalf("err = %v, want %+v", err, tt.want)
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			if pages, err := api.PageCountFile(context.Background(), output); err != nil || pages != tt.pages || last != 100 {
				t.Errorf("pages = %d, %v, want %d; progress = %d", pages, err, tt.pages, last)
			}
		})
	}
}

func TestIsPDF(t *testing.T) {
	junk := string(make([]byte, 100))
	for start, want := range map[string]bool{"%PDF-1.4": true, junk + "%PDF-1.4": true, "": false, "GIF89a": false} {
		if got := isPDF([]byte(start)); got != want {
			t.Errorf("isPDF(%q) = %v", start, got)
		}
	}
}

func encrypt(t *testing.T, path, user, owner string) string {
	t.Helper()
	conf := model.NewAESConfiguration(user, owner, 256)
	output := path + "." + user + owner
	if err := api.EncryptFile(context.Background(), path, output, conf); err != nil {
		t.Fatal(err)
	}
	return output
}

// writePDF makes a small PDF by hand.
func writePDF(t *testing.T, dir string, pages int) string {
	t.Helper()
	objects := []string{"<</Type/Catalog/Pages 2 0 R>>", ""}
	kids := ""
	for i := range pages {
		objects = append(objects, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Resources<<>>>>")
		kids += strconv.Itoa(i+3) + " 0 R "
	}
	objects[1] = "<</Type/Pages/Count " + strconv.Itoa(pages) + "/Kids[" + kids + "]>>"

	text := "%PDF-1.7\n"
	table := "0000000000 65535 f \n"
	for i, object := range objects {
		offset := "000000000" + strconv.Itoa(len(text))
		table += offset[len(offset)-10:] + " 00000 n \n"
		text += strconv.Itoa(i+1) + " 0 obj\n" + object + "\nendobj\n"
	}
	size := strconv.Itoa(len(objects) + 1)
	text += "xref\n0 " + size + "\n" + table + "trailer\n<</Size " + size + "/Root 1 0 R>>\nstartxref\n" +
		strconv.Itoa(len(text)) + "\n%%EOF\n"
	path := filepath.Join(dir, strconv.Itoa(pages)+".pdf")
	if err := os.WriteFile(path, []byte(text), 0o600); err != nil {
		t.Fatal(err)
	}
	return path
}
