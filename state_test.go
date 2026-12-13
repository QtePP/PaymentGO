package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

func mustStore(t *testing.T, file string) *Store {
	t.Helper()
	st, err := openStore(file)
	if err != nil {
		t.Fatal(err)
	}
	return st
}
func cmd(st *Store, action string) Command {
	v, _ := st.view()
	c := Command{ID: fmt.Sprintf("test-%06d", v.Seq), Action: action}
	if len(v.Runs) > 0 {
		c.Run = v.Runs[0].ID
		c.Version = v.Runs[0].Version
	}
	return c
}
func apply(t *testing.T, st *Store, c Command, code int) Snapshot {
	t.Helper()
	res, status, msg := st.apply(c, false)
	if status != code {
		t.Fatalf("%s expected %d got %d (%s)", c.Action, code, status, msg)
	}
	return res
}

func TestScenarios(t *testing.T) {
	for _, scene := range []string{"usb", "repeat", "clean", "grant", "receipt"} {
		t.Run(scene, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "state.json")
			st := mustStore(t, path)
			c := cmd(st, "start")
			c.Scenario = scene
			c.Auto = true
			apply(t, st, c, 200)
			act := func(action string) Run { return apply(t, st, cmd(st, action), 200).Runs[0] }
			act("askDevice")
			act("askLedger")
			early := act("askEvent")
			if !strings.Contains(early.Events[3].Text, "等待") || early.Step != 0 {
				t.Fatal("missing evidence")
			}
			st.advance()
			r := act("pause")
			st.advance()
			bad := cmd(st, "next")
			if bad.Version != r.Version {
				t.Fatal("auto advanced during pause")
			}
			apply(t, st, bad, 409)
			c = cmd(st, "note")
			c.Note = "仅限测试"
			apply(t, st, c, 200)
			st = mustStore(t, path)
			r = act("resume")
			if r.Step != 1 || r.Note != c.Note {
				t.Fatal("restore checkpoint")
			}
			st.advance()
			if scene == "usb" {
				apply(t, st, cmd(st, "next"), 409)
				st.advance()
				r = act("device")
				if r.Step != 2 {
					t.Fatal("skip usb")
				}
			}
			for i := 0; i < 3; i++ {
				st.advance()
			}
			r = act("askLedger")
			if r.State != "review" || r.Step != 5 || strings.Contains(r.Events[len(r.Events)-1].Text, "V-319") != (scene == "grant") {
				t.Fatal("grant evidence")
			}
			if scene == "clean" {
				r = act("draft")
				if r.State != "draft" {
					t.Fatal("draft")
				}
			} else {
				c = cmd(st, "approve")
				r = apply(t, st, c, 200).Runs[0]
				st = mustStore(t, path)
				if apply(t, st, c, 200).Runs[0].Version != r.Version {
					t.Fatal("duplicated receipt")
				}
				apply(t, st, cmd(st, "approve"), 409)
				if scene == "receipt" {
					if r.State != "unknown" {
						t.Fatal("lost ack")
					}
					apply(t, st, cmd(st, "cancel"), 409)
					r = act("check")
					if !strings.Contains(r.Events[len(r.Events)-1].Text, "M-301") {
						t.Fatal("new id")
					}
				}
				if r.State != "sent" || r.Step != 6 {
					t.Fatal("not sent")
				}
			}
			apply(t, st, cmd(st, "check"), 409)
			c = cmd(st, "start")
			c.Scenario = "clean"
			apply(t, st, c, 200)
			act("cancel")
			st = mustStore(t, path)
			v, _ := st.view()
			if len(v.Runs) != 2 || v.Runs[1].Version != r.Version || v.Runs[0].State != "cancelled" {
				t.Fatal("history")
			}
		})
	}
}
func TestCASAndDuplicates(t *testing.T) {
	st := mustStore(t, "")
	c := cmd(st, "start")
	c.Scenario = "clean"
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, code, _ := st.apply(c, false); code != 200 {
				t.Errorf("retry %d", code)
			}
		}()
	}
	wg.Wait()
	c.Scenario = "grant"
	apply(t, st, c, 409)
	c = cmd(st, "next")
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func(n int) { defer wg.Done(); x := c; x.ID = fmt.Sprintf("cmd-%08d", n); st.apply(x, false) }(i)
	}
	wg.Wait()
	v, _ := st.view()
	if v.Seq != 2 || v.Runs[0].Step != 1 {
		t.Fatal("race")
	}
	c = cmd(st, "next")
	c.ID = "worker-301-2"
	apply(t, st, c, 400)
}
func TestWriteFailureAndUnreadableState(t *testing.T) {
	dir := t.TempDir()
	bad := filepath.Join(dir, "not-a-dir")
	if err := os.WriteFile(bad, []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := openStore(bad); err == nil {
		t.Fatal("corrupt file accepted")
	}
	st := mustStore(t, "")
	st.path = filepath.Join(bad, "file")
	c := cmd(st, "start")
	c.Scenario = "repeat"
	apply(t, st, c, 500)
	v, _ := st.view()
	if v.Seq != 0 || len(v.Runs) > 0 {
		t.Fatal("unconfirmed data visible")
	}
}
func TestHTTPAndSSE(t *testing.T) {
	st := mustStore(t, "")
	server := httptest.NewUnstartedServer(nil)
	addr := server.Listener.Addr().String()
	server.Config.Handler = handler(st, addr)
	server.Start()
	defer server.Close()
	client := clientWithJar(t)
	postJSON(t, client, "/api/demo-members", server.URL, "", `{"Action":"enter","ID":"lead"}`, 200)
	body := `{"Action":"start","ID":"example-001","Scenario":"clean"}`
	post := func(origin, content string, code int) {
		t.Helper()
		req, _ := http.NewRequest("POST", server.URL+"/api/command", strings.NewReader(content))
		req.Header.Set("Origin", origin)
		req.Header.Set("X-PaymentGo-Member", "lead")
		req.Header.Set("Content-Type", "application/json")
		res, err := client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != code {
			t.Fatalf("http %d", res.StatusCode)
		}
	}
	post("", body, 403)
	post("http://invalid.example", body, 403)
	post(server.URL, body+"{}", 400)
	read := func(want int) {
		res, err := client.Get(server.URL + "/api/events")
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		scanner := bufio.NewScanner(res.Body)
		if !scanner.Scan() || scanner.Text() != fmt.Sprintf("id: %d", want) || !scanner.Scan() {
			t.Fatal("SSE missing")
		}
		var v Snapshot
		if err = json.Unmarshal([]byte(strings.TrimPrefix(scanner.Text(), "data: ")), &v); err != nil || v.Seq != want {
			t.Fatalf("SSE %#v", v)
		}
	}
	read(0)
	post(server.URL, body, 200)
	post(server.URL, body, 200)
	apply(t, st, cmd(st, "next"), 200)
	read(2)
}

func TestExplicitHandoff(t *testing.T) {
	st := mustStore(t, "")
	c := cmd(st, "start")
	c.Scenario = "grant"
	apply(t, st, c, 200)
	for i := 0; i < 3; i++ {
		apply(t, st, cmd(st, "next"), 200)
	}
	c = cmd(st, "handoff")
	c.Source = "端侧专家"
	c.Target = "流水专家"
	c.Note = "复核请求 @all"
	c.Proof = []int{4}
	apply(t, st, c, 400)
	c.Proof = []int{2, 2}
	apply(t, st, c, 400)
	c.Proof = []int{2}
	first := apply(t, st, c, 200).Runs[0]
	if first.Version != 5 || first.Step != 3 || first.Events[4].Actor != "流水专家" || !strings.Contains(first.Events[4].Text, "未分享") {
		t.Fatal("outside share scope")
	}
	c.ID = "second-001"
	c.Version++
	apply(t, st, c, 409)
	c.Proof = []int{3}
	second := apply(t, st, c, 200).Runs[0]
	if second.Step != 3 || second.Version != 6 || !strings.Contains(second.Events[5].Text, "V-319") {
		t.Fatal("explicit evidence")
	}
	c.ID = "second-002"
	c.Version++
	c.Source = c.Target
	apply(t, st, c, 400)
}

func TestRestartRejectsDamagedSnapshot(t *testing.T) {
	path := filepath.Join(t.TempDir(), "demo.json")
	st := mustStore(t, path)
	c := cmd(st, "start")
	c.Scenario = "repeat"
	apply(t, st, c, 200)
	for i := 0; i < 3; i++ {
		apply(t, st, cmd(st, "next"), 200)
	}
	c = cmd(st, "handoff")
	c.Source = "端侧专家"
	c.Target = "流水专家"
	c.Note = "复核"
	c.Proof = []int{3}
	apply(t, st, c, 200)
	st = mustStore(t, path)
	invalid := st.data
	invalid.Runs[0].Events[4].Transfer.Proof = []int{4}
	if err := persist(path, invalid); err != nil {
		t.Fatal(err)
	}
	if _, err := openStore(path); err == nil {
		t.Fatal("accepted missing proof")
	}
	invalid.Runs[0].Events[4].Transfer.Proof = []int{3}
	invalid.Runs[0].State = "sent"
	if err := persist(path, invalid); err != nil {
		t.Fatal(err)
	}
	if _, err := openStore(path); err == nil {
		t.Fatal("accepted unconfirmed delivery")
	}
}

func TestBusinessRunsHaveIndependentVersionsAndCheckpoints(t *testing.T) {
	path := filepath.Join(t.TempDir(), "state.json")
	root := mustStore(t, path)
	if root.scope("payment") != root || root.scope("unknown") != nil {
		t.Fatal("invalid business assignment")
	}
	first := Command{ID: "business-run-123", Action: "start", Scenario: "clean"}
	apply(t, root.scope("wallet"), first, 200)
	first.Scenario = "receipt"
	apply(t, root.scope("risk"), first, 200)
	apply(t, root.scope("wallet"), cmd(root.scope("wallet"), "next"), 200)
	reopened := mustStore(t, path)
	for area, seq := range map[string]int{"distribution": 0, "common": 0, "wallet": 2, "risk": 1, "payment": 0} {
		v, _ := reopened.scope(area).view()
		if v.Seq != seq {
			t.Fatalf("%s: got %d steps", area, v.Seq)
		}
	}
}
