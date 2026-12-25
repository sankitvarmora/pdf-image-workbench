package storage

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

func TestSignedURL(t *testing.T) {
	store, err := NewS3(context.Background(), config.S3{
		Endpoint: "http://storage:8333", PublicEndpoint: "https://files.example",
		Region: "auto", Bucket: "jobs", AccessKey: "key", SecretKey: "very-secret",
	})
	if err != nil {
		t.Fatal(err)
	}
	link, err := store.SignedURL(context.Background(), "jobs/1-a/out/0", "merged.pdf", 5*time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"https://files.example/", "/jobs/1-a/out/0?", "X-Amz-Expires=300", "merged.pdf"} {
		if !strings.Contains(link, want) {
			t.Errorf("%s has no %s", link, want)
		}
	}
	if strings.Contains(link, "very-secret") {
		t.Error("the link has our secret key")
	}
}

func TestNewS3NeedsAFullAddress(t *testing.T) {
	if _, err := NewS3(context.Background(), config.S3{Endpoint: "storage:8333"}); err == nil {
		t.Error("no error for an address without http://")
	}
}

// Runs against a real storage, such as the one in docker-compose.yml.
func TestS3(t *testing.T) {
	endpoint := os.Getenv("TEST_S3_ENDPOINT")
	if endpoint == "" {
		t.Skip("set TEST_S3_ENDPOINT, TEST_S3_ACCESS_KEY and TEST_S3_SECRET_KEY to run this")
	}
	ctx := context.Background()
	cfg := config.S3{
		Endpoint: endpoint, PublicEndpoint: endpoint, Region: "us-east-1", Bucket: "papertuck-test",
		AccessKey: os.Getenv("TEST_S3_ACCESS_KEY"), SecretKey: os.Getenv("TEST_S3_SECRET_KEY"),
		CreateBucket: true,
	}
	store, err := NewS3(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := NewS3(ctx, cfg); err != nil {
		t.Fatalf("bucket exists already: %v", err)
	}
	if err := store.CheckVersions(ctx); err != nil {
		t.Errorf("a bucket without versions: %v", err)
	}
	job, _ := jobs.New("test", time.Now(), time.Hour)
	for _, key := range []string{job.InputKey(0), job.OutputKey()} {
		if err := store.Put(ctx, key, strings.NewReader("content"), 7, "text/plain"); err != nil {
			t.Fatal(err)
		}
	}
	if usage, err := store.Usage(ctx, job.Prefix()); err != nil || usage != (Usage{Files: 2, Bytes: 14}) {
		t.Errorf("Usage = %+v, %v, want 2 files and 14 bytes", usage, err)
	}
	var got bytes.Buffer
	if err := store.Get(ctx, job.InputKey(0), &got); err != nil || got.String() != "content" {
		t.Errorf("Get = %q, %v", got.String(), err)
	}

	link, err := store.SignedURL(ctx, job.OutputKey(), "merged.pdf", time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	status, header, body := get(t, link)
	if status != http.StatusOK || body != "content" || !strings.Contains(header.Get("Content-Disposition"), "merged.pdf") {
		t.Errorf("signed link = %d %q %v", status, body, header)
	}
	unsigned, _, _ := strings.Cut(link, "?")
	if status, _, _ := get(t, unsigned); status != http.StatusForbidden {
		t.Errorf("link without signature = %d, want 403", status)
	}

	if err := DeletePrefix(ctx, store, job.Prefix()); err != nil {
		t.Fatal(err)
	}
	if keys, err := store.List(ctx, job.Prefix()); err != nil || len(keys) != 0 {
		t.Errorf("left after delete: %v, %v", keys, err)
	}
	if err := store.Delete(ctx, []string{job.OutputKey()}); err != nil {
		t.Errorf("delete a file that is gone: %v", err)
	}
}

func TestCheckVersions(t *testing.T) {
	for status, refused := range map[string]bool{"Enabled": true, "Suspended": false, "": false} {
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			_, _ = io.WriteString(w, "<VersioningConfiguration><Status>"+status+"</Status></VersioningConfiguration>")
		}))
		store, err := NewS3(context.Background(), config.S3{
			Endpoint: server.URL, PublicEndpoint: server.URL, Region: "auto", Bucket: "jobs", AccessKey: "a", SecretKey: "b",
		})
		if err != nil {
			t.Fatal(err)
		}
		if err := store.CheckVersions(context.Background()); (err != nil) != refused {
			t.Errorf("versioning %q: %v", status, err)
		}
		server.Close()
	}
}

func get(t *testing.T, url string) (int, http.Header, string) {
	t.Helper()
	response, err := http.Get(url)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, _ := io.ReadAll(response.Body)
	return response.StatusCode, response.Header, string(body)
}
