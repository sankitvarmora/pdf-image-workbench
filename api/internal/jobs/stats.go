package jobs

import (
	"context"
	"errors"
	"strconv"
	"time"

	"github.com/redis/go-redis/v9"
)

// Counts for the status page and the alerts. They hold numbers only, nothing about visitors.
// Like the jobs, they are lost when Redis restarts.

const (
	dayPrefix   = "papertuck:day:"
	sinceKey    = "papertuck:counted-since"
	spendPrefix = "papertuck:ai-spend:"
	alertPrefix = "papertuck:alert:"

	// daysShown is how many days Days returns, today included.
	daysShown = 30
	keepDay   = (daysShown + 1) * 24 * time.Hour
	keepMonth = 62 * 24 * time.Hour
)

// India is where our days and months start at midnight.
var India = time.FixedZone("IST", 5*60*60+30*60)

func dayOf(at time.Time) string { return at.In(India).Format(time.DateOnly) }

// Day counts the jobs whose files came in on one day.
type Day struct {
	Date  string           `json:"date"`
	Jobs  int64            `json:"jobs"`
	Tools map[string]int64 `json:"tools"`
}

// Days returns the last days, today always first. It leaves out days from before `since`, because
// nothing is known about them. `since` is zero when no job was counted yet.
func (s *Store) Days(ctx context.Context) (since time.Time, days []Day, err error) {
	first, err := s.redis.Get(ctx, sinceKey).Int64()
	if err != nil && !errors.Is(err, redis.Nil) {
		return time.Time{}, nil, err
	}
	now := s.now()
	oldest := dayOf(now)
	if err == nil {
		since = time.Unix(first, 0)
		oldest = dayOf(since)
	}
	for ago := range daysShown {
		day := Day{Date: dayOf(now.AddDate(0, 0, -ago)), Tools: map[string]int64{}}
		if ago > 0 && day.Date < oldest {
			break
		}
		counts, err := s.redis.HGetAll(ctx, dayPrefix+day.Date).Result()
		if err != nil {
			return time.Time{}, nil, err
		}
		for tool, text := range counts {
			count, err := strconv.ParseInt(text, 10, 64)
			if err != nil {
				return time.Time{}, nil, err
			}
			day.Tools[tool] = count
			day.Jobs += count
		}
		days = append(days, day)
	}
	return since, days, nil
}

// Running counts the jobs that workers have now, or will try again soon.
func (s *Store) Running(ctx context.Context) (int64, error) {
	return s.redis.ZCard(ctx, runningKey).Result()
}

func (s *Store) month() string { return s.now().In(India).Format("2006-01") }

// AddAISpend records what a paid AI service cost, in paise. Nothing calls it, because no tool
// uses such a service. Before one does, keep the sums in a database: here they are lost when
// Redis restarts. Also change the text on the status page.
func (s *Store) AddAISpend(ctx context.Context, paise int64) error {
	key := spendPrefix + s.month()
	_, err := s.redis.TxPipelined(ctx, func(pipe redis.Pipeliner) error {
		pipe.IncrBy(ctx, key, paise)
		pipe.Expire(ctx, key, keepMonth)
		return nil
	})
	return err
}

// AISpend is the sum of this month, in paise. The month looks like 2026-12.
func (s *Store) AISpend(ctx context.Context) (month string, paise int64, err error) {
	month = s.month()
	paise, err = s.redis.Get(ctx, spendPrefix+month).Int64()
	if errors.Is(err, redis.Nil) {
		err = nil
	}
	return month, paise, err
}

// Once runs `do` if no server has done it before under this name. When it fails, it can be
// tried again.
func (s *Store) Once(ctx context.Context, name string, do func() error) error {
	key := alertPrefix + name
	// Short, in case this server stops before the end.
	mine, err := s.redis.SetNX(ctx, key, 1, 2*time.Minute).Result()
	if err != nil || !mine {
		return err
	}
	if err := do(); err != nil {
		return errors.Join(err, s.redis.Del(ctx, key).Err())
	}
	return s.redis.Set(ctx, key, 1, keepMonth).Err()
}
