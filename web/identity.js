// All identities are fictional. This is a product rehearsal, not a WebAuthn implementation.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    gate = $("choose-person"),
    panel = $("identity-panel"),
    local = location.protocol === "file:";
  const profiles = {
    lead: ["宋宁", "管理员", "交付负责人", "执行任务、复核报告、管理成员"],
    qa: ["沈越", "执行成员", "测试工程师", "执行任务、提交证据、留存草稿"],
    reader: ["许舟", "观察员", "项目观察", "查看团队运行和已共享的讨论"],
    pm: ["林芮", "产品", "产品经理", "定义验收口径，必要时请测试补证"],
    se: ["高远", "SE", "系统工程师", "确定端云改动边界与修复方案"],
    client: ["李沐", "端侧开发", "鸿蒙开发", "提交端侧构建和测试记录"],
    cloud: ["顾川", "云侧开发", "微服务开发", "提交服务部署与流水核对回执"],
    ops: ["赵晴", "执行成员", "运营专员", "执行任务、核对上报、留存草稿"],
  };
  const ids = Object.keys(profiles);
  const label = (id) => (Object.hasOwn(profiles, id) ? profiles[id][0] : "");
  const icon = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const icons = () => lucide.createIcons({ attrs: { width: 17, height: 17 } });
  const avatar = (id) => `<span class="person-pic p-${id}">${label(id)[0]}</span>`;
  const esc = (x) => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const names = {
    active: "已加入",
    invited: "待接受",
    inactive: "未加入",
    expired: "邀请已过期",
    disabled: "已停用",
  };
  const dirKey = "pg-team-demo-v2",
    userKey = "pg-active-demo-v2",
    pingKey = "pg-person-change-v2";
  let me = "",
    picked = "lead",
    roster,
    submitting = false,
    closed = false,
    volatileRoster,
    volatileMe = "",
    onlineAt = 0;
  const action = (op, name, ico = "", cls = "") =>
    `<button type="button" data-member="${op}" class="${cls}">${icon(ico || "chevron-right")}${name}</button>`;
  function offline(c) {
    let d = volatileRoster,
      id = volatileMe;
    try {
      d = JSON.parse(localStorage.getItem(dirKey)) || d;
      id = sessionStorage.getItem(userKey) || id;
    } catch (e) {
      /* Local preview remains available without web storage. */
    }
    if (!d)
      d = Object.fromEntries(
        ids.map((k) => [k, { Status: k === "ops" ? "inactive" : "active", Revision: 0, Until: 0 }]),
      );
    for (const k of ids)
      if (!d[k]) d[k] = { Status: k === "ops" ? "inactive" : "active", Revision: 0, Until: 0 };
    for (const k of ids) if (d[k].Status === "invited" && d[k].Until <= Date.now()) d[k].Status = "expired";
    if (d[id]?.Status !== "active") id = "";
    if (c) {
      const m = d[c.ID],
        a = c.Action;
      if (a === "leave") id = "";
      else if (!m || m.Revision !== c.Revision) throw Error("成员状态已更新，请刷新重试");
      else if (a === "enter" && m.Status === "active") id = c.ID;
      else if (a === "accept" && m.Status === "invited") {
        id = c.ID;
        m.Status = "active";
        m.Until = 0;
        m.Revision++;
      } else if (id === "lead" && c.ID !== id) {
        const next =
          a === "invite" && ["inactive", "disabled", "expired"].includes(m.Status)
            ? "invited"
            : a === "withdraw" && m.Status === "invited"
              ? "inactive"
              : a === "disable" && m.Status === "active"
                ? "disabled"
                : "";
        if (!next) throw Error("成员状态已更新，请刷新重试");
        m.Status = next;
        m.Revision++;
        m.Until = next === "invited" ? Date.now() + 900000 : 0;
      } else throw Error("当前邀请或成员已不可用，请刷新重试");
      volatileRoster = d;
      volatileMe = id;
      try {
        localStorage.setItem(dirKey, JSON.stringify(d));
        sessionStorage.setItem(userKey, id);
      } catch (e) {
        /* This page uses its temporary selection. */
      }
    }
    return { Current: id, Roster: d };
  }
  async function request(c) {
    if (local) return offline(c);
    const res = await fetch("/api/demo-members", {
      ...(c
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) }
        : {}),
      signal: AbortSignal.timeout(6000),
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.Message || "演练服务暂不可用");
    return data;
  }
  function entry(msg = "") {
    const [name, role, job, ability] = profiles[picked],
      m = roster[picked],
      invite = m.Status === "invited";
    const tiles = ids
      .filter((id) => ["active", "invited"].includes(roster[id].Status))
      .map(
        (id) =>
          `<button type="button" data-pick="${id}" aria-pressed="${id === picked}">${avatar(id)}
    <span class="pick-name">${label(id)}<small>${profiles[id][2]}</small></span>
    <span class="pick-tag">${roster[id].Status === "invited" ? "新邀请" : profiles[id][1]}</span>${icon(id === picked ? "circle-check" : "circle")}</button>`,
      )
      .join("");
    gate.innerHTML = `<header class="sign-head"><div class="identity">${$("brand-symbol").innerHTML} PaymentGo</div><span class="environment">${icon("flask-conical")}${local ? "离线演练" : "本机演练"}</span></header>
   <div class="entry-main"><div class="entry-card">
    <section class="entry-team"><div class="small-line">${icon("users")}团队空间</div><h1>支付 BU</h1>
    <p>选择一位虚构成员，体验不同的任务权限。</p><div class="people">${tiles}</div></section>
    <section class="entry-verify"><div class="pass-sign">${icon(invite ? "mail-open" : "fingerprint")}</div>
    <h2>${invite ? "接受团队邀请" : "登录 PaymentGo"}</h2>
    <p>${name}　·　${role}</p><div class="ability">${ability}</div>
    ${invite ? `<p class="valid-time">邀请有效至 ${new Date(m.Until).toLocaleTimeString("zh-CN", { hour12: false })}，接受后失效。</p>` : ""}
    ${action(invite ? "accept" : "enter", invite ? "模拟绑定通行密钥并加入" : "模拟通行密钥登录", "key-round", "primary")}
    <p class="member-notice">${icon("info")}<span>只演示团队登录，不会调用 Windows Hello，也不会登录公司门户。</span></p>
    <div role="alert" class="auth-error">${esc(msg)}</div></section></div>
    <div class="entry-tip">${icon("shield-check")}本页面不需要公司工号、密码或验证码。</div></div>`;
    icons();
  }
  function list() {
    return ids
      .map((id) => {
        const m = roster[id],
          invite = m.Status === "invited",
          active = m.Status === "active";
        const desc = invite
          ? "有效至 " + new Date(m.Until).toLocaleTimeString("zh-CN", { hour12: false })
          : names[m.Status];
        const control =
          id === me
            ? "当前成员"
            : me !== "lead"
              ? desc
              : action(
                  (active ? "disable" : invite ? "withdraw" : "invite") + ":" + id,
                  active ? "停用" : invite ? "撤回" : "邀请",
                  active ? "user-minus" : invite ? "undo-2" : "user-plus",
                  "flat",
                );
        return `<div class="person-row">${avatar(id)}<span>${label(id)} · ${profiles[id][1]}<small>${profiles[id][2]}${me === "lead" ? "　" + desc : ""}</small></span><span>${control}</span></div>`;
      })
      .join("");
  }
  function profile(tab = "profile", msg = "") {
    const team = tab === "team";
    panel.innerHTML = `<div class="line"><h2>${team ? "团队成员" : "我的账号"}</h2>${action("close", "关闭", "x", "flat")}</div>
  <div class="account-tabs">${action("profile", "个人空间", "user-round", !team ? "active-tab" : "")}${action("team", "团队成员", "users", team ? "active-tab" : "")}</div>
  ${
    team
      ? `<h3>支付 BU</h3>${list()}<p class="account-tips">${me === "lead" ? "邀请只在演练登录页出现，有效 15 分钟。退出后选择受邀成员，模拟首次加入。停用会使该成员的演练登录失效。" : "团队资格由管理员维护。演练账号不会自动获得企业系统权限。"}</p>`
      : `<div class="person-row profile-name">${avatar(me)}<span>${label(me)}　·　${profiles[me][1]}<small>支付 BU　/　${profiles[me][2]}</small></span></div>
   <dl class="auth-scope"><dt>登录方式</dt><dd>通行密钥（模拟）</dd><dt>团队权限</dt><dd>${profiles[me][3]}</dd><dt>个人空间</dt><dd>${me === "reader" ? "仅可进入运行中心和专家讨论。" : "工作台偏好和私聊备注按成员及业务分别保存。"}</dd><dt>当前业务</dt><dd>${window.pgArea.unit.name}</dd><dt>团队共享</dt><dd>当前业务的验收运行、报告附注与群内复核。</dd><dt>公司门户</dt><dd>独立登录。本次切换不处理企业登录凭据。</dd></dl>
   <div class="account-actions">${action("leave", "退出登录", "log-out") + action("switch", "切换成员", "arrow-right-left", "primary")}</div>`
  }
  <div role="status" class="auth-status">${esc(msg)}</div><div role="alert" class="auth-error"></div>`;
    if (!panel.open) panel.showModal();
    icons();
  }
  function leaveScreen(landing) {
    if (closed) return;
    closed = true;
    document.querySelectorAll("dialog[open]").forEach((el) => el.close());
    $("shell").hidden = true;
    $("message").hidden = true;
    gate.hidden = false;
    gate.innerHTML = '<p class="entry-tip">正在退出当前空间…</p>';
    const entryURL = new URL(location.href);
    entryURL.searchParams.delete("bu");
    entryURL.searchParams.delete("run");
    entryURL.searchParams.delete("ticket");
    if (landing) {
      entryURL.searchParams.set("bu", window.pgArea.unit.id);
      entryURL.hash = "decisions";
      try {
        sessionStorage.setItem("pg-preselect", landing);
      } catch (e) {
        /* The picker remains available. */
      }
    } else if (entryURL.hash !== "#observe") entryURL.hash = "super";
    history.replaceState(null, "", entryURL.href);
    location.reload();
  }
  function mount(response) {
    roster = response.Roster;
    if (me && me !== response.Current) {
      leaveScreen();
      return;
    }
    if (!response.Current) {
      try {
        const pref = sessionStorage.getItem("pg-preselect");
        if (ids.includes(pref)) {
          picked = pref;
          sessionStorage.removeItem("pg-preselect");
        }
      } catch (e) {
        /* Use the normal member picker. */
      }
      if (!["active", "invited"].includes(roster[picked]?.Status)) picked = "lead";
      entry();
      return;
    }
    if (me) return;
    me = response.Current;
    gate.hidden = true;
    gate.replaceChildren();
    $("shell").hidden = false;
    window.pgArea = window.choosePaymentArea(me);
    window.memberUI = {
      id: me,
      owner: me === "lead",
      viewOnly: me === "reader",
      role: me === "ops" ? "ops" : "qa",
      name: label,
      async reviewAs(id) {
        if (!ids.includes(id) || id === me || closed || submitting) return;
        submitting = true;
        try {
          const d = await request();
          if (d.Roster[id]?.Status !== "active") {
            window.pgNotify("此成员未启用，需由管理员处理");
            return;
          }
          if (d.Current !== me) {
            leaveScreen();
            return;
          }
          await request({ Action: "leave", ID: me, Revision: d.Roster[me].Revision });
          if (!local)
            try {
              localStorage.setItem(pingKey, String(Date.now()));
            } catch (e) {
              /* Session revocation also closes SSE. */
            }
          leaveScreen(id);
        } catch (error) {
          window.pgNotify("切换未完成，请刷新成员状态。");
        } finally {
          submitting = false;
        }
      },
      deskKey: "pg-desk-v2:" + me + window.pgArea.suffix,
      menu: `<button data-member="profile" class="active-user" title="我的账号与团队成员">${avatar(me)}<span>${label(me)}<small>${profiles[me][1]} · PG-01</small></span>${icon("chevrons-up-down")}</button>`,
      quick: `<button class="id-quick" data-member="profile" aria-label="我的账号与团队成员">${avatar(me)}</button>`,
      leaveScreen,
      check,
    };
    window.mountPaymentDesk();
    window.mountPaymentGo();
  }
  function retry(message) {
    if (me) {
      const box = panel.querySelector(".auth-error");
      if (panel.open && box) box.textContent = message;
      else window.pgNotify(message);
    } else if (roster) entry(message);
    else {
      gate.innerHTML = `<div class="entry-tip">${esc(message)}${action("retry", "重试", "refresh-cw")}</div>`;
      icons();
    }
  }
  async function check() {
    if (closed || submitting) return;
    const stamp = ++onlineAt;
    try {
      const info = await request();
      if (stamp === onlineAt && !submitting) mount(info);
    } catch (error) {
      if (!me) retry("无法连接本机演练服务。请检查程序是否正在运行。");
    }
  }
  async function handle(op) {
    const [verb, target] = op.split(":");
    if (verb === "close") {
      panel.close();
      return;
    }
    if (verb === "retry") return;
    if (verb === "profile" || verb === "team") {
      if (verb === "profile") {
        $("shell").classList.remove("menu");
        $("backdrop").hidden = true;
        profile();
      } else {
        const info = await request();
        if (info.Current !== me) {
          leaveScreen();
          return;
        }
        roster = info.Roster;
        profile("team");
      }
      return;
    }
    if (["disable", "withdraw", "invite", "leave", "switch"].includes(verb)) {
      const exit = !target;
      const message = exit
        ? "未提交的输入会丢失。已保存的个人内容仍按成员保留，团队运行会继续。"
        : verb === "invite"
          ? "演练登录页会出现一份 15 分钟内有效的邀请。不会向任何人发送消息。"
          : verb === "withdraw"
            ? "这份邀请将立即失效。"
            : "该成员不能继续查看或控制团队运行。团队记录和已接单的后台任务保留。";
      const name = exit
        ? verb === "switch"
          ? "切换成员"
          : "退出登录"
        : { invite: "邀请", disable: "停用", withdraw: "撤回邀请 · " }[verb] + label(target);
      panel.innerHTML = `<h2>${name}</h2><p class="account-tips">${message}</p><div class="actions right">${action(exit ? "profile" : "team", "取消", "undo-2", "flat") + action("confirm-" + op, "确认", "check", "primary")}</div><div class="auth-error" role="alert"></div>`;
      icons();
      return;
    }
    const which = target || picked,
      kind = verb.replace("confirm-", ""),
      exit = kind === "leave" || kind === "switch";
    const c = { Action: exit ? "leave" : kind, ID: which, Revision: roster[which].Revision };
    const result = await request(c);
    if (!local)
      try {
        localStorage.setItem(pingKey, String(Date.now()));
      } catch (error) {
        /* SSE and focus checks are independent of storage. */
      }
    if (exit) {
      leaveScreen();
      return;
    }
    if (me && me !== result.Current) {
      leaveScreen();
      return;
    }
    if (!me) mount(result);
    else {
      roster = result.Roster;
      profile("team", kind === "invite" ? "已生成演练邀请。切换成员即可查看。" : "团队名单已更新。");
    }
  }
  document.addEventListener("click", async (e) => {
    const pick = e.target.closest("[data-pick]"),
      btn = e.target.closest("[data-member]");
    if (submitting || closed) return;
    if (pick) {
      picked = pick.dataset.pick;
      entry();
      gate.querySelector('[data-pick="' + picked + '"]').focus({ preventScroll: true });
      return;
    }
    if (!btn) return;
    submitting = true;
    onlineAt++;
    try {
      await handle(btn.dataset.member);
    } catch (error) {
      retry(error.message || "请稍后重试");
    } finally {
      submitting = false;
      if (btn.dataset.member === "retry") check();
    }
  });
  window.addEventListener("storage", (e) => {
    if (e.key === dirKey || e.key === pingKey) check();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) check();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) check();
  });
  if (!local)
    setInterval(() => {
      if (me) check();
      else fetch("/api/live").catch(() => {});
    }, 45000);
  check();
})();
