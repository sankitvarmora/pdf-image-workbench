package worker_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/botcheck"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/httpx"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs/jobstest"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/scan"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage/storagetest"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/worker"
)

// The worker starts its own program again to run a tool. Here that is the test program.
func TestMain(m *testing.M) {
	if len(os.Args) == 2 && os.Args[1] == worker.RunToolArg {
		os.Exit(worker.RunTool(testTools))
	}
	os.Exit(m.Run())
}

type joinOptions struct {
	// Do is what the tool does after it has reported half of its progress.
	Do string `json:"do"`
	// WaitFor is a file that must exist before the tool goes on.
	WaitFor string `json:"waitFor"`
}

var testTools = tools.NewSet(tools.Tool{
	Slug:         "join",
	Accepts:      func(start []byte) bool { return bytes.HasPrefix(start, []byte("TEXT")) },
	AcceptsLabel: "text",
	MinFiles:     1,
	CheckOptions: func(options json.RawMessage) error { return json.Unmarshal(options, &joinOptions{}) },
	Engine:       tools.GoEngine,
	Output:       func(json.RawMessage) (string, string) { return "joined.txt", "text/plain" },
	Run:          join,
})

func join(_ context.Context, task tools.Task) error {
	var options joinOptions
	if err := json.Unmarshal(task.Options, &options); err != nil {
		return err
	}
	task.Progress(50)
	for options.WaitFor != "" {
		if _, err := os.Stat(options.WaitFor); err == nil {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}
	switch options.Do {
	case "refuse":
		return jobs.Failure{Code: jobs.CodeDamaged, File: 2}
	case "link":
		return os.Symlink("/etc/passwd", task.Output)
	case "pipe":
		return syscall.Mkfifo(task.Output, 0o600)
	case "lie":
		return jobs.Failure{Code: "words from the file", File: 1}
	case "huge":
		// It takes no space on the disk.
		file, err := os.Create(task.Output)
		if err != nil {
			return err
		}
		defer file.Close()
		return file.Truncate(300 << 20)
	case "crash":
		os.Exit(3)
	case "print-env":
		return os.WriteFile(task.Output, []byte(strings.Join(os.Environ(), "\n")), 0o600)
	}
	var joined []byte
	for _, path := range task.Inputs {
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		joined = append(joined, data...)
	}
	return os.WriteFile(task.Output, joined, 0o600)
}

type scannerFunc func(io.Reader) error

func (f scannerFunc) Scan(_ context.Context, file io.Reader) error { return f(file) }

type service struct {
	*jobstest.Env
	t       *testing.T
	storage *storagetest.Memory
	api     http.Handler
	worker  *worker.Worker
}

func newService(t *testing.T) *service {
	env := jobstest.New(t)
	files := storagetest.New()
	t.Cleanup(files.Close)
	limits := config.Limits{MaxFileMB: 1, MaxFiles: 3, MaxPages: 10}
	rate := config.Rate{Count: 1000, Window: time.Minute}
	api := &httpx.Server{
		Jobs: env.Jobs, Storage: files, Tools: testTools, Now: env.Now,
		Limits: limits, FileTTL: time.Hour, LinkTTL: 15 * time.Minute,
		UploadTimeout: time.Minute, MaxQueue: 100, MaxRunning: 100, MaxRunningRange: 100, MaxUploads: 20,
		JobRate: rate, RangeRate: rate, ReadRate: rate, Bots: botcheck.Off{},
	}
	return &service{
		Env: env, t: t, storage: files, api: api.Handler(),
		worker: &worker.Worker{
			Jobs: env.Jobs, Storage: files, Scanner: scan.Off{}, Tools: testTools, Now: env.Now,
			Limits: limits, FileTTL: time.Hour, JobTimeout: time.Minute, Concurrency: 2,
			WorkDir: t.TempDir(), Engine: tools.GoEngine,
		},
	}
}

type jobAnswer struct {
	ID, Token, Status string
	Progress          int
	Error             struct {
		Code, Message string
		File          int
	}
	ExpiresAt time.Time
}

func (s *service) create(options joinOptions, files ...string) jobAnswer {
	s.t.Helper()
	sizes := make([]int, len(files))
	for i, content := range files {
		sizes[i] = len(content)
	}
	text, _ := json.Marshal(map[string]any{"tool": "join", "options": options, "files": sizes})
	var job jobAnswer
	s.send(httptest.NewRequest(http.MethodPost, "/jobs", bytes.NewReader(text)), http.StatusCreated, &job)

	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	for _, content := range files {
		part, _ := form.CreateFormFile("files", "private name.txt")
		_, _ = io.WriteString(part, content)
	}
	_ = form.Close()
	request := httptest.NewRequest(http.MethodPost, "/jobs/"+job.ID+"/files", &body)
	request.Header.Set("Content-Type", form.FormDataContentType())
	request.Header.Set("Authorization", "Bearer "+job.Token)
	s.send(request, http.StatusAccepted, &jobAnswer{})
	return job
}

func (s *service) send(request *http.Request, want int, into any) {
	s.t.Helper()
	recorder := httptest.NewRecorder()
	s.api.ServeHTTP(recorder, request)
	if recorder.Code != want {
		s.t.Fatalf("%s %s = %d, want %d: %s", request.Method, request.URL, recorder.Code, want, recorder.Body)
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), into); err != nil {
		s.t.Fatal(err)
	}
}

func (s *service) read(job jobAnswer, path string, want int, into any) {
	s.t.Helper()
	request := httptest.NewRequest(http.MethodGet, "/jobs/"+job.ID+path, nil)
	request.Header.Set("Authorization", "Bearer "+job.Token)
	s.send(request, want, into)
}

func (s *service) get(job jobAnswer) jobAnswer {
	s.t.Helper()
	var now jobAnswer
	s.read(job, "", http.StatusOK, &now)
	return now
}

func (s *service) wantStatus(job jobAnswer, status, code string) jobAnswer {
	s.t.Helper()
	now := s.get(job)
	if now.Status != status || now.Error.Code != code {
		s.t.Fatalf("job is %s %q, want %s %q", now.Status, now.Error.Code, status, code)
	}
	return now
}

func (s *service) wantFiles(prefix string, want int) {
	s.t.Helper()
	keys, err := s.storage.List(context.Background(), prefix)
	if err != nil || len(keys) != want {
		s.t.Fatalf("stored files = %v, %v, want %d", keys, err, want)
	}
}

func (s *service) wantEmptyWorkDir() {
	s.t.Helper()
	if left, _ := os.ReadDir(s.worker.WorkDir); len(left) > 0 {
		s.t.Fatalf("%d left in the work directory", len(left))
	}
}

func waitFor(t *testing.T, what string, check func() bool) {
	t.Helper()
	for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); {
		if check() {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("waited too long for %s", what)
}

func fetch(t *testing.T, url string) (int, string) {
	t.Helper()
	response, err := http.Get(url)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, _ := io.ReadAll(response.Body)
	return response.StatusCode, string(body)
}

func TestLifecycle(t *testing.T) {
	t.Parallel()
	s := newService(t)
	gate := filepath.Join(t.TempDir(), "gate")
	job := s.create(joinOptions{WaitFor: gate}, "TEXT one,", "TEXT two")

	// Queued: the files are stored, and there is nothing to download.
	if len(job.ID) != 32 || job.Token == "" || !job.ExpiresAt.Equal(s.Now().Add(time.Hour)) {
		t.Fatalf("created job = %+v", job)
	}
	s.wantStatus(job, "queued", "")
	s.wantFiles(jobs.Root, 2)
	var problem struct{ Code string }
	s.read(job, "/download", http.StatusConflict, &problem)

	// Running: the tool's progress gets to the visitor.
	finished := make(chan bool)
	go func() { finished <- s.worker.RunNext(context.Background()) }()
	waitFor(t, "progress", func() bool {
		now := s.get(job)
		return now.Status == "running" && now.Progress == 50
	})
	s.read(job, "/download", http.StatusConflict, &problem)
	if err := os.WriteFile(gate, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	if !<-finished {
		t.Fatal("the worker found no job")
	}

	// Done: only the result is left, and the link gives it.
	if now := s.wantStatus(job, "done", ""); now.Progress != 100 || now.Token != "" {
		t.Fatalf("done job = %+v", now)
	}
	s.wantFiles(jobs.Root, 1)
	s.wantEmptyWorkDir()
	var download struct {
		URL, FileName string
		ExpiresAt     time.Time
	}
	s.read(job, "/download", http.StatusOK, &download)
	if status, body := fetch(t, download.URL); status != http.StatusOK || body != "TEXT one,TEXT two" {
		t.Fatalf("download = %d %q", status, body)
	}
	if download.FileName != "joined.txt" || !download.ExpiresAt.Equal(s.Now().Add(15*time.Minute)) {
		t.Fatalf("download = %+v", download)
	}

	// Close to the end, the link is only valid until the file goes.
	s.Advance(55 * time.Minute)
	if deleted, err := s.worker.Sweep(context.Background()); err != nil || deleted != 0 {
		t.Fatalf("early sweep = %d, %v", deleted, err)
	}
	s.read(job, "/download", http.StatusOK, &download)
	if !download.ExpiresAt.Equal(job.ExpiresAt) {
		t.Fatalf("link ends at %v, want %v", download.ExpiresAt, job.ExpiresAt)
	}

	// After an hour, everything is gone.
	s.Advance(5 * time.Minute)
	s.read(job, "", http.StatusNotFound, &problem)
	s.read(job, "/download", http.StatusNotFound, &problem)
	if deleted, err := s.worker.Sweep(context.Background()); err != nil || deleted != 1 {
		t.Fatalf("sweep = %d, %v", deleted, err)
	}
	s.wantFiles("", 0)
	if status, _ := fetch(t, download.URL); status != http.StatusNotFound {
		t.Fatalf("old link = %d, want 404", status)
	}
	for _, key := range s.Redis.Keys() {
		if strings.Contains(key, job.ID) {
			t.Errorf("Redis still has %s", key)
		}
	}
}

func TestFailedJobs(t *testing.T) {
	never := filepath.Join(t.TempDir(), "never")
	tests := []struct {
		name    string
		options joinOptions
		scan    error
		code    string
		file    int
		message string
	}{
		{"tool refuses a file", joinOptions{Do: "refuse"}, nil, jobs.CodeDamaged, 2, "File 2 is damaged"},
		{"tool crashes", joinOptions{Do: "crash"}, nil, jobs.CodeInternal, 0, "on our side"},
		{"result is a link", joinOptions{Do: "link"}, nil, jobs.CodeInternal, 0, "on our side"},
		{"result is a pipe", joinOptions{Do: "pipe"}, nil, jobs.CodeInternal, 0, "on our side"},
		{"tool sends a message", joinOptions{Do: "lie"}, nil, jobs.CodeInternal, 0, "on our side"},
		{"result is far too large", joinOptions{Do: "huge"}, nil, jobs.CodeUnpacked, 0, "unpacks to far more"},
		{"tool never ends", joinOptions{WaitFor: never}, nil, jobs.CodeTimeout, 0, "took too long"},
		{"virus", joinOptions{}, scan.ErrInfected, jobs.CodeVirus, 1, "looks unsafe"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t)
			s.worker.JobTimeout = 2 * time.Second
			s.worker.Scanner = scannerFunc(func(io.Reader) error { return tt.scan })
			job := s.create(tt.options, "TEXT 1", "TEXT 2")
			s.worker.RunNext(context.Background())

			now := s.wantStatus(job, "failed", tt.code)
			if now.Error.File != tt.file || !strings.Contains(now.Error.Message, tt.message) {
				t.Errorf("error = %+v", now.Error)
			}
			// Failed for good: the files are gone and it isn't tried again.
			s.wantFiles("", 0)
			s.wantEmptyWorkDir()
			s.Advance(5 * time.Minute)
			if found, _ := s.Jobs.Recover(context.Background()); found != 0 {
				t.Error("the job was queued again")
			}
		})
	}
}

func TestScannerSeesEveryByte(t *testing.T) {
	t.Parallel()
	s := newService(t)
	var seen []string
	s.worker.Scanner = scannerFunc(func(file io.Reader) error {
		data, err := io.ReadAll(file)
		seen = append(seen, string(data))
		return err
	})
	s.create(joinOptions{}, "TEXT 1", "TEXT 2")
	s.worker.RunNext(context.Background())
	if strings.Join(seen, "|") != "TEXT 1|TEXT 2" {
		t.Errorf("scanned %q", seen)
	}
}

func TestToolGetsNoSecrets(t *testing.T) {
	t.Setenv("S3_SECRET_KEY", "secret-value")
	s := newService(t)
	job := s.create(joinOptions{Do: "print-env"}, "TEXT")
	s.worker.RunNext(context.Background())
	var download struct{ URL string }
	s.read(job, "/download", http.StatusOK, &download)
	if _, body := fetch(t, download.URL); !strings.Contains(body, "HOME=") || strings.Contains(body, "secret-value") {
		t.Errorf("environment of the tool = %q", body)
	}
}

// A file that can't be scanned must not be processed. It may work later, so it is retried.
func TestRetriesWhenAServiceIsDown(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	s := newService(t)
	s.worker.Scanner = scannerFunc(func(io.Reader) error { return errors.New("scanner is down") })
	recovers := s.create(joinOptions{}, "TEXT")
	s.worker.RunNext(ctx)
	if s.worker.RunNext(ctx) {
		t.Fatal("tried again without a pause")
	}
	s.wantFiles(jobs.Root, 1)
	s.Advance(time.Minute)
	if _, err := s.Jobs.Recover(ctx); err != nil {
		t.Fatal(err)
	}
	s.worker.Scanner = scan.Off{}
	s.worker.RunNext(ctx)
	s.wantStatus(recovers, "done", "")

	s.worker.Scanner = scannerFunc(func(io.Reader) error { return errors.New("scanner is down") })
	fails := s.create(joinOptions{}, "TEXT")
	for range 3 {
		s.wantStatus(fails, "queued", "")
		if !s.worker.RunNext(ctx) {
			t.Fatal("the job wasn't queued")
		}
		s.Advance(time.Minute)
		if _, err := s.Jobs.Recover(ctx); err != nil {
			t.Fatal(err)
		}
	}
	s.wantStatus(fails, "failed", jobs.CodeInternal)
}

func TestAnotherWorkerTakesOver(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	s := newService(t)
	job := s.create(joinOptions{}, "TEXT")

	// This worker takes the job and is never heard from again.
	lost, found, err := s.Jobs.Claim(ctx, tools.GoEngine, 30*time.Second)
	if err != nil || !found {
		t.Fatal(found, err)
	}
	if n, _ := s.Jobs.Recover(ctx); n != 0 {
		t.Fatal("took a job from a worker that still has time")
	}
	s.Advance(31 * time.Second)
	if n, err := s.Jobs.Recover(ctx); n != 1 || err != nil {
		t.Fatal(n, err)
	}
	s.wantStatus(job, "queued", "")
	s.worker.RunNext(ctx)
	s.wantStatus(job, "done", "")

	// If it comes back, it can't change the job any more.
	if err := s.Jobs.Fail(ctx, lost, jobs.Failure{Code: jobs.CodeInternal}); !errors.Is(err, jobs.ErrLost) {
		t.Errorf("err = %v, want ErrLost", err)
	}
	s.wantStatus(job, "done", "")
}

func TestStopsWorkOnALostJob(t *testing.T) {
	t.Parallel()
	s := newService(t)
	job := s.create(joinOptions{WaitFor: filepath.Join(t.TempDir(), "never")}, "TEXT")
	finished := make(chan bool)
	go func() { finished <- s.worker.RunNext(context.Background()) }()
	waitFor(t, "start", func() bool { return s.get(job).Status == "running" })
	s.Advance(time.Hour) // Redis deletes the job.
	select {
	case <-finished:
		s.wantEmptyWorkDir()
	case <-time.After(10 * time.Second):
		t.Fatal("still working on a deleted job")
	}
}

func TestStoppedWorkerGivesItsJobBack(t *testing.T) {
	t.Parallel()
	s := newService(t)
	gate := filepath.Join(t.TempDir(), "gate")
	job := s.create(joinOptions{WaitFor: gate}, "TEXT")
	ctx, stop := context.WithCancel(context.Background())
	finished := make(chan bool)
	go func() { finished <- s.worker.RunNext(ctx) }()
	waitFor(t, "start", func() bool { return s.get(job).Progress == 50 })
	stop()
	<-finished
	s.wantFiles(jobs.Root, 1)

	if n, err := s.Jobs.Recover(context.Background()); n != 1 || err != nil {
		t.Fatal(n, err)
	}
	if err := os.WriteFile(gate, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	s.worker.RunNext(context.Background())
	s.wantStatus(job, "done", "")
}

func TestRunTakesJobsUntilStopped(t *testing.T) {
	t.Parallel()
	s := newService(t)
	ctx, stop := context.WithCancel(context.Background())
	stopped := make(chan struct{})
	go func() { s.worker.Run(ctx); close(stopped) }()
	var created []jobAnswer
	for range 5 {
		created = append(created, s.create(joinOptions{}, "TEXT"))
	}
	for _, job := range created {
		waitFor(t, "job", func() bool { return s.get(job).Status == "done" })
	}
	stop()
	select {
	case <-stopped:
	case <-time.After(10 * time.Second):
		t.Fatal("the worker didn't stop")
	}
}

// The sweep must not need Redis to know about a file.
func TestSweepFindsFilesWithoutAJob(t *testing.T) {
	ctx := context.Background()
	s := newService(t)
	old, _ := jobs.New("join", s.Now().Add(-61*time.Minute), time.Hour)
	fresh, _ := jobs.New("join", s.Now(), time.Hour)
	for _, key := range []string{old.InputKey(0), old.OutputKey(), fresh.InputKey(0), "other/file"} {
		if err := s.storage.Put(ctx, key, strings.NewReader("x"), 1, ""); err != nil {
			t.Fatal(err)
		}
	}
	left := filepath.Join(s.worker.WorkDir, "papertuck-job-old")
	if err := os.Mkdir(left, 0o700); err != nil {
		t.Fatal(err)
	}
	past := s.Now().Add(-2 * time.Hour)
	if err := os.Chtimes(left, past, past); err != nil {
		t.Fatal(err)
	}
	if deleted, err := s.worker.Sweep(ctx); deleted != 2 || err != nil {
		t.Fatalf("sweep = %d, %v, want 2", deleted, err)
	}
	s.wantFiles(fresh.Prefix(), 1)
	s.wantFiles("other/", 1)
	s.wantEmptyWorkDir()
}

// The sandbox is this program again, on the other end of a socket.
func startSandbox(t *testing.T, s *service) {
	t.Helper()
	// Shorter than t.TempDir(), because the name of a socket has a small limit.
	dir, err := os.MkdirTemp("", "sb")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.RemoveAll(dir) })
	s.worker.WorkDir, s.worker.Sandbox = dir, filepath.Join(dir, "s")
	listener, err := net.Listen("unix", s.worker.Sandbox)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = listener.Close() })
	go func() { _ = worker.Sandbox{WorkDir: dir}.Serve(listener) }()
}

func TestSandbox(t *testing.T) {
	never := filepath.Join(t.TempDir(), "never")
	tests := []struct {
		name         string
		options      joinOptions
		status, code string
	}{
		{"works", joinOptions{}, "done", ""},
		{"refuses a file", joinOptions{Do: "refuse"}, "failed", jobs.CodeDamaged},
		{"crashes", joinOptions{Do: "crash"}, "failed", jobs.CodeInternal},
		{"never ends", joinOptions{WaitFor: never}, "failed", jobs.CodeTimeout},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t)
			startSandbox(t, s)
			s.worker.JobTimeout = 2 * time.Second
			job := s.create(tt.options, "TEXT 1", "TEXT 2")
			s.worker.RunNext(context.Background())
			s.wantStatus(job, tt.status, tt.code)

			// It takes the next job, whatever happened to this one.
			s.worker.JobTimeout = time.Minute
			next := s.create(joinOptions{}, "TEXT")
			s.worker.RunNext(context.Background())
			s.wantStatus(next, "done", "")
		})
	}
}

func TestRetriesWithoutASandbox(t *testing.T) {
	t.Parallel()
	s := newService(t)
	s.worker.Sandbox = filepath.Join(t.TempDir(), "none")
	job := s.create(joinOptions{}, "TEXT")
	s.worker.RunNext(context.Background())
	s.Advance(time.Minute)
	if n, err := s.Jobs.Recover(context.Background()); n != 1 || err != nil {
		t.Fatal(n, err)
	}
	s.wantStatus(job, "queued", "")
}

func TestWorkersTakeOnlyTheirOwnJobs(t *testing.T) {
	t.Parallel()
	s := newService(t)
	job := s.create(joinOptions{}, "TEXT")
	s.worker.Engine = tools.OCREngine
	if s.worker.RunNext(context.Background()) {
		t.Fatal("took a job of another engine")
	}
	s.wantStatus(job, "queued", "")
}

func (s *service) cancel(job jobAnswer) {
	s.t.Helper()
	request := httptest.NewRequest(http.MethodDelete, "/jobs/"+job.ID, nil)
	request.Header.Set("Authorization", "Bearer "+job.Token)
	recorder := httptest.NewRecorder()
	s.api.ServeHTTP(recorder, request)
	if recorder.Code != http.StatusNoContent {
		s.t.Fatalf("delete = %d", recorder.Code)
	}
}

func TestCancel(t *testing.T) {
	t.Parallel()
	s := newService(t)
	var problem struct{ Code string }

	waiting := s.create(joinOptions{}, "TEXT")
	s.cancel(waiting)
	s.read(waiting, "", http.StatusNotFound, &problem)
	s.wantFiles("", 0)
	if s.worker.RunNext(context.Background()) {
		t.Fatal("ran a deleted job")
	}

	// A worker stops soon after its job is deleted, and leaves nothing.
	running := s.create(joinOptions{WaitFor: filepath.Join(t.TempDir(), "never")}, "TEXT")
	finished := make(chan bool)
	go func() { finished <- s.worker.RunNext(context.Background()) }()
	waitFor(t, "start", func() bool { return s.get(running).Status == "running" })
	s.cancel(running)
	select {
	case <-finished:
	case <-time.After(10 * time.Second):
		t.Fatal("still working on a deleted job")
	}
	s.wantFiles("", 0)
	s.wantEmptyWorkDir()
}
