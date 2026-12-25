package botcheck

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestTurnstile(t *testing.T) {
	tests := []struct {
		name, token, answer string
		// want is "ok", "failed" or "unknown".
		want  string
		asked bool
	}{
		{"person", "token", `{"success":true}`, "ok", true},
		{"no token", "", "", "failed", false},
		{"long token", strings.Repeat("x", 3000), "", "failed", false},
		{"wrong token", "token", `{"success":false,"error-codes":["invalid-input-response"]}`, "failed", true},
		{"used token", "token", `{"success":false,"error-codes":["timeout-or-duplicate"]}`, "failed", true},
		{"wrong secret", "token", `{"success":false,"error-codes":["invalid-input-secret"]}`, "unknown", true},
		{"no reason", "token", `{"success":false}`, "unknown", true},
		{"error page", "token", `<html>`, "unknown", true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			asked := false
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				asked = true
				_ = r.ParseForm()
				// Nothing about the visitor is sent.
				if len(r.PostForm) != 2 || r.PostForm.Get("secret") != "key" || r.PostForm.Get("response") != tt.token {
					t.Errorf("form = %v", r.PostForm)
				}
				_, _ = io.WriteString(w, tt.answer)
			}))
			defer server.Close()
			turnstile := NewTurnstile("key")
			turnstile.URL = server.URL
			err := turnstile.Check(context.Background(), tt.token)
			got := "unknown"
			if err == nil {
				got = "ok"
			} else if errors.Is(err, ErrFailed) {
				got = "failed"
			}
			if got != tt.want || asked != tt.asked {
				t.Errorf("Check = %v, asked = %v", err, asked)
			}
		})
	}

	for host, want := range map[string]error{"papertuck.example": nil, "other.example": ErrFailed, "": ErrFailed} {
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			_, _ = io.WriteString(w, `{"success":true,"hostname":"`+host+`"}`)
		}))
		turnstile := NewTurnstile("key", "papertuck.example")
		turnstile.URL = server.URL
		if err := turnstile.Check(context.Background(), "token"); !errors.Is(err, want) {
			t.Errorf("token from %q: %v, want %v", host, err, want)
		}
		server.Close()
	}

	server := httptest.NewServer(nil)
	server.Close()
	turnstile := NewTurnstile("key")
	turnstile.URL = server.URL
	if err := turnstile.Check(context.Background(), "token"); err == nil || errors.Is(err, ErrFailed) {
		t.Errorf("without a connection: %v", err)
	}
}
