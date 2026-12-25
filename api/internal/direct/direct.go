// Package direct runs a tool while the visitor waits, over one WebSocket: the files come in, the
// result goes back, and both are deleted. It needs no queue and no storage. A WebSocket, because
// hosts such as Vercel limit the size of a normal upload.
package direct

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/netip"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/worker"
)

// WorkDirPrefix starts the name of each job's directory.
const WorkDirPrefix = "papertuck-direct-"

const (
	// maxMessage is the largest piece of a file. web/lib/direct-job.ts sends smaller ones.
	maxMessage = 1 << 20
	pieceBytes = 256 << 10
	// Longer without a piece of the file, and the visitor is gone.
	maxSilence = 30 * time.Second
)

// Server answers visitors. Set every field.
type Server struct {
	Tools   tools.Set
	Limits  config.Limits
	WorkDir string
	// JobTimeout is for the tool itself.
	JobTimeout time.Duration
	// ConnectionTimeout is for everything. The host ends a connection after some time, and
	// ending it ourselves lets us say so.
	ConnectionTimeout time.Duration
	// Rate is how many jobs one address may start.
	Rate config.Rate
	// MaxWaiting is how many visitors may be connected at a time. One job runs at a time.
	MaxWaiting int
	// Origins are other websites that may connect, as host names. Our own always may.
	Origins []string
	// RunTool is worker.RunAlone, or a stand-in for a test.
	RunTool func(ctx context.Context, dir, tool string, options json.RawMessage, files int, limits config.Limits, progress func(int)) error

	started sync.Once
	waiting chan struct{}
	running chan struct{}
	mu      sync.Mutex
	visits  map[string][]time.Time
}

// request is the first message. The files follow it, one after the other.
type request struct {
	Tool    string          `json:"tool"`
	Options json.RawMessage `json:"options"`
	// Files has the size of each file, in bytes.
	Files []int64 `json:"files"`
}

// answer is every message of ours, except the pieces of the result.
type answer struct {
	// Status is "ready" for the files, "queued", "running", "done" or "failed".
	Status   string `json:"status"`
	Progress int    `json:"progress,omitempty"`
	// Bytes is the size of the result that follows "done".
	Bytes int64 `json:"bytes,omitempty"`
	// Detail explains to the visitor why it failed.
	Detail string `json:"detail,omitempty"`
}

// refusal is an error whose text is for the visitor.
type refusal string

func (r refusal) Error() string { return string(r) }

const (
	refusedBusy  = refusal("Many people are using this tool right now. Please wait a few minutes, then try again.")
	refusedRate  = refusal("Too many files came from your network in a short time. Please wait a few minutes, then try again.")
	refusedOther = refusal("Something went wrong on our side. Try again in a few minutes.")
	refusedSlow  = refusal("This took too long, so it was stopped. Try again with smaller files.")
)

// Handler answers /healthz and /run, under any path before them.
func (s *Server) Handler() http.Handler {
	s.started.Do(func() {
		s.waiting = make(chan struct{}, s.MaxWaiting)
		s.running = make(chan struct{}, 1)
		s.visits = map[string][]time.Time{}
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		switch {
		case r.Method != http.MethodGet:
			w.WriteHeader(http.StatusMethodNotAllowed)
		case strings.HasSuffix(r.URL.Path, "/healthz"):
			_, _ = io.WriteString(w, "ok\n")
		case strings.HasSuffix(r.URL.Path, "/run"):
			s.connect(w, r)
		default:
			http.NotFound(w, r)
		}
	})
}

func (s *Server) connect(w http.ResponseWriter, r *http.Request) {
	// This refuses other websites. It has already answered when it returns an error.
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: s.Origins})
	if err != nil {
		return
	}
	defer conn.CloseNow()
	conn.SetReadLimit(maxMessage)
	ctx, cancel := context.WithTimeoutCause(r.Context(), s.ConnectionTimeout, refusedSlow)
	defer cancel()

	start := time.Now()
	tool, err := s.serve(ctx, conn, visitorOf(r))
	log := slog.With("tool", tool, "seconds", time.Since(start).Seconds())
	if err == nil {
		log.Info("job done")
		_ = conn.Close(websocket.StatusNormalClosure, "")
		return
	}
	var failure jobs.Failure
	var refused refusal
	switch {
	case errors.Is(err, context.Canceled) || websocket.CloseStatus(err) != -1 || errors.Is(err, io.EOF):
		log.Info("visitor left")
		return
	case errors.As(err, &failure):
		log.Info("job failed", "code", failure.Code)
		if failure.Code != jobs.CodeInternal {
			refused = refusal(failure.Message(1))
		} else {
			refused = refusedOther
		}
	case errors.As(context.Cause(ctx), &refused), errors.As(err, &refused):
		log.Info("job refused")
	default:
		log.Error("job stopped", "error", err)
		refused = refusedOther
	}
	// ctx may have ended.
	endCtx, cancelEnd := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancelEnd()
	if wsjson.Write(endCtx, conn, answer{Status: "failed", Detail: string(refused)}) == nil {
		_ = conn.Close(websocket.StatusNormalClosure, "")
	}
}

// serve does one job. It returns the tool only if it's one of ours, so it can be logged.
func (s *Server) serve(ctx context.Context, conn *websocket.Conn, visitor string) (string, error) {
	select {
	case s.waiting <- struct{}{}:
		defer func() { <-s.waiting }()
	default:
		return "", refusedBusy
	}
	var asked request
	readCtx, cancel := context.WithTimeout(ctx, maxSilence)
	defer cancel()
	if err := wsjson.Read(readCtx, conn, &asked); err != nil {
		return "", err
	}
	tool, found := s.Tools[asked.Tool]
	if !found {
		return "", refusal("This tool doesn't exist.")
	}
	if len(asked.Options) == 0 {
		asked.Options = json.RawMessage("{}")
	}
	total, err := s.check(tool, asked)
	if err != nil {
		return tool.Slug, err
	}
	if !s.allow(visitor, time.Now()) {
		return tool.Slug, refusedRate
	}

	dir, err := os.MkdirTemp(s.WorkDir, WorkDirPrefix)
	if err != nil {
		return tool.Slug, err
	}
	defer os.RemoveAll(dir)
	if err := wsjson.Write(ctx, conn, answer{Status: "ready"}); err != nil {
		return tool.Slug, err
	}
	for i, size := range asked.Files {
		if err := receive(ctx, conn, filepath.Join(dir, worker.InputFile(i)), size, tool, i+1); err != nil {
			return tool.Slug, err
		}
	}
	if err := s.run(ctx, conn, dir, tool, asked); err != nil {
		return tool.Slug, err
	}
	return tool.Slug, sendResult(ctx, conn, dir, total)
}

// check applies the limits before the files are sent.
func (s *Server) check(tool tools.Tool, asked request) (total int64, err error) {
	if err := tool.CheckOptions(asked.Options); err != nil {
		return 0, refusal("The options are wrong: " + err.Error())
	}
	most := s.Limits.MaxFiles
	if tool.MaxFiles > 0 {
		most = min(most, tool.MaxFiles)
	}
	if len(asked.Files) < tool.MinFiles || len(asked.Files) > most {
		return 0, refusal("This tool doesn't take that many files.")
	}
	for i, size := range asked.Files {
		if size < 1 {
			return 0, refusal(fmt.Sprintf("File %d is empty. Choose another file.", i+1))
		}
		if size > s.Limits.MaxFileBytes() {
			return 0, refusal(fmt.Sprintf("File %d is larger than %d MB. Make it smaller or split it, then try again.",
				i+1, s.Limits.MaxFileMB))
		}
		total += size
	}
	return total, nil
}

// receive saves one file, which comes in pieces.
func receive(ctx context.Context, conn *websocket.Conn, path string, size int64, tool tools.Tool, number int) error {
	file, err := os.OpenFile(path, os.O_RDWR|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return err
	}
	defer file.Close()
	for left := size; left > 0; {
		readCtx, cancel := context.WithTimeout(ctx, maxSilence)
		kind, piece, err := conn.Read(readCtx)
		cancel()
		if err != nil {
			return err
		}
		if left -= int64(len(piece)); kind != websocket.MessageBinary || left < 0 || len(piece) == 0 {
			return refusal("These files are larger than they were at first. Add them again, then try again.")
		}
		if _, err := file.Write(piece); err != nil {
			return err
		}
	}
	start := make([]byte, min(size, tools.SniffSize))
	if _, err := file.ReadAt(start, 0); err != nil {
		return err
	}
	if !tool.Accepts(start) {
		return refusal(fmt.Sprintf("File %d isn't a %s file.", number, tool.AcceptsLabel))
	}
	return nil
}

// run waits for its turn and runs the tool. It tells the visitor what happens, and stops when the
// visitor leaves.
func (s *Server) run(ctx context.Context, conn *websocket.Conn, dir string, tool tools.Tool, asked request) error {
	// The visitor sends nothing more. This also notices when the connection ends.
	ctx = conn.CloseRead(ctx)
	select {
	case s.running <- struct{}{}:
	default:
		if err := wsjson.Write(ctx, conn, answer{Status: "queued"}); err != nil {
			return err
		}
		select {
		case s.running <- struct{}{}:
		case <-ctx.Done():
			return context.Cause(ctx)
		}
	}
	defer func() { <-s.running }()
	if err := wsjson.Write(ctx, conn, answer{Status: "running"}); err != nil {
		return err
	}
	toolCtx, cancel := context.WithTimeoutCause(ctx, s.JobTimeout, jobs.Failure{Code: jobs.CodeTimeout})
	defer cancel()
	last := 0
	return s.RunTool(toolCtx, dir, tool.Slug, asked.Options, len(asked.Files), s.Limits, func(percent int) {
		if percent > last {
			last = percent
			_ = wsjson.Write(ctx, conn, answer{Status: "running", Progress: percent})
		}
	})
}

func sendResult(ctx context.Context, conn *websocket.Conn, dir string, inputBytes int64) error {
	file, size, err := worker.OpenResult(dir, inputBytes)
	if err != nil {
		return err
	}
	defer file.Close()
	if err := wsjson.Write(ctx, conn, answer{Status: "done", Bytes: size}); err != nil {
		return err
	}
	piece := make([]byte, pieceBytes)
	for {
		read, err := file.Read(piece)
		if errors.Is(err, io.EOF) {
			return nil
		}
		if err != nil {
			return err
		}
		if err := conn.Write(ctx, websocket.MessageBinary, piece[:read]); err != nil {
			return err
		}
	}
}

// allow counts the jobs of one address. It's kept in memory only, so each copy of this program
// counts for itself.
func (s *Server) allow(visitor string, now time.Time) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	for name, times := range s.visits {
		for len(times) > 0 && now.Sub(times[0]) >= s.Rate.Window {
			times = times[1:]
		}
		if s.visits[name] = times; len(times) == 0 {
			delete(s.visits, name)
		}
	}
	if len(s.visits[visitor]) >= s.Rate.Count {
		return false
	}
	s.visits[visitor] = append(s.visits[visitor], now)
	return true
}

// visitorOf is the address that our host saw. Vercel writes X-Forwarded-For itself, so nobody can
// send another one. Elsewhere, put this behind a proxy that does the same.
func visitorOf(r *http.Request) string {
	first, _, _ := strings.Cut(r.Header.Get("X-Forwarded-For"), ",")
	addr, err := netip.ParseAddr(strings.TrimSpace(first))
	if err != nil {
		return "unknown"
	}
	if addr.Unmap().Is4() {
		return addr.Unmap().String()
	}
	// One connection usually has all addresses of a /64.
	prefix, _ := addr.WithZone("").Prefix(64)
	return prefix.String()
}
