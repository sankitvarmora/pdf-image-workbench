package httpx

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
)

// problem is an error answer in the RFC 9457 format. Programs read Code, people read Detail.
type problem struct {
	Status int    `json:"status"`
	Title  string `json:"title"`
	Code   string `json:"code"`
	Detail string `json:"detail"`
}

func (p problem) Error() string { return p.Code }

func newProblem(status int, code, detail string) problem {
	return problem{status, http.StatusText(status), code, detail}
}

var (
	problemNotFound = newProblem(http.StatusNotFound, "job_not_found",
		"We can't find this job. Files are deleted after 1 hour.")
	problemRate = newProblem(http.StatusTooManyRequests, "too_many_requests",
		"Too many requests from your network. Wait a few minutes, then try again.")
	problemBusy = newProblem(http.StatusServiceUnavailable, "busy",
		"Too many people are using this right now. Try again in a minute.")
	problemUnavailable = newProblem(http.StatusServiceUnavailable, "unavailable",
		"Something went wrong on our side. Try again in a few minutes.")
)

func writeProblem(w http.ResponseWriter, p problem) {
	writeJSON(w, p.Status, "application/problem+json", p)
}

func writeBusy(w http.ResponseWriter) {
	w.Header().Set("Retry-After", "60")
	writeProblem(w, problemBusy)
}

// serverError logs what happened and tells the visitor only that it did.
func serverError(w http.ResponseWriter, r *http.Request, action string, err error) {
	if context.Cause(r.Context()) == nil {
		slog.Error(action, "error", err)
	}
	writeProblem(w, problemUnavailable)
}

func writeJSON(w http.ResponseWriter, status int, contentType string, value any) {
	w.Header().Set("Content-Type", contentType)
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
