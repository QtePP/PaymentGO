package main

import (
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"
)

func TestWatchedGrantPausesAndUsesOneCheckBeforeContinuing(t *testing.T) {
	path := filepath.Join(t.TempDir(), "lab.json")
	st := mustStore(t, path)
	c := cmd(st, "start")
	c.Watch = true
	c.Scenario = "grant"
	apply(t, st, c, 200)
	for range 4 {
		st.advance()
	}
	before, _ := st.view()
	r := before.Runs[0]
	if r.Step != 3 || r.State != "paused" || r.Brain.Pending.Focus != "ledger" || r.Version != 4 {
		t.Fatal("unsafe progress")
	}
	st = mustStore(t, path)
	st.advance()
	apply(t, st, cmd(st, "resume"), 200)
	st.advance()
	read, _ := st.view()
	r = read.Runs[0]
	if r.Step != 3 || r.Brain.Pending != nil || !strings.Contains(r.Brain.Last, "V-319") || r.Events[len(r.Events)-1].Actor != "端侧大脑" {
		t.Fatal("inspection did not precede step 4")
	}
	for range 5 {
		st.advance()
	}
	v, _ := st.view()
	if v.Runs[0].State != "review" || v.Seq != 8 || before.Runs[0].Brain.Pending == nil {
		t.Fatal("approval or suspended snapshot changed")
	}
}
func TestGuidanceIsQueuedForEvidenceAndCanBeWithdrawn(t *testing.T) {
	st := mustStore(t, "")
	start := cmd(st, "start")
	start.Scenario = "repeat"
	apply(t, st, start, 200)
	x := cmd(st, "guide")
	x.Target = "ledger"
	x.Note = "请按唯一流水复核"
	apply(t, st, x, 200)
	apply(t, st, x, 200)
	illegal := cmd(st, "guide")
	illegal.Target = "events"
	apply(t, st, illegal, 409)
	next := func() Run { return apply(t, st, cmd(st, "next"), 200).Runs[0] }
	next()
	next()
	r := next()
	if r.Step != 3 || r.Brain.Pending == nil {
		t.Fatal("missing queue")
	}
	x = cmd(st, "withdraw")
	apply(t, st, x, 200)
	if next().Step != 4 {
		t.Fatal("withdrawal")
	}
	watch := cmd(st, "watch")
	watch.Watch = true
	r = apply(t, st, watch, 200).Runs[0]
	if r.Brain.Pending.Focus != "events" {
		t.Fatal("did not notice duplicate")
	}
	apply(t, st, cmd(st, "withdraw"), 200)
	if next().State != "review" {
		t.Fatal("withdrawn event added again")
	}
	apply(t, st, cmd(st, "guide"), 409)
}
func TestTeamReviewAndRollbackAreSeparateFromRun(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	st := mustStore(t, path)
	start := cmd(st, "start")
	start.Scenario = "clean"
	apply(t, st, start, 200)
	for range 5 {
		apply(t, st, cmd(st, "next"), 200)
	}
	r := apply(t, st, cmd(st, "draft"), 200).Runs[0]
	c := Command{Action: "caseSubmit", ID: "case-one", Run: r.ID, Version: r.Version, Target: "device", Scenario: r.Scenario}
	change := func(who string, status int) Snapshot {
		t.Helper()
		st.mu.Lock()
		defer st.mu.Unlock()
		got, code, detail := st.applyLocked(c, false, who)
		if code != status {
			t.Fatalf("expected %d, got %d %q", status, code, detail)
		}
		return got
	}
	c.Note = "不应同步的原文"
	change("qa", 400)
	c.Note = ""
	change("reader", 403)
	snap := change("qa", 200)
	if snap.Seq != r.Version || released(snap.Book, r.Scenario) != nil {
		t.Fatal("candidate was released")
	}
	change("qa", 409)
	c.Action = "caseAccept"
	c.Base = 1
	change("qa", 403)
	snap = change("lead", 200)
	if released(snap.Book, "clean").Version != 1 {
		t.Fatal("missing approved method")
	}
	c.Action = "caseSubmit"
	c.Target = "ledger"
	c.Base = 0
	change("qa", 409)
	c.Base = 1
	change("qa", 200)
	c.Action = "caseAccept"
	c.Base = 2
	change("lead", 200)
	st = mustStore(t, path)
	start = cmd(st, "start")
	start.Scenario = "clean"
	start.Watch = true
	apply(t, st, start, 200)
	for range 3 {
		st.advance()
	}
	snap, _ = st.view()
	if snap.Runs[0].Brain.Pending.Source != "团队案例 v2" {
		t.Fatal("wrong version")
	}
	c.Action = "caseSuspend"
	change("lead", 200)
	st.advance()
	snap, _ = st.view()
	if snap.Runs[0].Step != 3 || !strings.Contains(snap.Runs[0].Brain.Last, "跳过") || released(snap.Book, "clean") != nil {
		t.Fatal("revoked guidance still ran")
	}
	raw, _ := json.Marshal(snap.Book)
	if strings.Contains(string(raw), "不应同步") || len(snap.Book) != 2 {
		t.Fatal("invalid team data")
	}
	st = mustStore(t, path)
	if st.data.BookSeq != 5 {
		t.Fatal("missing team changes")
	}
}
