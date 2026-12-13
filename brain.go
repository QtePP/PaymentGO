package main

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
)

// Case data is restricted to the reviewed fixture vocabulary. Free text from
// notes, chat and interventions is never part of the reusable team method.
type CaseRevision struct {
	Scenario, Focus, Author, Reviewer, Status, At string
	Run, Version                                  int
}
type Guidance struct {
	Focus, Source, Message string
}
type Supervisor struct {
	Enabled bool
	Held    bool
	Pending *Guidance
	Checked []string
	Skipped []string
	Hint    string
	Version int
	Last    string
}

var checkStep = map[string]int{"device": 2, "ledger": 3, "events": 4}
var checkName = map[string]string{"device": "成功页断言", "ledger": "唯一权益流水", "events": "采集与报表口径"}

func released(book []CaseRevision, scene string) *CaseRevision {
	for i := len(book) - 1; i >= 0; i-- {
		c := book[i]
		if c.Scenario != scene {
			continue
		}
		if c.Status == "suspended" {
			return nil
		}
		if c.Status == "published" {
			return &c
		}
	}
	return nil
}

func validKnowledge(d Ledger) error {
	versions := map[string]int{}
	for _, c := range d.Book {
		versions[c.Scenario]++
		idx := 300 + len(d.Runs) - c.Run
		if idx < 0 || idx >= len(d.Runs) || d.Runs[idx].Scenario != c.Scenario || d.Runs[idx].Step < 5 || !finalState(d.Runs[idx].State) || d.Runs[idx].State == "cancelled" || checkStep[c.Focus] == 0 || c.Version != versions[c.Scenario] || roles[c.Author] == "" || !slices.Contains([]string{"pending", "published", "returned", "suspended"}, c.Status) || (c.Status != "pending" && roles[c.Reviewer] != "owner") {
			return errors.New("团队案例记录无效")
		}
	}
	if d.BookSeq < len(d.Book) || d.BookSeq > 3*len(d.Book) {
		return errors.New("团队案例序号不匹配")
	}
	return nil
}

func (s *Store) changeBookLocked(c Command, member string) (Snapshot, int, string) {
	d := s.data
	fail := func(status int, text string) (Snapshot, int, string) { return d.Snapshot, status, text }
	if roles[member] != "owner" && roles[member] != "member" {
		return fail(403, "当前成员不能维护团队案例")
	}
	if !scenes[c.Scenario] || !keyPattern.MatchString(c.ID) || c.Note != "" || len(c.Proof) > 0 || c.Source != "" {
		return fail(400, "只允许提交结构化核验方法")
	}
	next := slices.Clone(d.Book)
	idx := -1
	for i := len(next) - 1; i >= 0; i-- {
		if next[i].Scenario == c.Scenario {
			idx = i
			break
		}
	}
	now := time.Now().UTC().Format(time.RFC3339Nano)
	if c.Action == "caseSubmit" {
		source := 300 + len(d.Runs) - c.Run
		if source < 0 || source >= len(d.Runs) || checkStep[c.Target] == 0 {
			return fail(400, "案例来源或核验方式无效")
		}
		r := d.Runs[source]
		if r.Scenario != c.Scenario || r.Version != c.Version || !(r.State == "sent" || r.State == "draft") {
			return fail(409, "需要本次已归档的验收记录")
		}
		if idx >= 0 {
			old := next[idx]
			if old.Status == "pending" {
				return fail(409, "当前业务已有待审核版本")
			}
			if old.Version != c.Base || old.Focus == c.Target && old.Status == "published" {
				return fail(409, "团队版本已变化或已有相同方法，请核对后再提交")
			}
		} else if c.Base != 0 {
			return fail(409, "团队版本已发生变化")
		}
		if len(next) >= 500 {
			return fail(409, "演练案例版本已达上限")
		}
		next = append(next, CaseRevision{Scenario: c.Scenario, Run: c.Run, Focus: c.Target, Version: c.Base + 1, Status: "pending", Author: member, At: now})
	} else {
		if roles[member] != "owner" {
			return fail(403, "需要管理员复核")
		}
		if idx < 0 || next[idx].Version != c.Base || next[idx].Run != c.Run {
			return fail(409, "待审核的版本已变化")
		}
		v := &next[idx]
		switch {
		case c.Action == "caseAccept" && v.Status == "pending":
			v.Status = "published"
		case c.Action == "caseReturn" && v.Status == "pending":
			v.Status = "returned"
		case c.Action == "caseSuspend" && v.Status == "published":
			v.Status = "suspended"
		default:
			return fail(409, "该版本已经处理或状态不符")
		}
		v.Reviewer = member
		v.At = now
	}
	d.Book = next
	d.BookSeq++
	if err := persist(s.path, d); err != nil {
		return fail(500, "团队版本未确认，保留本机草稿")
	}
	s.commitLocked(d)
	return d.Snapshot, 200, "团队案例已更新"
}

func (s *Store) commitLocked(d Ledger) {
	s.data = d
	close(s.changed)
	s.changed = make(chan struct{})
}

func (r *Run) prepareBrain() {
	if r.Brain != nil {
		b := *r.Brain
		b.Checked = slices.Clone(b.Checked)
		b.Skipped = slices.Clone(b.Skipped)
		r.Brain = &b
	} else {
		r.Brain = &Supervisor{}
	}
}

func (b *Supervisor) handled(kind string) bool {
	return slices.Contains(b.Checked, kind) || slices.Contains(b.Skipped, kind)
}
func validBrain(r Run) bool {
	b := r.Brain
	if b == nil {
		return true
	}
	if b.Version < 0 || b.Version > 500 || b.Hint != "" && checkStep[b.Hint] == 0 {
		return false
	}
	for _, v := range slices.Concat(b.Checked, b.Skipped) {
		if checkStep[v] == 0 {
			return false
		}
	}
	return b.Pending == nil || (checkStep[b.Pending.Focus] > 0 && len([]rune(b.Pending.Message)) <= 120 && !finalState(r.State) && r.Step < 5)
}

func (r *Run) configureBrain(on bool, book []CaseRevision) string {
	r.prepareBrain()
	b := r.Brain
	b.Enabled = on
	b.Hint = ""
	b.Version = 0
	if !on {
		if b.Pending != nil && b.Pending.Source != "人工" {
			b.Pending = nil
		}
		return "已停止端侧托管，恢复原有执行节奏"
	}
	msg := "端侧托管已开启，正常步骤自动推进，异常等待确认"
	if c := released(book, r.Scenario); c != nil {
		b.Hint = c.Focus
		b.Version = c.Version
		msg += fmt.Sprintf("，匹配团队案例 v%d", c.Version)
	}
	return msg
}

// Interventions run at a checkpoint and never manufacture a missing receipt.
func (r *Run) intercept(book []CaseRevision) string {
	if r.Brain == nil || !r.Brain.Enabled || r.State != "running" {
		return ""
	}
	r.prepareBrain()
	b := r.Brain
	if r.Step >= 3 && r.Scenario == "grant" && !b.Held {
		b.Held = true
		r.State = "paused"
		if b.Pending == nil && !b.handled("ledger") {
			source := "异常检测"
			if c := released(book, r.Scenario); b.Hint == "ledger" && c != nil && c.Version == b.Version {
				source = fmt.Sprintf("团队案例 v%d", b.Version)
			}
			b.Pending = &Guidance{Focus: "ledger", Source: source}
		}
		return "检测到两条发券流水，已暂停。请核对后再继续"
	}
	if b.Pending != nil {
		return ""
	}
	if b.Hint != "" && r.Step >= checkStep[b.Hint] && !b.handled(b.Hint) {
		c := released(book, r.Scenario)
		if c != nil && c.Version == b.Version {
			b.Pending = &Guidance{Focus: b.Hint, Source: fmt.Sprintf("团队案例 v%d", c.Version)}
			return b.Pending.Source + " 已排入复核：" + checkName[b.Hint]
		}
	}
	if r.Step == 4 && r.Scenario != "clean" && r.Scenario != "grant" && !b.handled("events") {
		b.Pending = &Guidance{Focus: "events", Source: "异常检测"}
		return "检测到重复成功事件，已排入报表口径复核"
	}
	return ""
}
func (r *Run) runCheck(book []CaseRevision) string {
	b := r.Brain
	if b == nil || b.Pending == nil || r.Step < checkStep[b.Pending.Focus] {
		return ""
	}
	r.prepareBrain()
	b = r.Brain
	g := b.Pending
	b.Pending = nil
	if strings.HasPrefix(g.Source, "团队案例") {
		c := released(book, r.Scenario)
		if c == nil || c.Version != b.Version {
			b.Last = "案例已撤回或更新，已跳过旧版引导"
			return b.Last
		}
	}
	result := ""
	switch g.Focus {
	case "device":
		result = "HM-07 成功页展示一次"
	case "ledger":
		result = "仅有一笔有效流水 V-318"
		if r.Scenario == "grant" {
			result = "V-318 和 V-319 均有效，建议阻止放行"
		}
	case "events":
		result = "EV-731、EV-732 属于同一次领取，缺少入表回执"
		if r.Scenario == "grant" || r.Scenario == "clean" {
			result = "仅发现 EV-731，报表需独立核对"
		}
	}
	if !slices.Contains(b.Checked, g.Focus) {
		b.Checked = append(b.Checked, g.Focus)
	}
	b.Last = g.Source + " · 已执行" + checkName[g.Focus] + "：" + result
	if g.Message != "" {
		b.Last += "（本次要求：" + g.Message + "）"
	}
	return b.Last
}
