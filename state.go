package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
)

// The lab deliberately accepts only the named demo fixtures. It never executes free text.
type Command struct {
	Base                   int  `json:",omitempty"`
	Watch                  bool `json:",omitempty"`
	ID                     string
	Run, Version           int
	Action, Scenario, Note string
	Source, Target         string
	Proof                  []int
	Auto                   bool
}
type Event struct {
	Member                string `json:",omitempty"`
	Seq, Version, Step    int
	At, Verb, Actor, Text string
	Transfer              *Transfer `json:",omitempty"`
}
type Transfer struct {
	Source, Target, Brief string
	Proof                 []int
}
type Run struct {
	Decisions                      *DecisionFlow `json:",omitempty"`
	Brain                          *Supervisor   `json:",omitempty"`
	ID, Version, Step              int
	State, Scenario, Note, Started string
	Auto                           bool
	Events                         []Event
}
type Snapshot struct {
	Book    []CaseRevision `json:",omitempty"`
	BookSeq int            `json:",omitempty"`
	Seq     int
	Runs    []Run
}
type Ledger struct {
	Team Directory `json:",omitempty"`
	Snapshot
	Format   int
	Requests map[string]string
}
type Store struct {
	units   map[string]*Store
	mu      sync.Mutex
	data    Ledger
	path    string
	changed chan struct{}
}

var keyPattern = regexp.MustCompile("^[a-zA-Z0-9_-]{8,80}$")
var scenes = map[string]bool{"repeat": true, "grant": true, "usb": true, "receipt": true, "clean": true}
var members = map[string]int{"端侧专家": 2, "流水专家": 3, "运营专家": 4}
var verbs = map[string]bool{"decisionOpen": true, "decisionReply": true, "decisionRecall": true, "decisionLate": true, "watch": true, "guide": true, "withdraw": true, "handoff": true, "start": true, "next": true, "pause": true, "resume": true, "note": true, "device": true, "draft": true, "approve": true, "check": true, "cancel": true, "askDevice": true, "askLedger": true, "askEvent": true}

func finalState(s string) bool { return s == "sent" || s == "draft" || s == "cancelled" }
func consistentStep(r Run) bool {
	switch r.State {
	case "running", "paused":
		return r.Step < 5
	case "waiting":
		return r.Step == 1 && r.Scenario == "usb"
	case "unknown":
		return r.Step == 5 && r.Scenario == "receipt"
	case "review", "draft":
		return r.Step == 5
	case "sent":
		return r.Step == 6
	case "cancelled":
		return r.Step < 6
	}
	return false
}

// Preserve the original Payment ledger; each other business area gets a separate
// sequence, request index and stream. Membership is owned by the parent service.
func openStore(file string) (*Store, error) {
	root, err := openLedger(file)
	if err != nil {
		return nil, err
	}
	root.units = map[string]*Store{}
	for _, unit := range []string{"distribution", "common", "wallet", "risk"} {
		path := ""
		if file != "" {
			path = file + "." + unit + ".json"
		}
		scoped, e := openLedger(path)
		if e != nil {
			return nil, fmt.Errorf("%s 运行记录异常: %w", unit, e)
		}
		root.units[unit] = scoped
	}
	return root, nil
}
func (s *Store) scope(id string) *Store {
	if id == "" || id == "payment" {
		return s
	}
	return s.units[id]
}
func openLedger(file string) (*Store, error) {
	st := &Store{path: file, changed: make(chan struct{}), data: Ledger{Format: 1, Requests: map[string]string{}, Snapshot: Snapshot{Runs: []Run{}}}}
	if file == "" {
		return st, nil
	}
	p, e := os.ReadFile(file)
	if errors.Is(e, os.ErrNotExist) {
		return st, nil
	}
	if e != nil {
		return nil, e
	}
	var d Ledger
	if e = json.Unmarshal(p, &d); e != nil {
		return nil, e
	}
	if d.Format != 1 || d.Requests == nil || d.Runs == nil {
		return nil, errors.New("无法识别演练数据版本")
	}
	if d.Team != nil {
		if len(d.Team) == 4 && d.Team["qa"].Status != "" && d.Team["ops"].Status != "" && d.Team["reader"].Status != "" && d.Team["lead"].Status == "active" {
			d.Team = roster(d.Team)
		}
		if len(d.Team) != len(roles) || d.Team["lead"].Status != "active" {
			return nil, errors.New("演练成员名单不完整")
		}
		for id, m := range d.Team {
			if roles[id] == "" || !slices.Contains([]string{"active", "invited", "disabled", "inactive", "expired"}, m.Status) || m.Revision < 0 {
				return nil, errors.New("演练成员状态不正确")
			}
		}
	}
	count := 0
	for i := len(d.Runs) - 1; i >= 0; i-- {
		r := d.Runs[i]
		if !scenes[r.Scenario] || r.ID != 301+len(d.Runs)-1-i || r.Step < 0 || r.Step > 6 || r.Version != len(r.Events) || r.Version == 0 || i != 0 && !finalState(r.State) {
			return nil, errors.New("运行记录不完整")
		}
		if !validDecision(r) || !validBrain(r) || !consistentStep(r) || r.Events[r.Version-1].Step != r.Step {
			return nil, errors.New("运行状态与步骤不一致")
		}
		if _, e := time.Parse(time.RFC3339Nano, r.Started); e != nil {
			return nil, errors.New("运行时间无效")
		}
		last := 0
		for j, ev := range r.Events {
			count++
			if ev.Seq != count || ev.Version != j+1 || ev.Step < last || ev.Step > last+1 || ev.Step > 6 || !verbs[ev.Verb] || (j == 0) != (ev.Verb == "start") || (ev.Verb == "handoff") != (ev.Transfer != nil) {
				return nil, errors.New("事件顺序不完整")
			}
			if v := ev.Transfer; v != nil {
				if members[v.Source] == 0 || members[v.Target] == 0 || v.Source == v.Target || len(v.Proof) < 1 || len(v.Proof) > 3 {
					return nil, errors.New("复核成员或证据无效")
				}
				for n, p := range v.Proof {
					if p < 2 || p > 4 || p > ev.Step || n > 0 && v.Proof[n-1] >= p {
						return nil, errors.New("复核证据范围无效")
					}
				}
			}
			last = ev.Step
		}
	}
	if d.Seq != count || len(d.Requests) != count {
		return nil, errors.New("事件序号不匹配")
	}
	for k, h := range d.Requests {
		raw, err := hex.DecodeString(h)
		if !keyPattern.MatchString(k) || err != nil || len(raw) != sha256.Size {
			return nil, errors.New("请求记录无效")
		}
	}
	if err := validKnowledge(d); err != nil {
		return nil, err
	}
	st.data = d
	return st, nil
}
func persist(file string, d Ledger) error {
	if file == "" {
		return nil
	}
	dir := filepath.Dir(file)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(dir, ".pg-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	err = json.NewEncoder(f).Encode(d)
	if err == nil {
		err = f.Sync()
	}
	if ce := f.Close(); err == nil {
		err = ce
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), file)
}
func (s *Store) view() (Snapshot, <-chan struct{}) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.data.Snapshot, s.changed
}
func (s *Store) apply(c Command, worker bool) (Snapshot, int, string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.applyLocked(c, worker, "")
}
func (s *Store) applyLocked(c Command, worker bool, member string) (Snapshot, int, string) {
	if strings.HasPrefix(c.Action, "case") {
		return s.changeBookLocked(c, member)
	}
	d := s.data
	fail := func(code int, msg string) (Snapshot, int, string) { return s.data.Snapshot, code, msg }
	if !verbs[c.Action] || !keyPattern.MatchString(c.ID) || !worker && strings.HasPrefix(c.ID, "worker-") || len([]rune(c.Note)) > 120 {
		return fail(400, "指令格式不正确")
	}
	raw, _ := json.Marshal(c)
	if member != "" {
		raw = append(raw, []byte(member)...)
	}
	h := sha256.Sum256(raw)
	hash := hex.EncodeToString(h[:])
	if v, ok := d.Requests[c.ID]; ok {
		if v != hash {
			return fail(409, "同一请求编号不能用于不同操作")
		}
		return d.Snapshot, 200, "已处理过该指令，没有重复执行"
	}
	var r Run
	if len(d.Runs) > 0 {
		r = d.Runs[0]
	}
	if r.Decisions.active() && !strings.HasPrefix(c.Action, "decision") {
		return fail(409, "当前运行等待跨端决策。处理或撤回后再继续")
	}
	if c.Run != r.ID || (c.Version != r.Version && c.Action != "decisionReply") {
		return fail(409, "运行状态已变化，已同步最新回执，请复核")
	}
	now := time.Now().UTC().Format(time.RFC3339Nano)
	actor := "操作端"
	if worker {
		actor = "调度服务"
	}
	note := ""
	var transfer *Transfer
	switch c.Action {
	case "decisionOpen", "decisionReply", "decisionRecall", "decisionLate":
		code, message := r.handleDecision(c, member, worker, time.Now().UTC())
		if code != 200 {
			return fail(code, message)
		}
		actor = "协同服务"
		note = message
	case "start":
		if r.ID > 0 && !finalState(r.State) {
			return fail(409, "请先处理正在进行的运行")
		}
		if !scenes[c.Scenario] {
			return fail(400, "不支持的场景")
		}
		if len(d.Runs) >= 100 {
			return fail(409, "本地演练已达 100 次，请使用新的演练文件")
		}
		r = Run{ID: 301 + len(d.Runs), State: "running", Scenario: c.Scenario, Started: now, Auto: c.Auto}
		note = "已接单，绑定 ST-482 与领取编号 R218"
		if c.Watch {
			note += "。" + r.configureBrain(true, d.Book)
		}
	case "watch":
		if r.State != "running" && r.State != "paused" && r.State != "waiting" {
			return fail(409, "此运行不可切换托管")
		}
		note = r.configureBrain(c.Watch, d.Book)
	case "guide":
		if r.State != "running" && r.State != "paused" && r.State != "waiting" {
			return fail(409, "当前运行不能插入核验")
		}
		if checkStep[c.Target] == 0 {
			return fail(400, "请选择核验项")
		}
		r.prepareBrain()
		if r.Brain.Pending != nil {
			return fail(409, "已有排队中的核验，请先处理或撤回")
		}
		r.Brain.Pending = &Guidance{Focus: c.Target, Source: "人工", Message: strings.TrimSpace(c.Note)}
		note = "已排入下一可用检查点：" + checkName[c.Target]
		if c.Note != "" {
			note += " · " + c.Note
		}
	case "withdraw":
		if r.Brain == nil || r.Brain.Pending == nil {
			return fail(409, "没有尚未执行的核验")
		}
		r.prepareBrain()
		if r.Brain.Pending.Source != "人工" && !r.Brain.handled(r.Brain.Pending.Focus) {
			r.Brain.Skipped = append(r.Brain.Skipped, r.Brain.Pending.Focus)
		}
		r.Brain.Pending = nil
		note = "已撤回排队中的核验"
	case "next":
		if r.State != "running" {
			return fail(409, "当前状态不能推进")
		}
		if extra := r.runCheck(d.Book); extra != "" {
			actor = "端侧大脑"
			note = extra
			break
		}
		actor = "执行节点"
		switch r.Step {
		case 0:
			r.Step = 1
			note = "已载入 ST-482 验收条件，构建 CI-318"
		case 1:
			if r.Scenario == "usb" {
				r.State = "waiting"
				note = "HM-07 等待本机 USB 设备回执"
			} else {
				r.Step = 2
				note = "HM-07 只展示一次成功页"
			}
		case 2:
			r.Step = 3
			note = "两次请求，权益流水 V-318 一条"
			if r.Scenario == "grant" {
				note = "两次请求对应 V-318、V-319 两条权益流水"
			}
		case 3:
			r.Step = 4
			note = "收到 EV-731 与 EV-732，统计影响待核实"
			if r.Scenario == "clean" || r.Scenario == "grant" {
				note = "收到 EV-731 一条成功事件"
			}
		case 4:
			r.Step = 5
			r.State = "review"
			note = "汇总完成，等待人工确认"
		default:
			return fail(409, "步骤不可用")
		}
	case "device":
		if r.State != "waiting" {
			return fail(409, "没有待确认的设备任务")
		}
		r.State = "running"
		r.Step = 2
		actor = "设备模拟器"
		note = "HM-07 回执已补齐，成功页展示一次"
	case "pause":
		if r.State != "running" {
			return fail(409, "只能暂停运行中的步骤")
		}
		r.State = "paused"
		note = "已停在步骤边界，后续步骤未启动"
	case "resume":
		if r.State != "paused" {
			return fail(409, "此运行未暂停")
		}
		r.State = "running"
		note = "从最近检查点继续"
	case "note":
		if r.State != "paused" || strings.TrimSpace(c.Note) == "" {
			return fail(409, "暂停后可添加说明")
		}
		r.Note = c.Note
		note = "更新报告附注"
	case "handoff":
		if r.ID == 0 || finalState(r.State) || r.State == "unknown" {
			return fail(409, "当前无法邀请复核")
		}
		if members[c.Source] == 0 || members[c.Target] == 0 || c.Source == c.Target || strings.TrimSpace(c.Note) == "" || len(c.Proof) == 0 || len(c.Proof) > 3 {
			return fail(400, "请指定另一位成员、共享背景和证据")
		}
		mask := slices.Clone(c.Proof)
		slices.Sort(mask)
		for i, p := range mask {
			if p < 2 || p > 4 || p > r.Step || i > 0 && mask[i-1] == p {
				return fail(400, "只能分享本次已有的证据")
			}
		}
		transfer = &Transfer{c.Source, c.Target, strings.Join(strings.Fields(c.Note), " "), mask}
		for _, ev := range r.Events {
			other := ev.Transfer
			if other != nil && other.Source == transfer.Source && other.Target == transfer.Target && other.Brief == transfer.Brief && slices.Equal(other.Proof, mask) {
				return fail(409, "相同复核已提交，请查看群内回复")
			}
		}
		actor = c.Target
		note = "未分享我需要的证据，暂不判断。"
		if slices.Contains(mask, members[c.Target]) {
			switch c.Target {
			case "端侧专家":
				note = "HM-07 成功页只展示一次。"
			case "流水专家":
				note = "仅有 V-318 一笔发券流水。"
				if r.Scenario == "grant" {
					note = "发现 V-318 与 V-319 两笔发券流水，建议阻止放行。"
				}
			case "运营专家":
				note = "EV-731 与 EV-732 两条成功事件，报表去重待核实。"
				if r.Scenario == "grant" || r.Scenario == "clean" {
					note = "仅采集到 EV-731 一条成功事件。"
				}
			}
		}
	case "askDevice", "askLedger", "askEvent":
		if r.ID == 0 || finalState(r.State) {
			return fail(409, "仅能追问当前任务")
		}
		switch c.Action {
		case "askDevice":
			actor = "端侧专家"
			note = "尚未收到 HM-07 的展示断言，不能判断成功页次数。"
			if r.Step >= 2 {
				note = "HM-07 只展示一次成功页。还需单独核对发券流水。"
			}
		case "askLedger":
			actor = "流水专家"
			note = "缺少权益流水，暂时不能确认发券次数。"
			if r.Step >= 3 {
				note = "V-318 是唯一权益流水，两次请求只发券一次。"
				if r.Scenario == "grant" {
					note = "V-318 与 V-319 对应同一领取编号，发现两笔发券。建议暂停放行。"
				}
			}
		case "askEvent":
			actor = "运营专家"
			note = "等待成功事件采集完成，不能推算报表影响。"
			if r.Step >= 4 {
				note = "两条原始成功事件。缺少报表去重回执，转化影响待核实。"
				if r.Scenario == "clean" || r.Scenario == "grant" {
					note = "采集窗内只有 EV-731 一条成功事件。"
				}
			}
		}
	case "draft", "approve":
		if r.State != "review" {
			return fail(409, "当前没有等待确认的草稿")
		}
		if c.Action == "draft" {
			r.State = "draft"
			note = "已归档草稿，未投递"
		} else if r.Scenario == "receipt" {
			r.State = "unknown"
			note = fmt.Sprintf("投递记录 M-%d 已受理，回执延迟，等待核对", r.ID)
		} else {
			r.State = "sent"
			r.Step = 6
			note = fmt.Sprintf("模拟投递完成，回执 M-%d", r.ID)
		}
	case "check":
		if r.State != "unknown" {
			return fail(409, "没有待核实的投递")
		}
		r.State = "sent"
		r.Step = 6
		note = fmt.Sprintf("查到原模拟回执 M-%d，未重发", r.ID)
	case "cancel":
		if r.ID == 0 || finalState(r.State) || r.State == "unknown" {
			return fail(409, "当前无法取消")
		}
		r.State = "cancelled"
		if r.Brain != nil {
			r.prepareBrain()
			r.Brain.Pending = nil
			r.Brain.Enabled = false
		}
		note = "已停止后续步骤，保留现有证据"
	}
	if c.Action == "watch" || c.Action == "device" || c.Action == "next" || c.Action == "resume" {
		if tip := r.intercept(d.Book); tip != "" {
			note += "。" + tip
		}
	}
	d.Seq++
	r.Version++
	r.Events = append(append([]Event(nil), r.Events...), Event{Member: member, Seq: d.Seq, Version: r.Version, Step: r.Step, At: now, Verb: c.Action, Actor: actor, Text: note, Transfer: transfer})
	older := d.Runs
	if c.Action != "start" {
		older = d.Runs[1:]
	}
	d.Runs = append([]Run{r}, older...)
	reqs := make(map[string]string, len(d.Requests)+1)
	for k, v := range d.Requests {
		reqs[k] = v
	}
	reqs[c.ID] = hash
	d.Requests = reqs
	if err := persist(s.path, d); err != nil {
		return fail(500, "保存演练记录失败，本次操作未确认")
	}
	s.commitLocked(d)
	return d.Snapshot, 200, note
}
func (s *Store) advance() {
	v, _ := s.view()
	if len(v.Runs) == 0 {
		return
	}
	r := v.Runs[0]
	if r.Decisions.active() {
		for _, t := range r.Decisions.Tickets {
			if t.Answer == "" && !t.Escalated && time.Now().UnixMilli() >= t.Due {
				s.apply(Command{ID: fmt.Sprintf("worker-late-%d-%d", r.ID, t.ID), Run: r.ID, Version: r.Version, Base: t.ID, Action: "decisionLate"}, true)
				return
			}
		}
		return
	}
	if (r.Auto || r.Brain != nil && r.Brain.Enabled) && r.State == "running" {
		s.apply(Command{ID: fmt.Sprintf("worker-%d-%d", r.ID, r.Version), Run: r.ID, Version: r.Version, Action: "next"}, true)
	}
}
