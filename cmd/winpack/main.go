// Command winpack builds Windows pilots from a PaymentGo source checkout.
// Run on Mac, Linux or Windows without an installer compiler, Node or Python.
package main

import (
	"archive/zip"
	"crypto/sha256"
	"debug/pe"
	_ "embed"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

//go:embed readme.txt
var guide string

type target struct {
	arch, label string
	machine     uint16
}

var targets = []target{
	{"amd64", "x64", pe.IMAGE_FILE_MACHINE_AMD64},
	{"arm64", "ARM64", pe.IMAGE_FILE_MACHINE_ARM64},
}

func verify(name string, t target) error {
	file, err := pe.Open(name)
	if err != nil {
		return err
	}
	defer file.Close()
	h, ok := file.OptionalHeader.(*pe.OptionalHeader64)
	if !ok || file.Machine != t.machine || h.Subsystem != pe.IMAGE_SUBSYSTEM_WINDOWS_GUI {
		return fmt.Errorf("unexpected Windows image for %s", t.label)
	}
	return nil
}

func pack(exe, output string, t target) error {
	app, err := os.ReadFile(exe)
	if err != nil {
		return err
	}
	goLicense, err := os.ReadFile("packaging/Go-LICENSE.txt")
	if err != nil {
		return err
	}
	lucide, err := os.ReadFile("web/vendor/LICENSE")
	if err != nil {
		return err
	}
	launcher := "@echo off\r\nstart \"\" /wait \"%~dp0PaymentGo.exe\" -check\r\nexit /b %errorlevel%\r\n"
	notes := "\ufeff" + strings.ReplaceAll(strings.ReplaceAll(guide, "{ARCH}", t.label), "\n", "\r\n")
	content := []struct {
		name string
		data []byte
	}{
		{"PaymentGo.exe", app}, {"Check.cmd", []byte(launcher)}, {"先读我.txt", []byte(notes)},
		{"Licenses/Go-LICENSE.txt", goLicense}, {"Licenses/Lucide-LICENSE.txt", lucide},
	}
	f, err := os.CreateTemp(filepath.Dir(output), ".windows-pilot-*.zip")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	defer f.Close()
	writer := zip.NewWriter(f)
	folder := "PaymentGo-" + t.label + "/"
	var hashes strings.Builder
	for _, entry := range content {
		dest, err := writer.Create(folder + entry.name)
		if err != nil {
			return err
		}
		if _, err = dest.Write(entry.data); err != nil {
			return err
		}
		fmt.Fprintf(&hashes, "%x  %s\n", sha256.Sum256(entry.data), entry.name)
	}
	manifest, err := writer.Create(folder + "SHA256SUMS.txt")
	if err != nil {
		return err
	}
	if _, err = manifest.Write([]byte(hashes.String())); err != nil {
		return err
	}
	if err = writer.Close(); err != nil {
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	return os.Rename(f.Name(), output)
}

func build(out string, t target, onlyExe bool) error {
	dir, err := os.MkdirTemp(out, ".winpack-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(dir)
	bin := filepath.Join(dir, "PaymentGo.exe")
	run := exec.Command("go", "build", "-buildvcs=false", "-trimpath", "-ldflags=-s -w -H=windowsgui", "-o", bin, ".")
	run.Env = append(os.Environ(), "GOOS=windows", "GOARCH="+t.arch, "CGO_ENABLED=0", "GOWORK=off", "GOTOOLCHAIN=local")
	run.Stdout = os.Stdout
	run.Stderr = os.Stderr
	if err = run.Run(); err != nil {
		return err
	}
	if err = verify(bin, t); err != nil {
		return err
	}
	if onlyExe {
		return os.Rename(bin, filepath.Join(out, "PaymentGo-"+t.label+".exe"))
	}
	result := filepath.Join(out, "PaymentGo-Windows-"+t.label+".zip")
	if err = pack(bin, result, t); err != nil {
		return err
	}
	fmt.Println("Created", result)
	return nil
}

func main() {
	arch := flag.String("arch", "all", "amd64, arm64 or all")
	out := flag.String("out", "dist/windows", "output directory")
	onlyExe := flag.Bool("exe-only", false, "write standalone programs for the installer build")
	flag.Parse()
	if *arch != "all" && *arch != "amd64" && *arch != "arm64" {
		fmt.Fprintln(os.Stderr, "expected -arch amd64, arm64 or all")
		os.Exit(2)
	}
	if err := os.MkdirAll(*out, 0755); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	for _, t := range targets {
		if *arch != "all" && t.arch != *arch {
			continue
		}
		if err := build(*out, t, *onlyExe); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	}
}
