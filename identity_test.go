package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func clientWithJar(t *testing.T) *http.Client {
	t.Helper()
	jar, err := cookiejar.New(nil)
	if err != nil {
		t.Fatal(err)
	}
	return &http.Client{Jar: jar, Timeout: time.Second * 4}
}
func postJSON(t *testing.T, client *http.Client, path, root, id, body string, want int) []byte {
	t.Helper()
	req, err := http.NewRequest("POST", root+path, strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Origin", root)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-PaymentGo-Member", id)
	res, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	payload, _ := io.ReadAll(res.Body)
	if res.StatusCode != want {
		t.Fatalf("%s: expected %d, got %d %s", path, want, res.StatusCode, payload)
	}
	return payload
}
func TestMembershipAndSharedRun(t *testing.T) {
	path := filepath.Join(t.TempDir(), "state.json")
	st := mustStore(t, path)
	server := httptest.NewUnstartedServer(nil)
	server.Config.Handler = handler(st, server.Listener.Addr().String())
	server.Start()
	defer server.Close()
	admin, qa, viewer, newbie := clientWithJar(t), clientWithJar(t), clientWithJar(t), clientWithJar(t)
	act := func(c *http.Client, data string, code int) {
		t.Helper()
		postJSON(t, c, "/api/demo-members", server.URL, "", data, code)
	}
	read := func(c *http.Client, path string, code int) []byte {
		t.Helper()
		r, err := c.Get(server.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		defer r.Body.Close()
		if r.StatusCode != code {
			t.Fatalf("state %d", r.StatusCode)
		}
		b, _ := io.ReadAll(r.Body)
		return b
	}
	run := func(c *http.Client, id string, cmd Command, status int) {
		t.Helper()
		b, _ := json.Marshal(cmd)
		postJSON(t, c, "/api/command", server.URL, id, string(b), status)
	}
	read(qa, "/api/state", 401)
	read(qa, "/api/events", 401)
	act(admin, `{"Action":"enter","ID":"lead"}`, 200)
	act(qa, `{"Action":"enter","ID":"qa"}`, 200)
	act(viewer, `{"Action":"enter","ID":"reader"}`, 200)
	start := cmd(st, "start")
	start.Scenario = "clean"
	run(viewer, "reader", start, 403)
	run(qa, "lead", start, 401)
	run(qa, "qa", start, 200)
	for n := 0; n < 5; n++ {
		run(qa, "qa", cmd(st, "next"), 200)
	}
	confirm := cmd(st, "approve")
	run(qa, "qa", confirm, 403)
	run(admin, "lead", confirm, 200)
	var snap Snapshot
	if err := json.Unmarshal(read(viewer, "/api/state", 200), &snap); err != nil {
		t.Fatal(err)
	}
	if snap.Runs[0].State != "sent" || snap.Runs[0].Events[0].Member != "qa" || snap.Runs[0].Events[6].Member != "lead" {
		t.Fatal("missing member label")
	}
	act(qa, `{"Action":"invite","ID":"ops"}`, 403)
	act(newbie, `{"Action":"enter","ID":"ops"}`, 409)
	act(admin, `{"Action":"invite","ID":"ops"}`, 200)
	act(admin, `{"Action":"withdraw","ID":"ops","Revision":1}`, 200)
	act(newbie, `{"Action":"accept","ID":"ops","Revision":1}`, 409)
	act(admin, `{"Action":"invite","ID":"ops","Revision":2}`, 200)
	act(newbie, `{"Action":"accept","ID":"ops","Revision":3}`, 200)
	act(newbie, `{"Action":"leave"}`, 200)
	read(newbie, "/api/state", 401)
	act(newbie, `{"Action":"accept","ID":"ops","Revision":3}`, 409)
	act(newbie, `{"Action":"enter","ID":"ops"}`, 200)
	stream, err := newbie.Get(server.URL + "/api/events")
	if err != nil {
		t.Fatal(err)
	}
	defer stream.Body.Close()
	act(admin, `{"Action":"disable","ID":"ops","Revision":4}`, 200)
	if _, err := io.ReadAll(stream.Body); err != nil {
		t.Fatal(err)
	}
	read(newbie, "/api/state", 401)
	act(newbie, `{"Action":"enter","ID":"ops"}`, 409)
	if mustStore(t, path).data.Team["ops"].Status != "disabled" {
		t.Fatal("member status not persisted")
	}
	act(admin, `{"Action":"disable","ID":"lead"}`, 403)
	act(admin, `{"Action":"invite","ID":"ops","Revision":5}`, 200)
	st.mu.Lock()
	m := st.data.Team["ops"]
	m.Until = 1
	st.data.Team["ops"] = m
	st.mu.Unlock()
	act(newbie, `{"Action":"accept","ID":"ops","Revision":6}`, 409)
}
