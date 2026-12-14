package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}
func sum(data []byte) string { return fmt.Sprintf("%x", sha256.Sum256(data)) }

func sample(t *testing.T, bad bool) (string, release) {
	t.Helper()
	var raw bytes.Buffer
	z := zip.NewWriter(&raw)
	var sums bytes.Buffer
	lock := release{prefix: "PaymentGo-DSH-x64/"}
	add := func(name, content string) {
		f, err := z.Create(lock.prefix + name)
		must(t, err)
		_, err = f.Write([]byte(content))
		must(t, err)
	}
	for _, name := range []string{executable, "node/node.exe", "workbench/dist/PaymentGo.html", "workbench/node_modules/test/main.js"} {
		add(name, name)
		if bad && strings.HasSuffix(name, ".js") {
			fmt.Fprintf(&sums, "%s  %s\n", sum([]byte("not-equal")), name)
		} else {
			fmt.Fprintf(&sums, "%s  %s\n", sum([]byte(name)), name)
		}
	}
	add(manifest, sums.String())
	must(t, z.Close())
	lock.inventory = sum(sums.Bytes())
	lock.bundle = sum(raw.Bytes())
	lock.version = "x64-" + lock.bundle[:12]
	file := filepath.Join(t.TempDir(), "snapshot.zip")
	must(t, os.WriteFile(file, raw.Bytes(), 0600))
	return file, lock
}

func TestExclusiveInstallAndScopedUninstall(t *testing.T) {
	file, lock := sample(t, false)
	base := t.TempDir()
	target := filepath.Join(base, "Programs", "PGD", lock.version)
	parent, err := parentFolder(base, target, lock.version, true)
	must(t, err)
	defer parent.Close()
	must(t, install(parent, file, lock))
	if install(parent, file, lock) == nil {
		t.Fatal("overwrote existing version")
	}
	must(t, parent.Mkdir("older-version", 0700))
	keep := []string{"older-version/a.txt", lock.version + "/workbench/dist/extra.txt", lock.version + "/saved.txt", lock.version + "/Uninstall.exe"}
	for _, name := range keep {
		must(t, parent.WriteFile(name, []byte("keep"), 0600))
	}
	managed := lock.version + "/node/node.exe"
	must(t, parent.WriteFile(managed, []byte("changed"), 0600))
	if remove(parent, lock) == nil {
		t.Fatal("did not protect changed file")
	}
	_, err = parent.Stat(lock.version + "/" + executable)
	must(t, err)
	must(t, parent.WriteFile(managed, []byte("node/node.exe"), 0600))
	must(t, parent.Remove(lock.version+"/workbench/node_modules/test/main.js"))
	must(t, remove(parent, lock))
	for _, name := range keep {
		data, err := parent.ReadFile(name)
		must(t, err)
		if string(data) != "keep" {
			t.Fatal(name)
		}
	}
	if _, err = parent.Stat(lock.version + "/" + executable); !os.IsNotExist(err) {
		t.Fatal("app not removed")
	}
	if _, err = parent.Stat(lock.version + "/node"); !os.IsNotExist(err) {
		t.Fatal("managed empty directory not removed")
	}
}

func TestTamperOrInvalidRootCannotRemoveFiles(t *testing.T) {
	file, lock := sample(t, false)
	base := t.TempDir()
	if _, err := parentFolder(base, base, lock.version, true); err == nil {
		t.Fatal("unexpected path accepted")
	}
	parent, err := os.OpenRoot(base)
	must(t, err)
	defer parent.Close()
	must(t, install(parent, file, lock))
	must(t, parent.WriteFile(lock.version+"/"+manifest, []byte("unknown"), 0600))
	if remove(parent, lock) == nil {
		t.Fatal("unexpected manifest accepted")
	}
	_, err = parent.Stat(lock.version + "/" + executable)
	must(t, err)
}

func TestRedirectedSubdirectoryIsNotFollowed(t *testing.T) {
	file, lock := sample(t, false)
	base := t.TempDir()
	parent, err := os.OpenRoot(base)
	must(t, err)
	defer parent.Close()
	must(t, install(parent, file, lock))
	must(t, parent.Rename(lock.version+"/node", lock.version+"/other"))
	if err := parent.Symlink("other", lock.version+"/node"); err != nil {
		t.Skip("local test account cannot create symbolic links")
	}
	if remove(parent, lock) == nil {
		t.Fatal("redirected tree was traversed")
	}
	_, err = parent.Stat(lock.version + "/other/node.exe")
	must(t, err)
	_, err = parent.Stat(lock.version + "/" + executable)
	must(t, err)
}

func TestBadPayloadRollsBackOnlyCreatedFiles(t *testing.T) {
	file, lock := sample(t, true)
	parent, err := os.OpenRoot(t.TempDir())
	must(t, err)
	defer parent.Close()
	must(t, parent.WriteFile("sibling", []byte("keep"), 0600))
	if install(parent, file, lock) == nil {
		t.Fatal("accepted mismatching payload")
	}
	if _, err := parent.Stat(lock.version); !os.IsNotExist(err) {
		t.Fatalf("stale version folder: %v", err)
	}
	data, err := parent.ReadFile("sibling")
	must(t, err)
	if string(data) != "keep" {
		t.Fatal("sibling file changed")
	}
}

func TestUnsafeArchivePaths(t *testing.T) {
	for _, name := range []string{".", "../file", "/file", "a//b", "a/../b", "a\\b", "a/data:ads", "C:/", "nul.txt", "a/COM2.log", "a./b", "Uninstall.exe"} {
		if validPath(name) {
			t.Errorf("accepted %q", name)
		}
	}
}

// This exercises the archive and file-handling code on the build host. It runs no Windows program.
func TestSelectedPackageRoundtrip(t *testing.T) {
	file := os.Getenv("PG_SETUP_PAYLOAD")
	if file == "" {
		t.Skip("no release selected")
	}
	lock, err := lockedRelease()
	must(t, err)
	base := t.TempDir()
	target := filepath.Join(base, "Programs", "PGD", lock.version)
	parent, err := parentFolder(base, target, lock.version, true)
	must(t, err)
	defer parent.Close()
	must(t, install(parent, file, lock))
	keep := lock.version + "/workbench/dist/用户保留.txt"
	must(t, parent.WriteFile(keep, []byte("not application data"), 0600))
	must(t, remove(parent, lock))
	data, err := parent.ReadFile(keep)
	must(t, err)
	if string(data) != "not application data" {
		t.Fatal("user file changed")
	}
	if _, err = parent.Stat(lock.version + "/workbench/node_modules"); !os.IsNotExist(err) {
		t.Fatal("unexpected package files")
	}
}
