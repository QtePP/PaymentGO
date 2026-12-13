package main

import (
	"encoding/json"
	"net"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPilotCheckDoesNotUseLiveDataOrOverwriteReports(t *testing.T) {
	root := t.TempDir()
	existing := filepath.Join(root, "runs.json")
	if err := os.WriteFile(existing, []byte("leave me alone"), 0600); err != nil {
		t.Fatal(err)
	}
	report := pilotCheck(0, root)
	// Windows images can intentionally block Edge. These portable checks must
	// still verify their own data and HTTP health in that environment.
	for _, c := range report.Checks {
		if c.Name == "演练存储" || c.Name == "本机服务" || c.Name == "界面资源" {
			if !c.Passed {
				t.Fatal(c)
			}
		}
	}
	files, err := os.ReadDir(root)
	if err != nil || len(files) != 1 {
		t.Fatal("temporary files remain")
	}
	if report.saveTo(existing) == nil {
		t.Fatal("overwrote an existing file")
	}
	data, err := os.ReadFile(existing)
	if err != nil || string(data) != "leave me alone" {
		t.Fatal("test modified input")
	}
	dest := filepath.Join(root, "report.json")
	if err = report.saveTo(dest); err != nil {
		t.Fatal(err)
	}
	data, err = os.ReadFile(dest)
	if err != nil {
		t.Fatal(err)
	}
	if !json.Valid(data) || strings.Contains(string(data), filepath.Base(root)) {
		t.Fatal("report format or data scope")
	}
}
func TestPilotCheckReportsOccupiedPortAndStorageFailure(t *testing.T) {
	existing, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer existing.Close()
	blocked := pilotCheck(existing.Addr().(*net.TCPAddr).Port, "")
	fail := map[string]bool{}
	for _, c := range blocked.Checks {
		if !c.Passed {
			fail[c.Name] = true
		}
	}
	if blocked.OK || !fail["演练存储"] || !fail["本机服务"] {
		t.Fatal(blocked)
	}
}
