// PaymentGo review service runs locally with synthetic evidence and no enterprise credentials.
package main

import (
	"embed"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"sync/atomic"
	"time"
)

//go:embed web
var assets embed.FS

const serviceName = "PaymentGo-Review/3"

var lastUse atomic.Int64

func handler(st *Store, address string) http.Handler {
	mux := http.NewServeMux()
	people := newIdentities(st, address)
	mux.HandleFunc("GET /api/demo-members", people.endpoint)
	mux.HandleFunc("POST /api/demo-members", people.endpoint)
	content, _ := fs.Sub(assets, "web")
	mux.Handle("GET /", http.FileServerFS(content))
	mux.HandleFunc("GET /api/live", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, serviceName) })
	mux.HandleFunc("GET /api/state", func(w http.ResponseWriter, r *http.Request) {
		snap, _, who := people.read(r)
		if who == nil {
			identityError(w, 401, "请先选择演练身份")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(snap)
	})
	mux.HandleFunc("POST /api/command", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Content-Type") != "application/json" || r.Header.Get("Origin") != "http://"+address {
			http.Error(w, "仅接受本机工作台指令", 403)
			return
		}
		var c Command
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
		dec.DisallowUnknownFields()
		if dec.Decode(&c) != nil || dec.Decode(&struct{}{}) != io.EOF {
			http.Error(w, "请求无效", 400)
			return
		}
		snap, status, msg := people.command(r, c)
		if status == 401 || status == 403 {
			identityError(w, status, msg)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		json.NewEncoder(w).Encode(struct {
			Snapshot Snapshot
			Message  string
		}{snap, msg})
	})
	mux.HandleFunc("GET /api/events", func(w http.ResponseWriter, r *http.Request) {
		_, _, session := people.read(r)
		if session == nil {
			identityError(w, 401, "请先选择演练身份")
			return
		}
		expiry := time.NewTimer(time.Until(session.expires))
		defer expiry.Stop()
		f, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "无法订阅", 500)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("X-Accel-Buffering", "no")
		tick := time.NewTicker(12 * time.Second)
		defer tick.Stop()
		previous, prevBook := -1, -1
		for {
			v, ch, active := people.read(r)
			if active != session {
				return
			}
			if v.Seq != previous || v.BookSeq != prevBook {
				data, _ := json.Marshal(v)
				if _, err := fmt.Fprintf(w, "id: %d\ndata: %s\n\n", v.Seq, data); err != nil {
					return
				}
				f.Flush()
				previous, prevBook = v.Seq, v.BookSeq
			}
			select {
			case <-session.end:
				return
			case <-expiry.C:
				return
			case <-r.Context().Done():
				return
			case <-ch:
			case <-tick.C:
				if _, err := io.WriteString(w, ": active\n\n"); err != nil {
					return
				}
				f.Flush()
				lastUse.Store(time.Now().Unix())
			}
		}
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != address || r.Header.Get("Origin") != "" && r.Header.Get("Origin") != "http://"+address {
			http.Error(w, "仅接受同源本机请求", 403)
			return
		}
		lastUse.Store(time.Now().Unix())
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'")
		if r.URL.Path == "/api/events" || r.URL.Path == "/api/command" || r.URL.Path == "/api/state" {
			if st.scope(r.URL.Query().Get("bu")) == nil || len(r.URL.Query()["bu"]) > 1 {
				identityError(w, 400, "请选择支付 BU 下的业务")
				return
			}
		}
		mux.ServeHTTP(w, r)
	})
}
func serve() error {
	selfTest := flag.Bool("check", false, "check the local pilot environment without launching a browser")
	reportPath := flag.String("check-report", "", "write pilot results to a new JSON file and exit")
	port := flag.Int("port", 48628, "local port")
	console := flag.Bool("serve", runtime.GOOS != "windows", "run without opening a window")
	path := flag.String("state", "", "demo data file")
	flag.Parse()
	if *port < 1 || *port > 65535 {
		return fmt.Errorf("端口超出范围")
	}
	if *selfTest || *reportPath != "" {
		home, _ := os.UserConfigDir()
		result := pilotCheck(*port, home)
		if *reportPath != "" {
			if err := result.saveTo(*reportPath); err != nil {
				fmt.Fprintln(os.Stderr, "无法新建自检报告，请使用可写的新文件名")
				os.Exit(2)
			}
		} else {
			reportCheck(result)
		}
		if !result.OK {
			os.Exit(1)
		}
		return nil
	}
	address := fmt.Sprintf("127.0.0.1:%d", *port)
	home, err := os.UserConfigDir()
	if err != nil {
		return err
	}
	if *path == "" {
		*path = filepath.Join(home, "PaymentGoReview", "runs.json")
	}
	l, err := net.Listen("tcp4", address)
	if err != nil {
		if !*console && runningHere(address) {
			return showWindow("http://" + address)
		}
		return fmt.Errorf("无法监听 %s，请检查端口或关闭上一实例", address)
	}
	defer l.Close()
	st, err := openStore(*path)
	if err != nil {
		return fmt.Errorf("无法加载运行数据，原文件已保留。%w", err)
	}
	srv := &http.Server{Handler: handler(st, address), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 50 * time.Second}
	lastUse.Store(time.Now().Unix())
	if !*console {
		if err := showWindow("http://" + address); err != nil {
			return err
		}
	} else {
		log.Printf("PaymentGo review http://%s   Ctrl+C 退出", address)
	}
	go func() {
		timer := time.NewTicker(4 * time.Second)
		defer timer.Stop()
		for range timer.C {
			st.advance()
			for _, scope := range st.units {
				scope.advance()
			}
			if !*console && time.Now().Unix()-lastUse.Load() > 90 {
				srv.Close()
				return
			}
		}
	}()
	if err := srv.Serve(l); err != nil && err != http.ErrServerClosed {
		return err
	}
	return nil
}
func runningHere(addr string) bool {
	client := &http.Client{Timeout: 2 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	r, e := client.Get("http://" + addr + "/api/live")
	if e != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 60))
	return string(b) == serviceName
}
func main() {
	if err := serve(); err != nil {
		reportError(err.Error())
		os.Exit(1)
	}
}
