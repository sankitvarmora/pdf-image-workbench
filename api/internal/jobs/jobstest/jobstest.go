// Package jobstest has a job store with its own Redis and clock, for tests.
package jobstest

import (
	"sync"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
)

// Env is a store and what it runs on. Time stands still until Advance.
type Env struct {
	Jobs  *jobs.Store
	Redis *miniredis.Miniredis

	mu  sync.Mutex
	now time.Time
}

// New starts a store that stops at the end of the test.
func New(t *testing.T) *Env {
	t.Helper()
	env := &Env{Redis: miniredis.RunT(t), now: time.Now().Truncate(time.Second)}
	env.Redis.SetTime(env.now)
	client := redis.NewClient(&redis.Options{Addr: env.Redis.Addr()})
	t.Cleanup(func() { _ = client.Close() })
	env.Jobs = jobs.NewStore(client, env.Now)
	return env
}

// Now is the clock.
func (e *Env) Now() time.Time {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.now
}

// Advance moves the clock, and expires what Redis should expire.
func (e *Env) Advance(d time.Duration) {
	e.mu.Lock()
	e.now = e.now.Add(d)
	e.Redis.SetTime(e.now)
	e.mu.Unlock()
	e.Redis.FastForward(d)
}
