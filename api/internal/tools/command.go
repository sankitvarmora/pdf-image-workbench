package tools

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
)

// runProgram starts a program and returns what it prints. Its errors never go to the
// visitor or the log, because they can have words from the file.
func runProgram(ctx context.Context, name string, args ...string) ([]byte, error) {
	var output bytes.Buffer
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.Stdout = &output
	// Several Tesseracts run at once, one on each processor. With more threads each, they
	// wait for each other and take many times longer.
	cmd.Env = append(os.Environ(), "OMP_THREAD_LIMIT=1")
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("%s: %w", name, err)
	}
	return output.Bytes(), nil
}
