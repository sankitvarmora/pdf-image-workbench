package httpx

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
)

type jobError struct {
	jobs.Failure
	Message string `json:"message"`
}

type jobResponse struct {
	ID string `json:"id"`
	// Token is only in the answer to POST /jobs. We keep just its hash.
	Token     string      `json:"token,omitempty"`
	Tool      string      `json:"tool"`
	Status    jobs.Status `json:"status"`
	Progress  int         `json:"progress"`
	Error     *jobError   `json:"error,omitempty"`
	ExpiresAt time.Time   `json:"expiresAt"`
}

func newJobResponse(job jobs.Job, token string) jobResponse {
	response := jobResponse{
		ID:        job.ID,
		Token:     token,
		Tool:      job.Tool,
		Status:    job.Status,
		Progress:  job.Progress,
		ExpiresAt: job.ExpiresAt.UTC(),
	}
	if job.Status == jobs.Failed {
		response.Error = &jobError{job.Failure, job.Failure.Message(job.Files)}
	}
	return response
}

func (s *Server) handleGetJob(w http.ResponseWriter, r *http.Request) {
	if job, ok := s.findJob(w, r); ok {
		writeJSON(w, http.StatusOK, "application/json", newJobResponse(job, ""))
	}
}

type downloadResponse struct {
	URL       string    `json:"url"`
	FileName  string    `json:"fileName"`
	ExpiresAt time.Time `json:"expiresAt"`
}

func (s *Server) handleDownload(w http.ResponseWriter, r *http.Request) {
	job, ok := s.findJob(w, r)
	if !ok {
		return
	}
	if job.Status != jobs.Done {
		writeProblem(w, newProblem(http.StatusConflict, "job_not_done", "This file isn't ready."))
		return
	}
	// The link must not outlive the file.
	now := s.Now()
	ttl := min(s.LinkTTL, job.ExpiresAt.Sub(now)).Truncate(time.Second)
	if ttl <= 0 {
		writeProblem(w, problemNotFound)
		return
	}
	name, _ := s.Tools[job.Tool].Output(job.Options)
	link, err := s.Storage.SignedURL(r.Context(), job.OutputKey(), name, ttl)
	if err != nil {
		serverError(w, r, "sign download", err)
		return
	}
	writeJSON(w, http.StatusOK, "application/json",
		downloadResponse{link, name, now.Add(ttl).UTC().Truncate(time.Second)})
}

// handleDelete stops a job and deletes its files, for when the person cancels.
func (s *Server) handleDelete(w http.ResponseWriter, r *http.Request) {
	job, ok := s.findJob(w, r)
	if !ok {
		return
	}
	// The job goes first, so no worker starts on files that are gone.
	err := s.Jobs.Delete(r.Context(), job)
	if err == nil {
		err = storage.DeletePrefix(r.Context(), s.Storage, job.Prefix())
	}
	if err != nil {
		serverError(w, r, "delete job", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// findJob reads the job for its owner. A wrong token gets the same answer as a wrong id, so
// nobody can find out which jobs exist.
func (s *Server) findJob(w http.ResponseWriter, r *http.Request) (jobs.Job, bool) {
	job, err := s.Jobs.Get(r.Context(), r.PathValue("id"))
	if err != nil && !errors.Is(err, jobs.ErrNotFound) {
		serverError(w, r, "read job", err)
		return jobs.Job{}, false
	}
	token, _ := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if err != nil || !job.Owns(token) || !s.Now().Before(job.ExpiresAt) {
		writeProblem(w, problemNotFound)
		return jobs.Job{}, false
	}
	return job, true
}
