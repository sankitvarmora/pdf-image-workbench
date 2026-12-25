package direct

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/worker"
)

type runTool = func(context.Context, string, string, json.RawMessage, int, config.Limits, func(int)) error

// double writes the file twice.
func double(_ context.Context, dir, _ string, _ json.RawMessage, _ int, _ config.Limits, progress func(int)) error {
	content, err := os.ReadFile(filepath.Join(dir, worker.InputFile(0)))
	if err != nil {
		return err
	}
	progress(50)
	return os.WriteFile(filepath.Join(dir, worker.OutputFile), bytes.Repeat(content, 2), 0o600)
}

func start(t *testing.T, run runTool, change func(*Server)) (address, workDir string) {
	t.Helper()
	server := &Server{
		Tools: tools.Direct(), Limits: config.Limits{MaxFileMB: 2, MaxFiles: 5}, WorkDir: t.TempDir(),
		JobTimeout: 5 * time.Second, ConnectionTimeout: 10 * time.Second,
		Rate: config.Rate{Count: 100, Window: time.Minute}, MaxWaiting: 2, RunTool: run,
	}
	if change != nil {
		change(server)
	}
	web := httptest.NewServer(server.Handler())
	t.Cleanup(web.Close)
	return web.URL + "/convert/run", server.WorkDir
}

func dial(t *testing.T, address string) *websocket.Conn {
	t.Helper()
	conn, _, err := websocket.Dial(t.Context(), address, nil)
	if err != nil {
		t.Fatal(err)
	}
	conn.SetReadLimit(maxMessage)
	t.Cleanup(func() { _ = conn.CloseNow() })
	return conn
}

func read(t *testing.T, conn *websocket.Conn) (got answer) {
	t.Helper()
	if err := wsjson.Read(t.Context(), conn, &got); err != nil {
		t.Fatal(err)
	}
	return got
}

// ask sends a job and returns the last answer, with the result after it.
func ask(t *testing.T, address, tool string, content []byte) (answer, []byte) {
	t.Helper()
	conn := dial(t, address)
	_ = wsjson.Write(t.Context(), conn, map[string]any{"tool": tool, "files": []int{len(content)}})
	last := read(t, conn)
	if last.Status != "ready" {
		return last, nil
	}
	for piece := range chunks(content) {
		if err := conn.Write(t.Context(), websocket.MessageBinary, piece); err != nil {
			t.Fatal(err)
		}
	}
	for last.Status != "done" && last.Status != "failed" {
		last = read(t, conn)
	}
	var result []byte
	for int64(len(result)) < last.Bytes {
		_, piece, err := conn.Read(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		result = append(result, piece...)
	}
	return last, result
}

func chunks(content []byte) func(func([]byte) bool) {
	return func(yield func([]byte) bool) {
		for len(content) > 0 {
			piece := content[:min(len(content), 200_000)]
			content = content[len(piece):]
			if !yield(piece) {
				return
			}
		}
	}
}

func isEmpty(t *testing.T, dir string) bool {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	return len(entries) == 0
}

func TestRun(t *testing.T) {
	address, dir := start(t, double, nil)
	content := append([]byte("PK\x03\x04"), bytes.Repeat([]byte("abc"), 300_000)...)
	last, result := ask(t, address, "word-to-pdf", content)
	if last.Status != "done" || !bytes.Equal(result, bytes.Repeat(content, 2)) {
		t.Fatalf("got %+v and %d bytes", last, len(result))
	}
	for range 100 {
		if isEmpty(t, dir) {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Error("the files are still there")
}

func TestRefusals(t *testing.T) {
	word := []byte("PK\x03\x04 and more")
	fail := func(code string) runTool {
		return func(context.Context, string, string, json.RawMessage, int, config.Limits, func(int)) error {
			return jobs.Failure{Code: code, File: 1}
		}
	}
	tests := []struct {
		name, tool string
		content    []byte
		run        runTool
		change     func(*Server)
		want       string
	}{
		{"unknown tool", "merge", word, double, nil, "doesn't exist"},
		{"too large", "word-to-pdf", make([]byte, 3<<20), double, nil, "larger than 2 MB"},
		{"empty", "word-to-pdf", nil, double, nil, "is empty"},
		{"another kind of file", "word-to-pdf", []byte("%PDF-1.7"), double, nil, "isn't a Word file"},
		{"password", "word-to-pdf", word, fail(jobs.CodeLocked), nil, "has a password"},
		{"crash", "word-to-pdf", word, fail(jobs.CodeInternal), nil, "on our side"},
		{"no result", "word-to-pdf", word, fail(""), nil, "on our side"},
		{"too many jobs", "word-to-pdf", word, double, func(s *Server) { s.Rate.Count = 0 }, "from your network"},
		{"busy", "word-to-pdf", word, double, func(s *Server) { s.MaxWaiting = 0 }, "Many people"},
		{"too slow", "word-to-pdf", word, func(ctx context.Context, _, _ string, _ json.RawMessage, _ int, _ config.Limits, _ func(int)) error {
			<-ctx.Done()
			return context.Cause(ctx)
		}, func(s *Server) { s.JobTimeout = 20 * time.Millisecond }, "took too long"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			address, _ := start(t, tt.run, tt.change)
			last, _ := ask(t, address, tt.tool, tt.content)
			if last.Status != "failed" || !strings.Contains(last.Detail, tt.want) {
				t.Errorf("got %+v, want %q", last, tt.want)
			}
		})
	}
}

// A visitor who leaves must not keep the others waiting.
func TestLeaving(t *testing.T) {
	stopped := make(chan struct{})
	address, _ := start(t, func(ctx context.Context, dir, tool string, options json.RawMessage, files int, limits config.Limits, progress func(int)) error {
		if content, _ := os.ReadFile(filepath.Join(dir, worker.InputFile(0))); !bytes.HasSuffix(content, []byte("slow")) {
			return double(ctx, dir, tool, options, files, limits, progress)
		}
		<-ctx.Done()
		close(stopped)
		return ctx.Err()
	}, nil)
	first := dial(t, address)
	_ = wsjson.Write(t.Context(), first, map[string]any{"tool": "word-to-pdf", "files": []int{8}})
	read(t, first)
	_ = first.Write(t.Context(), websocket.MessageBinary, []byte("PK\x03\x04slow"))
	if got := read(t, first); got.Status != "running" {
		t.Fatalf("got %+v", got)
	}

	second := dial(t, address)
	_ = wsjson.Write(t.Context(), second, map[string]any{"tool": "word-to-pdf", "files": []int{8}})
	read(t, second)
	_ = second.Write(t.Context(), websocket.MessageBinary, []byte("PK\x03\x04fast"))
	if got := read(t, second); got.Status != "queued" {
		t.Fatalf("got %+v", got)
	}
	_ = first.CloseNow()
	<-stopped
	if got := read(t, second); got.Status != "running" {
		t.Fatalf("got %+v", got)
	}
}

func TestOtherWebsites(t *testing.T) {
	address, _ := start(t, double, nil)
	_, response, err := websocket.Dial(t.Context(), address, &websocket.DialOptions{
		HTTPHeader: http.Header{"Origin": {"https://elsewhere.example"}},
	})
	if err == nil || response == nil || response.StatusCode != http.StatusForbidden {
		t.Errorf("another website could connect: %v", err)
	}
}

func TestVisitorOf(t *testing.T) {
	for header, want := range map[string]string{
		"203.0.113.7": "203.0.113.7", "203.0.113.7, 10.0.0.1": "203.0.113.7",
		"2001:db8:1:2:3::4": "2001:db8:1:2::/64", "": "unknown", "x": "unknown",
	} {
		request := httptest.NewRequest(http.MethodGet, "/", nil)
		request.Header.Set("X-Forwarded-For", header)
		if got := visitorOf(request); got != want {
			t.Errorf("visitorOf(%q) = %q, want %q", header, got, want)
		}
	}
}
