package jobs

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"time"

	"github.com/redis/go-redis/v9"
)

const (
	queuePrefix = "papertuck:queue:"
	runningKey  = "papertuck:running"
	jobPrefix   = "papertuck:job:"
	ratePrefix  = "papertuck:rate:"
	// The unfinished jobs of one visitor.
	visitorPrefix = "papertuck:visitor:"

	// maxAttempts is how often a job may start before it counts as failed.
	maxAttempts = 3
)

// ErrNotFound means the job never existed or has expired.
var ErrNotFound = errors.New("job not found")

// ErrLost means another worker has the job now, or it has expired.
var ErrLost = errors.New("job lost")

// Store keeps jobs in Redis. Redis deletes a job by itself when it expires.
//
// Waiting jobs are in a list per queue. Running ones are in a sorted set, scored by the time their
// worker must report by. After that time `Recover` gives the job to another worker.
type Store struct {
	redis redis.UniversalClient
	now   func() time.Time
}

// NewStore uses `now` as its clock.
func NewStore(client redis.UniversalClient, now func() time.Time) *Store {
	return &Store{redis: client, now: now}
}

// Ping checks the connection.
func (s *Store) Ping(ctx context.Context) error { return s.redis.Ping(ctx).Err() }

// Share is how many unfinished jobs a visitor, or a group of them, may have.
type Share struct {
	Key  string
	Most int
}

// Saves a job if each of its two shares has room. KEYS[1] and KEYS[2] are their sets, and ARGV[1]
// and ARGV[2] their limits. A set can hold finished jobs, which are taken out here. It returns
// the number of the full share, or 0.
var reserveScript = redis.NewScript(`
local open = {reserved = true, uploading = true, queued = true, running = true}
for share = 1, 2 do
  local count = 0
  for _, id in ipairs(redis.call('SMEMBERS', KEYS[share])) do
    if open[redis.call('HGET', ARGV[3] .. id, 'status') or ''] then
      count = count + 1
    else
      redis.call('SREM', KEYS[share], id)
    end
  end
  if count >= tonumber(ARGV[share]) then return share end
end
redis.call('HSET', KEYS[3], unpack(ARGV, 7))
redis.call('EXPIREAT', KEYS[3], ARGV[5])
for share = 1, 2 do
  redis.call('SADD', KEYS[share], ARGV[4])
  redis.call('EXPIREAT', KEYS[share], ARGV[6])
end
return 0`)

// Reserve saves a job whose files are still to come. If the visitor or their range of addresses
// has too many unfinished jobs, it saves nothing and returns the share that is full. The job is
// forgotten if StartUpload doesn't come within the time to start.
func (s *Store) Reserve(ctx context.Context, job Job, visitor, addresses Share, toStart time.Duration) (full *Share, err error) {
	options := string(job.Options)
	if options == "" {
		options = "{}"
	}
	keys := []string{visitorPrefix + visitor.Key, visitorPrefix + "range:" + addresses.Key, jobPrefix + job.ID}
	number, err := reserveScript.Run(ctx, s.redis, keys,
		visitor.Most, addresses.Most, jobPrefix, job.ID, s.now().Add(toStart).Unix(), job.ExpiresAt.Unix(),
		"tool", job.Tool,
		"queue", job.Queue,
		"options", options,
		"files", job.Files,
		"bytes", job.Bytes,
		"status", string(Reserved),
		"token", job.tokenHash,
		"created", job.CreatedAt.Unix(),
		"expires", job.ExpiresAt.Unix(),
	).Int()
	switch {
	case err != nil:
		return nil, err
	case number == 1:
		return &visitor, nil
	case number == 2:
		return &addresses, nil
	}
	return nil, nil
}

// Moves a job from one status to the next, and says when to forget it. With more keys, it also
// puts the job in its queue and counts it.
var advanceScript = redis.NewScript(`
if redis.call('HGET', KEYS[1], 'status') ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'status', ARGV[2])
redis.call('EXPIREAT', KEYS[1], ARGV[3])
if KEYS[2] then
  redis.call('RPUSH', KEYS[2], ARGV[4])
  redis.call('HINCRBY', KEYS[3], redis.call('HGET', KEYS[1], 'tool'), 1)
  redis.call('EXPIRE', KEYS[3], ARGV[6])
  redis.call('SET', KEYS[4], ARGV[5], 'NX')
end
return 1`)

func (s *Store) advance(ctx context.Context, from, to Status, forget time.Time, id string, keys ...string) error {
	changed, err := advanceScript.Run(ctx, s.redis, append([]string{jobPrefix + id}, keys...),
		string(from), string(to), forget.Unix(), id, s.now().Unix(), int(keepDay.Seconds())).Bool()
	if err == nil && !changed {
		return ErrNotFound
	}
	return err
}

// StartUpload keeps a reserved job for as long as its upload may take. Only one upload can
// start. Any other gets ErrNotFound.
func (s *Store) StartUpload(ctx context.Context, job Job, limit time.Duration) error {
	return s.advance(ctx, Reserved, Uploading, s.now().Add(limit), job.ID)
}

// Enqueue puts an uploaded job at the end of its queue. It returns ErrNotFound when the job
// was deleted during the upload.
func (s *Store) Enqueue(ctx context.Context, job Job) error {
	return s.advance(ctx, Uploading, Queued, job.ExpiresAt, job.ID,
		queuePrefix+job.Queue, dayPrefix+dayOf(s.now()), sinceKey)
}

// Get reads a job.
func (s *Store) Get(ctx context.Context, id string) (Job, error) {
	fields, err := s.redis.HGetAll(ctx, jobPrefix+id).Result()
	if err != nil {
		return Job{}, err
	}
	if len(fields) == 0 {
		return Job{}, ErrNotFound
	}
	job := Job{
		ID:        id,
		Tool:      fields["tool"],
		Queue:     fields["queue"],
		Options:   json.RawMessage(fields["options"]),
		Status:    Status(fields["status"]),
		Failure:   Failure{Code: fields["error"]},
		tokenHash: fields["token"],
	}
	job.Files, _ = strconv.Atoi(fields["files"])
	job.Bytes, _ = strconv.ParseInt(fields["bytes"], 10, 64)
	job.Progress, _ = strconv.Atoi(fields["progress"])
	job.Attempt, _ = strconv.Atoi(fields["attempt"])
	job.Failure.File, _ = strconv.Atoi(fields["errorFile"])
	created, errCreated := strconv.ParseInt(fields["created"], 10, 64)
	expires, errExpires := strconv.ParseInt(fields["expires"], 10, 64)
	if err := errors.Join(errCreated, errExpires); err != nil {
		return Job{}, fmt.Errorf("read job: %w", err)
	}
	job.CreatedAt, job.ExpiresAt = time.Unix(created, 0), time.Unix(expires, 0)
	return job, nil
}

// Delete forgets a job. A worker that runs it finds out at its next heartbeat.
func (s *Store) Delete(ctx context.Context, job Job) error {
	_, err := s.redis.TxPipelined(ctx, func(pipe redis.Pipeliner) error {
		pipe.Del(ctx, jobPrefix+job.ID)
		pipe.LRem(ctx, queuePrefix+job.Queue, 1, job.ID)
		pipe.ZRem(ctx, runningKey, job.ID)
		return nil
	})
	return err
}

// QueueLength counts the jobs that wait in a queue.
func (s *Store) QueueLength(ctx context.Context, queue string) (int64, error) {
	return s.redis.LLen(ctx, queuePrefix+queue).Result()
}

// Takes the next job that hasn't expired.
var claimScript = redis.NewScript(`
while true do
  local id = redis.call('LPOP', KEYS[1])
  if not id then return false end
  local key = ARGV[1] .. id
  if redis.call('EXISTS', key) == 1 then
    redis.call('HINCRBY', key, 'attempt', 1)
    redis.call('HSET', key, 'status', 'running', 'progress', 0)
    redis.call('ZADD', KEYS[2], ARGV[2], id)
    return id
  end
end`)

// Claim takes the next job from the queue. The worker must call Heartbeat within the lease.
// The second result is false when nothing waits.
func (s *Store) Claim(ctx context.Context, queue string, lease time.Duration) (Job, bool, error) {
	id, err := claimScript.Run(ctx, s.redis, []string{queuePrefix + queue, runningKey},
		jobPrefix, s.after(lease)).Text()
	if errors.Is(err, redis.Nil) {
		return Job{}, false, nil
	}
	if err != nil {
		return Job{}, false, err
	}
	job, err := s.Get(ctx, id)
	if errors.Is(err, ErrNotFound) {
		return Job{}, false, nil
	}
	return job, err == nil, err
}

// Changes a job only if this attempt still has it. Fields come after the third argument.
// The job leaves the running set when the third argument is empty.
var updateScript = redis.NewScript(`
local state = redis.call('HMGET', KEYS[1], 'status', 'attempt')
if state[1] ~= 'running' or state[2] ~= ARGV[2] then return 0 end
if ARGV[3] == '' then
  redis.call('ZREM', KEYS[2], ARGV[1])
else
  redis.call('ZADD', KEYS[2], ARGV[3], ARGV[1])
end
redis.call('HSET', KEYS[1], unpack(ARGV, 4))
return 1`)

func (s *Store) update(ctx context.Context, job Job, reportBy string, fields ...any) error {
	args := append([]any{job.ID, job.Attempt, reportBy}, fields...)
	changed, err := updateScript.Run(ctx, s.redis,
		[]string{jobPrefix + job.ID, runningKey}, args...).Int()
	if err == nil && changed == 0 {
		return ErrLost
	}
	return err
}

// Heartbeat saves the progress and keeps the job for another lease.
func (s *Store) Heartbeat(ctx context.Context, job Job, progress int, lease time.Duration) error {
	return s.update(ctx, job, s.after(lease), "progress", progress)
}

// Complete marks the job as done.
func (s *Store) Complete(ctx context.Context, job Job) error {
	return s.update(ctx, job, "", "status", string(Done), "progress", 100)
}

// Fail marks the job as failed for good.
func (s *Store) Fail(ctx context.Context, job Job, failure Failure) error {
	return s.update(ctx, job, "", "status", string(Failed), "error", failure.Code, "errorFile", failure.File)
}

// Retry gives the job up. Recover queues it again after the delay.
func (s *Store) Retry(ctx context.Context, job Job, delay time.Duration) error {
	return s.update(ctx, job, s.after(delay), "progress", 0)
}

var recoverScript = redis.NewScript(`
local ids = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', ARGV[2])
for _, id in ipairs(ids) do
  redis.call('ZREM', KEYS[1], id)
  local key = ARGV[1] .. id
  local attempt = redis.call('HGET', key, 'attempt')
  if attempt then
    if tonumber(attempt) >= tonumber(ARGV[3]) then
      redis.call('HSET', key, 'status', 'failed', 'error', ARGV[4])
    else
      redis.call('HSET', key, 'status', 'queued', 'progress', 0)
      redis.call('RPUSH', ARGV[5] .. redis.call('HGET', key, 'queue'), id)
    end
  end
end
return #ids`)

// Recover queues jobs again when their worker stopped reporting, and fails those that have
// used all their attempts. It returns how many it found.
func (s *Store) Recover(ctx context.Context) (int, error) {
	return recoverScript.Run(ctx, s.redis, []string{runningKey},
		jobPrefix, s.after(0), maxAttempts, CodeInternal, queuePrefix).Int()
}

var rateScript = redis.NewScript(`
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return {count, redis.call('PTTL', KEYS[1])}`)

// Allow counts one request and reports whether it is within the limit. If not, it returns
// how long to wait. Redis forgets the key when the window ends.
func (s *Store) Allow(ctx context.Context, key string, count int, window time.Duration) (bool, time.Duration, error) {
	result, err := rateScript.Run(ctx, s.redis, []string{ratePrefix + key}, window.Milliseconds()).Int64Slice()
	if err != nil {
		return false, 0, err
	}
	return result[0] <= int64(count), time.Duration(result[1]) * time.Millisecond, nil
}

func (s *Store) after(wait time.Duration) string {
	return strconv.FormatInt(s.now().Add(wait).UnixMilli(), 10)
}
