package tools

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
)

// runProgram starts a program and returns what it prints. Its errors never go to the
// visitor or the log, because they can have words from the file.
func runProgram(ctx context.Context, name string, args ...string) ([]byte, error) {
	output := limitedBuffer{left: maxOutput}
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.Stdout = &output
	// Several Tesseracts run at once, one on each processor. With more threads each, they
	// wait for each other and take many times longer.
	cmd.Env = append(os.Environ(), "OMP_THREAD_LIMIT=1")
	err := cmd.Run()
	if output.left < 0 {
		return nil, fmt.Errorf("%s: %w", name, errMuchOutput)
	}
	if err != nil {
		return nil, fmt.Errorf("%s: %w", name, err)
	}
	return output.content.Bytes(), nil
}

// maxOutput is far more than the text of the longest book. A small PDF can draw the same words
// millions of times.
const maxOutput = 64 << 20

var errMuchOutput = errors.New("too much output")

// limitedBuffer keeps what a program prints. The program stops when it prints too much.
type limitedBuffer struct {
	content bytes.Buffer
	left    int
}

func (b *limitedBuffer) Write(p []byte) (int, error) {
	if b.left -= len(p); b.left < 0 {
		return 0, errMuchOutput
	}
	return b.content.Write(p)
}
