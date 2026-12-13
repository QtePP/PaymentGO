package main

import (
	"crypto/rand"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"time"
)

// These fixed identities are public demo fixtures. Entry simulates a successful
// passkey ceremony, never requests a password, and is unsuitable for deployment.
var roles = map[string]string{"lead": "owner", "qa": "member", "reader": "viewer", "ops": "member", "pm": "member", "se": "member", "client": "member", "cloud": "member"}

type Membership struct {
	Status   string
	Until    int64
	Revision int
}
type Directory map[string]Membership

func roster(d Directory) Directory {
	out := Directory{}
	for id := range roles {
		state, found := d[id]
		if !found {
			state.Status = "active"
			if id == "ops" {
				state.Status = "inactive"
			}
		}
		if state.Status == "invited" && state.Until <= time.Now().UnixMilli() {
			state.Status = "expired"
		}
		out[id] = state
	}
	return out
}

type demoSession struct {
	id      string
	expires time.Time
	end     chan struct{}
}
type identities struct {
	store    *Store
	cookie   string
	sessions map[string]*demoSession // protected by store.mu
}

func newIdentities(st *Store, addr string) *identities {
	_, port, _ := net.SplitHostPort(addr)
	return &identities{store: st, cookie: "pg_review_" + port, sessions: map[string]*demoSession{}}
}
func (i *identities) closeLocked(key string) {
	if v := i.sessions[key]; v != nil {
		close(v.end)
		delete(i.sessions, key)
	}
}
func (i *identities) cookieValue(r *http.Request) string {
	c, err := r.Cookie(i.cookie)
	if err != nil {
		return ""
	}
	return c.Value
}
func (i *identities) currentLocked(r *http.Request) *demoSession {
	key := i.cookieValue(r)
	v := i.sessions[key]
	if v != nil && (!time.Now().Before(v.expires) || roster(i.store.data.Team)[v.id].Status != "active") {
		i.closeLocked(key)
		return nil
	}
	return v
}

type identityCommand struct {
	Action, ID string
	Revision   int
}

func jsonResponse(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(value)
}
func identityError(w http.ResponseWriter, code int, text string) {
	jsonResponse(w, code, map[string]string{"Message": text})
}
func (i *identities) endpoint(w http.ResponseWriter, r *http.Request) {
	var c identityCommand
	if r.Method == http.MethodPost {
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
		dec.DisallowUnknownFields()
		if r.Header.Get("Content-Type") != "application/json" || r.Header.Get("Origin") != "http://"+r.Host || dec.Decode(&c) != nil || dec.Decode(&struct{}{}) != io.EOF || c.Action == "" {
			identityError(w, 400, "身份请求格式不正确")
			return
		}
	}
	st := i.store
	st.mu.Lock()
	defer st.mu.Unlock()
	v := i.currentLocked(r)
	current := ""
	if v != nil {
		current = v.id
	}
	d := roster(st.data.Team)
	m, ok := d[c.ID]
	reply := func() { jsonResponse(w, 200, map[string]any{"Current": current, "Roster": d}) }
	if c.Action == "" {
		reply()
		return
	}
	if c.Action == "leave" {
		i.closeLocked(i.cookieValue(r))
		http.SetCookie(w, &http.Cookie{Name: i.cookie, Path: "/api/", HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: -1})
		current = ""
		reply()
		return
	}
	if !ok {
		identityError(w, 400, "请选择演练成员")
		return
	}
	if c.Action == "enter" || c.Action == "accept" {
		if v != nil {
			identityError(w, 409, "本浏览器已登录，请刷新后切换")
			return
		}
		if c.Action == "enter" && m.Status != "active" || c.Action == "accept" && (m.Status != "invited" || m.Revision != c.Revision) {
			identityError(w, 409, "该成员或邀请已不可用，请重新选择")
			return
		}
	} else if current != "lead" || c.ID == "lead" {
		identityError(w, 403, "仅管理员可维护其他演练成员")
		return
	}
	if c.Action != "enter" {
		if m.Revision != c.Revision {
			identityError(w, 409, "成员状态已更新，请重新确认")
			return
		}
		next := ""
		m.Until = 0
		switch c.Action {
		case "accept":
			next = "active"
		case "invite":
			if m.Status == "inactive" || m.Status == "expired" || m.Status == "disabled" {
				next = "invited"
				m.Until = time.Now().Add(15 * time.Minute).UnixMilli()
			}
		case "withdraw":
			if m.Status == "invited" {
				next = "inactive"
			}
		case "disable":
			if m.Status == "active" {
				next = "disabled"
			}
		}
		if next == "" {
			identityError(w, 409, "当前状态不能执行该操作")
			return
		}
		m.Revision++
		m.Status = next
		d[c.ID] = m
		saved := st.data
		saved.Team = d
		if err := persist(st.path, saved); err != nil {
			identityError(w, 500, "未能保存成员变更")
			return
		}
		st.data = saved
		if next != "active" {
			for key, s := range i.sessions {
				if s.id == c.ID {
					i.closeLocked(key)
				}
			}
		}
	}
	if c.Action == "enter" || c.Action == "accept" {
		for key, s := range i.sessions {
			if !time.Now().Before(s.expires) {
				i.closeLocked(key)
			}
		}
		key := rand.Text()
		i.sessions[key] = &demoSession{id: c.ID, expires: time.Now().Add(8 * time.Hour), end: make(chan struct{})}
		http.SetCookie(w, &http.Cookie{Name: i.cookie, Value: key, Path: "/api/", HttpOnly: true, SameSite: http.SameSiteStrictMode})
		current = c.ID
	}
	reply()
}

func (i *identities) read(r *http.Request) (Snapshot, <-chan struct{}, *demoSession) {
	st := i.store
	st.mu.Lock()
	defer st.mu.Unlock()
	v := i.currentLocked(r)
	if v == nil {
		return Snapshot{}, nil, nil
	}
	target := st.scope(r.URL.Query().Get("bu"))
	if target == nil {
		return Snapshot{}, nil, nil
	}
	if target != st {
		target.mu.Lock()
		defer target.mu.Unlock()
	}
	return target.data.Snapshot, target.changed, v
}
func (i *identities) command(r *http.Request, c Command) (Snapshot, int, string) {
	st := i.store
	st.mu.Lock()
	defer st.mu.Unlock()
	v := i.currentLocked(r)
	if v == nil || v.id != r.Header.Get("X-PaymentGo-Member") {
		return Snapshot{}, 401, "当前身份已变化，请重新进入"
	}
	if roles[v.id] == "viewer" || c.Action == "approve" && roles[v.id] != "owner" {
		return Snapshot{}, 403, "当前成员无权执行该操作"
	}
	target := st.scope(r.URL.Query().Get("bu"))
	if target == nil {
		return Snapshot{}, 400, "业务范围不存在"
	}
	if target != st {
		target.mu.Lock()
		defer target.mu.Unlock()
	}
	return target.applyLocked(c, false, v.id)
}
