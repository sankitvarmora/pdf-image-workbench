// Package jobs holds the state of processing jobs and their queue, both in Redis.
package jobs

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"
)

// Status is where a job is in its life.
type Status string

// A job is reserved before its files are sent. Then it goes from uploading to queued, running,
// and done or failed. It goes back to queued when its worker stops.
const (
	Reserved  Status = "reserved"
	Uploading Status = "uploading"
	Queued    Status = "queued"
	Running   Status = "running"
	Done      Status = "done"
	Failed    Status = "failed"
)

// Root is the start of every storage key.
const Root = "jobs/"

// Job is one request to process files. It never holds file names or an address.
type Job struct {
	ID   string
	Tool string
	// Queue is the engine whose workers can run the job.
	Queue   string
	Options json.RawMessage
	Files   int
	// Bytes is the size of all files together, as announced before the upload.
	Bytes     int64
	Status    Status
	Progress  int
	Failure   Failure
	CreatedAt time.Time
	ExpiresAt time.Time
	// Attempt counts the times a worker has started the job. Only the latest may change it.
	Attempt int

	tokenHash string
}

// New makes a job and the secret token that its owner must send to read it.
func New(tool string, now time.Time, ttl time.Duration) (job Job, token string) {
	id, secret := make([]byte, 16), make([]byte, 32)
	// These never fail. See the docs of crypto/rand.
	_, _ = rand.Read(id)
	_, _ = rand.Read(secret)
	token = base64.RawURLEncoding.EncodeToString(secret)
	now = now.Truncate(time.Second)
	return Job{
		ID:        hex.EncodeToString(id),
		Tool:      tool,
		Status:    Reserved,
		CreatedAt: now,
		ExpiresAt: now.Add(ttl),
		tokenHash: hashToken(token),
	}, token
}

// Owns reports whether the token is the one made with this job.
func (j Job) Owns(token string) bool {
	return subtle.ConstantTimeCompare([]byte(hashToken(token)), []byte(j.tokenHash)) == 1
}

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// Prefix starts the storage key of all the job's files. It holds the time the job was
// made, so old files can be found even when Redis has lost the job.
func (j Job) Prefix() string {
	return fmt.Sprintf("%s%d-%s/", Root, j.CreatedAt.Unix(), j.ID)
}

// InputPrefix starts the key of every uploaded file.
func (j Job) InputPrefix() string { return j.Prefix() + "in/" }

// InputKey is the key of one uploaded file, counted from 0.
func (j Job) InputKey(index int) string { return j.InputPrefix() + strconv.Itoa(index) }

// OutputKey is the key of the result.
func (j Job) OutputKey() string { return j.Prefix() + "out/0" }

// KeyTime reads the time a job was made from the key of one of its files.
func KeyTime(key string) (time.Time, bool) {
	name, found := strings.CutPrefix(key, Root)
	seconds, _, dash := strings.Cut(name, "-")
	unix, err := strconv.ParseInt(seconds, 10, 64)
	if !found || !dash || err != nil {
		return time.Time{}, false
	}
	return time.Unix(unix, 0), true
}

// Failure says why a job failed. It is an error, so tools can return it.
type Failure struct {
	Code string `json:"code"`
	// File is the number of the file that caused it, counted from 1. 0 when none did.
	File int `json:"file,omitempty"`
}

func (f Failure) Error() string { return f.Code }

// Known is false for a code that isn't ours. A tool that a bad file took over can send any text
// as its code, which must not get into our log or our answers.
func (f Failure) Known() bool {
	switch f.Code {
	case CodeDamaged, CodeLocked, CodePages, CodeVirus, CodeTimeout, CodeUnread, CodeNoText,
		CodeHasText, CodePicture, CodeUnpacked, CodeInternal:
		return f.File >= 0
	}
	return false
}

// The codes that a Failure can have.
const (
	CodeDamaged  = "file_damaged"
	CodeLocked   = "file_has_password"
	CodePages    = "too_many_pages"
	CodeVirus    = "virus_found"
	CodeTimeout  = "took_too_long"
	CodeUnread   = "file_unreadable"
	CodeNoText   = "no_text_found"
	CodeHasText  = "text_already_there"
	CodePicture  = "picture_too_large"
	CodeUnpacked = "unpacks_too_large"
	CodeInternal = "processing_failed"
)

// Message explains the failure to the person who sent this many files.
func (f Failure) Message(files int) string {
	file := "A file"
	switch {
	case files == 1:
		file = "This file"
	case f.File > 0:
		file = fmt.Sprintf("File %d", f.File)
	}
	switch f.Code {
	case CodeDamaged:
		return file + " is damaged and can't be read. Try again without it, or with another copy."
	case CodeLocked:
		return file + " has a password. Unlock it first, then try again."
	case CodePages:
		return file + " has too many pages. Split it first, then try again."
	case CodePicture:
		return file + " has a picture with far too many pixels. Make the picture smaller, then try again."
	case CodeUnpacked:
		return file + " unpacks to far more than its own size, so it wasn't opened. Save it again in the program that made it, then try again."
	case CodeVirus:
		return file + " looks unsafe, so it wasn't opened. Your files have been deleted."
	case CodeUnread:
		return file + " can't be opened. It may be damaged, have a password, or be another type of file than its name says."
	case CodeNoText:
		return "We found no words in this file. Try a sharper scan, or another language."
	case CodeHasText:
		return "You can already select and search the words in this file, so there's nothing to do."
	case CodeTimeout:
		return "This took too long, so it was stopped. Try again with smaller files."
	default:
		return "Something went wrong on our side. Try again in a few minutes."
	}
}
