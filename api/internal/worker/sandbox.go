package worker

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

// Each job runs in a process of its own. A tool that hangs can be stopped, one that crashes
// or runs out of memory doesn't take the worker with it, and it never sees our keys.

// RunToolArg is the argument that makes the worker program run one tool and exit.
const RunToolArg = "run-tool"

const outputFile = "out"

type toolRequest struct {
	Tool    string          `json:"tool"`
	Options json.RawMessage `json:"options"`
	Files   int             `json:"files"`
	Limits  config.Limits   `json:"limits"`
}

type toolMessage struct {
	Progress int           `json:"progress,omitempty"`
	Failure  *jobs.Failure `json:"failure,omitempty"`
}

func inputFile(index int) string { return "in-" + strconv.Itoa(index) }

// runTool starts the process and waits for it. The process ends when ctx does.
func (w *Worker) runTool(ctx context.Context, dir string, job jobs.Job, progress func(int)) error {
	program, err := os.Executable()
	if err != nil {
		return err
	}
	request, err := json.Marshal(toolRequest{job.Tool, job.Options, job.Files, w.Limits})
	if err != nil {
		return err
	}
	cmd := exec.CommandContext(ctx, program, RunToolArg)
	cmd.Dir = dir
	// Not our environment, because it holds the keys to Redis and the storage.
	cmd.Env = []string{"HOME=" + dir, "TMPDIR=" + dir}
	cmd.WaitDelay = 5 * time.Second
	input, err := cmd.StdinPipe()
	if err != nil {
		return err
	}
	output, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	_, _ = input.Write(request)
	_ = input.Close()

	var failure *jobs.Failure
	lines := bufio.NewScanner(output)
	for lines.Scan() {
		var message toolMessage
		// A library may print something of its own.
		if json.Unmarshal(lines.Bytes(), &message) != nil {
			continue
		}
		if message.Failure != nil {
			failure = message.Failure
		} else {
			progress(min(max(message.Progress, 0), 100))
		}
	}
	err = cmd.Wait()
	switch {
	case ctx.Err() != nil:
		return context.Cause(ctx)
	case failure != nil:
		return *failure
	case err != nil:
		// A crash would only happen again, so don't retry.
		return fmt.Errorf("%w: %w", jobs.Failure{Code: jobs.CodeInternal}, err)
	}
	return nil
}

// RunTool is the other side of runTool. The program calls it when it gets RunToolArg, then
// exits with the returned code.
func RunTool(set tools.Set) int {
	messages := json.NewEncoder(os.Stdout)
	if err := runRequest(set, messages); err != nil {
		failure := jobs.Failure{Code: jobs.CodeInternal}
		errors.As(err, &failure)
		_ = messages.Encode(toolMessage{Failure: &failure})
		return 1
	}
	return 0
}

func runRequest(set tools.Set, messages *json.Encoder) error {
	var request toolRequest
	data, err := io.ReadAll(os.Stdin)
	if err != nil {
		return err
	}
	if err := json.Unmarshal(data, &request); err != nil {
		return err
	}
	tool, found := set[request.Tool]
	if !found {
		return errors.New("unknown tool")
	}
	dir, err := os.Getwd()
	if err != nil {
		return err
	}
	inputs := make([]string, request.Files)
	for i := range inputs {
		inputs[i] = filepath.Join(dir, inputFile(i))
	}
	return tool.Run(context.Background(), tools.Task{
		Inputs:   inputs,
		Output:   filepath.Join(dir, outputFile),
		Options:  request.Options,
		Limits:   request.Limits,
		Progress: func(percent int) { _ = messages.Encode(toolMessage{Progress: percent}) },
	})
}
