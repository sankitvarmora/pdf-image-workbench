package worker

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"syscall"
	"time"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/jobs"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
)

// Each job runs in a process of its own. A tool that hangs can be stopped, one that crashes
// or runs out of memory doesn't take the worker with it, and it never sees our keys.

// RunToolArg is the argument that makes a program run one tool and exit.
const RunToolArg = "run-tool"

// OutputFile is the name of the result.
const OutputFile = "out"

type toolRequest struct {
	Tool    string          `json:"tool"`
	Options json.RawMessage `json:"options"`
	Files   int             `json:"files"`
	Limits  config.Limits   `json:"limits"`
}

// toolMessage is one line of what a tool or the sandbox says while it works.
type toolMessage struct {
	Progress int           `json:"progress,omitempty"`
	Failure  *jobs.Failure `json:"failure,omitempty"`
	Done     bool          `json:"done,omitempty"`
}

// InputFile is the name of a file to work on, counted from 0.
func InputFile(index int) string { return "in-" + strconv.Itoa(index) }

// RunAlone runs one tool on the files in dir, which InputFile and OutputFile name. Its process has
// no network, and can't see the other processes. Linux does this for a user without rights, but
// Docker forbids it with its usual settings.
func RunAlone(ctx context.Context, dir, tool string, options json.RawMessage, files int, limits config.Limits, progress func(int)) error {
	return runChild(ctx, dir, toolRequest{tool, options, files, limits}, progress, func(attributes *syscall.SysProcAttr) {
		attributes.Cloneflags = syscall.CLONE_NEWUSER | syscall.CLONE_NEWNET | syscall.CLONE_NEWPID | syscall.CLONE_NEWIPC
		attributes.UidMappings = []syscall.SysProcIDMap{{ContainerID: os.Getuid(), HostID: os.Getuid(), Size: 1}}
		attributes.GidMappings = []syscall.SysProcIDMap{{ContainerID: os.Getgid(), HostID: os.Getgid(), Size: 1}}
	})
}

// runChild starts the process and waits for it. The process ends when ctx does. It returns
// a jobs.Failure when the tool fails, and another error when it couldn't start.
func runChild(ctx context.Context, dir string, request toolRequest, progress func(int), more ...func(*syscall.SysProcAttr)) error {
	program, err := os.Executable()
	if err != nil {
		return err
	}
	input, err := json.Marshal(request)
	if err != nil {
		return err
	}
	cmd := exec.CommandContext(ctx, program, RunToolArg)
	cmd.Dir = dir
	// Not our environment, because it holds the keys to Redis and the storage.
	cmd.Env = []string{
		"HOME=" + dir, "TMPDIR=" + dir, "PATH=" + os.Getenv("PATH"), "LANG=C.UTF-8",
	}
	// A group of its own, so the programs that a tool starts stop with it.
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	for _, change := range more {
		change(cmd.SysProcAttr)
	}
	cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
	cmd.WaitDelay = 5 * time.Second
	cmd.Stdin = bytes.NewReader(input)
	output, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	last := readMessages(output, progress)
	err = cmd.Wait()
	// Programs that the tool left behind.
	_ = syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
	switch {
	case ctx.Err() != nil:
		return context.Cause(ctx)
	case last.Failure != nil && !last.Failure.Known():
		return jobs.Failure{Code: jobs.CodeInternal}
	case last.Failure != nil:
		return *last.Failure
	case !last.Done:
		// A crash would only happen again, so don't retry.
		return fmt.Errorf("%w: tool stopped: %v", jobs.Failure{Code: jobs.CodeInternal}, err)
	}
	return nil
}

// readMessages passes the progress on until the end, and returns the message that ended it.
func readMessages(from io.Reader, progress func(int)) (last toolMessage) {
	lines := bufio.NewScanner(from)
	for lines.Scan() {
		var message toolMessage
		// A library may print something of its own.
		if json.Unmarshal(lines.Bytes(), &message) != nil {
			continue
		}
		if message.Done || message.Failure != nil {
			last = message
		} else {
			progress(min(max(message.Progress, 0), 100))
		}
	}
	return last
}

// RunTool is the other side of runChild. The program calls it when it gets RunToolArg, then
// exits with the returned code.
func RunTool(set tools.Set) int {
	messages := json.NewEncoder(os.Stdout)
	if err := runRequest(set, messages); err != nil {
		failure := jobs.Failure{Code: jobs.CodeInternal}
		errors.As(err, &failure)
		_ = messages.Encode(toolMessage{Failure: &failure})
		return 1
	}
	_ = messages.Encode(toolMessage{Done: true})
	return 0
}

func runRequest(set tools.Set, messages *json.Encoder) error {
	var request toolRequest
	if err := json.NewDecoder(os.Stdin).Decode(&request); err != nil {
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
		inputs[i] = filepath.Join(dir, InputFile(i))
	}
	return tool.Run(context.Background(), tools.Task{
		Inputs:   inputs,
		Output:   filepath.Join(dir, OutputFile),
		Options:  request.Options,
		Limits:   request.Limits,
		Progress: func(percent int) { _ = messages.Encode(toolMessage{Progress: percent}) },
	})
}
