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
	"net/netip"
	"os"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/botcheck"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

const (
	maxRequestBytes = 32 << 10
	// Room for the headers of the parts, on top of the files.
	formOverhead = 64 << 10
	// The upload must start this soon after the job is reserved.
	timeToStart = time.Minute
	// In bytes a second. About what a phone gets on a bad 2G connection.
	slowestUpload = 16 << 10
)

func badRequest(code, detail string) problem {
	return newProblem(http.StatusBadRequest, code, detail)
}

func tooLarge(code, detail string) problem {
	return newProblem(http.StatusRequestEntityTooLarge, code, detail)
}

type createJobRequest struct {
	Tool    string          `json:"tool"`
	Options json.RawMessage `json:"options"`
	// Files has the size of each file, in bytes.
	Files []int64 `json:"files"`
	// BotToken comes from the bot check on the page.
	BotToken string `json:"botToken"`
}

// handleCreateJob reserves a job. It applies every limit before the files are sent, so nobody
// uploads 100 MB to hear that it was too much.
func (s *Server) handleCreateJob(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	var request createJobRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxRequestBytes))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		writeProblem(w, badRequest("invalid_request", "Send the tool and the size of each file as JSON."))
		return
	}
	job, token := jobs.New(request.Tool, s.Now(), s.FileTTL)
	if err := s.reserve(ctx, &job, request, s.clientIP(r)); err != nil {
		s.refuse(w, r, "reserve job", err)
		return
	}
	writeJSON(w, http.StatusCreated, "application/json", newJobResponse(job, token))
}

func (s *Server) reserve(ctx context.Context, job *jobs.Job, request createJobRequest, visitor netip.Addr) error {
	tool, found := s.Tools[request.Tool]
	if !found {
		return badRequest("unknown_tool", "This tool doesn't exist.")
	}
	job.Queue, job.Options = tool.Engine, request.Options
	if len(job.Options) == 0 {
		job.Options = json.RawMessage("{}")
	}
	if err := checkOptions(tool, job.Options); err != nil {
		return err
	}
	if err := s.checkSizes(tool, request.Files); err != nil {
		return err
	}
	job.Files = len(request.Files)
	for _, size := range request.Files {
		job.Bytes += size
	}
	if err := s.checkQueue(ctx, tool); err != nil {
		return err
	}
	// After the checks above, because a token works only once.
	if err := s.Bots.Check(ctx, request.BotToken); errors.Is(err, botcheck.ErrFailed) {
		return problemBot
	} else if err != nil {
		return err
	}
	full, err := s.Jobs.Reserve(ctx, *job,
		jobs.Share{Key: rateKey(visitor), Most: s.MaxRunning},
		jobs.Share{Key: rangeKey(visitor), Most: s.MaxRunningRange}, timeToStart)
	if err == nil && full != nil {
		return newProblem(http.StatusTooManyRequests, "too_many_jobs", fmt.Sprintf(
			"We're still working on %s from your network. Please wait a few minutes for one to finish, then try again.",
			countJobs(full.Most)))
	}
	return err
}

func (s *Server) checkSizes(tool tools.Tool, sizes []int64) error {
	most := s.Limits.MaxFiles
	if tool.MaxFiles > 0 {
		most = min(most, tool.MaxFiles)
	}
	if len(sizes) > most {
		return tooLarge("too_many_files", fmt.Sprintf("Add %s or fewer.", countFiles(most)))
	}
	if len(sizes) < tool.MinFiles {
		return badRequest("too_few_files", fmt.Sprintf("Add %s or more.", countFiles(tool.MinFiles)))
	}
	for i, size := range sizes {
		if size < 1 {
			return badRequest("empty_file", fmt.Sprintf("File %d is empty. Choose another file.", i+1))
		}
		if size > s.Limits.MaxFileBytes() {
			return s.fileTooLarge(i + 1)
		}
	}
	return nil
}

func (s *Server) fileTooLarge(number int) problem {
	return tooLarge("file_too_large", fmt.Sprintf(
		"File %d is larger than %d MB. Make it smaller or split it, then try again.", number, s.Limits.MaxFileMB))
}

// handleUpload takes the files of a reserved job, as a form with a `files` field for each.
func (s *Server) handleUpload(w http.ResponseWriter, r *http.Request) {
	job, ok := s.findJob(w, r)
	if !ok {
		return
	}
	if job.Status != jobs.Reserved {
		writeProblem(w, problemUploaded)
		return
	}
	ctx, most := r.Context(), job.Bytes+formOverhead
	// Again, because any number of jobs can be reserved while the queue has room for one more.
	if err := s.checkQueue(ctx, s.Tools[job.Tool]); err != nil {
		s.refuse(w, r, "check queue", err)
		return
	}
	limit := s.uploadTime(job.Bytes)
	// The extra minute is for saving the last file.
	err := s.Jobs.StartUpload(ctx, job, limit+time.Minute)
	if errors.Is(err, jobs.ErrNotFound) {
		// Another request came first. The job is its own now.
		writeProblem(w, problemUploaded)
		return
	}
	if err == nil && r.ContentLength > most {
		err = readProblem(&http.MaxBytesError{Limit: most})
	}
	if err == nil {
		control := http.NewResponseController(w)
		_ = control.SetReadDeadline(time.Now().Add(limit))
		_ = control.SetWriteDeadline(time.Now().Add(limit + time.Minute))
		r.Body = http.MaxBytesReader(w, r.Body, most)
		err = s.readFiles(r, job)
	}
	if err == nil {
		err = s.Jobs.Enqueue(ctx, job)
	}
	if err == nil {
		job.Status = jobs.Queued
		slog.Info("job created", "job", job.ID, "tool", job.Tool, "files", job.Files)
		writeJSON(w, http.StatusAccepted, "application/json", newJobResponse(job, ""))
		return
	}

	// The visitor may be gone, but the files must still go.
	cleanCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer cancel()
	if err := errors.Join(s.Jobs.Delete(cleanCtx, job),
		storage.DeletePrefix(cleanCtx, s.Storage, job.Prefix())); err != nil {
		slog.Error("delete stopped upload", "job", job.ID, "error", err)
	}
	if errors.Is(err, jobs.ErrNotFound) {
		err = problemNotFound
	}
	s.refuse(w, r, "upload", err)
}

// uploadTime is long enough for a slow phone, but not for someone who sends a small file as
// slowly as possible to keep others out.
func (s *Server) uploadTime(size int64) time.Duration {
	return min(s.UploadTimeout, time.Minute+time.Duration(size/slowestUpload)*time.Second)
}

// refuse answers with the problem in the error, or says that it was our fault.
func (s *Server) refuse(w http.ResponseWriter, r *http.Request, action string, err error) {
	var refused problem
	if !errors.As(err, &refused) {
		serverError(w, r, action, err)
		return
	}
	if refused == problemBusy || refused.Status == http.StatusTooManyRequests {
		w.Header().Set("Retry-After", "60")
	}
	writeProblem(w, refused)
}

// checkQueue refuses a job that would wait too long.
func (s *Server) checkQueue(ctx context.Context, tool tools.Tool) error {
	engines, err := s.queueLengths(ctx)
	if err != nil {
		return err
	}
	total := int64(0)
	for _, waiting := range engines {
		total += waiting
	}
	own := engines[tool.Engine]
	if total >= s.MaxQueue || tool.MaxQueue > 0 && own >= tool.MaxQueue {
		slog.Warn("queue is full", "queue", tool.Engine, "waiting", own, "total", total)
		return problemBusy
	}
	return nil
}

// queueLengths counts the waiting jobs, by engine.
func (s *Server) queueLengths(ctx context.Context) (map[string]int64, error) {
	engines := map[string]int64{}
	for _, tool := range s.Tools {
		engines[tool.Engine] = 0
	}
	for engine := range engines {
		waiting, err := s.Jobs.QueueLength(ctx, engine)
		if err != nil {
			return nil, err
		}
		engines[engine] = waiting
	}
	return engines, nil
}

// readFiles checks and stores the files. There must be as many as announced.
func (s *Server) readFiles(r *http.Request, job jobs.Job) error {
	tool, found := s.Tools[job.Tool]
	if !found {
		return errors.New("unknown tool")
	}
	form, err := r.MultipartReader()
	if err != nil {
		return badRequest("invalid_form", "Send the files as multipart/form-data.")
	}
	for number := 1; ; number++ {
		part, err := form.NextPart()
		if errors.Is(err, io.EOF) && number == job.Files+1 {
			return nil
		}
		if err != nil && !errors.Is(err, io.EOF) {
			return readProblem(err)
		}
		if err != nil || number > job.Files || part.FormName() != "files" {
			return badRequest("invalid_form", "Send the same number of files as in the first request.")
		}
		if err := s.storeFile(r.Context(), part, tool, job, number); err != nil {
			return err
		}
	}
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

func countJobs(count int) string {
	if count == 1 {
		return "1 job"
	}
	return fmt.Sprintf("%d jobs", count)
}

// storeFile checks one file and moves it to the storage. The storage needs the size first,
// so the file goes through the local disk. Its name is never read.
func (s *Server) storeFile(ctx context.Context, part *multipart.Part, tool tools.Tool, job jobs.Job, number int) error {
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
		return s.fileTooLarge(number)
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
	return s.Storage.Put(ctx, job.InputKey(number-1), file, size, "application/octet-stream")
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
		return tooLarge("upload_too_large", "These files are larger than they were at first. Add them again, then try again.")
	}
	return badRequest("upload_stopped", "The upload stopped before the end. Try again.")
}
