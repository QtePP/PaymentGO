// PaymentGo Memory is a foreground review tool. It installs no services or logon tasks.
package main

import (
	"bufio"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

var lock string

func verify(dir string) error {
	if lock == "" {
		return errors.New("missing package checksum list")
	}
	for _, v := range strings.Split(lock, ",") {
		parts := strings.SplitN(v, "=", 2)
		if len(parts) != 2 {
			return errors.New("invalid manifest")
		}
		f, err := os.Open(filepath.Join(dir, filepath.FromSlash(parts[0])))
		if err != nil {
			return err
		}
		hash := sha256.New()
		_, err = io.Copy(hash, f)
		f.Close()
		if err != nil {
			return err
		}
		if fmt.Sprintf("%x", hash.Sum(nil)) != parts[1] {
			return fmt.Errorf("file hash mismatch: %s", parts[0])
		}
	}
	return nil
}

func browser() (string, error) {
	// Do not accidentally open the review inside the user's everyday browser.
	policy, _ := syscall.UTF16PtrFromString("SOFTWARE\\Policies\\Microsoft\\Edge")
	setting, _ := syscall.UTF16PtrFromString("UserDataDir")
	for _, root := range []syscall.Handle{syscall.HKEY_LOCAL_MACHINE, syscall.HKEY_CURRENT_USER} {
		var key syscall.Handle
		err := syscall.RegOpenKeyEx(root, policy, 0, syscall.KEY_QUERY_VALUE|syscall.KEY_WOW64_64KEY, &key)
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return "", errors.New("cannot check Edge profile policy")
		}
		var length uint32
		err = syscall.RegQueryValueEx(key, setting, nil, nil, nil, &length)
		syscall.RegCloseKey(key)
		if !os.IsNotExist(err) {
			return "", errors.New("managed Edge profile; please use the approved native host")
		}
	}
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles"} {
		dir := os.Getenv(env)
		if !filepath.IsAbs(dir) {
			continue
		}
		file := filepath.Join(dir, "Microsoft", "Edge", "Application", "msedge.exe")
		if st, err := os.Stat(file); err == nil && !st.IsDir() {
			return file, nil
		}
	}
	return "", errors.New("Microsoft Edge not found in Program Files")
}

func run() error {
	own, err := os.Executable()
	if err != nil {
		return err
	}
	root := filepath.Dir(own)
	if err := verify(root); err != nil {
		return err
	}
	local := os.Getenv("LOCALAPPDATA")
	if !filepath.IsAbs(local) {
		return errors.New("LOCALAPPDATA is unavailable")
	}
	edge, err := browser()
	if err != nil {
		return err
	}
	service := exec.Command(filepath.Join(root, "runtime", "node.exe"), filepath.Join(root, "app", "server.mjs"), "--desktop")
	service.Dir = root
	service.Stderr = os.Stderr
	for _, key := range []string{"LOCALAPPDATA", "USERPROFILE", "SYSTEMROOT", "WINDIR", "TEMP", "TMP"} {
		service.Env = append(service.Env, key+"="+os.Getenv(key))
	}
	pipe, err := service.StdinPipe()
	if err != nil {
		return err
	}
	out, err := service.StdoutPipe()
	if err != nil {
		return err
	}
	if err := service.Start(); err != nil {
		return err
	}
	done := make(chan error, 1)
	defer func() {
		pipe.Close()
		select {
		case <-done:
		case <-time.After(6 * time.Second):
			service.Process.Kill()
			<-done
		}
	}()
	ready := make(chan string, 1)
	go func() {
		scan := bufio.NewScanner(out)
		if scan.Scan() {
			ready <- scan.Text()
		}
		for scan.Scan() {
		}
		done <- service.Wait()
	}()
	var url string
	select {
	case url = <-ready:
	case <-time.After(10 * time.Second):
		return errors.New("local memory API did not start; check port 48639")
	}
	if url != "http://127.0.0.1:48639" {
		return errors.New("unexpected startup address")
	}
	ui := exec.Command(edge, "--user-data-dir="+filepath.Join(local, "PaymentGo", "MemoryProfile"), "--no-first-run", "--app="+url+"/")
	if err := ui.Start(); err != nil {
		return err
	}
	fmt.Println("PaymentGo Memory | local review")
	fmt.Println("Recording follows the visible control in the app. Save before closing.")
	fmt.Println("Closing this console also stops the local service.")
	uiDone := make(chan error, 1)
	go func() { uiDone <- ui.Wait() }()
	select {
	case err := <-uiDone:
		return err
	case err := <-done:
		done <- err
		return errors.New("local service stopped")
	}
}
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "PaymentGo:", err)
		fmt.Println("Press Enter to exit.")
		bufio.NewReader(os.Stdin).ReadString('\n')
		os.Exit(1)
	}
}
