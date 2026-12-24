// Package httpx holds the API's HTTP router, middleware and handlers.
package httpx

import (
	"io"
	"log/slog"
	"net/http"
	"net/netip"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

// maxUploads is how many uploads one server takes at the same time. Each keeps at most one
// file on the local disk, so this also limits the disk space.
const maxUploads = 20

// Server has what the handlers need. Set every field.
type Server struct {
	Jobs    *jobs.Store
	Storage storage.Store
	Tools   tools.Set
	Now     func() time.Time

	Limits         config.Limits
	FileTTL        time.Duration
	LinkTTL        time.Duration
	UploadTimeout  time.Duration
	MaxQueue       int64
	JobRate        config.Rate
	ReadRate       config.Rate
	AllowedOrigins []string
	TrustedProxies []netip.Prefix
}

// Handler returns the API's HTTP handler.
func (s *Server) Handler() http.Handler {
	uploads := make(chan struct{}, maxUploads)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", handleHealth)
	mux.HandleFunc("GET /readyz", s.handleReady)
	mux.Handle("POST /jobs", s.limitRate("jobs", s.JobRate, limitUploads(uploads, s.handleCreateJob)))
	mux.Handle("GET /jobs/{id}", s.limitRate("reads", s.ReadRate, s.handleGetJob))
	mux.Handle("GET /jobs/{id}/download", s.limitRate("reads", s.ReadRate, s.handleDownload))
	mux.Handle("DELETE /jobs/{id}", s.limitRate("reads", s.ReadRate, s.handleDelete))
	return s.allowOrigins(mux)
}

func handleHealth(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_, _ = io.WriteString(w, `{"status":"ok"}`+"\n")
}

// handleReady also checks Redis, so a load balancer can leave out a server that lost it.
func (s *Server) handleReady(w http.ResponseWriter, r *http.Request) {
	if err := s.Jobs.Ping(r.Context()); err != nil {
		slog.Error("not ready", "error", err)
		writeProblem(w, problemUnavailable)
		return
	}
	handleHealth(w, r)
}
