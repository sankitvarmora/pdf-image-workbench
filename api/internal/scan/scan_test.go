package scan

import (
	"bufio"
	"context"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"strings"
	"testing"
	"time"
)

// fakeClamd reads one file as clamd does, then answers.
func fakeClamd(t *testing.T, answer string, got chan<- string) string {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = listener.Close() })
	go func() {
		conn, err := listener.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		reader := bufio.NewReader(conn)
		command, _ := reader.ReadString(0)
		var file strings.Builder
		for {
			var size uint32
			if binary.Read(reader, binary.BigEndian, &size) != nil || size == 0 {
				break
			}
			_, _ = io.CopyN(&file, reader, int64(size))
		}
		got <- command + file.String()
		_, _ = io.WriteString(conn, answer)
	}()
	return listener.Addr().String()
}

func TestClamd(t *testing.T) {
	large := strings.Repeat("0123456789", 20_000)
	tests := []struct {
		name, file, answer string
		clean, infected    bool
	}{
		{"clean", "hello", "stream: OK\x00", true, false},
		{"empty file", "", "stream: OK\x00", true, false},
		{"several chunks", large, "stream: OK\x00", true, false},
		{"infected", "bad", "stream: Eicar-Test-Signature FOUND\x00", false, true},
		{"too large for clamd", "x", "INSTREAM size limit exceeded. ERROR\x00", false, false},
		{"no answer", "x", "", false, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := make(chan string, 1)
			err := Clamd{Addr: fakeClamd(t, tt.answer, got)}.Scan(context.Background(), strings.NewReader(tt.file))
			if (err == nil) != tt.clean || errors.Is(err, ErrInfected) != tt.infected {
				t.Errorf("err = %v", err)
			}
			if sent := <-got; sent != "zINSTREAM\x00"+tt.file {
				t.Errorf("clamd got %d bytes, want the command and the file", len(sent))
			}
		})
	}
}

func TestClamdIsDown(t *testing.T) {
	if err := (Clamd{Addr: "127.0.0.1:1"}).Scan(context.Background(), strings.NewReader("x")); err == nil {
		t.Error("a file counted as safe without a scan")
	}
}

func TestClamdHangs(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
	defer cancel()
	if err := (Clamd{Addr: listener.Addr().String()}).Scan(ctx, strings.NewReader("x")); err == nil {
		t.Error("a file counted as safe without an answer")
	}
}
