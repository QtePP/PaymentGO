package main

import (
	"fmt"
	"slices"
	"strings"
	"time"
)

// The tickets are also the local notification outbox. No WeLink endpoint is
// configured in the review binary. Each step has exactly one accountable member.
type DecisionTicket struct {
	ID, OpenVersion, Round int
	Kind, Assignee         string
	Issued, Due, Closed    int64
	Answer, Comment, Via   string
	Escalated              bool
}
type DecisionFlow struct {
	Owner, Status, Criterion, Plan string
	Round                          int
	ReportChecked                  bool
	Tickets                        []DecisionTicket
}

var assignee = map[string]string{"product": "pm", "proof": "qa", "design": "se", "client": "client", "cloud": "cloud", "verify": "qa"}
var outcomes = map[string]map[string]string{
	"product": {"strict": "产品确认按原始事件唯一验收", "report": "产品要求按入表去重结果验收", "evidence": "产品要求先补充入表回执"},
	"proof":   {"attached": "测试已补齐入表回执，回到产品确认"},
	"design":  {"dual": "SE 选择端云并行修复", "client": "SE 选择端侧修复", "cloud": "SE 选择云侧修复"},
	"client":  {"fixed": "端侧已提交修复构建"},
	"cloud":   {"fixed": "云侧已提交部署回执"},
	"verify":  {"passed": "测试复验通过，回到当前运行等待人工处理", "failed": "测试复验未通过，退回 SE 重新定方案"},
}

const decisionWait = 15 * time.Minute

func (f *DecisionFlow) active() bool { return f != nil && f.Status == "open" }
func (f *DecisionFlow) lookup(id int) *DecisionTicket {
	if f == nil || id < 1 || id > len(f.Tickets) {
		return nil
	}
	return &f.Tickets[id-1]
}
func validDecision(r Run) bool {
	f := r.Decisions
	if f == nil {
		return true
	}
	if len(f.Tickets) == 0 || len(f.Tickets) > 200 || !slices.Contains([]string{"open", "verified", "withdrawn"}, f.Status) || roles[f.Owner] == "" || f.Round < 1 {
		return false
	}
	pending := false
	for j, t := range f.Tickets {
		if t.ID != j+1 || assignee[t.Kind] == "" || t.Assignee != assignee[t.Kind] || t.Issued <= 0 || t.Due <= t.Issued || t.Round > f.Round || t.OpenVersion < 1 || t.OpenVersion > r.Version || len([]rune(t.Comment)) > 120 {
			return false
		}
		if t.Answer == "" {
			if t.Closed != 0 || t.Round != f.Round || t.Via != "" {
				return false
			}
			pending = true
		} else if t.Closed == 0 || t.Answer != "withdrawn" && (outcomes[t.Kind][t.Answer] == "" || !slices.Contains([]string{"card", "detail"}, t.Via)) {
			return false
		}
	}
	return pending == f.active() && (!pending || r.State == "review" || r.State == "paused")
}
func canCoordinate(r Run) bool {
	return r.State == "review" && r.Scenario != "clean" || r.State == "paused" && r.Scenario == "grant" && r.Step >= 3
}
func (r *Run) copyDecisions() {
	if r.Decisions == nil {
		r.Decisions = &DecisionFlow{}
		return
	}
	f := *r.Decisions
	f.Tickets = slices.Clone(f.Tickets)
	r.Decisions = &f
}
func (r *Run) assign(now time.Time, kinds ...string) {
	f := r.Decisions
	for _, kind := range kinds {
		f.Tickets = append(f.Tickets, DecisionTicket{ID: len(f.Tickets) + 1, Kind: kind, Assignee: assignee[kind], Round: f.Round, OpenVersion: r.Version + 1, Issued: now.UnixMilli(), Due: now.Add(decisionWait).UnixMilli()})
	}
}

// Independent pending tickets survive a sibling's reply. A superseded round
// always receives fresh IDs, so an old detail page cannot decide a new question.
func (r *Run) handleDecision(c Command, who string, worker bool, now time.Time) (int, string) {
	r.copyDecisions()
	f := r.Decisions
	if c.Action == "decisionOpen" {
		if !canCoordinate(*r) || f.active() || f.Status == "verified" || roles[who] == "" || roles[who] == "viewer" {
			return 409, "此运行没有可发起的决策"
		}
		if len(f.Tickets) > 180 {
			return 409, "本次演练记录已满"
		}
		f.Owner = who
		f.Status = "open"
		f.Round++
		f.ReportChecked = false
		f.Plan = ""
		f.Criterion = ""
		if r.Scenario == "grant" {
			f.Criterion = "blocked"
			r.assign(now, "design")
			return 200, "重复发券已阻断，生成 SE 待办。无需产品判断是否放行"
		}
		r.assign(now, "product")
		return 200, "已生成产品负责人待办，等待确认本次验收口径"
	}
	if !f.active() {
		return 409, "该决策已经结束"
	}
	if c.Action == "decisionRecall" {
		if who != f.Owner && roles[who] != "owner" {
			return 403, "仅发起人或交付负责人可以撤回"
		}
		for k := range f.Tickets {
			t := &f.Tickets[k]
			if t.Answer == "" {
				t.Answer = "withdrawn"
				t.Closed = now.UnixMilli()
			}
		}
		f.Status = "withdrawn"
		return 200, "已撤回未处理待办，旧链接失效，保留原始证据"
	}
	t := f.lookup(c.Base)
	if t == nil || t.Answer != "" || c.Version < t.OpenVersion || c.Version > r.Version {
		return 409, "待办已处理或已过期，请查看最新状态"
	}
	if c.Action == "decisionLate" {
		if !worker && roles[who] != "owner" {
			return 403, "仅交付负责人可演练超时"
		}
		if t.Escalated || worker && now.UnixMilli() < t.Due {
			return 409, "该待办无需再次提醒"
		}
		t.Escalated = true
		if worker {
			return 200, fmt.Sprintf("D-%02d 已超时，生成一次负责人督办，原责任人保留", t.ID)
		}
		return 200, fmt.Sprintf("模拟 D-%02d 超时，生成一次负责人督办，原责任人保留", t.ID)
	}
	if c.Action != "decisionReply" || who != t.Assignee {
		return 403, "只有该待办的指定成员可以答复"
	}
	result := outcomes[t.Kind][c.Target]
	if !slices.Contains([]string{"card", "detail"}, c.Source) || c.Source == "card" && (t.Kind == "client" || t.Kind == "cloud") || result == "" || t.Kind == "product" && f.ReportChecked && c.Target == "evidence" || t.Kind == "design" && f.Criterion == "blocked" && c.Target == "client" {
		return 400, "所选意见不适用于当前证据"
	}
	if len(f.Tickets) > 196 && !(t.Kind == "verify" && c.Target == "passed") {
		return 409, "演练记录已满，请撤回"
	}
	t.Answer = c.Target
	t.Via = c.Source
	t.Comment = strings.TrimSpace(c.Note)
	t.Closed = now.UnixMilli()
	note := fmt.Sprintf("D-%02d · %s", t.ID, result)
	switch t.Kind {
	case "product":
		switch c.Target {
		case "evidence":
			r.assign(now, "proof")
		case "strict":
			f.Criterion = "strict"
			r.assign(now, "design")
		case "report":
			f.Criterion = "report"
			r.assign(now, "verify")
		}
	case "proof":
		f.ReportChecked = true
		r.assign(now, "product")
	case "design":
		f.Plan = c.Target
		if c.Target == "dual" {
			r.assign(now, "client", "cloud")
		} else {
			r.assign(now, c.Target)
		}
	case "client", "cloud":
		for _, row := range f.Tickets {
			if row.Answer == "" {
				return 200, note + "，等待另一端回执"
			}
		}
		r.assign(now, "verify")
	case "verify":
		if c.Target == "passed" {
			f.Status = "verified"
		} else {
			f.Round++
			f.Plan = ""
			r.assign(now, "design")
		}
	}
	return 200, note
}
