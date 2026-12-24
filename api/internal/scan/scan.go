// Package scan checks uploaded files for viruses.
package scan

import (
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net"
	"strings"
)

// ErrInfected means the scanner found something in the file.
var ErrInfected = errors.New("infected file")

// Scanner is the hook for a virus scanner. It returns ErrInfected for an unsafe file, and
// any other error when it couldn't check it. Such a file must not be processed.
type Scanner interface {
	Scan(ctx context.Context, file io.Reader) error
}

// Off accepts every file. It is used when no scanner is set up.
type Off struct{}

// Scan implements Scanner.
func (Off) Scan(context.Context, io.Reader) error { return nil }

// Clamd asks a ClamAV daemon. It runs apart from this service, because ClamAV is GPL.
type Clamd struct{ Addr string }

// Scan implements Scanner. It uses clamd's INSTREAM command: chunks with their length in
// front, then a chunk of length 0.
func (c Clamd) Scan(ctx context.Context, file io.Reader) error {
	var dialer net.Dialer
	conn, err := dialer.DialContext(ctx, "tcp", c.Addr)
	if err != nil {
		return fmt.Errorf("clamd: %w", err)
	}
	defer conn.Close()
	stop := context.AfterFunc(ctx, func() { _ = conn.Close() })
	defer stop()

	// clamd can answer and hang up before it has the whole file, so a failed write alone
	// says nothing. The answer decides.
	sendErr := send(conn, file)
	answer, err := io.ReadAll(io.LimitReader(conn, 4096))
	text := strings.TrimRight(string(answer), "\x00\n")
	switch {
	case strings.HasSuffix(text, " FOUND"):
		return ErrInfected
	case sendErr == nil && err == nil && strings.HasSuffix(text, ": OK"):
		return nil
	default:
		return fmt.Errorf("clamd: answer %q: %w", text, errors.Join(sendErr, err, errors.New("file not checked")))
	}
}

func send(conn io.Writer, file io.Reader) error {
	if _, err := io.WriteString(conn, "zINSTREAM\x00"); err != nil {
		return err
	}
	chunk := make([]byte, 4+64<<10)
	for {
		n, err := io.ReadFull(file, chunk[4:])
		if n > 0 {
			binary.BigEndian.PutUint32(chunk, uint32(n))
			if _, err := conn.Write(chunk[:4+n]); err != nil {
				return err
			}
		}
		if err == io.EOF || err == io.ErrUnexpectedEOF {
			_, err := conn.Write(make([]byte, 4))
			return err
		}
		if err != nil {
			return err
		}
	}
}
