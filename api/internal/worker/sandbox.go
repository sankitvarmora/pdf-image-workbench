package worker

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

// LibreOffice and Tesseract open files from strangers, so they run in a container of their
// own that has no network. It shares only the work directory with its worker, and they talk
// over a socket in there. The sandbox runs one job at a time, so a bad file can never see
// the files of someone else.

type sandboxRequest struct {
	// Dir is the name of the job's directory in the work directory.
	Dir string `json:"dir"`
	toolRequest
}

// stopTime is how long the sandbox gets to end a job that was stopped.
const stopTime = 10 * time.Second

// runTool runs the job in the sandbox if there is one, or in a process of our own.
func (w *Worker) runTool(ctx context.Context, dir string, job jobs.Job, progress func(int)) error {
	request := toolRequest{job.Tool, job.Options, job.Files, w.Limits}
	if w.Sandbox == "" {
		return runChild(ctx, dir, request, progress)
	}
	conn, err := net.DialUnix("unix", nil, &net.UnixAddr{Name: w.Sandbox, Net: "unix"})
	if err != nil {
		return err
	}
	defer conn.Close()
	// Tells the sandbox to stop, then waits until it has, so the directory can be deleted.
	stop := context.AfterFunc(ctx, func() {
		_ = conn.CloseWrite()
		_ = conn.SetReadDeadline(time.Now().Add(stopTime))
	})
	defer stop()
	if err := json.NewEncoder(conn).Encode(sandboxRequest{filepath.Base(dir), request}); err != nil {
		return err
	}
	last := readMessages(conn, progress)
	switch {
	case ctx.Err() != nil:
		return context.Cause(ctx)
	case last.Failure != nil:
		return *last.Failure
	case !last.Done:
		return errors.New("the sandbox stopped")
	}
	return nil
}

// Sandbox runs tools for one worker. Its program must handle RunToolArg.
type Sandbox struct {
	WorkDir string
	// KillAll ends every process that is left after a job. Only for a container that has no
	// other programs: it kills everything this user runs.
	KillAll bool
}

// Serve answers one worker at a time until the listener closes.
func (s Sandbox) Serve(listener net.Listener) error {
	for {
		conn, err := listener.Accept()
		if err != nil {
			return err
		}
		s.handle(conn)
		if s.KillAll {
			// The process that calls this is spared.
			_ = syscall.Kill(-1, syscall.SIGKILL)
		}
		_ = conn.Close()
	}
}

func (s Sandbox) handle(conn net.Conn) {
	decoder := json.NewDecoder(conn)
	var request sandboxRequest
	_ = conn.SetReadDeadline(time.Now().Add(stopTime))
	if err := decoder.Decode(&request); err != nil || !strings.HasPrefix(request.Dir, workDirPrefix) {
		slog.Warn("sandbox got a wrong request")
		return
	}
	_ = conn.SetReadDeadline(time.Time{})

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go func() {
		// The worker says nothing more, so this ends when it hangs up.
		_, _ = io.Copy(io.Discard, conn)
		cancel()
	}()

	messages := json.NewEncoder(conn)
	dir := filepath.Join(s.WorkDir, filepath.Base(request.Dir))
	err := runChild(ctx, dir, request.toolRequest, func(percent int) {
		_ = messages.Encode(toolMessage{Progress: percent})
	})
	var failure jobs.Failure
	switch {
	case err == nil:
		_ = messages.Encode(toolMessage{Done: true})
	case errors.As(err, &failure):
		_ = messages.Encode(toolMessage{Failure: &failure})
	case ctx.Err() == nil:
		// No answer, so the worker tries again later.
		slog.Error("start tool", "error", err)
	}
}
