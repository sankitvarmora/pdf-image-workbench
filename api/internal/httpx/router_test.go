package httpx

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"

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
		Limits:  config.Limits{MaxFileMB: 1, MaxFiles: 3, MaxPages: 10},
		FileTTL: time.Hour, LinkTTL: 15 * time.Minute, UploadTimeout: time.Minute, MaxQueue: 5,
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

// field is one part of a form. Files are parts with the name "files".
type field struct{ name, value string }

func jobForm(fields ...field) *http.Request {
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	for _, f := range fields {
		part, _ := form.CreateFormField(f.name)
		_, _ = io.WriteString(part, f.value)
	}
	_ = form.Close()
	request := httptest.NewRequest(http.MethodPost, "/jobs", &body)
	request.Header.Set("Content-Type", form.FormDataContentType())
	return request
}

func validForm() *http.Request {
	return jobForm(field{"tool", "merge-pdf"}, field{"files", "%PDF-1.7"}, field{"files", "%PDF-1.7"})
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

func TestCreateJobValidation(t *testing.T) {
	tool, pdf := field{"tool", "merge-pdf"}, field{"files", "%PDF-1.7"}
	tests := []struct {
		name   string
		fields []field
		status int
		code   string
	}{
		{"valid", []field{tool, pdf, pdf}, 202, ""},
		{"valid with options", []field{tool, {"options", "{}"}, pdf, pdf, pdf}, 202, ""},
		{"nothing", nil, 400, "unknown_tool"},
		{"no tool", []field{pdf, pdf}, 400, "invalid_form"},
		{"unknown tool", []field{{"tool", "../etc"}, pdf, pdf}, 400, "unknown_tool"},
		{"tool twice", []field{tool, tool, pdf, pdf}, 400, "invalid_form"},
		{"options are not JSON", []field{tool, {"options", "name=x"}, pdf, pdf}, 400, "invalid_options"},
		{"options are empty", []field{tool, {"options", ""}, pdf, pdf}, 400, "invalid_options"},
		{"unknown option", []field{tool, {"options", `{"name":"x"}`}, pdf, pdf}, 400, "invalid_options"},
		{"options twice", []field{tool, {"options", "{}"}, {"options", "{}"}, pdf, pdf}, 400, "invalid_form"},
		{"options too large", []field{tool, {"options", strings.Repeat(" ", 20<<10)}}, 413, "field_too_large"},
		{"unknown field", []field{tool, {"callback", "http://x"}, pdf, pdf}, 400, "invalid_form"},
		{"too few files", []field{tool, pdf}, 400, "too_few_files"},
		{"too many files", []field{tool, pdf, pdf, pdf, pdf}, 413, "too_many_files"},
		{"empty file", []field{tool, pdf, {"files", ""}}, 415, "wrong_file_type"},
		{"not a PDF", []field{tool, pdf, {"files", "MZ program"}}, 415, "wrong_file_type"},
		{"largest file", []field{tool, pdf, {"files", pad(1 << 20)}}, 202, ""},
		{"file too large", []field{tool, pdf, {"files", pad(1<<20 + 1)}}, 413, "file_too_large"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			api := newTestAPI(t)
			response, body := api.send(jobForm(tt.fields...))
			code, _ := body["code"].(string)
			if response.Code != tt.status || code != tt.code {
				t.Fatalf("answer = %d %q, want %d %q", response.Code, code, tt.status, tt.code)
			}
			waiting, _ := api.Jobs.QueueLength(context.Background(), tools.GoEngine)
			keys, _ := api.storage.List(context.Background(), "")
			if tt.status == http.StatusAccepted {
				if waiting != 1 || len(keys) < 2 {
					t.Errorf("queue has %d jobs, storage has %d files", waiting, len(keys))
				}
				return
			}
			// A refused job leaves nothing behind.
			if waiting != 0 || len(keys) != 0 {
				t.Errorf("queue has %d jobs, storage has %v", waiting, keys)
			}
			if got := response.Header().Get("Content-Type"); got != "application/problem+json" {
				t.Errorf("content type = %q", got)
			}
		})
	}
}

func pad(size int) string { return "%PDF-1.7" + strings.Repeat("x", size-8) }

func TestCreateJobNeedsAForm(t *testing.T) {
	response, body := newTestAPI(t).send(httptest.NewRequest(http.MethodPost, "/jobs", strings.NewReader("{}")))
	if response.Code != http.StatusBadRequest || body["code"] != "invalid_form" {
		t.Errorf("answer = %d %v", response.Code, body)
	}
}

func TestStoppedUploadLeavesNothing(t *testing.T) {
	api := newTestAPI(t)
	request := validForm()
	whole, _ := io.ReadAll(request.Body)
	request.Body = io.NopCloser(bytes.NewReader(whole[:len(whole)-60]))
	if response, body := api.send(request); response.Code != http.StatusBadRequest || body["code"] != "upload_stopped" {
		t.Errorf("answer = %d %v", response.Code, body)
	}
	if keys, _ := api.storage.List(context.Background(), ""); len(keys) != 0 {
		t.Errorf("storage has %v", keys)
	}
}

func TestStorageDown(t *testing.T) {
	api := newTestAPI(t)
	api.storage.Break(errors.New("secret host is down"))
	response, _ := api.send(validForm())
	if response.Code != http.StatusServiceUnavailable || strings.Contains(response.Body.String(), "secret") {
		t.Errorf("answer = %d %s", response.Code, response.Body)
	}
}

func TestFullQueue(t *testing.T) {
	api := newTestAPI(t)
	for range api.MaxQueue {
		if response, _ := api.send(validForm()); response.Code != http.StatusAccepted {
			t.Fatal(response.Code)
		}
	}
	response, body := api.send(validForm())
	if response.Code != http.StatusServiceUnavailable || body["code"] != "busy" || response.Header().Get("Retry-After") == "" {
		t.Errorf("answer = %d %v", response.Code, body)
	}
}

func TestOnlyTheOwnerCanRead(t *testing.T) {
	api := newTestAPI(t)
	_, first := api.send(validForm())
	_, second := api.send(validForm())
	id := first["id"].(string)
	tests := []struct {
		name, id, auth string
		want           int
	}{
		{"owner", id, "Bearer " + first["token"].(string), 200},
		{"no token", id, "", 404},
		{"token of another job", id, "Bearer " + second["token"].(string), 404},
		{"unknown job", strings.Repeat("0", 32), "Bearer " + first["token"].(string), 404},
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
		request := validForm()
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
		{"203.0.113.1:1000", 202},
		{"203.0.113.1:2000", 202},
		{"203.0.113.1:3000", 429},
		{"203.0.113.2:1000", 202},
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
	if got := post("203.0.113.1:1000"); got != http.StatusAccepted {
		t.Errorf("after the window = %d, want 202", got)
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
