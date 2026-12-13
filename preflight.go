package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

// The pilot check uses only public demo fixtures and never opens a browser.
// Report text is fixed so user names, local paths and system configuration values
// are not collected in the optional output file.
type pilotResult struct {
	Name   string `json:"name"`
	Passed bool   `json:"passed"`
	Detail string `json:"detail"`
}
type pilotReport struct {
	OS     string        `json:"os"`
	Arch   string        `json:"arch"`
	OK     bool          `json:"ok"`
	Checks []pilotResult `json:"checks"`
}

func (p *pilotReport) add(name string, ok bool, success, failure string) {
	detail := success
	if !ok {
		p.OK = false
		detail = failure
	}
	p.Checks = append(p.Checks, pilotResult{name, ok, detail})
}

func (p pilotReport) message() string {
	title := "本机基础检查通过"
	if !p.OK {
		title = "本机基础检查未通过"
	}
	lines := []string{title + "  ·  " + p.OS + " / " + p.Arch, ""}
	for _, r := range p.Checks {
		status := "通过"
		if !r.Passed {
			status = "待处理"
		}
		lines = append(lines, "["+status+"] "+r.Name+"   "+r.Detail)
	}
	lines = append(lines, "", "没有打开浏览器或读取历史任务。", "仍须验证独立窗口、企业策略与真实业务接入。")
	return strings.Join(lines, "\r\n")
}

func (p pilotReport) saveTo(path string) error {
	file, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	enc := json.NewEncoder(file)
	enc.SetIndent("", "  ")
	err = enc.Encode(p)
	closeErr := file.Close()
	if err != nil {
		return err
	}
	return closeErr
}

func pilotCheck(port int, base string) pilotReport {
	report := pilotReport{OS: runtime.GOOS, Arch: runtime.GOARCH, OK: true}
	checkDesktop(&report)
	ready := true
	for _, name := range []string{"index.html", "app.css", "workbench.css", "app.js", "business.js", "browser.js", "workbench.js", "brain.js", "decisions.js", "profile-import.js", "identity.js", "vendor/lucide.js"} {
		data, err := assets.ReadFile("web/" + name)
		if err != nil || len(data) == 0 {
			ready = false
			break
		}
	}
	report.add("界面资源", ready, "本地资源齐全", "请重新获取完整演练包")
	report.add("演练存储", exerciseLedger(base), "临时写入、去重、重读和业务分区正常", "请检查用户目录写入权限和可用空间")
	report.add("本机服务", exerciseHTTP(port), "回环地址可用，首页和状态接口可读", fmt.Sprintf("请先退出本机演练程序，检查端口 %d 是否可用", port))
	return report
}

func exerciseLedger(base string) (ok bool) {
	if base == "" {
		return false
	}
	dir, err := os.MkdirTemp(base, "PaymentGo-演练检查 ")
	if err != nil {
		return false
	}
	defer func() {
		if os.RemoveAll(dir) != nil {
			ok = false
		}
	}()
	path := filepath.Join(dir, "临时记录.json")
	root, err := openStore(path)
	if err != nil {
		return false
	}
	wallet := root.scope("wallet")
	command := Command{ID: "pilot-first", Action: "start", Scenario: "clean"}
	for range 2 {
		result, code, _ := wallet.apply(command, false)
		if code != 200 || result.Seq != 1 {
			return false
		}
	}
	if _, code, _ := wallet.apply(Command{ID: "pilot-second", Run: 301, Version: 1, Action: "next"}, false); code != 200 {
		return false
	}
	restored, err := openStore(path)
	if err != nil {
		return false
	}
	for area, expected := range map[string]int{"payment": 0, "common": 0, "distribution": 0, "wallet": 2, "risk": 0} {
		store := restored.scope(area)
		if store == nil {
			return false
		}
		snapshot, _ := store.view()
		if snapshot.Seq != expected {
			return false
		}
	}
	return true
}

func exerciseHTTP(port int) bool {
	listener, err := net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil {
		return false
	}
	defer listener.Close()
	address := listener.Addr().String()
	temp, err := openStore("")
	if err != nil {
		return false
	}
	srv := &http.Server{Handler: handler(temp, address), ReadHeaderTimeout: 3 * time.Second}
	stopped := make(chan struct{})
	go func() { defer close(stopped); _ = srv.Serve(listener) }()
	defer func() { srv.Close(); <-stopped }()
	client := http.Client{Timeout: 3 * time.Second, Transport: &http.Transport{DisableKeepAlives: true}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	for route, want := range map[string]string{"/api/live": serviceName, "/": "PaymentGo"} {
		r, e := client.Get("http://" + address + route)
		if e != nil {
			return false
		}
		body, readErr := io.ReadAll(io.LimitReader(r.Body, 8192))
		r.Body.Close()
		if readErr != nil || r.StatusCode != 200 || !strings.Contains(string(body), want) {
			return false
		}
	}
	return true
}
