// Package botcheck checks that an upload comes from a person, with Cloudflare Turnstile. The
// person sees nothing of it. Only uploads to our server need it, never a tool in the browser.
package botcheck

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"
)

// ErrFailed means that the token is missing, wrong, used or too old.
var ErrFailed = errors.New("bot check failed")

// Checker looks at the token that the page got.
type Checker interface {
	// Check returns ErrFailed for a bad token, and another error when it couldn't find out.
	Check(ctx context.Context, token string) error
}

// Off lets everyone in, for local use.
type Off struct{}

// Check always passes.
func (Off) Check(context.Context, string) error { return nil }

// maxToken is the longest token that Cloudflare makes.
const maxToken = 2048

// Turnstile asks Cloudflare.
type Turnstile struct {
	secret string
	// URL is Cloudflare's address. Tests change it.
	URL    string
	hosts  []string
	client *http.Client
}

// NewTurnstile takes the widget's secret key, and the hosts of the websites that may ask for
// tokens. Without hosts, tokens from any website count, which Cloudflare's test keys need.
func NewTurnstile(secret string, hosts ...string) *Turnstile {
	return &Turnstile{
		hosts:  hosts,
		secret: secret,
		URL:    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

// Check sends only the token. Cloudflare can also take the visitor's address, but it doesn't
// need it.
func (t *Turnstile) Check(ctx context.Context, token string) error {
	if token == "" || len(token) > maxToken {
		return ErrFailed
	}
	form := url.Values{"secret": {t.secret}, "response": {token}}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, t.URL, strings.NewReader(form.Encode()))
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	response, err := t.client.Do(request)
	if err != nil {
		return fmt.Errorf("ask Turnstile: %w", err)
	}
	defer response.Body.Close()
	var answer struct {
		Success  bool     `json:"success"`
		Hostname string   `json:"hostname"`
		Errors   []string `json:"error-codes"`
	}
	if err := json.NewDecoder(io.LimitReader(response.Body, 64<<10)).Decode(&answer); err != nil {
		return fmt.Errorf("ask Turnstile: status %d: %w", response.StatusCode, err)
	}
	if answer.Success {
		// The widget's settings say this too, but they can be left too open.
		if len(t.hosts) > 0 && !slices.Contains(t.hosts, answer.Hostname) {
			return ErrFailed
		}
		return nil
	}
	// Anything else, such as a wrong secret key, is our mistake or Cloudflare's.
	if len(answer.Errors) > 0 && !slices.ContainsFunc(answer.Errors, func(code string) bool {
		return code != "invalid-input-response" && code != "missing-input-response" && code != "timeout-or-duplicate"
	}) {
		return ErrFailed
	}
	return fmt.Errorf("ask Turnstile: %s", strings.Join(answer.Errors, ", "))
}
