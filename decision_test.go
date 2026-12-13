package main

import (
	"path/filepath"
	"sync"
	"testing"
	"time"
)

func actTicket(t *testing.T, st *Store, actor string, c Command, want int) Run {
	t.Helper()
	st.mu.Lock()
	defer st.mu.Unlock()
	v, status, msg := st.applyLocked(c, false, actor)
	if status != want {
		t.Fatalf("%s %s want %d got %d (%s)", actor, c.Action, want, status, msg)
	}
	return v.Runs[0]
}
func reply(st *Store, id int, target string) Command {
	c := cmd(st, "decisionReply")
	c.Base = id
	c.Target = target
	c.Source = "card"
	if target == "fixed" {
		c.Source = "detail"
	}
	return c
}
func openDecision(t *testing.T, st *Store, scene string) Run {
	t.Helper()
	c := cmd(st, "start")
	c.Scenario = scene
	apply(t, st, c, 200)
	for range 5 {
		apply(t, st, cmd(st, "next"), 200)
	}
	return actTicket(t, st, "qa", cmd(st, "decisionOpen"), 200)
}
func TestNamedDecisionRequiresBothTeamsAndNeverApprovesDelivery(t *testing.T) {
	path := filepath.Join(t.TempDir(), "run.json")
	st := mustStore(t, path)
	initial := openDecision(t, st, "repeat")
	actTicket(t, st, "lead", cmd(st, "approve"), 409)
	first := reply(st, 1, "strict")
	actTicket(t, st, "lead", first, 403)
	actTicket(t, st, "pm", first, 200)
	again := actTicket(t, st, "pm", first, 200)
	if len(again.Decisions.Tickets) != 2 || initial.Decisions.Tickets[0].Answer != "" {
		t.Fatal("duplicate or changed earlier snapshot")
	}
	actTicket(t, st, "pm", reply(st, 1, "strict"), 409)
	actTicket(t, st, "se", reply(st, 2, "dual"), 200)
	a, b := reply(st, 3, "fixed"), reply(st, 4, "fixed")
	a.ID = "left-ticket"
	b.ID = "right-ticket"
	var wg sync.WaitGroup
	for who, c := range map[string]Command{"client": a, "cloud": b} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			st.mu.Lock()
			defer st.mu.Unlock()
			if _, code, detail := st.applyLocked(c, false, who); code != 200 {
				t.Errorf("%d %s", code, detail)
			}
		}()
	}
	wg.Wait()
	st = mustStore(t, path)
	v, _ := st.view()
	if len(v.Runs[0].Decisions.Tickets) != 5 || v.Runs[0].Decisions.Tickets[4].Kind != "verify" {
		t.Fatal("handoff not unique")
	}
	r := actTicket(t, st, "qa", reply(st, 5, "failed"), 200)
	if r.Decisions.Round != 2 || r.Decisions.Tickets[5].Kind != "design" {
		t.Fatal("no second review")
	}
	actTicket(t, st, "se", reply(st, 6, "cloud"), 200)
	actTicket(t, st, "cloud", reply(st, 7, "fixed"), 200)
	r = actTicket(t, st, "qa", reply(st, 8, "passed"), 200)
	if r.State != "review" || r.Step != 5 || r.Decisions.Status != "verified" {
		t.Fatal("release state changed")
	}
	mustStore(t, path)
}
func TestProofReissueReminderAndWithdrawal(t *testing.T) {
	st := mustStore(t, "")
	openDecision(t, st, "repeat")
	actTicket(t, st, "pm", reply(st, 1, "evidence"), 200)
	actTicket(t, st, "qa", reply(st, 2, "attached"), 200)
	actTicket(t, st, "pm", reply(st, 3, "evidence"), 400)
	st.mu.Lock()
	st.data.Runs[0].Decisions.Tickets[2].Due = time.Now().Add(-time.Second).UnixMilli()
	st.mu.Unlock()
	st.advance()
	st.advance()
	s, _ := st.view()
	if !s.Runs[0].Decisions.Tickets[2].Escalated || s.Seq != 10 {
		t.Fatal("deadline must trigger exactly one escalation")
	}
	old := reply(st, 3, "report")
	old.ID = "old-ticket"
	actTicket(t, st, "se", cmd(st, "decisionRecall"), 403)
	actTicket(t, st, "qa", cmd(st, "decisionRecall"), 200)
	actTicket(t, st, "qa", cmd(st, "decisionOpen"), 200)
	actTicket(t, st, "pm", old, 409)
	actTicket(t, st, "pm", reply(st, 4, "report"), 200)
	r := actTicket(t, st, "qa", reply(st, 5, "passed"), 200)
	if r.Decisions.Status != "verified" {
		t.Fatal("report-only path")
	}
}
func TestGrantAnomalyCannotBeRuledAwayByProduct(t *testing.T) {
	st := mustStore(t, "")
	r := openDecision(t, st, "grant")
	if r.Decisions.Tickets[0].Assignee != "se" {
		t.Fatal("expected technical owner")
	}
	actTicket(t, st, "pm", reply(st, 1, "report"), 403)
	actTicket(t, st, "se", reply(st, 1, "client"), 400)
	actTicket(t, st, "se", reply(st, 1, "cloud"), 200)
	forged := reply(st, 2, "fixed")
	forged.Source = "card"
	actTicket(t, st, "cloud", forged, 400)
}
func TestExistingFourMemberLedgerIsReadable(t *testing.T) {
	path := filepath.Join(t.TempDir(), "team.json")
	st := mustStore(t, path)
	old := roster(nil)
	for _, id := range []string{"pm", "se", "client", "cloud"} {
		delete(old, id)
	}
	old["qa"] = Membership{Status: "disabled", Revision: 1}
	st.data.Team = old
	if err := persist(path, st.data); err != nil {
		t.Fatal(err)
	}
	updated := mustStore(t, path)
	if updated.data.Team["qa"].Status != "disabled" || updated.data.Team["pm"].Status != "active" {
		t.Fatal("old roster")
	}
}
