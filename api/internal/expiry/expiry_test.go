package expiry

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage/storagetest"
)

func TestSweep(t *testing.T) {
	ctx, now := context.Background(), time.Now()
	files := storagetest.New()
	defer files.Close()
	kept := map[string]bool{"other/file": true}
	put := func(key string) {
		if err := files.Put(ctx, key, strings.NewReader("x"), 1, ""); err != nil {
			t.Fatal(err)
		}
	}
	put("other/file")
	for age, keep := range map[time.Duration]bool{0: true, 59 * time.Minute: true, time.Hour: false, 48 * time.Hour: false} {
		job, _ := jobs.New("test", now.Add(-age), time.Hour)
		put(job.InputKey(0))
		put(job.OutputKey())
		if keep {
			kept[job.InputKey(0)], kept[job.OutputKey()] = true, true
		}
	}
	if deleted, err := Sweep(ctx, files, now.Add(time.Second), time.Hour); deleted != 4 || err != nil {
		t.Errorf("Sweep = %d, %v, want 4", deleted, err)
	}
	left, _ := files.List(ctx, "")
	for _, key := range left {
		if !kept[key] {
			t.Errorf("%s is still there", key)
		}
	}
	if len(left) != len(kept) {
		t.Errorf("%d files are left, want %d", len(left), len(kept))
	}
}
