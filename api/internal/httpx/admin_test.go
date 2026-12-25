package httpx

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

const adminKey = "a-long-key-for-the-tests-of-the-page"

func statusRequest(authorization string) *http.Request {
	request := httptest.NewRequest(http.MethodGet, "/admin/status", nil)
	if authorization != "" {
		request.Header.Set("Authorization", authorization)
	}
	return request
}

func TestStatusNeedsTheKey(t *testing.T) {
	api := newTestAPI(t)
	// Without a key in the environment there is no page, also not for an empty key.
	for _, authorization := range []string{"", "Bearer ", "Bearer " + adminKey} {
		if response, _ := api.send(statusRequest(authorization)); response.Code != http.StatusNotFound {
			t.Errorf("no key set, %q = %d, want 404", authorization, response.Code)
		}
	}
	api.AdminKey = adminKey
	for _, authorization := range []string{"", "Bearer ", "Bearer wrong", "Bearer " + adminKey + "x"} {
		response, body := api.send(statusRequest(authorization))
		wantProblem(t, response, body, http.StatusUnauthorized, "wrong_key")
	}
	// The key works only in the header, because addresses end up in logs.
	response, body := api.send(httptest.NewRequest(http.MethodGet, "/admin/status?key="+adminKey, nil))
	wantProblem(t, response, body, http.StatusUnauthorized, "wrong_key")

	if response, _ := api.send(statusRequest("Bearer " + adminKey)); response.Code != http.StatusOK ||
		response.Header().Get("Cache-Control") != "no-store" {
		t.Errorf("right key = %d %v", response.Code, response.Header())
	}
	for range adminRate.Count {
		response, _ = api.send(statusRequest("Bearer wrong"))
	}
	if response.Code != http.StatusTooManyRequests {
		t.Errorf("after many tries = %d, want 429", response.Code)
	}
}

func TestStatus(t *testing.T) {
	api := newTestAPI(t)
	api.AdminKey, api.AlertsOn, api.AlertJobs, api.AlertAISpend = adminKey, true, 1000, 500
	api.create(t)
	api.create(t)
	api.reserve(t)
	if err := api.Jobs.AddAISpend(t.Context(), 1250); err != nil {
		t.Fatal(err)
	}

	read := func() (status statusResponse) {
		t.Helper()
		response, _ := api.send(statusRequest("Bearer " + adminKey))
		if err := json.Unmarshal(response.Body.Bytes(), &status); err != nil || response.Code != http.StatusOK {
			t.Fatalf("%d %s", response.Code, response.Body)
		}
		return status
	}
	status := read()
	if len(status.Days) != 1 || status.Days[0].Tools["merge-pdf"] != 2 || status.CountedSince == nil {
		t.Errorf("days = %+v since %v", status.Days, status.CountedSince)
	}
	if status.Queues[tools.GoEngine] != 2 || len(status.Queues) != 3 || status.MaxQueue != 5 {
		t.Errorf("queues = %v of %d", status.Queues, status.MaxQueue)
	}
	if status.Storage == nil || status.Storage.Files != 4 || status.Storage.Bytes != int64(4*len(pdf)) {
		t.Errorf("storage = %+v", status.Storage)
	}
	if status.AISpendPaise != 1250 || status.Alerts != (alertStatus{true, 1000, 500}) {
		t.Errorf("AI spend = %d, alerts = %+v", status.AISpendPaise, status.Alerts)
	}

	// The page is needed most when something is broken.
	api.storage.Break(errors.New("storage is down"))
	if status := read(); status.Storage != nil || status.Days[0].Jobs != 2 {
		t.Errorf("with broken storage = %+v", status)
	}
}
