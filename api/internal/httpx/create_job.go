package httpx

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"os"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

const (
	maxFieldBytes = 16 << 10
	// Room for the fields and the headers of the parts, on top of the files.
	formOverhead = 1 << 20
)

func badRequest(code, detail string) problem {
	return newProblem(http.StatusBadRequest, code, detail)
}

func tooLarge(code, detail string) problem {
	return newProblem(http.StatusRequestEntityTooLarge, code, detail)
}

// handleCreateJob takes a form with the fields `tool`, `options` (JSON, may be left out) and
// `files`, in this order. That way a wrong tool is refused before its files are read.
func (s *Server) handleCreateJob(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	// Slow phones need much longer than the rest of the API allows.
	_ = http.NewResponseController(w).SetReadDeadline(time.Now().Add(s.UploadTimeout))
	r.Body = http.MaxBytesReader(w, r.Body, int64(s.Limits.MaxFiles)*s.Limits.MaxFileBytes()+formOverhead)

	job, token := jobs.New("", s.Now(), s.FileTTL)
	err := s.readForm(r, &job)
	if err == nil {
		err = s.Jobs.Create(ctx, job)
	}
	if err == nil {
		slog.Info("job created", "job", job.ID, "tool", job.Tool, "files", job.Files)
		writeJSON(w, http.StatusAccepted, "application/json", newJobResponse(job, token))
		return
	}

	// The visitor may be gone, but the files must still go.
	cleanCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer cancel()
	if err := storage.DeletePrefix(cleanCtx, s.Storage, job.Prefix()); err != nil {
		slog.Error("delete stopped upload", "job", job.ID, "error", err)
	}
	var refused problem
	if errors.As(err, &refused) {
		if refused == problemBusy {
			w.Header().Set("Retry-After", "60")
		}
		writeProblem(w, refused)
		return
	}
	serverError(w, r, "create job", err)
}

// checkQueue refuses a job that would wait too long, before its files are read.
func (s *Server) checkQueue(ctx context.Context, tool tools.Tool) error {
	most := s.MaxQueue
	if tool.MaxQueue > 0 {
		most = min(most, tool.MaxQueue)
	}
	waiting, err := s.Jobs.QueueLength(ctx, tool.Engine)
	if err != nil {
		return err
	}
	if waiting >= most {
		slog.Warn("queue is full", "queue", tool.Engine, "waiting", waiting)
		return problemBusy
	}
	return nil
}

// readForm checks the form and stores its files. It returns a problem when the request is
// wrong, and another error when we are.
func (s *Server) readForm(r *http.Request, job *jobs.Job) error {
	form, err := r.MultipartReader()
	if err != nil {
		return badRequest("invalid_form", "Send the files as multipart/form-data.")
	}
	var tool tools.Tool
	for {
		part, err := form.NextPart()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return readProblem(err)
		}
		switch name := part.FormName(); {
		case name == "tool" && job.Tool == "":
			value, err := readField(part)
			if err != nil {
				return err
			}
			found := false
			if tool, found = s.Tools[string(value)]; !found {
				return badRequest("unknown_tool", "This tool doesn't exist.")
			}
			if err := s.checkQueue(r.Context(), tool); err != nil {
				return err
			}
			job.Tool, job.Queue = tool.Slug, tool.Engine
		case name == "options" && job.Tool != "" && job.Options == nil && job.Files == 0:
			if job.Options, err = readField(part); err != nil {
				return err
			}
			if err := checkOptions(tool, job.Options); err != nil {
				return err
			}
		case name == "files" && job.Tool != "":
			if err := s.storeFile(r.Context(), part, tool, job); err != nil {
				return err
			}
		default:
			return badRequest("invalid_form", "Send `tool` first, then `options`, then `files`.")
		}
	}
	if job.Tool == "" {
		return badRequest("unknown_tool", "Send the name of a tool.")
	}
	if job.Files < tool.MinFiles {
		return badRequest("too_few_files", fmt.Sprintf("Add %s or more.", countFiles(tool.MinFiles)))
	}
	if job.Options == nil {
		job.Options = json.RawMessage("{}")
		return checkOptions(tool, job.Options)
	}
	return nil
}

func checkOptions(tool tools.Tool, options json.RawMessage) error {
	if err := tool.CheckOptions(options); err != nil {
		return badRequest("invalid_options", "The options are wrong: "+err.Error())
	}
	return nil
}

func countFiles(count int) string {
	if count == 1 {
		return "1 file"
	}
	return fmt.Sprintf("%d files", count)
}

func readField(part *multipart.Part) ([]byte, error) {
	value, err := io.ReadAll(io.LimitReader(part, maxFieldBytes+1))
	if err != nil {
		return nil, readProblem(err)
	}
	if len(value) > maxFieldBytes {
		return nil, tooLarge("field_too_large", "A form field is too large.")
	}
	return value, nil
}

// storeFile checks one file and moves it to the storage. The storage needs the size first,
// so the file goes through the local disk. Its name is never read.
func (s *Server) storeFile(ctx context.Context, part *multipart.Part, tool tools.Tool, job *jobs.Job) error {
	number := job.Files + 1
	most := s.Limits.MaxFiles
	if tool.MaxFiles > 0 {
		most = min(most, tool.MaxFiles)
	}
	if number > most {
		return tooLarge("too_many_files", fmt.Sprintf("Add %s or fewer.", countFiles(most)))
	}

	file, err := os.CreateTemp("", "papertuck-upload-")
	if err != nil {
		return err
	}
	defer file.Close()
	// The disk space is freed when the file closes, even after a crash.
	if err := os.Remove(file.Name()); err != nil {
		return err
	}
	// Reads one byte more than allowed, to see if there is more.
	size, err := io.Copy(file, uploadReader{io.LimitReader(part, s.Limits.MaxFileBytes()+1)})
	if err != nil {
		return err
	}
	if size > s.Limits.MaxFileBytes() {
		return tooLarge("file_too_large",
			fmt.Sprintf("File %d is larger than %d MB.", number, s.Limits.MaxFileMB))
	}
	start := make([]byte, min(size, tools.SniffSize))
	if _, err := file.ReadAt(start, 0); err != nil && !errors.Is(err, io.EOF) {
		return err
	}
	if !tool.Accepts(start) {
		return newProblem(http.StatusUnsupportedMediaType, "wrong_file_type",
			fmt.Sprintf("File %d isn't a %s file.", number, tool.AcceptsLabel))
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return err
	}
	if err := s.Storage.Put(ctx, job.InputKey(job.Files), file, size, "application/octet-stream"); err != nil {
		return err
	}
	job.Files = number
	return nil
}

// uploadReader marks errors of the upload, so they aren't taken for errors of our disk.
type uploadReader struct{ io.Reader }

func (u uploadReader) Read(p []byte) (int, error) {
	n, err := u.Reader.Read(p)
	if err != nil && err != io.EOF {
		err = readProblem(err)
	}
	return n, err
}

func readProblem(err error) problem {
	var tooMuch *http.MaxBytesError
	if errors.As(err, &tooMuch) {
		return tooLarge("upload_too_large", "These files are too large together.")
	}
	return badRequest("upload_stopped", "The upload stopped before the end. Try again.")
}
