package tools

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
)

func startBrowser(ctx context.Context, dir string) (*browser, error) {
	theirAsks, asks, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	answers, theirAnswers, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithCancel(ctx)
	cmd := exec.CommandContext(ctx, "chrome-headless-shell",
		"--headless", "--remote-debugging-pipe", "--disable-gpu", "--disable-dev-shm-usage",
		"--user-data-dir="+filepath.Join(dir, "browser"),
		// Its own sandbox can't start inside ours, which has no network and no other files.
		"--no-sandbox",
		"--blink-settings=scriptEnabled=false",
		// More walls against the internet, for a computer where the sandbox is off.
		"--host-resolver-rules=MAP * ~NOTFOUND", "--proxy-server=http://127.0.0.1:9", "--proxy-bypass-list=<-loopback>",
		"--disable-background-networking", "--disable-component-update", "--disable-extensions",
		"--no-first-run", "--hide-scrollbars", "--mute-audio")
	// The browser reads from 3 and writes to 4.
	cmd.ExtraFiles = []*os.File{theirAsks, theirAnswers}
	err = cmd.Start()
	_ = theirAsks.Close()
	_ = theirAnswers.Close()
	if err != nil {
		cancel()
		return nil, err
	}
	b := &browser{asks: asks, answers: make(chan browserMessage), events: map[string]bool{}}
	go func() {
		defer close(b.answers)
		lines := bufio.NewScanner(answers)
		lines.Buffer(nil, maxAnswer)
		lines.Split(splitAtZero)
		for lines.Scan() {
			var message browserMessage
			if json.Unmarshal(lines.Bytes(), &message) != nil {
				continue
			}
			select {
			case b.answers <- message:
			case <-ctx.Done():
				return
			}
		}
	}()
	b.stop = func() {
		cancel()
		_ = asks.Close()
		_ = cmd.Wait()
		_ = answers.Close()
	}
	return b, nil
}

func splitAtZero(data []byte, atEnd bool) (advance int, token []byte, err error) {
	if end := bytes.IndexByte(data, 0); end >= 0 {
		return end + 1, data[:end], nil
	}
	return 0, nil, nil
}
