package httpx

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/storage"
)

// The status page is for the site's owner. It has one key, from the environment, and no
// accounts. It shows numbers only, never a job or a visitor.

// adminRate is per address.
var adminRate = config.Rate{Count: 20, Window: time.Minute}

// storageTimeout keeps the rest of the page quick when the storage doesn't answer.
const storageTimeout = 10 * time.Second

type statusResponse struct {
	At time.Time `json:"at"`
	// CountedSince is when the counts started. They start again when Redis restarts.
	CountedSince *time.Time       `json:"countedSince"`
	Days         []jobs.Day       `json:"days"`
	Queues       map[string]int64 `json:"queues"`
	Running      int64            `json:"running"`
	MaxQueue     int64            `json:"maxQueue"`
	// Storage is null when the storage doesn't answer.
	Storage      *storage.Usage `json:"storage"`
	AISpendPaise int64          `json:"aiSpendPaise"`
	Alerts       alertStatus    `json:"alerts"`
}

type alertStatus struct {
	On         bool  `json:"on"`
	JobsPerDay int64 `json:"jobsPerDay"`
	AISpendINR int64 `json:"aiSpendINR"`
}

func (s *Server) handleStatus(w http.ResponseWriter, r *http.Request) {
	key, _ := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !sameKey(key, s.AdminKey) {
		writeProblem(w, newProblem(http.StatusUnauthorized, "wrong_key", "This key is wrong."))
		return
	}
	status, err := s.status(r.Context())
	if err != nil {
		serverError(w, r, "read status", err)
		return
	}
	writeJSON(w, http.StatusOK, "application/json", status)
}

// sameKey takes the same time for every wrong key, so the time says nothing about ours.
func sameKey(got, want string) bool {
	a, b := sha256.Sum256([]byte(got)), sha256.Sum256([]byte(want))
	return subtle.ConstantTimeCompare(a[:], b[:]) == 1
}

func (s *Server) status(ctx context.Context) (statusResponse, error) {
	status := statusResponse{
		At:       s.Now().UTC(),
		MaxQueue: s.MaxQueue,
		Alerts:   alertStatus{s.AlertsOn, s.AlertJobs, s.AlertAISpend},
	}
	since, days, err := s.Jobs.Days(ctx)
	if err != nil {
		return status, err
	}
	status.Days = days
	if !since.IsZero() {
		since = since.UTC()
		status.CountedSince = &since
	}
	if status.Queues, err = s.queueLengths(ctx); err != nil {
		return status, err
	}
	if status.Running, err = s.Jobs.Running(ctx); err != nil {
		return status, err
	}
	if _, status.AISpendPaise, err = s.Jobs.AISpend(ctx); err != nil {
		return status, err
	}
	storageCtx, cancel := context.WithTimeout(ctx, storageTimeout)
	defer cancel()
	if usage, err := s.Storage.Usage(storageCtx, jobs.Root); err != nil {
		slog.Error("read storage use", "error", err)
	} else {
		status.Storage = &usage
	}
	return status, nil
}
