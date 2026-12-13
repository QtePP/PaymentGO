// A WeLink-style notice leads to a decision page. No real messages are sent.
window.createDecisions = ({
  live,
  data,
  available,
  observing,
  area,
  esc,
  icon,
  clock,
  button,
  file,
  send,
  notify,
  confirmAction,
  refresh,
  go,
  done,
  states,
}) => {
  const me = window.memberUI,
    modal = document.getElementById("question");
  const steps = {
    product: [
      "pm",
      "产品",
      "验收口径",
      "重复上报是否阻断验收？",
      [
        ["strict", "按单次上报验收", "交给 SE 确认修复边界"],
        ["report", "按去重后的报表验收", "直接请测试核对入表结果，保留原始异常"],
        ["evidence", "请测试补证", "取得报表回执后，再交回我确认"],
      ],
    ],
    proof: [
      "qa",
      "测试",
      "补充证据",
      "同一次领取在汇总表中计入几次？",
      [["attached", "补交报表回执", "样例 B-19 显示入表一条，交回产品确认"]],
    ],
    design: [
      "se",
      "SE",
      "端云方案",
      "本轮修复由哪一端负责？",
      [
        ["dual", "端云并行修复", "端侧与微服务分别交回构建，全部到齐才复测"],
        ["client", "仅端侧修复", "由端侧处理重连上报，测试核对云端结果"],
        ["cloud", "仅云侧修复", "由云侧处理去重，测试同时核对端侧展示"],
      ],
    ],
    client: [
      "client",
      "端侧开发",
      "鸿蒙构建",
      "端侧重试修复是否已可复测？",
      [["fixed", "提交端侧回执", "演练构建 APP-319 · 重连上报修复"]],
    ],
    cloud: [
      "cloud",
      "云侧开发",
      "微服务部署",
      "云侧修复是否已部署到测试环境？",
      [["fixed", "提交云侧回执", "演练部署 SVC-104 · 按业务编号去重"]],
    ],
    verify: [
      "qa",
      "测试",
      "回归验收",
      "新一轮证据是否满足验收标准？",
      [
        ["passed", "复验通过", "回传结论并等待人工处理，不触发发布"],
        ["failed", "退回 SE", "保留原记录，重新确认修复方案"],
      ],
    ],
  };
  const taskStatus = { verified: "复验已回传", withdrawn: "已撤回", open: "等待处理" };
  const key = (t) => "D-" + String(t.ID).padStart(2, "0"),
    pending = (r) => r?.Decisions?.Status === "open";
  const active = (r) => (pending(r) ? r.Decisions.Tickets.filter((t) => !t.Answer) : []);
  const eligible = (r) =>
    r &&
    ((r.State === "review" && r.Scenario !== "clean") ||
      (r.State === "paused" && r.Scenario === "grant" && r.Step >= 3));
  const late = (r) => active(r).find((t) => !t.Escalated && t.Due <= Date.now());
  const isDev = (t) => t.Kind === "client" || t.Kind === "cloud";
  const owns = (t) => t?.Assignee === me.id;
  const pick = (r, id) => r?.Decisions?.Tickets.find((t) => t.ID === id);
  const title = (t) => steps[t.Kind][2],
    role = (t) => steps[t.Kind][1];
  const answer = (t) =>
    t.Answer === "withdrawn" ? "已撤回" : steps[t.Kind][4].find((x) => x[0] === t.Answer)?.[1];
  const options = (t, f) =>
    steps[t.Kind][4].filter(
      ([v]) => !((v === "evidence" && f.ReportChecked) || (v === "client" && f.Criterion === "blocked")),
    );
  const action = (op, label, style = "", off = false) =>
    `<button type="button" data-dc="${op}" class="${style}" ${off ? "disabled" : ""}>${label}</button>`;
  const slots = () => new URL(location.href).searchParams;
  let focusID = 0,
    pinned = Number(slots().get("ticket")) || 0,
    pinnedRun = Number(slots().get("run")) || 0,
    creating = false;
  function clearLink() {
    focusID = 0;
    pinned = pinnedRun = 0;
    const u = new URL(location.href);
    if (u.searchParams.has("ticket") || u.searchParams.has("run")) {
      u.searchParams.delete("ticket");
      u.searchParams.delete("run");
      history.replaceState(null, "", u.href);
    }
  }
  function transition(r, verb, c, worker) {
    if (!r || (c.Run && c.Run !== r.ID)) throw Error("运行已变化");
    const now = Date.now();
    const f = structuredClone(r.Decisions || { Round: 0, Tickets: [] });
    const assign = (...kinds) =>
      kinds.forEach((Kind) =>
        f.Tickets.push({
          ID: f.Tickets.length + 1,
          Round: f.Round,
          Assignee: steps[Kind][0],
          Kind,
          Issued: now,
          OpenVersion: r.Version + 1,
          Due: now + 900000,
          Answer: "",
          Comment: "",
          Closed: 0,
          Escalated: false,
        }),
      );
    let msg = "";
    if (verb === "decisionOpen") {
      if (!eligible(r) || pending(r) || f.Status === "verified" || f.Tickets.length > 180)
        throw Error("此运行不可发起决策");
      Object.assign(f, {
        Status: "open",
        Owner: me.id,
        Round: f.Round + 1,
        Criterion: r.Scenario === "grant" ? "blocked" : "",
        Plan: "",
        ReportChecked: false,
      });
      assign(f.Criterion ? "design" : "product");
      msg = f.Criterion ? "重复发券，直接交 SE 处理" : "生成产品口径确认待办";
    } else {
      if (!pending(r)) throw Error("本轮决策已结束");
      if (verb === "decisionRecall") {
        if (!me.owner && me.id !== f.Owner) throw Error("仅发起人或管理员可撤回");
        f.Tickets.filter((t) => !t.Answer).forEach((t) => {
          t.Answer = "withdrawn";
          t.Closed = now;
        });
        f.Status = "withdrawn";
        msg = "已撤回本轮待办";
      } else {
        const t = f.Tickets[c.Base - 1];
        if (!t || t.Answer) throw Error("旧待办已失效");
        if (verb === "decisionLate") {
          if ((!worker && !me.owner) || t.Escalated) throw Error("无需重复督办");
          t.Escalated = true;
          msg = key(t) + " 已生成一次督办，原责任人保留";
        } else {
          if (!owns(t) || verb !== "decisionReply" || !options(t, f).some((o) => o[0] === c.Target))
            throw Error("无权处理该项");
          if (f.Tickets.length > 196 && c.Target !== "passed") throw Error("演练记录已满，请先撤回");
          t.Answer = c.Target;
          t.Via = c.Source;
          t.Comment = c.Note?.trim() || "";
          t.Closed = now;
          msg = key(t) + " · " + answer(t);
          switch (t.Kind) {
            case "product":
              if (t.Answer === "evidence") assign("proof");
              else {
                f.Criterion = t.Answer;
                assign(t.Answer === "strict" ? "design" : "verify");
              }
              break;
            case "proof":
              f.ReportChecked = true;
              assign("product");
              break;
            case "design":
              f.Plan = t.Answer;
              if (t.Answer === "dual") assign("client", "cloud");
              else assign(t.Answer);
              break;
            case "client":
            case "cloud":
              if (!f.Tickets.some((x) => !x.Answer)) assign("verify");
              break;
            case "verify":
              if (t.Answer === "passed") f.Status = "verified";
              else {
                f.Round++;
                f.Plan = "";
                assign("design");
              }
              break;
          }
        }
      }
    }
    r.Decisions = f;
    return msg;
  }
  function evidence(r, t) {
    const flow = r.Decisions;
    const before = flow?.Tickets.filter((x) => x.ID < t?.ID && x.Answer && x.Answer !== "withdrawn") || [];
    const plan = before.findLast((x) => x.Kind === "design" && x.Round === t.Round)?.Answer;
    const f = {
      ReportChecked: before.some((x) => x.Kind === "proof" && x.Round === t?.Round),
      Plan: plan,
      Criterion: flow?.Criterion,
    };
    if (t?.Kind === "verify") {
      if (f.Criterion === "report" && !f.Plan) return "模拟回执 B-19 · 两条原始事件，汇总表按领取号计入 1 条。";
      const proof = [f.Plan !== "cloud" ? "APP-319" : "", f.Plan !== "client" ? "SVC-104" : ""]
        .filter(Boolean)
        .join(" + ");
      return (
        "第 " + f.Round + " 轮 · " + proof + "。复测样例为一次展示、一笔发券、一条成功事件。原始异常保留。"
      );
    }
    if (r.Scenario === "grant") return "同一领取有两笔有效流水，已阻断。请修复并复验，禁止直接放行。";
    return (
      "成功页 1 次，实际发券 1 次，原始成功事件 2 条。" +
      (f?.ReportChecked ? "回执 B-19 已证实汇总表计入 1 条。" : "汇总表是否去重仍待确认。")
    );
  }
  function describe(r) {
    if (!pending(r)) return taskStatus[r.Decisions.Status];
    return (
      "等待" +
      active(r)
        .map((t) => role(t))
        .join("、")
    );
  }
  function link(r) {
    if (!r || observing) return "";
    if (pending(r)) return `<p class="notice">${describe(r)} · 仅暂停本次验收的后续操作。</p>`;
    if (r.Decisions?.Status === "verified")
      return `<div class="brain-line">已回传复验结论，原始结果保留。${button("go:decisions", "查看决定", "workflow", "flat")}</div>`;
    if (!eligible(r)) return "";
    return `<div class="brain-line">涉及${r.Scenario === "grant" ? "重复发券" : "上报口径"}，可请${r.Scenario === "grant" ? " SE " : "产品"}确认。${action("open", "发起协同决策", "flat", !available())}</div>`;
  }
  function indicate(route) {
    const nav = document.querySelector('[data-page="decisions"]');
    if (!nav) return;
    const waiting = active(live()),
      n = waiting.filter(owns).length,
      alert = me.owner && waiting.some((t) => t.Escalated);
    const badge = nav.querySelector(".decision-mark");
    const text = route === "decisions" ? "" : n ? String(n) : alert ? "督办" : "";
    if ((badge?.textContent || "") === text) return;
    badge?.remove();
    if (text) {
      const el = document.createElement("span");
      el.className = "decision-mark";
      el.textContent = text;
      nav.append(el);
    }
  }
  function entry(r) {
    const sample = done(r);
    return `<div class="dc-entry"><section><div class="dc-kicker">${icon("workflow")}支付 BU · ${area.unit.name} / ST-482</div>
  <h1>弱网领券的重复上报，需要阻断验收吗？</h1>
  <p>等产品确定口径，再按影响范围找 SE 和开发。端云回执齐备后，只请测试做最终复验。</p>
  <div class="dc-signals"><div>成功页<b>1 次</b></div><div>发券流水<b>1 笔</b></div><div>成功事件<b class="warn">2 条</b></div></div>
  <div class="actions">${sample ? action("example", creating ? "正在构建样例…" : "用样例发起决策", "primary", creating || !available()) : eligible(r) ? action("open", "用当前运行发起决策", "primary", !available()) : button("go:lab", "继续当前运行", "activity", "primary")}
  ${sample ? "" : "<small>当前 RUN-" + r.ID + " · " + states[r.State] + "</small>"}</div>
  <small>全程模拟，不会向员工或群组发送消息。</small></section>
  <aside><h3>什么时候提醒同事</h3>${[
    ["产品", "只有验收口径不明确时"],
    ["SE", "需要判断技术方案或修复范围时"],
    ["端侧和云侧开发", "并行接单，分别提交证据"],
    ["测试", "依赖到齐后复验，失败可退回"],
  ]
    .map(
      ([v, t]) => `<div class="dc-guide">${icon("circle-dot")}<div><b>${v}</b><small>${t}</small></div></div>`,
    )
    .join("")}</aside></div>`;
  }
  function row(t, selected) {
    const completed = !!t.Answer;
    return `<button class="dc-row" data-dc="pick:${t.ID}" aria-pressed="${selected === t.ID}">
   <span class="dc-node ${completed ? "closed" : "on"}">${icon(t.Answer === "withdrawn" ? "circle-minus" : completed ? "circle-check" : "clock-3")}</span>
   <span><strong>${title(t)}</strong> · ${me.name(t.Assignee)}<small>${key(t)}　${clock(t.Issued)}　${completed ? (t.Via === "card" ? "卡片答复 " : t.Via === "detail" ? "详情确认 " : "已撤回 ") + clock(t.Closed) : "截止 " + clock(t.Due)}</small>${t.Comment ? `<small class="dc-comment">${esc(t.Comment)}</small>` : ""}</span>
   <span class="dc-outcome">${completed ? answer(t) : t.Escalated ? "已督办" : owns(t) ? "待我处理" : "等待" + role(t)}</span></button>`;
  }
  function detailURL(r, t) {
    const u = new URL(location.href);
    u.searchParams.set("bu", area.unit.id);
    u.searchParams.set("run", r.ID);
    u.searchParams.set("ticket", t.ID);
    u.hash = "decisions";
    return u.href;
  }
  function card(r, t) {
    if (!t) return "";
    const mine = owns(t),
      closed = !!t.Answer,
      heading = steps[t.Kind][3];
    const where = isDev(t) ? "开发任务 · 工作台" : "WeLink · 员工助手";
    return `<aside class="dc-channel">
   <div class="line"><b>${where}</b><small>模拟预览</small></div>
   <article class="dc-msg"><div class="dc-from"><span>${icon(isDev(t) ? "git-pull-request" : "messages-square")}</span><div><b>PaymentGo</b><small>发给 ${me.name(t.Assignee)} · ${role(t)}　${key(t)}</small></div></div>
   <h2>${heading}</h2><p>${evidence(r, t)}</p>
   <div class="dc-due">${icon("clock-3")}${closed ? "已处理 · " + clock(t.Closed) : "请于 " + clock(t.Due) + " 前处理"}</div>
   ${
     mine && !closed && !isDev(t)
       ? `<div class="dc-answers">${options(t, r.Decisions)
           .map(([val, short]) => action("card:" + t.ID + ":" + val, short, "", !available()))
           .join("")}</div>`
       : ""
   }
   ${
     closed
       ? `<div class="dc-result">${answer(t)}${t.Comment ? " · " + esc(t.Comment) : ""}</div>`
       : mine
         ? `<a class="dc-deep" data-dc="detail:${t.ID}" href="${esc(detailURL(r, t))}">${isDev(t) ? "查看并提交回执" : "查看证据与填写说明"} ${icon("arrow-up-right")}</a>`
         : action("as:" + t.ID, "切换到" + me.name(t.Assignee) + "演练", "primary", !available())
   }
   </article>
   <p class="dc-hint">${closed ? "原入口已关闭，重复点击不会再次推进。" : isDev(t) ? "开发回执进入各自的工作清单，常规进展不向全组发消息。" : "本人可直接在模拟卡片中确认，或打开详情补充说明。仅送达或已读不会推进任务。"}</p>
   ${t.Escalated && !closed ? '<p class="notice warn">已生成给宋宁的督办提醒，原责任人仍须答复。</p>' : ""}
   ${me.owner && !closed && !t.Escalated ? action("late:" + t.ID, "模拟超时督办", "flat", !available()) : ""}</aside>`;
  }
  function render(problem, connected) {
    const r = live(),
      f = r?.Decisions,
      rows = f?.Tickets || [],
      waiting = active(r),
      mine = waiting.find(owns);
    const selected = pick(r, focusID) || mine || waiting[0] || rows.at(-1);
    const status = problem
      ? `<p class="notice warn" role="alert">${esc(problem)}</p>`
      : !connected
        ? '<p class="notice">等待恢复同步。' + button("go:lab", "运行中心", "activity", "flat") + "</p>"
        : "";
    if (pinned) {
      const record = data().Runs.find((v) => v.ID === pinnedRun),
        target = pick(record, pinned);
      if (!target || target.Answer || record !== r)
        return (
          status +
          `<section class="dc-closed"><h2>这条待办已结束或不可用</h2><p>${target ? answer(target) : "请查看当前运行的最新记录。"}</p>${action("current", "查看当前决策", "primary")}</section>`
        );
      if (!owns(target))
        return (
          status +
          `<section class="dc-closed"><h2>这条待办由 ${me.name(target.Assignee)} 处理</h2><p>当前身份只能查看进度。请使用指定演练成员查看操作。</p>${action("as:" + target.ID, "切换演练成员", "primary")} ${action("current", "返回进度", "flat")}</section>`
        );
      return status + form(r, target);
    }
    if (!f) return status + entry(r);
    const finals = rows.filter((t) => t.Answer && t.Answer !== "withdrawn");
    const duration = finals.reduce((s, t) => s + Math.max(0, t.Closed - t.Issued), 0);
    const answers = waiting.filter((t) => !isDev(t)).length;
    return (
      status +
      `<div class="dc-work"><div class="heading"><div><h1>弱网领券验收 <span class="tag">${describe(r)}</span></h1><p>${area.unit.name}　/　ST-482　·　RUN-${r.ID}　·　第 ${f.Round} 轮</p></div><div class="actions">
    ${pending(r) && (me.id === f.Owner || me.owner) ? action("recall", "撤回本轮", "flat", !available()) : ""}
    ${f.Status === "withdrawn" ? action("open", "重新发起", "primary", !available()) : ""}
    ${button("go:lab", "返回运行", "activity")}</div></div>
   <div class="dc-grid"><div class="dc-primary">
    <section class="dc-summary"><h3>${f.Status === "verified" ? "复验结果已回到原运行" : f.Status === "withdrawn" ? "原待办已失效" : waiting.length > 1 ? "端云并行处理，等待两个回执" : "下一步 · " + title(waiting[0])}</h3>
    <p>${f.Status === "verified" ? "原始证据保留。复验通过不会自动批准投递或上线。" : evidence(r, selected)}</p>
    <div class="dc-stats"><span>待处理 <b>${waiting.length}</b></span><span>员工助手待办 <b>${answers}</b></span><span>累计响应 <b>${Math.round(duration / 1000)} 秒</b></span></div>
    </section><h3 class="dc-title">协同记录</h3><div class="dc-log">${[...rows]
      .reverse()
      .map((t) => row(t, selected?.ID))
      .join("")}</div>
    <small>当前业务的模拟记录。点击任一条可回看当时的请求与决定。</small></div>${card(r, selected)}</div></div>`
    );
  }
  function form(r, t) {
    return `<section class="dc-form" data-ticket="${r.ID}.${t.ID}"><div class="line"><span class="dc-kicker">${role(t)} · ${me.name(t.Assignee)}</span>${action("current", "查看进度", "flat")}</div>
  <small>ST-482　/　RUN-${r.ID}　/　${key(t)}　·　演练</small>
  <h1>${steps[t.Kind][3]}</h1><p>${evidence(r, t)}</p>
  <fieldset><legend>本次意见</legend>${options(t, r.Decisions)
    .map(
      ([k, v, ex]) =>
        `<label><input type="radio" name="dc-answer" value="${k}"><span><b>${v}</b><small>${ex}</small></span></label>`,
    )
    .join("")}</fieldset>
  <label class="dc-note">说明（可选，写入协同记录）<input id="dc-comment" type="text" maxlength="120" autocomplete="off" placeholder="仅使用演练信息"></label>
  <div class="actions right">${action("current", "稍后处理", "flat") + action("submit:" + t.ID, "确认提交", "primary", true)}</div></section>`;
  }
  async function example() {
    if (creating || !done(live()) || !available()) return;
    creating = true;
    refresh();
    try {
      if (!(await send("start", { Scenario: "repeat", Auto: false }))) return;
      const id = live().ID;
      for (let n = 0; n < 5; n++) {
        if (live().ID !== id || live().Step !== n || live().State !== "running" || live().Version !== n + 1)
          return;
        if (!(await send("next"))) return;
      }
      if (live().ID === id && live().State === "review" && !live().Decisions) await send("decisionOpen");
    } finally {
      creating = false;
      refresh();
    }
  }
  document.addEventListener("change", (e) => {
    if (e.target.name === "dc-answer") {
      const submit = document.querySelector('[data-dc^="submit:"]');
      if (submit) submit.disabled = !available();
    }
  });
  document.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-dc]");
    if (!el || observing || el.disabled) return;
    e.preventDefault();
    const [op, arg, choiceID] = el.dataset.dc.split(":"),
      r = live(),
      id = Number(arg),
      t = pick(r, id);
    if (op === "current") {
      clearLink();
      refresh();
      return;
    }
    if (op === "example") {
      await example();
      return;
    }
    if (op === "open") {
      go("decisions");
      if (eligible(r) && available()) await send("decisionOpen");
      return;
    }
    if (op === "pick") {
      focusID = id;
      refresh();
      return;
    }
    if (!available()) {
      notify("请先恢复同步");
      return;
    }
    if (op === "card" && t && !t.Answer && owns(t) && !isDev(t)) {
      const choice = options(t, r.Decisions).find((v) => v[0] === choiceID);
      if (!choice) return;
      confirmAction(
        "确认卡片意见",
        `<p>${role(t)} · ${me.name(me.id)}　/　RUN-${r.ID}　/　${key(t)}</p><h3>${choice[1]}</h3><p>${choice[2]}</p><small>仅模拟可信操作人回调，不会向 WeLink 发送消息。</small>`,
        "确认答复",
        async () => {
          const latest = live();
          if (latest?.ID !== r.ID || pick(latest, t.ID)?.Answer || !available()) {
            notify("待办已更新，请查看最新状态");
            return;
          }
          if (
            await send("decisionReply", {
              Base: t.ID,
              Target: choiceID,
              Source: "card",
              Run: r.ID,
              Version: r.Version,
            })
          ) {
            clearLink();
            refresh();
            notify("已记录卡片答复");
          }
        },
      );
      return;
    }
    if (op === "detail" && t && !t.Answer && owns(t)) {
      pinned = id;
      pinnedRun = r.ID;
      history.replaceState(null, "", detailURL(r, t));
      refresh();
      window.scrollTo(0, 0);
      return;
    }
    if (op === "as" && t && !t.Answer) {
      await me.reviewAs(t.Assignee);
      return;
    }
    if (op === "late" && t && !t.Answer) {
      await send("decisionLate", { Base: id });
      return;
    }
    if (op === "recall") {
      const run = r.ID,
        version = r.Version;
      confirmAction(
        "撤回本轮协同",
        "<p>尚未处理的入口将失效，已发生的操作和已提交的记录不会撤销。</p>",
        "确认撤回",
        async () => {
          if (live()?.ID !== run || live()?.Version !== version) {
            notify("任务已更新，请重新核对");
            return;
          }
          focusID = 0;
          await send("decisionRecall");
        },
      );
      return;
    }
    if (op === "submit" && pinned === id && r?.ID === pinnedRun && t && !t.Answer && owns(t)) {
      const choice = document.querySelector("[name=dc-answer]:checked")?.value,
        note = document.getElementById("dc-comment")?.value.trim();
      if (!choice) return;
      el.disabled = true;
      if (
        await send("decisionReply", {
          Base: t.ID,
          Target: choice,
          Note: note || "",
          Source: "detail",
          Run: r.ID,
        })
      ) {
        clearLink();
        refresh();
        window.scrollTo(0, 0);
        notify("已记录本人意见，协同进度已更新");
      }
    }
  });
  return { render, late, indicate, transition, link, clearLink, describe };
};
