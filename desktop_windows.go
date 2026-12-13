package main

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

// Read only the presence of Edge's mandatory data-directory policy. A managed
// override takes precedence over the profile requested by the desktop launcher.
func fixedEdgeDirectory() (bool, error) {
	path, err := syscall.UTF16PtrFromString(`SOFTWARE\Policies\Microsoft\Edge`)
	if err != nil {
		return false, err
	}
	name, err := syscall.UTF16PtrFromString("UserDataDir")
	if err != nil {
		return false, err
	}
	for _, root := range []syscall.Handle{syscall.HKEY_CURRENT_USER, syscall.HKEY_LOCAL_MACHINE} {
		var key syscall.Handle
		err = syscall.RegOpenKeyEx(root, path, 0, syscall.KEY_QUERY_VALUE|syscall.KEY_WOW64_64KEY, &key)
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return false, err
		}
		var length uint32
		err = syscall.RegQueryValueEx(key, name, nil, nil, nil, &length)
		syscall.RegCloseKey(key)
		if err == nil {
			return true, nil
		}
		if !os.IsNotExist(err) {
			return false, err
		}
	}
	return false, nil
}

func edgePath() string {
	for _, dir := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
		if !filepath.IsAbs(dir) {
			continue
		}
		file := filepath.Join(dir, "Microsoft", "Edge", "Application", "msedge.exe")
		if st, err := os.Stat(file); err == nil && st.Mode().IsRegular() {
			return file
		}
	}
	return ""
}

func edgePolicyError() error {
	blocked, err := fixedEdgeDirectory()
	if err != nil {
		return errors.New("无法核对 Edge 数据目录策略。未启动窗口，请联系终端管理员。")
	}
	if blocked {
		return errors.New("检测到公司指定的 Edge 数据目录，无法保证独立窗口。请使用离线 HTML 预览或联系终端管理员。")
	}
	return nil
}

func checkDesktop(report *pilotReport) {
	report.add("Edge", edgePath() != "", "找到应用程序", "请确认目标机已按公司要求安装 Edge")
	policy := edgePolicyError()
	failure := ""
	if policy != nil {
		failure = policy.Error()
	}
	report.add("目录策略", policy == nil, "未发现本机注册表强制目录项", failure)
	report.add("用户路径", filepath.IsAbs(os.Getenv("LOCALAPPDATA")), "本地应用数据目录已配置", "无法定位本地应用数据目录")
}

func showWindow(url string) error {
	data := os.Getenv("LOCALAPPDATA")
	if !filepath.IsAbs(data) {
		return errors.New("无法读取本机用户目录")
	}
	if err := edgePolicyError(); err != nil {
		return err
	}
	exe := edgePath()
	if exe == "" {
		return errors.New("需要 Microsoft Edge 才能启动独立原型窗口。可打开随包附带的离线 HTML。")
	}
	cmd := exec.Command(exe, "--user-data-dir="+filepath.Join(data, "PaymentGoReview", "EdgeProfile"), "--no-first-run", "--app="+url)
	if err := cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}

func reportCheck(result pilotReport) {
	icon := uintptr(64)
	if !result.OK {
		icon = 48
	}
	text, _ := syscall.UTF16PtrFromString(result.message())
	title, _ := syscall.UTF16PtrFromString("PaymentGo · 试点自检")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(text)), uintptr(unsafe.Pointer(title)), icon)
}
func reportError(s string) {
	text, _ := syscall.UTF16PtrFromString(s)
	title, _ := syscall.UTF16PtrFromString("PaymentGo")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(text)), uintptr(unsafe.Pointer(title)), 16)
}
