package httpx

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/botcheck"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs/jobstest"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage/storagetest"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

const origin = "https://papertuck.example"

type testAPI struct {
	*Server
	env     *jobstest.Env
	storage *storagetest.Memory
}

func newTestAPI(t *testing.T) testAPI {
	env := jobstest.New(t)
	files := storagetest.New()
	t.Cleanup(files.Close)
	return testAPI{&Server{
		Jobs: env.Jobs, Storage: files, Tools: tools.All(), Now: env.Now,
		Limits:  config.Limits{MaxFileMB: 1, MaxFiles: 3, MaxPages: 10, MaxMegapixels: 100},
		FileTTL: time.Hour, LinkTTL: 15 * time.Minute, UploadTimeout: time.Minute, MaxQueue: 5,
		MaxRunning: 100, MaxRunningRange: 100, MaxUploads: 20,
		Bots:           botcheck.Off{},
		RangeRate:      config.Rate{Count: 1000, Window: 10 * time.Minute},
		JobRate:        config.Rate{Count: 100, Window: 10 * time.Minute},
		ReadRate:       config.Rate{Count: 100, Window: time.Minute},
		AllowedOrigins: []string{origin},
	}, env, files}
}

func (a testAPI) send(request *http.Request) (*httptest.ResponseRecorder, map[string]any) {
	recorder := httptest.NewRecorder()
	a.Handler().ServeHTTP(recorder, request)
	var body map[string]any
	_ = json.Unmarshal(recorder.Body.Bytes(), &body)
	return recorder, body
}

// reservation asks for a job. Its files are only their sizes.
func reservation(body string) *http.Request {
	return httptest.NewRequest(http.MethodPost, "/jobs", strings.NewReader(body))
}

const pdf = "%PDF-1.7"

func twoPDFs() *http.Request { return reservation(`{"tool":"merge-pdf","files":[8,8]}`) }

func (a testAPI) reserve(t *testing.T) (id, token string) {
	t.Helper()
	response, body := a.send(twoPDFs())
	if response.Code != http.StatusCreated {
		t.Fatalf("reserve = %d %v", response.Code, body)
	}
	return body["id"].(string), body["token"].(string)
}

func upload(id, token string, files ...string) *http.Request {
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	for _, content := range files {
		part, _ := form.CreateFormFile("files", "x")
		_, _ = io.WriteString(part, content)
	}
	_ = form.Close()
	request := httptest.NewRequest(http.MethodPost, "/jobs/"+id+"/files", &body)
	request.Header.Set("Content-Type", form.FormDataContentType())
	request.Header.Set("Authorization", "Bearer "+token)
	return request
}

// create does both steps.
func (a testAPI) create(t *testing.T) (id, token string) {
	t.Helper()
	id, token = a.reserve(t)
	if response, body := a.send(upload(id, token, pdf, pdf)); response.Code != http.StatusAccepted {
		t.Fatalf("upload = %d %v", response.Code, body)
	}
	return id, token
}

func (a testAPI) wantNothingStored(t *testing.T) {
	t.Helper()
	waiting, _ := a.Jobs.QueueLength(context.Background(), tools.GoEngine)
	keys, _ := a.storage.List(context.Background(), "")
	if waiting != 0 || len(keys) != 0 {
		t.Errorf("queue has %d jobs, storage has %v", waiting, keys)
	}
}

func wantProblem(t *testing.T, response *httptest.ResponseRecorder, body map[string]any, status int, code string) {
	t.Helper()
	if response.Code != status || body["code"] != code {
		t.Errorf("answer = %d %v, want %d %q", response.Code, body, status, code)
	}
	if got := response.Header().Get("Content-Type"); got != "application/problem+json" {
		t.Errorf("content type = %q", got)
	}
}

func TestHealth(t *testing.T) {
	api := newTestAPI(t)
	tests := []struct {
		method, path string
		want         int
	}{
		{http.MethodGet, "/healthz", http.StatusOK},
		{http.MethodPost, "/healthz", http.StatusMethodNotAllowed},
		{http.MethodGet, "/readyz", http.StatusOK},
	}
	for _, tt := range tests {
		response, _ := api.send(httptest.NewRequest(tt.method, tt.path, nil))
		if response.Code != tt.want {
			t.Errorf("%s %s = %d, want %d", tt.method, tt.path, response.Code, tt.want)
		}
	}
	api.env.Redis.SetError("down")
	if response, _ := api.send(httptest.NewRequest(http.MethodGet, "/readyz", nil)); response.Code != http.StatusServiceUnavailable {
		t.Errorf("/readyz without Redis = %d, want 503", response.Code)
	}
}

func TestReserveValidation(t *testing.T) {
	tests := []struct {
		name, body string
		status     int
		code       string
	}{
		{"valid", `{"tool":"merge-pdf","files":[8,8]}`, 201, ""},
		{"valid with options", `{"tool":"merge-pdf","options":{},"files":[1048576,8,8]}`, 201, ""},
		{"not JSON", `tool=merge-pdf`, 400, "invalid_request"},
		{"unknown field", `{"tool":"merge-pdf","files":[8,8],"callback":"http://x"}`, 400, "invalid_request"},
		{"huge request", `{"tool":"` + strings.Repeat("x", 40<<10) + `"}`, 400, "invalid_request"},
		{"unknown tool", `{"tool":"../etc","files":[8,8]}`, 400, "unknown_tool"},
		{"unknown option", `{"tool":"merge-pdf","options":{"name":"x"},"files":[8,8]}`, 400, "invalid_options"},
		{"too few files", `{"tool":"merge-pdf","files":[8]}`, 400, "too_few_files"},
		{"too many files", `{"tool":"merge-pdf","files":[8,8,8,8]}`, 413, "too_many_files"},
		{"empty file", `{"tool":"merge-pdf","files":[8,0]}`, 400, "empty_file"},
		{"negative size", `{"tool":"merge-pdf","files":[8,-5]}`, 400, "empty_file"},
		{"file too large", `{"tool":"merge-pdf","files":[8,1048577]}`, 413, "file_too_large"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			response, body := newTestAPI(t).send(reservation(tt.body))
			if tt.code != "" {
				wantProblem(t, response, body, tt.status, tt.code)
			} else if response.Code != tt.status || body["token"] == "" {
				t.Errorf("answer = %d %v", response.Code, body)
			}
		})
	}
}

func TestUpload(t *testing.T) {
	big := func(size int) string { return pdf + strings.Repeat("x", size-len(pdf)) }
	tests := []struct {
		name   string
		files  []string
		status int
		code   string
	}{
		{"valid", []string{pdf, pdf}, 202, ""},
		{"fewer files than announced", []string{pdf}, 400, "invalid_form"},
		{"more files than announced", []string{pdf, pdf, pdf}, 400, "invalid_form"},
		{"not a PDF", []string{pdf, "MZ program"}, 415, "wrong_file_type"},
		{"larger than announced", []string{pdf, big(1 << 20)}, 413, "upload_too_large"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			api := newTestAPI(t)
			id, token := api.reserve(t)
			response, body := api.send(upload(id, token, tt.files...))
			if tt.code == "" {
				if response.Code != tt.status {
					t.Fatalf("answer = %d %v", response.Code, body)
				}
				response, body = api.send(upload(id, token, tt.files...))
				wantProblem(t, response, body, 409, "already_uploaded")
				return
			}
			wantProblem(t, response, body, tt.status, tt.code)
			api.wantNothingStored(t)
			// The visitor's place is free again.
			api.MaxRunning = 1
			api.reserve(t)
		})
	}

	// A browser that doesn't say how much it sends is stopped too.
	api := newTestAPI(t)
	id, token := api.reserve(t)
	request := upload(id, token, pdf, big(1<<20))
	request.ContentLength = -1
	response, body := api.send(request)
	wantProblem(t, response, body, 413, "upload_too_large")
	api.wantNothingStored(t)
}

func TestUploadMustStartSoon(t *testing.T) {
	api := newTestAPI(t)
	id, token := api.reserve(t)
	api.env.Advance(timeToStart + time.Second)
	response, body := api.send(upload(id, token, pdf, pdf))
	wantProblem(t, response, body, 404, "job_not_found")
}

func TestUploadTime(t *testing.T) {
	server := &Server{UploadTimeout: 15 * time.Minute}
	for size, want := range map[int64]time.Duration{0: time.Minute, 1 << 20: 124 * time.Second, 2 << 30: 15 * time.Minute} {
		if got := server.uploadTime(size); got != want {
			t.Errorf("uploadTime(%d) = %v, want %v", size, got, want)
		}
	}
}

func TestStoppedUploadLeavesNothing(t *testing.T) {
	api := newTestAPI(t)
	id, token := api.reserve(t)
	request := upload(id, token, pdf, pdf)
	whole, _ := io.ReadAll(request.Body)
	request.Body = io.NopCloser(bytes.NewReader(whole[:len(whole)-60]))
	response, body := api.send(request)
	wantProblem(t, response, body, 400, "upload_stopped")
	api.wantNothingStored(t)
}

func TestStorageDown(t *testing.T) {
	api := newTestAPI(t)
	id, token := api.reserve(t)
	api.storage.Break(errors.New("secret host is down"))
	response, _ := api.send(upload(id, token, pdf, pdf))
	if response.Code != http.StatusServiceUnavailable || strings.Contains(response.Body.String(), "secret") {
		t.Errorf("answer = %d %s", response.Code, response.Body)
	}
}

func TestFullQueue(t *testing.T) {
	api := newTestAPI(t)
	for range api.MaxQueue {
		api.create(t)
	}
	// All tools share the limit.
	for _, request := range []*http.Request{twoPDFs(), reservation(`{"tool":"ocr-pdf","files":[8]}`)} {
		response, body := api.send(request)
		wantProblem(t, response, body, 503, "busy")
		if response.Header().Get("Retry-After") == "" {
			t.Error("no Retry-After")
		}
	}
}

func TestRunningJobs(t *testing.T) {
	api := newTestAPI(t)
	api.MaxRunning = 3
	ctx := context.Background()
	refused := func(why string) {
		t.Helper()
		response, body := api.send(twoPDFs())
		if response.Code != http.StatusTooManyRequests || body["code"] != "too_many_jobs" {
			t.Errorf("%s: answer = %d %v", why, response.Code, body)
		}
	}
	// One reserved, one queued, one running.
	api.create(t)
	if _, found, err := api.Jobs.Claim(ctx, tools.GoEngine, time.Minute); !found || err != nil {
		t.Fatal(found, err)
	}
	id, token := api.create(t)
	api.reserve(t)
	refused("three jobs")

	other := twoPDFs()
	other.RemoteAddr = "203.0.113.9:1"
	if response, _ := api.send(other); response.Code != http.StatusCreated {
		t.Errorf("another address = %d, want 201", response.Code)
	}

	// A reservation that isn't used ends by itself.
	api.env.Advance(timeToStart + time.Second)
	api.reserve(t)
	refused("a new reservation")

	remove := httptest.NewRequest(http.MethodDelete, "/jobs/"+id, nil)
	remove.Header.Set("Authorization", "Bearer "+token)
	api.send(remove)
	api.create(t)
	refused("after a deleted job")

	job, _, err := api.Jobs.Claim(ctx, tools.GoEngine, time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	if err := api.Jobs.Complete(ctx, job); err != nil {
		t.Fatal(err)
	}
	api.reserve(t)
	refused("after a finished job")

	// Many requests at the same moment don't get more.
	api = newTestAPI(t)
	api.MaxRunning = 3
	var group sync.WaitGroup
	var allowed atomic.Int64
	for range 20 {
		group.Go(func() {
			if response, _ := api.send(twoPDFs()); response.Code == http.StatusCreated {
				allowed.Add(1)
			}
		})
	}
	group.Wait()
	if allowed.Load() != 3 {
		t.Errorf("%d of 20 were allowed, want 3", allowed.Load())
	}
}

// One owner often has many addresses next to each other.
func TestRunningJobsInARange(t *testing.T) {
	api := newTestAPI(t)
	api.MaxRunningRange = 2
	for address, want := range map[string]int{"203.0.113.%d:1": 429, "[2001:db8:1:%d::1]:1": 429, "198.51.%d.1:1": 201} {
		for i := 1; i <= 3; i++ {
			request := twoPDFs()
			request.RemoteAddr = fmt.Sprintf(address, i)
			response, body := api.send(request)
			if i < 3 && response.Code != 201 || i == 3 && response.Code != want {
				t.Errorf("%s: answer = %d %v", request.RemoteAddr, response.Code, body)
			}
			if response.Code == 429 && !strings.Contains(body["detail"].(string), "2 jobs") {
				t.Errorf("detail = %v", body["detail"])
			}
		}
	}
}

// Reserving costs nothing, so many can do it while the queue has room for one more.
func TestQueueFillsAfterReserving(t *testing.T) {
	api := newTestAPI(t)
	id, token := api.reserve(t)
	for range api.MaxQueue {
		api.create(t)
	}
	response, body := api.send(upload(id, token, pdf, pdf))
	wantProblem(t, response, body, 503, "busy")
}

type fakeBots struct{ err error }

func (f fakeBots) Check(_ context.Context, token string) error {
	if token != "person" {
		return botcheck.ErrFailed
	}
	return f.err
}

func TestBotCheck(t *testing.T) {
	api := newTestAPI(t)
	api.Bots = fakeBots{}
	response, body := api.send(twoPDFs())
	wantProblem(t, response, body, 403, "bot_check_failed")
	person := `{"tool":"merge-pdf","files":[8,8],"botToken":"person"}`
	if response, body := api.send(reservation(person)); response.Code != http.StatusCreated {
		t.Errorf("person = %d %v", response.Code, body)
	}
	api.Bots = fakeBots{errors.New("Cloudflare is down")}
	response, body = api.send(reservation(person))
	wantProblem(t, response, body, 503, "unavailable")
}

func TestOnlyTheOwnerCanRead(t *testing.T) {
	api := newTestAPI(t)
	id, token := api.create(t)
	_, otherToken := api.create(t)
	tests := []struct {
		name, id, auth string
		want           int
	}{
		{"owner", id, "Bearer " + token, 200},
		{"no token", id, "", 404},
		{"token of another job", id, "Bearer " + otherToken, 404},
		{"unknown job", strings.Repeat("0", 32), "Bearer " + token, 404},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodGet, "/jobs/"+tt.id, nil)
			request.Header.Set("Authorization", tt.auth)
			if response, _ := api.send(request); response.Code != tt.want {
				t.Errorf("status = %d, want %d", response.Code, tt.want)
			}
			request.URL.Path += "/download"
			if response, _ := api.send(request); tt.want == 404 && response.Code != 404 {
				t.Errorf("download status = %d, want 404", response.Code)
			}
		})
	}
}

func TestRateLimit(t *testing.T) {
	api := newTestAPI(t)
	api.JobRate.Count = 2
	post := func(addr string) int {
		request := twoPDFs()
		request.RemoteAddr = addr
		response, _ := api.send(request)
		if response.Code == http.StatusTooManyRequests && response.Header().Get("Retry-After") != "600" {
			t.Errorf("Retry-After = %q", response.Header().Get("Retry-After"))
		}
		return response.Code
	}
	for _, tt := range []struct {
		addr string
		want int
	}{
		{"203.0.113.1:1000", 201},
		{"203.0.113.1:2000", 201},
		{"203.0.113.1:3000", 429},
		{"203.0.113.2:1000", 201},
	} {
		if got := post(tt.addr); got != tt.want {
			t.Errorf("%s = %d, want %d", tt.addr, got, tt.want)
		}
	}
	// Reading the status has its own limit.
	request := httptest.NewRequest(http.MethodGet, "/jobs/x", nil)
	request.RemoteAddr = "203.0.113.1:1000"
	if response, _ := api.send(request); response.Code != http.StatusNotFound {
		t.Errorf("read = %d, want 404", response.Code)
	}
	api.env.Advance(10 * time.Minute)
	if got := post("203.0.113.1:1000"); got != http.StatusCreated {
		t.Errorf("after the window = %d, want 201", got)
	}
}

func TestRangeLimit(t *testing.T) {
	api := newTestAPI(t)
	api.RangeRate.Count = 2
	for _, tt := range []struct {
		addr string
		want int
	}{
		{"203.0.113.1:1", 201}, {"203.0.113.2:1", 201}, {"203.0.113.3:1", 429}, {"203.0.114.1:1", 201},
		{"[2001:db8:1:1::1]:1", 201}, {"[2001:db8:1:2::1]:1", 201}, {"[2001:db8:1:3::1]:1", 429},
		{"[2001:db8:2:1::1]:1", 201},
	} {
		request := twoPDFs()
		request.RemoteAddr = tt.addr
		if response, _ := api.send(request); response.Code != tt.want {
			t.Errorf("%s = %d, want %d", tt.addr, response.Code, tt.want)
		}
	}
}

func TestClientIP(t *testing.T) {
	server := &Server{TrustedProxies: []netip.Prefix{netip.MustParsePrefix("10.0.0.0/8")}}
	tests := []struct{ name, remote, forwarded, want string }{
		{"direct", "203.0.113.1:1", "", "203.0.113.1"},
		{"direct, forged header", "203.0.113.1:1", "1.1.1.1", "203.0.113.1"},
		{"proxy", "10.0.0.1:1", "203.0.113.1", "203.0.113.1"},
		{"proxy, forged start", "10.0.0.1:1", "1.1.1.1, 203.0.113.1", "203.0.113.1"},
		{"two proxies", "10.0.0.1:1", "203.0.113.1, 10.0.0.2", "203.0.113.1"},
		{"proxy without header", "10.0.0.1:1", "", "10.0.0.1"},
		{"IPv4 in IPv6", "[::ffff:203.0.113.1]:1", "", "203.0.113.1"},
		{"IPv6 of one connection", "[2001:db8:1:2:3:4:5:6]:1", "", "2001:db8:1:2::"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodGet, "/", nil)
			request.RemoteAddr = tt.remote
			if tt.forwarded != "" {
				request.Header.Set("X-Forwarded-For", tt.forwarded)
			}
			if got := rateKey(server.clientIP(request)); got != tt.want {
				t.Errorf("key = %s, want %s", got, tt.want)
			}
		})
	}
}

func TestOrigins(t *testing.T) {
	api := newTestAPI(t)
	for _, tt := range []struct{ origin, want string }{{origin, origin}, {"https://other.example", ""}} {
		request := httptest.NewRequest(http.MethodOptions, "/jobs", nil)
		request.Header.Set("Origin", tt.origin)
		response, _ := api.send(request)
		if got := response.Header().Get("Access-Control-Allow-Origin"); got != tt.want {
			t.Errorf("%s: allowed %q, want %q", tt.origin, got, tt.want)
		}
	}
}

func TestSecurityHeaders(t *testing.T) {
	api := newTestAPI(t)
	for _, path := range []string{"/healthz", "/nothing-here"} {
		response, _ := api.send(httptest.NewRequest(http.MethodGet, path, nil))
		for name, want := range map[string]string{
			"X-Content-Type-Options": "nosniff", "Cache-Control": "no-store",
			"Content-Security-Policy": "default-src 'none'", "Strict-Transport-Security": "max-age=",
		} {
			if got := response.Header().Get(name); !strings.Contains(got, want) {
				t.Errorf("%s: %s = %q, want %q", path, name, got, want)
			}
		}
	}
}

// Anyone can ask as often as they like, so most answers must not reach Redis.
func TestReadinessAsksRedisOnceASecond(t *testing.T) {
	api := newTestAPI(t)
	handler := api.Handler()
	ask := func() int {
		recorder := httptest.NewRecorder()
		handler.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/readyz", nil))
		return recorder.Code
	}
	before := ask()
	api.env.Redis.SetError("down")
	cached := ask()
	api.env.Advance(time.Second)
	if after := ask(); before != 200 || cached != 200 || after != 503 {
		t.Errorf("answers = %d, %d, %d, want 200, 200, 503", before, cached, after)
	}
}

func TestUploadSlots(t *testing.T) {
	slots := make(chan struct{}, 1)
	handler := limitUploads(slots, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusAccepted) })
	for _, want := range []int{http.StatusAccepted, http.StatusAccepted} {
		recorder := httptest.NewRecorder()
		handler(recorder, nil)
		if recorder.Code != want {
			t.Errorf("status = %d, want %d", recorder.Code, want)
		}
	}
	slots <- struct{}{}
	recorder := httptest.NewRecorder()
	handler(recorder, nil)
	if recorder.Code != http.StatusServiceUnavailable {
		t.Errorf("status = %d, want 503 when all slots are taken", recorder.Code)
	}
}
