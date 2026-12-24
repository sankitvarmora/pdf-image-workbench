// Command sandbox runs tools for one worker, in a container without a network.
package main

import (
	"errors"
	"io/fs"
	"log/slog"
	"net"
	"os"
	"path/filepath"
	"syscall"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/tools"
	"github.com/sankitvarmora/pdf-image-workbench/api/internal/worker"
)

// maxFileBytes is the largest file that a tool can write.
const maxFileBytes = 1 << 30

func main() {
	if len(os.Args) == 2 && os.Args[1] == worker.RunToolArg {
		// A bad file can't make a program fill the disk.
		limit := syscall.Rlimit{Cur: maxFileBytes, Max: maxFileBytes}
		if err := syscall.Setrlimit(syscall.RLIMIT_FSIZE, &limit); err != nil {
			slog.Error("limit file size", "error", err)
			os.Exit(1)
		}
		os.Exit(worker.RunTool(tools.All()))
	}
	if err := run(); err != nil {
		slog.Error("sandbox stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	socket := os.Getenv("SANDBOX_SOCKET")
	if socket == "" {
		return errors.New("SANDBOX_SOCKET is not set")
	}
	// Left over from the container before this one.
	if err := os.Remove(socket); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	listener, err := net.Listen("unix", socket)
	if err != nil {
		return err
	}
	slog.Info("sandbox started")
	return worker.Sandbox{
		WorkDir: filepath.Dir(socket),
		KillAll: os.Getenv("SANDBOX_KILL_ALL") == "true",
	}.Serve(listener)
}
