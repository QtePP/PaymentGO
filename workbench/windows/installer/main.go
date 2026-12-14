// Command installcheck handles only a pinned PaymentGo SDK bundle. It never executes package files.
package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

var (
	archiveHash  string
	manifestHash string
	arch         string
	validName    = regexp.MustCompile("^[A-Za-z0-9_@./\\p{Han}-]+$")
	validHash    = regexp.MustCompile("^[a-f0-9]{64}$")
	device       = regexp.MustCompile("(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])([.]|$)")
)

const (
	manifest    = "SHA256SUMS.txt"
	executable  = "PaymentGo-DSH.exe"
	uninstaller = "Uninstall.exe"
	maxManifest = 16 << 20
)

type release struct {
	prefix, version, bundle, inventory string
}

func lockedRelease() (release, error) {
	if !validHash.MatchString(archiveHash) || !validHash.MatchString(manifestHash) ||
		(arch != "x64" && arch != "ARM64") {
		return release{}, errors.New("missing build lock")
	}
	return release{"PaymentGo-DSH-" + arch + "/", arch + "-" + archiveHash[:12], archiveHash, manifestHash}, nil
}

func validPath(name string) bool {
	if name == "." || !fs.ValidPath(name) || len(name) > 207 || !validName.MatchString(name) {
		return false
	}
	for _, part := range strings.Split(name, "/") {
		if device.MatchString(part) || strings.HasSuffix(part, ".") {
			return false
		}
	}
	return !strings.EqualFold(name, uninstaller)
}

func checksum(reader io.Reader) (string, error) {
	h := sha256.New()
	if _, err := io.Copy(h, reader); err != nil {
		return "", err
	}
	return fmt.Sprintf("%x", h.Sum(nil)), nil
}

func readInventory(r io.Reader, expected string) (map[string]string, error) {
	data, err := io.ReadAll(io.LimitReader(r, maxManifest+1))
	if err != nil || len(data) > maxManifest || fmt.Sprintf("%x", sha256.Sum256(data)) != expected {
		return nil, errors.New("file manifest mismatch")
	}
	result := map[string]string{manifest: expected}
	names := map[string]bool{strings.ToLower(manifest): true}
	for _, raw := range bytes.Split(bytes.TrimSuffix(data, []byte("\n")), []byte("\n")) {
		value, name, found := strings.Cut(strings.TrimSuffix(string(raw), "\r"), "  ")
		if !found || !validHash.MatchString(value) || !validPath(name) || names[strings.ToLower(name)] {
			return nil, errors.New("invalid manifest entry")
		}
		names[strings.ToLower(name)] = true
		result[name] = value
	}
	if result[executable] == "" || result["node/node.exe"] == "" || result["workbench/dist/PaymentGo.html"] == "" {
		return nil, errors.New("incomplete bundle")
	}
	return result, nil
}

// openChild never accepts junctions or links, including links which point back inside the product folder.
func openChild(parent *os.Root, name string, create bool) (*os.Root, error) {
	if create {
		if err := parent.Mkdir(name, 0700); err != nil && !errors.Is(err, os.ErrExist) {
			return nil, err
		}
	}
	info, err := parent.Lstat(name)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() || isRedirect(info) {
		return nil, errors.New("redirected application directory")
	}
	return parent.OpenRoot(name)
}

func parentFolder(data, target, version string, create bool) (*os.Root, error) {
	if !filepath.IsAbs(data) || !strings.EqualFold(filepath.Clean(target), filepath.Join(data, "Programs", "PGD", version)) {
		return nil, errors.New("unexpected per-user installation directory")
	}
	base, err := os.OpenRoot(data)
	if err != nil {
		return nil, err
	}
	defer base.Close()
	programs, err := openChild(base, "Programs", create)
	if err != nil {
		return nil, err
	}
	defer programs.Close()
	return openChild(programs, "PGD", create)
}

func sourceFiles(r *zip.Reader, lock release) (map[string]*zip.File, map[string]string, error) {
	files := make(map[string]*zip.File, len(r.File))
	for _, f := range r.File {
		name, ok := strings.CutPrefix(f.Name, lock.prefix)
		if !ok || !validPath(name) || !f.Mode().IsRegular() || files[name] != nil {
			return nil, nil, fmt.Errorf("unexpected archive path %q", f.Name)
		}
		files[name] = f
	}
	if files[manifest] == nil {
		return nil, nil, errors.New("manifest unavailable")
	}
	raw, err := files[manifest].Open()
	if err != nil {
		return nil, nil, err
	}
	defer raw.Close()
	expected, err := readInventory(raw, lock.inventory)
	if err != nil {
		return nil, nil, err
	}
	if len(files) != len(expected) {
		return nil, nil, errors.New("archive inventory mismatch")
	}
	for item := range expected {
		if files[item] == nil {
			return nil, nil, errors.New("declared file missing")
		}
	}
	return files, expected, nil
}

func extract(folder *os.Root, name string, source *zip.File, expected string) error {
	r, err := source.Open()
	if err != nil {
		return err
	}
	defer r.Close()
	dst, err := folder.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	original, statErr := dst.Stat()
	hash, copyErr := checksum(io.TeeReader(r, dst))
	closeErr := dst.Close()
	if failed := errors.Join(copyErr, closeErr); failed != nil || hash != expected {
		if current, err := folder.Lstat(name); err == nil && statErr == nil && !isRedirect(current) && os.SameFile(original, current) {
			_ = folder.Remove(name)
		}
		if failed != nil {
			return failed
		}
		return errors.New("payload checksum mismatch")
	}
	return nil
}

func byDirectory(files map[string]string) ([]string, map[string][]string) {
	dirs := map[string][]string{}
	for name := range files {
		dir := path.Dir(name)
		dirs[dir] = append(dirs[dir], path.Base(name))
		for dir != "." {
			dir = path.Dir(dir)
			if _, ok := dirs[dir]; !ok {
				dirs[dir] = nil
			}
		}
	}
	keys := make([]string, 0, len(dirs))
	for dir := range dirs {
		keys = append(keys, dir)
	}
	sort.Strings(keys)
	return keys, dirs
}

func install(parent *os.Root, source string, lock release) error {
	input, err := os.Open(source)
	if err != nil {
		return err
	}
	defer input.Close()
	info, err := input.Stat()
	if err != nil {
		return err
	}
	hash, err := checksum(input)
	if err != nil || hash != lock.bundle {
		return errors.New("archive SHA-256 mismatch")
	}
	reader, err := zip.NewReader(input, info.Size())
	if err != nil {
		return err
	}
	files, expected, err := sourceFiles(reader, lock)
	if err != nil {
		return err
	}

	// Never merge or overwrite an existing version, even a partially installed one.
	if err := parent.Mkdir(lock.version, 0700); err != nil {
		return err
	}
	folder, err := openChild(parent, lock.version, false)
	if err != nil {
		return err
	}
	var created []string
	complete := false
	defer func() {
		if !complete {
			// Roll back only paths actually created by this invocation. Leave edits alone.
			for i := len(created) - 1; i >= 0; i-- {
				name := created[i]
				if checksum, ok := expected[name]; ok {
					if got, e := fileDigest(folder, name); e != nil || got != checksum {
						continue
					}
				} else if info, e := folder.Lstat(name); e != nil || !info.IsDir() || isRedirect(info) {
					continue
				}
				_ = folder.Remove(name)
			}
		}
		folder.Close()
		if !complete {
			_ = parent.Remove(lock.version)
		}
	}()
	dirs, groups := byDirectory(expected)
	count := 0
	for _, dir := range dirs {
		if dir != "." {
			if err := folder.Mkdir(dir, 0700); err != nil {
				return err
			}
			created = append(created, dir)
		}
		for _, base := range groups[dir] {
			name := path.Join(dir, base)
			if err := extract(folder, name, files[name], expected[name]); err != nil {
				return err
			}
			created = append(created, name)
			count++
			if count%5000 == 0 {
				fmt.Printf("Installed and checked %d/%d\n", count, len(files))
			}
		}
	}
	complete = true
	return nil
}

func fileDigest(folder *os.Root, name string) (string, error) {
	info, err := folder.Lstat(name)
	if err != nil {
		return "", err
	}
	if isRedirect(info) || !info.Mode().IsRegular() {
		return "", errors.New("file type changed")
	}
	f, err := folder.Open(name)
	if err != nil {
		return "", err
	}
	defer f.Close()
	return checksum(f)
}

// Affected paths are drawn only from the build-time pinned manifest.
// Added files survive. A changed managed file blocks the entire preflight.
func remove(parent *os.Root, lock release) error {
	folder, err := openChild(parent, lock.version, false)
	if err != nil {
		return err
	}
	defer folder.Close()
	if h, err := fileDigest(folder, manifest); err != nil || h != lock.inventory {
		return errors.New("cannot verify local file manifest")
	}
	file, err := folder.Open(manifest)
	if err != nil {
		return err
	}
	expected, err := readInventory(file, lock.inventory)
	file.Close()
	if err != nil {
		return err
	}
	keys, groups := byDirectory(expected)
	list := []string{}
	app := false
	for _, dir := range keys {
		if dir != "." {
			info, err := folder.Lstat(dir)
			if errors.Is(err, os.ErrNotExist) {
				continue
			}
			if err != nil || !info.IsDir() || isRedirect(info) {
				return fmt.Errorf("directory changed: %s", dir)
			}
		}
		for _, base := range groups[dir] {
			name := path.Join(dir, base)
			if name == manifest {
				continue
			}
			got, err := fileDigest(folder, name)
			if errors.Is(err, os.ErrNotExist) {
				continue
			}
			if err != nil || expected[name] != got {
				return fmt.Errorf("changed or unreadable: %s", name)
			}
			if name == executable {
				app = true
			} else {
				list = append(list, name)
			}
		}
	}
	if app {
		if err := folder.Remove(executable); err != nil {
			return errors.New("close this version of PaymentGo first")
		}
	}
	for _, name := range list {
		if err := folder.Remove(name); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	// Root.Remove is deliberately non-recursive. Additional files keep their directories.
	for i := len(keys) - 1; i >= 0; i-- {
		if dir := keys[i]; dir != "." {
			if stat, err := folder.Lstat(dir); err == nil && stat.IsDir() && !isRedirect(stat) {
				_ = folder.Remove(dir)
			}
		}
	}
	return folder.Remove(manifest)
}

func run(args []string) error {
	lock, err := lockedRelease()
	if err != nil {
		return err
	}
	if len(args) == 2 && args[0] == "digest" {
		folder, err := os.OpenRoot(filepath.Dir(args[1]))
		if err != nil {
			return err
		}
		defer folder.Close()
		got, err := fileDigest(folder, filepath.Base(args[1]))
		if err != nil {
			return err
		}
		fmt.Print(got)
		return nil
	}
	isInstall := len(args) == 3 && args[0] == "install"
	if !isInstall && !(len(args) == 2 && args[0] == "remove") {
		return errors.New("unknown operation")
	}
	data, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	parent, err := parentFolder(data, args[1], lock.version, isInstall)
	if err != nil {
		return err
	}
	defer parent.Close()
	if isInstall {
		return install(parent, args[2], lock)
	}
	return remove(parent, lock)
}

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
