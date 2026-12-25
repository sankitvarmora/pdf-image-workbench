// Package storagetest has a storage for tests.
package storagetest

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
)

// Memory keeps files in memory. It serves its signed URLs from a local server.
type Memory struct {
	mu     sync.Mutex
	files  map[string][]byte
	err    error
	server *httptest.Server
}

// New starts a storage. Close it at the end of the test.
func New() *Memory {
	m := &Memory{files: map[string][]byte{}}
	m.server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		m.mu.Lock()
		defer m.mu.Unlock()
		content, found := m.files[strings.TrimPrefix(r.URL.Path, "/")]
		if !found {
			http.NotFound(w, r)
			return
		}
		_, _ = w.Write(content)
	}))
	return m
}

// Close stops the server.
func (m *Memory) Close() { m.server.Close() }

// Break makes every call fail with this error. Nil mends it.
func (m *Memory) Break(err error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.err = err
}

// Put implements storage.Store.
func (m *Memory) Put(_ context.Context, key string, content io.Reader, size int64, _ string) error {
	data, err := io.ReadAll(content)
	if err != nil {
		return err
	}
	if int64(len(data)) != size {
		return errors.New("wrong size")
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.err == nil {
		m.files[key] = data
	}
	return m.err
}

// Get implements storage.Store.
func (m *Memory) Get(_ context.Context, key string, to io.Writer) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.err != nil {
		return m.err
	}
	data, found := m.files[key]
	if !found {
		return errors.New("no such file")
	}
	_, err := io.Copy(to, bytes.NewReader(data))
	return err
}

// List implements storage.Store.
func (m *Memory) List(_ context.Context, prefix string) ([]string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var keys []string
	for key := range m.files {
		if strings.HasPrefix(key, prefix) {
			keys = append(keys, key)
		}
	}
	slices.Sort(keys)
	return keys, m.err
}

// Usage implements storage.Store.
func (m *Memory) Usage(_ context.Context, prefix string) (storage.Usage, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var usage storage.Usage
	for key, content := range m.files {
		if strings.HasPrefix(key, prefix) {
			usage.Files++
			usage.Bytes += int64(len(content))
		}
	}
	return usage, m.err
}

// Delete implements storage.Store.
func (m *Memory) Delete(_ context.Context, keys []string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.err == nil {
		for _, key := range keys {
			delete(m.files, key)
		}
	}
	return m.err
}

// SignedURL implements storage.Store.
func (m *Memory) SignedURL(_ context.Context, key, fileName string, ttl time.Duration) (string, error) {
	query := url.Values{"name": {fileName}, "ttl": {ttl.String()}}
	return m.server.URL + "/" + key + "?" + query.Encode(), nil
}
