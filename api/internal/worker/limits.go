package worker

import "syscall"

// LimitTool sets what this process and the programs it starts may do. Call it before RunTool.
func LimitTool(maxFileBytes uint64) error {
	// A bad file can't make a program fill the disk.
	if err := syscall.Setrlimit(syscall.RLIMIT_FSIZE, &syscall.Rlimit{Cur: maxFileBytes, Max: maxFileBytes}); err != nil {
		return err
	}
	// A crash must not save its memory, which holds the visitor's file.
	return syscall.Setrlimit(syscall.RLIMIT_CORE, &syscall.Rlimit{})
}
