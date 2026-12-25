// Package httpx holds the API's HTTP router, middleware and handlers.
package httpx

import (
	"io"
	"log/slog"
	"net/http"
	"net/netip"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/botcheck"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

// maxUploads is how many uploads one server takes at the same time. Each keeps at most one
// file on the local disk, so this also limits the disk space.
const maxUploads = 20

// Server has what the handlers need. Set every field up to AdminKey.
type Server struct {
	Jobs    *jobs.Store
	Storage storage.Store
	Bots    botcheck.Checker
	Tools   tools.Set
	Now     func() time.Time

	Limits        config.Limits
	FileTTL       time.Duration
	LinkTTL       time.Duration
	UploadTimeout time.Duration
	// MaxQueue is how many jobs may wait in all queues together.
	MaxQueue int64
	// MaxRunning is how many unfinished jobs one address may have.
	MaxRunning int
	// JobRate is per address, RangeRate per range of addresses.
	JobRate        config.Rate
	RangeRate      config.Rate
	ReadRate       config.Rate
	AllowedOrigins []string
	TrustedProxies []netip.Prefix
	// AdminKey opens the status page. Empty turns it off.
	AdminKey string
	// The limits that send an alert, to show them on the status page.
	AlertJobs    int64
	AlertAISpend int64
	AlertsOn     bool
}

// Handler returns the API's HTTP handler.
func (s *Server) Handler() http.Handler {
	uploads := make(chan struct{}, maxUploads)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", handleHealth)
	mux.HandleFunc("GET /readyz", s.handleReady)
	mux.HandleFunc("POST /jobs", s.limitRate("jobs", s.JobRate, rateKey,
		s.limitRate("ranges", s.RangeRate, rangeKey, s.handleCreateJob)))
	read := func(next http.HandlerFunc) http.HandlerFunc {
		return s.limitRate("reads", s.ReadRate, rateKey, next)
	}
	mux.HandleFunc("POST /jobs/{id}/files", read(limitUploads(uploads, s.handleUpload)))
	mux.HandleFunc("GET /jobs/{id}", read(s.handleGetJob))
	mux.HandleFunc("GET /jobs/{id}/download", read(s.handleDownload))
	mux.HandleFunc("DELETE /jobs/{id}", read(s.handleDelete))
	if s.AdminKey != "" {
		mux.HandleFunc("GET /admin/status", s.limitRate("admin", adminRate, rateKey, s.handleStatus))
	}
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
