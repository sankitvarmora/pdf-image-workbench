package alert

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs/jobstest"
)

func addJob(t *testing.T, env *jobstest.Env, tool string) {
	t.Helper()
	job, _ := jobs.New(tool, env.Now(), time.Hour)
	_, err := env.Jobs.Reserve(t.Context(), job, jobs.Share{Key: "a", Most: 100}, jobs.Share{Key: "b", Most: 100}, time.Minute)
	if err := errors.Join(err, env.Jobs.StartUpload(t.Context(), job, time.Minute), env.Jobs.Enqueue(t.Context(), job)); err != nil {
		t.Fatal(err)
	}
}

func TestCheck(t *testing.T) {
	env := jobstest.New(t)
	var sent []string
	var broken error
	watcher := Watcher{Jobs: env.Jobs, JobsPerDay: 3, AISpendINR: 5, Send: func(_ context.Context, text string) error {
		if broken == nil {
			sent = append(sent, text)
		}
		return broken
	}}
	check := func(want int, when string) {
		t.Helper()
		if err := watcher.Check(t.Context()); !errors.Is(err, broken) {
			t.Fatalf("%s: %v", when, err)
		}
		if len(sent) != want {
			t.Fatalf("%s: %d messages, want %d: %q", when, len(sent), want, sent)
		}
	}

	addJob(t, env, "word-to-pdf")
	addJob(t, env, "ocr-pdf")
	check(0, "below the limit")
	addJob(t, env, "ocr-pdf")
	broken = errors.New("no network")
	check(0, "message not sent")
	broken = nil
	check(1, "at the limit")
	if !strings.Contains(sent[0], "3 server jobs") || !strings.Contains(sent[0], "ocr-pdf: 2\nword-to-pdf: 1") {
		t.Errorf("message = %q", sent[0])
	}
	addJob(t, env, "ocr-pdf")
	check(1, "the same day")
	watcher.JobsPerDay = 4
	check(2, "a new limit")

	env.Advance(24 * time.Hour)
	check(2, "the next day")
	for range 4 {
		addJob(t, env, "ocr-pdf")
	}
	check(3, "the limit on the next day")

	if err := env.Jobs.AddAISpend(t.Context(), 499); err != nil {
		t.Fatal(err)
	}
	check(3, "below the AI limit")
	if err := env.Jobs.AddAISpend(t.Context(), 6); err != nil {
		t.Fatal(err)
	}
	check(4, "above the AI limit")
	if !strings.Contains(sent[3], "₹5.05") {
		t.Errorf("message = %q", sent[3])
	}
	check(4, "the same month")
}

func TestTelegram(t *testing.T) {
	var path string
	var body map[string]string
	status := http.StatusOK
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path = r.URL.Path
		data, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(data, &body)
		w.WriteHeader(status)
	}))
	telegram := NewTelegram("12:secret", "42")
	telegram.URL = server.URL

	if err := telegram.Send(t.Context(), "hello"); err != nil {
		t.Fatal(err)
	}
	if path != "/bot12:secret/sendMessage" || body["chat_id"] != "42" || body["text"] != "hello" {
		t.Errorf("sent %s %v", path, body)
	}

	// Errors are logged, so they must not have the token.
	status = http.StatusUnauthorized
	refused := telegram.Send(t.Context(), "hello")
	server.Close()
	unreachable := telegram.Send(t.Context(), "hello")
	telegram = NewTelegram("bad\ntoken-secret", "42")
	invalid := telegram.Send(t.Context(), "hello")
	for _, err := range []error{refused, unreachable, invalid} {
		if err == nil || strings.Contains(err.Error(), "secret") {
			t.Errorf("err = %v, want one without the token", err)
		}
	}
}
