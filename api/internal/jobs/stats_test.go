package jobs_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs/jobstest"
)

func enqueue(t *testing.T, env *jobstest.Env, tool string) {
	t.Helper()
	ctx := context.Background()
	job, _ := jobs.New(tool, env.Now(), time.Hour)
	job.Queue = "go"
	if full, err := env.Jobs.Reserve(ctx, job, jobs.Share{Key: "a", Most: 100}, jobs.Share{Key: "b", Most: 100}, time.Minute); full != nil || err != nil {
		t.Fatal(full, err)
	}
	if err := env.Jobs.StartUpload(ctx, job, time.Minute); err != nil {
		t.Fatal(err)
	}
	if err := env.Jobs.Enqueue(ctx, job); err != nil {
		t.Fatal(err)
	}
}

func TestDays(t *testing.T) {
	env := jobstest.New(t)
	ctx := context.Background()

	since, days, err := env.Jobs.Days(ctx)
	if err != nil || !since.IsZero() || len(days) != 1 || days[0].Jobs != 0 {
		t.Fatalf("before the first job: %v %+v %v", since, days, err)
	}

	// The day changes at midnight in India, which is 18:30 UTC.
	now := env.Now()
	midnight := time.Date(now.Year(), now.Month(), now.Day()+2, 18, 30, 0, 0, time.UTC)
	env.Advance(midnight.Sub(now) - time.Minute)
	start := env.Now()
	enqueue(t, env, "ocr-pdf")
	enqueue(t, env, "ocr-pdf")
	enqueue(t, env, "word-to-pdf")
	env.Advance(2 * time.Minute)
	enqueue(t, env, "ocr-pdf")

	since, days, err = env.Jobs.Days(ctx)
	if err != nil || !since.Equal(start) || len(days) != 2 {
		t.Fatalf("since %v, %+v, %v, want 2 days since %v", since, days, err, start)
	}
	if days[0].Jobs != 1 || days[1].Jobs != 3 || days[1].Tools["ocr-pdf"] != 2 {
		t.Errorf("days = %+v", days)
	}
	if want := midnight.In(jobs.India).Format(time.DateOnly); days[0].Date != want {
		t.Errorf("today = %s, want %s", days[0].Date, want)
	}

	// Old days go away, and the list stays short.
	env.Advance(60 * 24 * time.Hour)
	_, days, err = env.Jobs.Days(ctx)
	if err != nil || len(days) != 30 {
		t.Errorf("%d days, %v, want 30", len(days), err)
	}
	for _, day := range days {
		if day.Jobs != 0 {
			t.Errorf("%+v is still counted", day)
		}
	}
}

func TestReservedJobsAreNotCounted(t *testing.T) {
	env := jobstest.New(t)
	job, _ := jobs.New("ocr-pdf", env.Now(), time.Hour)
	if _, err := env.Jobs.Reserve(context.Background(), job, jobs.Share{Key: "a", Most: 1}, jobs.Share{Key: "b", Most: 1}, time.Minute); err != nil {
		t.Fatal(err)
	}
	if _, days, err := env.Jobs.Days(context.Background()); err != nil || days[0].Jobs != 0 {
		t.Errorf("days = %+v, %v", days, err)
	}
}

func TestOnce(t *testing.T) {
	env := jobstest.New(t)
	ctx := context.Background()
	runs, failed := 0, errors.New("failed")
	run := func(result error) error {
		return env.Jobs.Once(ctx, "test", func() error { runs++; return result })
	}
	if err := run(failed); !errors.Is(err, failed) {
		t.Errorf("err = %v", err)
	}
	for range 3 {
		if err := run(nil); err != nil {
			t.Error(err)
		}
		env.Advance(time.Hour)
	}
	if runs != 2 {
		t.Errorf("%d runs, want one that failed and one that worked", runs)
	}
}
