window.mountPaymentGo = () => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const area = window.pgArea,
    openImporter = location.hash === "#browser-import";
  const desk = window.paymentDesk,
    work = $("paymentgo-workbench"),
    extra = $("extra"),
    prototype = $("super-prototype");
  const icon = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const graphics = () => window.lucide.createIcons({ attrs: { width: 17, height: 17 } });
  const nav = [
    ["super", "sparkles", "SuperAgent", "工作区"],
    ["issues", "columns-3", "交付看板"],
    ["decisions", "workflow", "协同决策"],
    ["pcview", "panels-top-left", "本地工作台"],
    ["serverview", "server", "服务器 DSH"],
    ["lab", "activity", "运行中心", "自动化"],
    ["brain", "brain-circuit", "端侧大脑"],
    ["tools", "route", "工具选择"],
    ["bots", "bot", "Bot 平台"],
    ["team", "messages-square", "专家讨论"],
    ["expertview", "git-fork", "会话专家树", "团队经验"],
    ["library", "book-open", "案例库"],
    ["study", "repeat-2", "案例回流"],
  ];
  const file = location.protocol === "file:",
    observing = (location.hash === "#observe" && !file) || window.memberUI.viewOnly;
  const localPages = ["super", "prototype", "tools", "lab", "team", "library", "brain", "decisions"];
  const palette = $("palette"),
    question = $("question");
  let route = observing ? "lab" : nav.find((n) => location.hash === "#" + n[0])?.[0] || "super",
    prototypeChat,
    toolPreview,
    toastID;
  window.pgNotify = (text) => {
    clearTimeout(toastID);
    $("message").textContent = text;
    $("message").hidden = false;
    toastID = setTimeout(() => ($("message").hidden = true), 3400);
  };
  const notify = window.pgNotify;
  const button = (op, title, ico, style = "", off = false) =>
    `<button class="${style}" data-act="${op}" ${off ? "disabled" : ""}>${ico ? icon(ico) : ""}${title}</button>`;
  const goTo = (id, title, ico, style = "") => button("go:" + id, title, ico, style);
  const prototypeEntry = goTo("prototype", "交互原型", "panels-top-left", "prototype-link");
  const strip =
    () => `<div class="identity"><svg width="29" height="29" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#174bb9"/><path d="M7 25V7h11a7 7 0 0 1 0 14h-3v-5h3a2 2 0 1 0 0-4h-6v13Z" fill="white"/><path d="M15 23h8l-3 3h-5z" fill="#8ddcdf"/></svg>PaymentGo</div>
 ${observing ? '<p class="secondary">观察窗口</p>' : button("search", "搜索或跳转 <kbd>⌘ K</kbd>", "search", "find").replace("⌘", navigator.platform.includes("Mac") ? "⌘" : "Ctrl")}
 <nav>${nav
   .filter((n) => !observing || ["lab", "team"].includes(n[0]))
   .map(
     ([id, ico, title, group]) =>
       (group ? `<h4>${group}</h4>` : "") +
       `<button data-act="go:${id}" data-page="${id}">${icon(ico)}${title}</button>`,
   )
   .join("")}</nav>
 <div class="footnote">${button("guide", "使用指引", "circle-help")}${window.memberUI.menu}</div>`;
  $("sidebar").innerHTML = strip();
  function menu(value) {
    $("shell").classList.toggle("menu", value);
    $("backdrop").hidden = !value;
  }
  $("backdrop").onclick = () => menu(false);
  // Keep one quiet signal only when the operator is outside the current run.
  function attention() {
    decisions.indicate(route);
    const item = document.querySelector('[data-page="super"]');
    if (!item) return;
    const ownView = route === "super" || (["team", "lab", "brain"].includes(route) && chosen() === live());
    const pending =
      connected && !muted && !ownView && live()?.Decisions?.Status !== "open"
        ? {
            waiting: ["设备", "等待设备回连"],
            paused: live()?.Brain?.Held ? ["暂停", "端侧大脑检测到重复发券"] : null,
            review: window.memberUI.owner ? ["待审", "报告待你复核"] : null,
            unknown: ["核对", "投递回执待核实"],
          }[live()?.State]
        : null;
    const toggle = $("toolbar").querySelector(".toggle");
    toggle?.classList.toggle("needs-action", !!pending);
    if (toggle) toggle.title = pending ? pending[1] : "切换导航";
    const present = item.querySelector(".decision-mark");
    if (present?.textContent === pending?.[0]) return;
    present?.remove();
    if (!pending) return;
    const mark = document.createElement("span");
    mark.className = "decision-mark";
    mark.textContent = pending[0];
    mark.title = pending[1];
    mark.setAttribute("aria-label", pending[1]);
    item.append(mark);
  }
  function header() {
    const labActive = localPages.includes(route),
      page = route === "prototype" ? "super" : route,
      focus = !labActive && desk.focus(),
      locked = !labActive && desk.modal();
    work.hidden = labActive;
    if (route !== "prototype" && !prototype.hidden) prototypeChat?.collapse?.();
    prototype.hidden = route !== "prototype";
    extra.hidden = !labActive || !prototype.hidden;
    $("shell").classList.toggle("concentrate", focus);
    $("sidebar").inert = $("toolbar").inert = locked;
    document
      .querySelectorAll("#sidebar [data-page]")
      .forEach((el) => el.setAttribute("aria-current", el.dataset.page === page ? "page" : "false"));
    if (route === "issues") boardRun();
    const label = nav.find((n) => n[0] === page)[2];
    if (!observing && location.hash !== "#" + route) history.replaceState(null, "", "#" + route);
    document.title = label + " · " + area.unit.name + " · PaymentGo";
    const controls =
      route === "pcview"
        ? button("role", desk.role() + "岗", "users") + button("install", "安装体验", "package")
        : "";
    $("toolbar").innerHTML =
      `${button("toggle", "<span class='sr'>导航</span>", "panel-left", "toggle")}${area.button}<strong>${focus ? "专注处理" : label}</strong><span class="grow"></span>${controls}<span class="environment">${icon("flask-conical")}${file ? "离线演练" : observing ? "只读演练" : "本机演练"}</span>${button("guide", "<span class='sr'>使用指引</span>", "circle-help", "help")}${window.memberUI.quick}`;
    attention();
  }
  window.refreshDesk = () => {
    if (!localPages.includes(route)) route = desk.current();
    header();
  };
  function go(id, init = false) {
    if (observing && !["lab", "team"].includes(id)) return;
    menu(false);
    if (id !== "decisions" && route === "decisions") decisions.clearLink();
    const backToForm =
      id === "issues" && localPages.includes(route) && desk.current() === "issues" && $("fw-iTitle");
    if (route === "tools" && id !== "tools") {
      toolPreview?.dispose();
      toolPreview = undefined;
    }
    route = id;
    if (id === "super" || id === "brain" || id === "decisions") historyID = 0;
    if (id === "prototype") {
      // Keep the conversation outside #extra, which is replaced as run events arrive.
      prototype.hidden = false;
      prototypeChat ??= window.PaymentGoPrototype.mount($("prototype-chat"), {
        variant: "payment",
        scope: window.memberUI.deskKey,
        title: "SuperAgent",
      });
    } else if (id === "tools") {
      if (!toolPreview) {
        extra.innerHTML = '<div class="pgt-shell"><h1>工具选择</h1><div id="tool-plan"></div></div>';
        toolPreview = window.PaymentGoToolPlan.mount($("tool-plan"), { task: goal.replace(/^\/tools\s*/i, "") });
      }
    } else if (localPages.includes(id)) {
      paintExtra();
    } else if (!backToForm && (!init || desk.current() !== id)) {
      work.hidden = false;
      if (id === "study") {
        desk.act("expertview");
        desk.act("study");
      } else desk.act(id === "issues" ? "issueLanes" : id);
    }
    header();
    graphics();
    window.scrollTo(0, 0);
  }
  function prototypeRequest(text) {
    return /^(?:\/(?:prototype|demo-ui)|(?:`{3,}|~{3,})[ \t]*(?:dsh-)?prototype)(?:\s|$)/i.test(text.trim());
  }
  window.openPaymentPrototype = (text) => {
    if (observing || !prototypeRequest(text)) return false;
    go("prototype");
    prototypeChat.open(text.trim());
    return true;
  };
  function issue(title, detail, src, started) {
    route = "issues";
    desk.makeIssue(title, detail, src, started);
    header();
    graphics();
    scrollTo(0, 0);
  }
  function find() {
    palette.innerHTML = `<div class="query">${icon("search")}<input id="spot" aria-label="搜索" placeholder="搜索任务、Story 编号、案例或页面"><kbd>Esc</kbd></div><div id="results"></div>`;
    palette.showModal();
    const list = [
      ...nav.map(([id, ico, title]) => ["go:" + id, ico, title, "页面"]),
      ["go:prototype", "panels-top-left", "交互原型", "SuperAgent · /prototype · /demo-ui"],
      ...desk.issues().map((v) => ["issue:" + v.id, "circle-check", v.title, "PG-" + v.id + "  " + v.ref]),
      ...cases.map(([id, h, t], i) => ["sample:" + i, "book", t, id + " " + h]),
    ];
    const update = () => {
      const text = $("spot").value.toLowerCase().trim();
      $("results").innerHTML =
        list
          .filter((v) => v.join(" ").toLowerCase().includes(text))
          .map(([op, ico, title, sub]) => button(op, esc(title) + `<small>${esc(sub)}</small>`, ico))
          .join("") || "<p>没有结果，可改用编号或关键词。</p>";
      graphics();
    };
    $("spot").oninput = update;
    update();
    $("spot").focus();
  }
  let confirmed;
  question.addEventListener("close", () => {
    if (!question.open) question.replaceChildren();
  });
  function confirmAction(title, description, action, next) {
    confirmed = next;
    question.innerHTML = `<h2>${title}</h2>${description}<div class="actions right">${button("close", action ? "取消" : "知道了", "") + (action ? button("confirm", action, "", "primary") : "")}</div>`;
    question.showModal();
    graphics();
  }
  function guide() {
    confirmAction(
      "从一条领取记录开始",
      `<p>用 ST-482 验证弱网领券。样例只在本机运行，所有平台、设备、模型和投递均为模拟。请勿输入真实业务数据。</p>
 ${observing ? "" : "<p>在 SuperAgent 点「交互原型」，或输入 /prototype 支付结果。较长的 HTML 与 DSH 回复请在原型对话里粘贴或导入。</p>"}
 <ol><li>点左下角头像可查看权限和切换成员。在看板点「查看证据」，按 Esc 返回。按 Ctrl / ⌘ + K 搜索任务、页面和案例。</li><li>从 SuperAgent 查看计划，或在运行中心选择场景，逐步执行。进入专家讨论追问，返回核对端、云和埋点三份证据。</li><li>在待确认时保存草稿，或演练回执迟到。通过「转为 Issue」交给同事复核。</li><li>打开会话专家树，查看单次会话。案例回流可演练另一个人怎样复用结论。</li></ol>
 <p class="secondary">${file ? "此文件使用单页模拟。运行桌面版可体验跨窗同步与后台任务。" : "助理、运行中心和专家讨论共享本机服务。成员和运行记录由本机服务维护，其余页面独立演示。"} 手动添加的门户仅在当前页保留，浏览器导入可选择记住入口。</p>`,
      observing ? "" : "去运行中心",
      () => go("lab"),
    );
  }
  const cases = desk.examples.filter(Boolean);
  let selectedCase = 0,
    searchTerm = "";
  function library() {
    const items = cases
      .map((v, i) => [v, i])
      .filter(([v]) => v.join(" ").toLowerCase().includes(searchTerm.toLowerCase().trim()));
    if (items.length && !items.some(([, i]) => i === selectedCase)) selectedCase = items[0][1];
    const [id, history, title, answer, checks] = cases[selectedCase];
    extra.innerHTML = `<div class="heading"><div><h1>已复核的团队案例</h1><p>按业务条件检索，复用时重新核验本次证据。</p></div><div class="actions">${goTo("brain", "本机 " + brain.localCount() + " · 团队版本", "brain-circuit")}${goTo("study", "演练回流", "repeat-2")}</div></div>
 <div class="casegrid"><section class="case-index"><div class="query">${icon("search")}<input id="casequery" aria-label="检索案例" placeholder="编号、问题或关键词" value="${esc(searchTerm)}"></div>
 ${items.map(([[id, h, t], i]) => button("sample:" + i, `<small>${id}　·　${h}</small>${t}`, "", i === selectedCase ? "selected" : "")).join("") || "<p>没有匹配项，试试「重试」。</p>"}</section>
 ${items.length ? `<article class="case-body"><div class="tags"><b>${id}</b><span>成功记录 ${history}</span><span>团队共享 · 样例</span></div><h2>${title}</h2><p>${answer}</p><h3>重新核验</h3><ol>${checks.map((t) => `<li>${t}</li>`).join("")}</ol><h3>引用记录</h3><p class="secondary">创建任务时会带入案例版本与检查步骤。历史结果不会自动作为新任务的结论。</p><div class="actions">${button("reapply", "从案例创建 Issue", "plus", "primary") + goTo("expertview", "查看会话", "git-fork")}</div></article>` : ""}</div>`;
    $("casequery").oninput = (e) => {
      if (e.isComposing) return;
      searchTerm = e.target.value;
      const pos = e.target.selectionStart;
      library();
      graphics();
      $("casequery").focus();
      $("casequery").setSelectionRange(pos, pos);
    };
  }
  const scenarios = {
    repeat: "成功事件重复",
    usb: "本机 USB 离线",
    grant: "实际重复发券",
    receipt: "投递回执延迟",
    clean: "正常领取",
  };
  const states = {
    running: "执行中",
    waiting: "等待设备",
    paused: "已暂停",
    review: "待人工确认",
    unknown: "投递待核实",
    draft: "草稿已归档",
    sent: "模拟送达",
    cancelled: "已取消",
  };
  const steps = ["验收条件", "鸿蒙端侧", "云端流水", "运营埋点", "报告复核", "模拟投递"];
  const src = ["WiseDevOps", "端侧专家", "流水专家", "运营专家", "质量日报", "模拟 IM"];
  const asks = {
    askDevice: ["端侧专家", "成功页出现了几次？", "端侧回归 · HM-07", "smartphone"],
    askLedger: ["流水专家", "是否发生了重复发券？", "服务流水 · R218", "database"],
    askEvent: ["运营专家", "重复事件影响转化报表吗？", "运营核对 · 采集窗", "chart-no-axes-combined"],
  };
  const done = (r) => !r || ["sent", "draft", "cancelled"].includes(r.State);
  const fresh = () => ({ Seq: 0, Runs: [] });
  let data = fresh(),
    scene = "repeat",
    auto = false,
    historyID = 0,
    tab = "trace",
    at = -1,
    stream,
    connected = file,
    muted = false,
    busy = false,
    remark = "",
    previousSeq = -1,
    problem = "";
  const live = () => data.Runs[0];
  const chosen = () => data.Runs.find((r) => r.ID === historyID) || live();
  const clock = (t) => new Date(t).toLocaleTimeString("zh-CN", { hour12: false });
  const available = () => !observing && !muted && connected && !busy && chosen() === live();
  const runKey = (r) => "RUN-" + r.ID;
  function summary(r) {
    const duplicate = !["grant", "clean"].includes(r.Scenario),
      double = r.Scenario === "grant";
    return [
      ["需求链", "ST-482", "PRD-128 → SE-46 → ST-482 → CI-318", "同一次领取最多发放一张权益。", true],
      ["成功页", "HM-07", "成功页展示 1 次", "一次领取只展示一次成功页。", true],
      [
        "发券流水",
        double ? "V-318 / V-319" : "V-318",
        double ? "请求 2 次，实际发券 2 次" : "请求 2 次，实际发券 1 次",
        "按领取编号 R218 统计唯一发券流水。",
        !double,
      ],
      [
        "成功事件",
        duplicate ? "EV-731 / EV-732" : "EV-731",
        duplicate ? "成功事件 2 条，报表去重待核实" : "成功事件 1 条",
        "按同一领取编号和采集窗口核对原始事件。",
        !duplicate,
      ],
      [
        "报告",
        runKey(r),
        double
          ? "发现重复发券，建议阻止放行。"
          : duplicate
            ? "发券正常，成功事件重复。运营影响待复核。"
            : "三项断言通过。",
        "报告审批仅控制模拟投递，不批准发布。",
        true,
      ],
      ["投递", "M-" + r.ID, "查到原始模拟回执", "每次运行只允许一个投递编号。", true],
    ];
  }
  function answer(r, action) {
    const s = summary(r);
    return action === "askDevice"
      ? r.Step < 2
        ? "待设备回执，暂时无法确认。"
        : s[1][2]
      : action === "askLedger"
        ? r.Step < 3
          ? "等待权益记录。"
          : s[2][2]
        : r.Step < 4
          ? "正在等待采集窗结束。"
          : s[3][2];
  }
  // Single-tab edition. The service enforces its own transitions independently.
  function offline(action, share, background = false, opts = {}) {
    let r = live(),
      text = "",
      actor = "操作端";
    if (r?.Decisions?.Status === "open" && !action.startsWith("decision")) throw Error("该运行等待协同决策");
    const intervention = action.startsWith("decision")
      ? decisions.transition(r, action, opts, background)
      : brain.assist(r, action, opts);
    if (intervention) {
      text = intervention;
      actor = action.startsWith("decision") ? "协同服务" : action === "next" ? "端侧大脑" : "操作端";
    } else if (action === "start") {
      if (!done(r) || data.Runs.length >= 100) throw Error("请结束当前任务或用新页面开始演练");
      r = {
        ID: 301 + data.Runs.length,
        Step: 0,
        State: "running",
        Started: new Date().toISOString(),
        Scenario: opts.Scenario || scene,
        Note: "",
        Version: 0,
        Auto: opts.Auto ?? auto,
        Events: [],
      };
      data.Runs.unshift(r);
      text = "绑定 ST-482 和领取编号 R218";
      if (opts.Watch) text += "。" + brain.configure(r);
    } else if (action === "handoff" && !done(r) && r.State !== "unknown") {
      if (r.Events.some((e) => e.Transfer && JSON.stringify(e.Transfer) === JSON.stringify(share)))
        throw Error("相同复核已提交，请查看群内回复");
      actor = share.Target;
      const idx = src.indexOf(share.Target) + 1;
      text = share.Proof.includes(idx) ? summary(r)[idx - 1][2] : "未分享我需要的证据，暂不判断。";
    } else if (asks[action] && !done(r)) {
      actor = asks[action][0];
      text = answer(r, action);
    } else if (action === "next" && r.State === "running") {
      actor = "执行节点";
      if (r.Step === 1 && r.Scenario === "usb") {
        r.State = "waiting";
        text = "等待本机 USB 回执";
      } else {
        text = summary(r)[r.Step++][2];
        if (r.Step === 5) r.State = "review";
      }
    } else if (action === "device" && r.State === "waiting") {
      r.State = "running";
      r.Step = 2;
      text = "已补齐 HM-07 设备回执";
    } else if (action === "cancel" && !done(r) && r.State !== "unknown") {
      r.State = "cancelled";
      text = "已取消后续执行";
    } else if (action === "pause" && r.State === "running") {
      r.State = "paused";
      text = "已停在步骤边界";
    } else if (action === "resume" && r.State === "paused") {
      r.State = "running";
      text = "从检查点继续";
    } else if (action === "note" && r.State === "paused" && remark.trim()) {
      r.Note = remark;
      text = "更新报告附注";
    } else if (action === "draft" && r.State === "review") {
      r.State = "draft";
      text = "已归档，未投递";
    } else if (action === "approve" && r.State === "review" && r.Scenario === "receipt") {
      r.State = "unknown";
      text = "投递 M-" + r.ID + " 待核实";
    } else if (
      (action === "approve" && r.State === "review") ||
      (action === "check" && r.State === "unknown")
    ) {
      r.State = "sent";
      r.Step = 6;
      text = "已获取原模拟回执 M-" + r.ID;
    } else throw Error("当前状态不允许该操作");
    if (["next", "device", "resume", "watch", "cancel"].includes(action)) text += brain.detect(r);
    r.Events.push({
      Seq: ++data.Seq,
      Version: ++r.Version,
      Step: r.Step,
      Actor: actor,
      Member: background ? "" : window.memberUI.id,
      Verb: action,
      At: new Date().toISOString(),
      Text: text,
      Transfer: share,
    });
    storeOffline();
  }
  function storeOffline() {
    try {
      sessionStorage.setItem("pg-team-lab-v2" + area.suffix, JSON.stringify(data));
    } catch (error) {
      notify("运行仅保留至页面关闭或刷新");
    }
  }
  function ingest(snap) {
    if (snap.Seq < data.Seq || (snap.BookSeq || 0) < (data.BookSeq || 0)) return;
    if (snap.Runs[0]?.ID !== live()?.ID) {
      at = -1;
      remark = "";
      if (live()) {
        planning = false;
        newGoal = false;
      }
    }
    data = snap;
    if (previousSeq >= 0) {
      notify("已恢复同步，补齐 " + (data.Seq - previousSeq) + " 条事件");
      previousSeq = -1;
    }
  }
  function subscribe() {
    if (file) return;
    stream?.close();
    stream = new EventSource("/api/events" + area.param);
    stream.onmessage = (e) => {
      connected = true;
      ingest(JSON.parse(e.data));
      refresh();
    };
    stream.onerror = () => {
      window.memberUI.check();
      connected = false;
      refresh();
    };
  }
  async function command(action, share, opts = {}) {
    if (!available()) return false;
    if (action === "approve" && !window.memberUI.owner) {
      notify("请管理员复核本次投递");
      return;
    }
    const r = live();
    busy = true;
    problem = "";
    try {
      if (file && action.startsWith("case")) brain.offlineBook({ ...opts, Action: action });
      else if (file) offline(action, share, false, opts);
      else {
        const body = {
          ID: crypto.randomUUID(),
          Run: r?.ID || 0,
          Version: r?.Version || 0,
          Action: action,
          Scenario: scene,
          Auto: auto,
          Note: action === "note" ? remark.trim() : "",
          ...opts,
        };
        if (share)
          Object.assign(body, {
            Source: share.Source,
            Target: share.Target,
            Proof: share.Proof,
            Note: share.Brief,
          });
        const res = await fetch("/api/command" + area.param, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-PaymentGo-Member": window.memberUI.id },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(8000),
        });
        const obj = await res.json();
        if (res.status === 401) {
          window.memberUI.leaveScreen();
          return;
        }
        if (obj.Snapshot) ingest(obj.Snapshot);
        if (!res.ok) problem = obj.Message;
      }
      if (!problem) {
        if (action === "start") {
          historyID = 0;
          tab = "trace";
          remark = "";
          planning = false;
          newGoal = false;
          goal = "";
        }
        if (action === "note") {
          remark = "";
          notify("附注已保存");
        }
        if (!asks[action]) at = -1;
      }
    } catch (e) {
      problem = file ? e.message : "本次指令结果未知，正在重新核对运行记录。请先查看事件，再决定下一步。";
      if (!file) {
        connected = false;
        subscribe();
      }
    } finally {
      busy = false;
      refresh();
    }
    return !problem;
  }
  function refresh() {
    attention();
    if (["lab", "team", "super", "brain", "decisions"].includes(route)) paintExtra();
    else if (route === "issues") boardRun();
  }
  function top(r) {
    return `<div class="lab-info"><span class="link-state ${connected && !muted ? "" : "warn"}">${icon(file ? "hard-drive" : muted ? "unplug" : "radio")}${file ? "单页模式" : muted ? "已暂停接收" : connected ? "实时同步" : "正在重连"} <small>序号 ${data.Seq}</small></span>
 ${file ? "" : button("mute", muted ? "恢复同步" : "暂停接收", "", "flat") + (observing ? "" : button("observer", "新窗口观察", "external-link", "flat"))}
 <span class="grow"></span>${data.Runs.length ? `<select id="history" aria-label="运行历史">${data.Runs.map((x, i) => `<option value="${i ? x.ID : 0}" ${x === r ? "selected" : ""}>${i ? "历史" : "最新"} · ${runKey(x)} · ${states[x.State]}</option>`).join("")}</select>` + button("export", "导出", "download", "flat") : ""}</div>
 ${problem ? `<p class="notice warn" role="alert">${esc(problem)}</p>` : ""}${muted || !connected ? '<p class="notice warn">当前显示最后收到的记录。服务仍可推进任务，恢复同步后才能操作。</p>' : r !== live() ? '<p class="notice">正在查看历史快照。选择最新运行可回到操作端。</p>' : ""}`;
  }
  function launcher(r) {
    if (observing) return r ? "" : '<p class="notice">等待操作端发起演练。</p>';
    if (!done(live()) || r !== live()) return "";
    return `<div class="launch"><label>演练场景 <select id="scenario">${Object.entries(scenarios)
      .map(([v, t]) => `<option value="${v}" ${v === scene ? "selected" : ""}>${t}</option>`)
      .join("")}</select></label>
 <label><input type="checkbox" id="auto" ${auto ? "checked" : ""}> 自动推进</label>
 ${button("cmd:start", r ? "新建运行" : "开始运行", "play", "primary", !available())}</div>`;
  }
  function controls(r) {
    if (r?.Decisions?.Status === "open" && !observing)
      return goTo("decisions", "查看协同决策", "workflow", "primary");
    if (!r || done(r) || observing || r !== live()) return "";
    const b = (v, t, i, s = "") => button("cmd:" + v, t, i, s, !available());
    let tools = "";
    switch (r.State) {
      case "running":
        tools = b("next", "执行下一步", "step-forward", "primary") + b("pause", "暂停", "pause");
        break;
      case "paused":
        tools = b("resume", "继续执行", "play", "primary");
        break;
      case "waiting":
        tools = b("device", "模拟设备回连", "plug", "primary");
        break;
      case "review":
        tools =
          (window.memberUI.owner
            ? button("approve", "复核投递", "send", "primary", !available())
            : '<span class="need-owner">待管理员复核投递</span>') + b("draft", "仅存草稿", "file-check");
        break;
      case "unknown":
        tools = b("check", "核对原回执", "search-check", "primary");
        break;
    }
    return `<div class="actions">${tools}${r.State === "unknown" ? "" : button("cancel", "取消运行", "", "flat", !available())}</div>`;
  }
  function headerRun(r) {
    return `<div class="heading"><div><h1>弱网领券验收 ${r ? `<span class="tag ${["unknown", "waiting", "review"].includes(r.State) ? "warn" : ""}">${r.Decisions?.Status === "open" ? decisions.describe(r) : states[r.State]}</span>` : ""}</h1>
 <p>ST-482　·　R218　·　${r ? scenarios[r.Scenario] + (r.Brain?.Enabled ? "　·　端侧托管" : r.Auto ? "　·　自动推进" : "　·　手动推进") : "成功页、发券流水与运营事件交叉核对"}</p></div>${controls(r)}</div>
 ${r?.State === "paused" && r.Decisions?.Status !== "open" && available() ? `<div class="launch"><input id="note" type="text" aria-label="报告附注" maxlength="120" placeholder="输入报告附注，仅保留在演练记录中" value="${esc(remark)}">${button("cmd:note", "保存附注", "save")}</div>` : ""}
 ${r?.State === "unknown" ? `<p class="notice warn">模拟投递 M-${r.ID} 的结果未知。先核对原回执，禁止重复投递。</p>` : ""}
 ${r?.State === "waiting" ? '<p class="notice warn">HM-07 的 USB 步骤正在等待本机。服务端没有代替设备生成结果。</p>' : ""}
 ${launcher(r)}${r === live() ? decisions.link(r) : ""}${r === live() ? brain.small(r) : ""}`;
  }
  function trace(r) {
    const n =
      at >= 0
        ? at
        : Math.max(
            0,
            Math.min(
              5,
              !r ? 0 : r.State === "unknown" || r.State === "sent" ? 5 : r.State === "waiting" ? 1 : r.Step - 1,
            ),
          );
    const row = r && summary(r)[n],
      ok = r && r.Step > n;
    const events = r?.Events.filter((e) => e.Step === n + 1) || [],
      ev = events[0];
    const result = ok
      ? row[2]
      : r?.State === "cancelled"
        ? "运行已取消，此步未执行。"
        : r?.State === "unknown" && n === 5
          ? "已受理，缺少投递回执。"
          : n === 5 && r?.State === "draft"
            ? "草稿已存档，未投递。"
            : "等待本步证据";
    const pre = [
      "按 Story 获取 PRD、方案和实际构建。",
      "断网重试后读取同一次领取的页面断言。",
      "按领取编号比对请求数与实际发券流水。",
      "核对采集窗内的成功事件，再判断报表口径。",
      "汇集断言和待确认项，交付给你决定。",
      "手动授权模拟投递，保留唯一回执。",
    ];
    return `<div class="trace"><div class="steps">${steps
      .map((label, i) => {
        const past = i < (r?.Step || 0),
          active = !past && r && !done(r) && r.Step === i;
        return `<button data-act="step:${i}" aria-pressed="${i === n}"><span class="stage ${past ? (summary(r)[i][4] ? "pass" : "warn") : active ? "active" : ""}">${past ? icon(summary(r)[i][4] ? "check" : "triangle-alert") : i + 1}</span><span>${label}<small>${src[i]}</small></span>${active ? '<small class="now">当前</small>' : ""}</button>`;
      })
      .join(
        "",
      )}</div><article class="detail"><div class="line"><span>步骤 0${n + 1} / 06</span><span>${ev ? clock(ev.At) : src[n]}</span></div><h2>${steps[n]}</h2><p>${pre[n]}</p>
 <div class="finding ${ok && !row[4] ? "warn" : ""}"><small>${ok ? "核对结果" : "当前状态"}</small><b>${result}</b></div>
 ${ok ? `<dl><dt>证据编号</dt><dd>${row[1]}</dd><dt>判断依据</dt><dd>${row[3]}</dd><dt>执行位置</dt><dd>${n === 1 && r.Scenario === "usb" ? "本机 USB · 模拟" : n === 1 ? "实验室设备 · 模拟" : "服务端 · 模拟"}</dd></dl>` : ""}
 ${r?.Note ? `<p class="notice">报告附注　${esc(r.Note)}</p>` : ""}
 <div class="actions">${goTo("team", "进入专家讨论", "messages-square", "flat")}${r && !observing && r.Step >= 2 ? button("toIssue", "转为 Issue", "plus", "flat") : ""}</div></article></div>`;
  }
  function matrix(r) {
    const rows = summary(r || { Scenario: scene, ID: 0 });
    return `<div class="matrix">${rows
      .slice(1, 4)
      .map(([label, id, detail, rule, ok], i) => {
        const ready = r && r.Step > i + 1;
        return `<section><h3>TC-0${i + 1}　${label}</h3><p>${rule}</p><b class="${!ready ? "secondary" : ok ? "pass" : "warn"}">${!ready ? "待核验" : ok ? "通过" : "未通过"}</b><p>${ready ? detail : "尚无数据"}</p><small>${ready ? id : "—"}</small></section>`;
      })
      .join(
        "",
      )}</div><p class="notice">${r?.Step >= 5 ? rows[4][2] : "验收条件相互独立，未收到回执的检查不计通过。"}</p>`;
  }
  function log(r) {
    return r
      ? `<div class="events">${[...r.Events]
          .reverse()
          .map(
            (e) =>
              `<div><small>#${e.Seq} · v${e.Version} · ${clock(e.At)}</small><b>${esc(e.Actor)}${e.Member ? `<small>由 ${window.memberUI.name(e.Member)} 发起</small>` : ""}</b><span>${esc(e.Text)}</span></div>`,
          )
          .join("")}</div>`
      : '<p class="notice">开始运行后可在此查看每一步的回执。</p>';
  }
  function lab(r) {
    return (
      top(r) +
      headerRun(r) +
      `<div class="tabs">${[
        ["trace", "步骤与证据"],
        ["matrix", "用例验收"],
        ["log", "事件记录"],
      ]
        .map(([id, label]) => button("tab:" + id, label, "", tab === id ? "on" : ""))
        .join("")}</div>` +
      (tab === "trace" ? trace(r) : tab === "matrix" ? matrix(r) : log(r))
    );
  }
  function team(r) {
    const chat = [];
    if (r)
      for (const e of r.Events) {
        if (e.Actor === "端侧大脑") chat.push([e.Actor, e.Text, e.At, ""]);
        else if (e.Transfer) {
          const f = e.Transfer;
          chat.push([
            e.Actor,
            e.Text,
            e.At,
            f.Source +
              " → @" +
              f.Target +
              "　" +
              f.Brief +
              "（" +
              f.Proof.map((n) => summary(r)[n - 1][1]).join("、") +
              "）",
          ]);
        } else if (asks[e.Verb]) chat.push([e.Actor, e.Text, e.At, asks[e.Verb][1]]);
        else if (e.Verb === "next" || e.Verb === "device")
          chat.push([e.Text.includes("等待") ? "运营专家" : src[e.Step - 1], e.Text, e.At, ""]);
        else chat.push(["调度服务", e.Text, e.At, ""]);
      }
    return (
      top(r) +
      headerRun(r) +
      `<div class="room"><section><div class="line"><h2>${r ? runKey(r) : "协作预览"} · 验收群</h2>${goTo("lab", "看运行", "activity", "flat")}</div>
 <div id="thread">${chat.length ? chat.map(([who, text, time, q]) => `${q ? `<div class="self">我　${esc(q)}</div>` : ""}<div class="speech"><b>${esc(who)}</b><small>${clock(time)}</small><p>${esc(text)}</p></div>`).join("") : '<div class="welcome"><h3>一条领取记录，三份交叉证据</h3><p>开始运行后，按步骤推进或直接追问。各成员只能依据本次已经采集的结果作答。</p></div>'}</div></section>
 <aside><h3>协作成员</h3><p class="secondary">点击问题发到群里，也可以单独讨论。</p>
 ${Object.entries(asks)
   .map(
     ([a, [name, q, role, ico]]) =>
       `<article><h3>${icon(ico)}${name}${observing ? "" : button("private:" + a, "单独问", "", "flat dm", !r)}</h3><small>${role}</small>${observing ? "" : button("cmd:" + a, q, "", "ask", !available() || done(r))}</article>`,
   )
   .join("")}
 <div class="actions">${button("connectors", "共享范围", "info", "flat")}${r && !observing ? button("toIssue", "转为 Issue", "plus") : ""}</div></aside></div>`
    );
  }
  // A single active outcome is shared by the goal, issue and run views.
  const prompts = {
    repeat: "帮我查 ST-482 的弱网领券。成功事件报了两次，用户真的领到了两张券吗？",
    grant: "查一下 R218 是否重复发券。若有两笔权益流水，标出来等我决定。",
    usb: "本机 USB 设备离线了，能继续核验鸿蒙端的成功页吗？",
    receipt: "验收 ST-482。如果日报回执延迟，帮我查原记录，别重复发。",
    clean: "核验一次正常领取，分别检查页面、发券和成功事件。",
  };
  let planning = false,
    newGoal = false,
    goal = "",
    warnGoal = "";
  function boardRun() {
    const card = work.querySelector('[data-do="issueCard:108"]');
    const r = live();
    if (!card) return;
    let info = card.querySelector(".status-live");
    if (!r) {
      info?.remove();
      return;
    }
    if (!info) {
      info = document.createElement("span");
      info.className = "status-live";
      card.append(info);
    }
    info.textContent =
      "验收演练 · " + runKey(r) + " · " + (r.Decisions ? decisions.describe(r) : states[r.State]);
  }
  // Preserve the existing examples and interactive prototype commands.
  function toolGoal() {
    if (/^\/tools(?:\s|$)/i.test(goal.trim())) return true;
    if (!goal.trim() || prototypeRequest(goal) || /ST-482|R218|领券|发券/i.test(goal) || Object.values(prompts).includes(goal)) return false;
    const routing = window.PaymentGoRouting;
    return routing.plan(goal, routing.demoOptions()).steps.length > 0;
  }
  function goalLabels() {
    if (toolGoal()) return ["本地预演　·　不执行操作", "查看工具选择"];
    return prototypeRequest(goal)
      ? ["原型演练　·　仅在本地预览", "预览原型"]
      : ["ST-482　·　跨业务联合验收样例", "查看计划"];
  }
  function proposal(key) {
    const request = goal.trim();
    if (!key) {
      if (toolGoal()) {
        warnGoal = "";
        go("tools");
        return;
      }
      if (window.openPaymentPrototype(request)) {
        goal = "";
        warnGoal = "";
        return;
      }
      if (
        request &&
        !/领券|发券|ST-482|弱网|鸿蒙|回执|上报|埋点|R218|运营|日报|USB|成功页|重试/i.test(request)
      ) {
        warnGoal = "这里能演练 ST-482 的五种验收场景。其他任务可以先建成 Issue。";
        refresh();
        return;
      }
      key = /回执延迟|投递|日报/.test(request)
        ? "receipt"
        : /离线|USB|关机/i.test(request)
          ? "usb"
          : /重复发券|两笔权益/.test(request)
            ? "grant"
            : /正常领取|正常领券/.test(request)
              ? "clean"
              : "repeat";
    }
    if (!goal.trim()) goal = prompts[key];
    warnGoal = "";
    scene = key;
    planning = true;
    newGoal = true;
    auto = true;
    refresh();
  }
  function superView(r) {
    const offlineHint = problem || (!connected || muted ? "同步暂停。请先在运行中心恢复连接。" : "");
    const hint = offlineHint
      ? `<div class="notice warn">${esc(offlineHint)} ${goTo("lab", "运行中心", "activity", "flat")}</div>`
      : "";
    if ((!r || (done(r) && newGoal)) && !planning) {
      const [caption, action] = goalLabels();
      return `<div class="assistant landing">${hint}<div class="goal-top"><span class="sign">${icon("sparkles")}</span><h1>这次想确认什么？</h1>
  <p>${area.unit.topics ? area.unit.name + " · " + area.unit.title + "。可从会话专家树继续核验。" : "交代一个目标，遇到需要你判断的步骤再停下来。"}</p></div>
  <div class="composer"><textarea id="goal" aria-label="任务目标" maxlength="180" rows="3" placeholder="${prompts.repeat}">${esc(goal)}</textarea>
  <div class="line"><span id="goal-caption">${caption}</span>${button("plan", '<span id="plan-label">' + action + "</span>", "arrow-right", "primary")}</div></div>
  ${warnGoal ? `<p class="notice">${warnGoal} ${button("other", "创建 Issue", "plus", "flat")}</p>` : ""}
  <div class="suggestions">${[
    ["repeat", "区分重复上报和重复发券", "scan-search"],
    ["usb", "本机离线后继续验收", "smartphone"],
    ["receipt", "查找延迟的投递回执", "mail-check"],
  ]
    .map(([k, t, i]) => button("suggest:" + k, t, i))
    .join("")}${prototypeEntry}</div>
  <div class="compare">${goTo("issues", "从看板开始　·　" + desk.pending() + " 件待我处理", "columns-3", "flat")}${r ? button("latest", "回到 " + runKey(r), "undo-2", "flat") : ""}</div></div>`;
    }
    if ((!r || done(r)) && planning) {
      return `<div class="assistant task">${hint}<div class="line"><small>我的目标　/　ST-482</small><div class="actions">${prototypeEntry + button("rewrite", "修改目标", "pencil", "flat")}</div></div>
  <p class="goal-text">${esc(goal)}</p><h1>我会分开核对三份证据</h1>
  <p class="explainer">先读 PRD、SE 和构建记录，再以 R218 为共同编号做以下检查。</p>
  <div class="plan">${Object.values(asks)
    .map(
      ([name, q, role, ico], i) =>
        `<div><span>${icon(ico)}</span><div><strong>${q}</strong><small>${name}　·　${role}</small></div></div>`,
    )
    .join("")}</div>
  <div class="inputs"><label>样例场景<select id="scenario">${Object.entries(scenarios)
    .map(([id, t]) => `<option value="${id}" ${id === scene ? "selected" : ""}>${t}</option>`)
    .join("")}</select></label>
  <label>执行节奏<select id="mode"><option value="auto" ${auto ? "selected" : ""}>自动推进，待确认时停下</option><option value="manual" ${auto ? "" : "selected"}>由我逐步执行</option></select></label></div>
  <div class="line consent"><small>按样例规则执行。只生成草稿，由管理员复核投递。</small>${button("cmd:start", "按计划执行", "play", "primary", !available())}</div></div>`;
    }
    const findings = summary(r),
      state = r.State,
      completed = Math.max(0, Math.min(3, r.Step - 1));
    const titles = {
      running: r.Auto
        ? "我在核对这次领取"
        : "下一步，" +
          ["核对验收条件", "读取鸿蒙真机回执", "检查实际发券流水", "核对运营事件", "汇总质量报告"][r.Step],
      paused: "已暂停，下一步由你决定",
      waiting: "需要恢复 HM-07 的设备连接",
      review: window.memberUI.owner ? "报告已就绪，请你复核" : "报告已就绪，等待管理员复核",
      unknown: "回执还没到，先查原记录",
      draft: "草稿已保存，尚未投递",
      sent: "已核对模拟回执 M-" + r.ID,
      cancelled: "已停止，采集到的证据仍可查看",
    };
    const result =
      state === "cancelled"
        ? "不会启动后续步骤。"
        : state === "waiting"
          ? "本机设备离线。返回设备回执后才能继续判断。"
          : r.Step >= 4
            ? findings[4][2]
            : r.Events.filter((e) => ["next", "start", "device"].includes(e.Verb)).at(-1)?.Text;
    const action =
      state === "running" && r.Auto
        ? `<div class="actions">${button("cmd:pause", "暂停并补充", "pause", "", !available()) + button("cancel", "取消运行", "", "flat", !available())}</div>`
        : done(r)
          ? `<div class="actions">${button("rewrite", "再做一次", "rotate-ccw") + button("toIssue", "转为 Issue", "plus", "primary")}</div>`
          : controls(r);
    return `<div class="assistant task">${hint}<div class="line"><span class="intent">ST-482　·　${runKey(r)}　/　${scenarios[r.Scenario]}</span>${goTo("issues", "查看看板", "columns-3", "flat")}</div>
 <h1>${r.Decisions?.Status === "open" ? decisions.describe(r) : titles[state]}</h1><p class="explainer">${esc(result)}</p>
 <div class="checks">${findings
   .slice(1, 4)
   .map(
     ([t, id, detail, , ok], i) =>
       `<button data-act="inspect:${i + 1}"><span class="check-icon ${i >= completed ? "" : ok ? "pass" : "warn"}">${icon(i >= completed ? "circle-dashed" : ok ? "circle-check" : "triangle-alert")}</span><span><strong>${t}</strong><small>${i < completed ? detail : "等待核验"}</small></span><span class="grow"></span>${icon("chevron-right")}</button>`,
   )
   .join("")}</div>
 ${r.Note ? `<p class="notice">报告附注　${esc(r.Note)}</p>` : ""}
 ${state === "paused" && r.Decisions?.Status !== "open" ? `<div class="launch"><input id="note" type="text" maxlength="120" aria-label="报告附注" value="${esc(remark)}" placeholder="给本次报告补充说明">${button("cmd:note", "保存附注", "save", "", !available())}</div>` : ""}
 ${decisions.link(r)}${brain.small(r)}<div class="line decision">${action}${!done(r) ? button("toIssue", "转为 Issue", "plus", "flat") : ""}</div>
 <div class="compare">${prototypeEntry + goTo("team", "找专家讨论", "messages-square", "flat") + goTo("lab", "查看完整轨迹", "activity", "flat")}</div></div>`;
  }
  function consult(r, who) {
    if (!r || !asks[who] || observing) return;
    const [name, q, role] = asks[who],
      step = src.indexOf(name) + 1,
      session = runKey(r) + " · " + name;
    const key = "pg-personal-v2:" + window.memberUI.id + area.suffix + ":" + r.Started + ":" + who;
    let saved = [];
    try {
      saved = JSON.parse(sessionStorage.getItem(key)) || [];
    } catch (error) {
      notify("当前浏览器无法恢复私聊");
    }
    const receipt = r.Step >= step ? summary(r)[step - 1][1] : "等待采集";
    const canOffer = available() && !done(r) && r.State !== "unknown" && r.Step >= 2;
    question.innerHTML = `<div class="line"><h2>单独问${name}</h2>${button("close", "关闭", "x", "flat")}</div><p class="private-tag">${session} / 私聊　·　仅本标签页</p>
 <div class="private-qa"><b>${esc(q)}</b><p>${esc(answer(r, who))}</p><small>依据　${receipt}　·　v${r.Version}</small></div>
 <label class="local-note">个人备注，不发到群里<input type="text" id="local-note" maxlength="100" placeholder="例如，先核对统计窗口" value="${esc(saved[0])}"></label>
 ${
   canOffer
     ? `<hr><h3>请另一位专家在群里复核</h3>
 <label class="pair-select">指定成员<select id="target">${src
   .slice(1, 4)
   .filter((x) => x !== name)
   .map((t) => `<option>${t}</option>`)
   .join("")}</select></label>
 <label class="local-note">共享背景<input id="brief" type="text" value="请按 R218 复核已选证据，缺少信息时说明原因。" maxlength="120"></label>
 <div class="prooflist">${[2, 3, 4].map((n) => `<label><input type="checkbox" name="proof" value="${n}" ${r.Step < n ? "disabled" : ""}>${steps[n - 1]}　${r.Step < n ? "待采集" : summary(r)[n - 1][1]}</label>`).join("")}</div>
 <small>只共享背景和勾选的证据。私聊内容不会自动附带。</small><div role="alert" class="warn" id="dm-error"></div>`
     : "<p>进入可复核的执行阶段后，可勾选已有证据提交群内复核。</p>"
 }
 <div class="actions right">${button("close", "结束私聊", "") + (canOffer ? button("transfer", "确认共享并复核", "send", "primary") : "")}</div>`;
    question.showModal();
    graphics();
    $("local-note").oninput = () => {
      try {
        sessionStorage.setItem(key, JSON.stringify([$("local-note").value]));
      } catch (error) {
        notify("此备注不会保存");
      }
    };
    if (canOffer)
      question.querySelector(".prooflist").onchange = () => {
        $("dm-error").textContent = "";
      };
    if (canOffer)
      question.querySelector('[data-act="transfer"]').onclick = () => {
        const target = $("target").value,
          proof = [...question.querySelectorAll("[name=proof]:checked")].map((el) => Number(el.value));
        const brief = $("brief").value.trim().replace(/\s+/g, " ");
        if (!proof.length || !brief) {
          $("dm-error").textContent = "需要填写共享背景并选择至少一项证据。";
          return;
        }
        if (chosen()?.ID !== r.ID || chosen()?.Version !== r.Version || !available()) {
          $("dm-error").textContent = "运行已更新，请重新打开私聊核对证据。";
          return;
        }
        question.close();
        command("handoff", { Source: name, Target: target, Proof: proof, Brief: brief });
      };
  }

  function paintExtra() {
    const edit = document.querySelector(".dc-form");
    const draftDecision = edit
      ? {
          id: edit.dataset.ticket,
          note: $("dc-comment").value,
          choice: edit.querySelector("input:checked")?.value,
        }
      : null;
    const r = chosen(),
      focus = document.activeElement?.id,
      pos = focus === "note" ? $("note").selectionStart : 0;
    const cursor = focus === "goal" ? $("goal").selectionStart : 0;
    const prev = $("thread"),
      offset = prev && prev.scrollHeight - prev.scrollTop - prev.clientHeight > 40 ? prev.scrollTop : -1;
    if (route === "decisions") extra.innerHTML = decisions.render(problem, connected && !muted);
    else if (route === "brain")
      extra.innerHTML =
        (problem ? '<p class="notice warn" role="alert">' + esc(problem) + "</p>" : "") +
        (!connected || muted
          ? '<p class="notice warn">恢复同步后可控制会话。' +
            goTo("lab", "运行中心", "activity", "flat") +
            "</p>"
          : "") +
        brain.render();
    else if (route === "library") library();
    else extra.innerHTML = route === "super" ? superView(live()) : route === "team" ? team(r) : lab(r);
    graphics();
    const updated = document.querySelector(".dc-form");
    if (updated && draftDecision && draftDecision.id === updated.dataset.ticket) {
      $("dc-comment").value = draftDecision.note;
      const opt = [...updated.querySelectorAll("[name=dc-answer]")].find(
        (el) => el.value === draftDecision.choice,
      );
      if (opt) {
        opt.checked = true;
        updated.querySelector('[data-dc^="submit:"]').disabled = !available();
      }
      if (focus === "dc-comment") $("dc-comment").focus({ preventScroll: true });
    }
    if ($("thread")) $("thread").scrollTop = offset < 0 ? $("thread").scrollHeight : offset;
    if (focus === "goal" && $("goal")) {
      $("goal").focus({ preventScroll: true });
      $("goal").setSelectionRange(cursor, cursor);
    }
    if (focus === "note" && $("note")) {
      $("note").focus({ preventScroll: true });
      $("note").setSelectionRange(pos, pos);
    }
  }
  function confirmRun(title, description, label, action) {
    const r = chosen(),
      rev = r.Version;
    confirmAction(title, description, label, () => {
      if (chosen()?.ID !== r.ID || chosen()?.Version !== rev || !available()) {
        notify("记录已更新，请重新复核");
        return;
      }
      command(action);
    });
  }
  document.addEventListener("input", (e) => {
    if (e.target.id === "note") remark = e.target.value;
    if (e.target.id === "goal") {
      goal = e.target.value;
      [$("goal-caption").textContent, $("plan-label").textContent] = goalLabels();
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "scenario") {
      scene = e.target.value;
      if (route === "super" && Object.values(prompts).includes(goal)) {
        goal = prompts[scene];
        extra.querySelector(".goal-text").textContent = goal;
      }
    }
    if (e.target.id === "mode") auto = e.target.value === "auto";
    if (e.target.id === "auto") auto = e.target.checked;
    if (e.target.id === "history") {
      historyID = Number(e.target.value);
      at = -1;
      problem = "";
      refresh();
    }
  });
  document.addEventListener("keydown", (e) => {
    if ($("bu-picker").open || $("identity-panel").open || $("browser-data").open || $("browser-import").open)
      return;
    if (e.target.id === "goal" && e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      proposal();
      return;
    }
    if (e.key === "Escape" && !e.defaultPrevented) {
      menu(false);
      if (desk.focus() && !work.hidden) desk.act("issueLanes");
    }
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === "k" &&
      !observing &&
      !desk.modal() &&
      !question.open
    ) {
      e.preventDefault();
      find();
    }
    if (!palette.open || e.isComposing) return;
    const opts = [...$("results").querySelectorAll("button")],
      i = opts.indexOf(document.activeElement);
    if (e.key === "Enter" && i < 0) {
      e.preventDefault();
      opts[0]?.click();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      (opts[i + (e.key === "ArrowDown" ? 1 : -1)] || $("spot")).focus();
    }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const [op, arg, rev, started] = b.dataset.act.split(":"),
      r = chosen();
    if (palette.open) palette.close();
    switch (op) {
      case "private":
        consult(r, arg);
        break;
      case "plan":
        proposal();
        break;
      case "rewrite":
        planning = false;
        newGoal = true;
        warnGoal = "";
        refresh();
        $("goal")?.focus();
        break;
      case "latest":
        planning = false;
        newGoal = false;
        refresh();
        break;
      case "suggest":
        goal = prompts[arg];
        proposal(arg);
        break;
      case "other":
        issue(goal.slice(0, 72), goal, "SuperAgent 任务草稿");
        break;
      case "inspect":
        tab = "trace";
        at = Number(arg);
        go("lab");
        break;
      case "delegate":
        newGoal = false;
        planning = false;
        go("super");
        if (!live()) {
          goal = prompts.repeat;
          proposal("repeat");
        }
        break;
      case "toggle":
        if (matchMedia("(max-width: 920px)").matches) menu(!$("shell").classList.contains("menu"));
        else $("shell").classList.toggle("narrow");
        break;
      case "search":
        find();
        break;
      case "business":
        if (busy) {
          notify("收到本次指令回执后即可切换业务");
          return;
        }
        area.show();
        break;
      case "go":
        go(arg);
        break;
      case "issue":
        go("issues");
        desk.act("issuePick:" + arg);
        break;
      case "sample":
        selectedCase = +arg;
        if (route !== "library") searchTerm = "";
        go("library");
        break;
      case "reapply": {
        const [id, h, t, , checks] = cases[selectedCase];
        issue(t, checks.join(" "), "团队案例 " + id + " · " + h);
        break;
      }
      case "guide":
        guide();
        break;
      case "connectors":
        confirmAction(
          "谁能看到这段对话",
          "<p>群里追问会写入本次运行，观察窗口也能看到。单独讨论使用当前标签页的临时记录，不加入群聊和导出文件。</p><p>复核时只提交明确勾选的证据编号和可编辑的背景。共享仅限当前运行，每次只交给一名成员，不会自动转派。</p><p>所有回答均使用样例规则。请勿输入真实业务数据。</p>",
          "",
        );
        break;
      case "close":
        question.close();
        break;
      case "confirm":
        question.close();
        confirmed?.();
        break;
      case "role": {
        const el = $("fw-role");
        if (el.disabled) {
          notify("请先停止当前操作");
          break;
        }
        el.value = el.value === "ops" ? "qa" : "ops";
        el.dispatchEvent(new Event("change", { bubbles: true }));
        break;
      }
      case "install":
        desk.act("install");
        break;
      case "tab":
        tab = arg;
        refresh();
        break;
      case "step":
        at = +arg;
        refresh();
        break;
      case "cmd":
        if (arg === "note" && !remark.trim()) notify("请先输入附注");
        else command(arg);
        break;
      case "mute":
        muted = !muted;
        if (muted) {
          previousSeq = data.Seq;
          stream.close();
        } else {
          connected = false;
          subscribe();
        }
        refresh();
        break;
      case "observer":
        window.open(location.origin + "/" + area.param + "#observe", "_blank", "noopener,noreferrer");
        break;
      case "cancel":
        confirmRun(
          "停止 " + runKey(r) + "？",
          "<p>停止后续步骤，已有记录继续保留。可从历史查看。</p>",
          "停止运行",
          "cancel",
        );
        break;
      case "approve":
        confirmRun(
          "复核质量报告",
          `<p>${runKey(r)}　·　交付群（演练）</p>${matrix(r)}${r.Note ? "<p>附注　" + esc(r.Note) + "</p>" : ""}<p>仅生成模拟回执，不向外部发送消息。</p>`,
          "确认模拟投递",
          "approve",
        );
        break;
      case "reviewRun": {
        const prev = data.Runs.find((x) => x.ID === Number(arg) && Date.parse(x.Started) === Number(started));
        if (!prev) {
          notify("本次演练记录不可用，请查看 Issue 中保存的证据");
          break;
        }
        historyID = prev.ID;
        at = -1;
        tab = "log";
        go("lab");
        notify("创建任务时为 v" + rev + "，当前为 v" + prev.Version + "。");
        break;
      }
      case "toIssue":
        issue(
          "复核 R218 · " + scenarios[r.Scenario],
          summary(r)
            .slice(1, 4)
            .map(([t, , detail], i) => t + "　" + (r.Step > i + 1 ? detail : "待补证据"))
            .join("。"),
          "演练 " + runKey(r) + " · v" + r.Version,
          Date.parse(r.Started),
        );
        break;
      case "export": {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify({ fixture: true, business: area.unit.name, run: r }, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "PaymentGo-" + (area.suffix ? area.unit.id + "-" : "") + runKey(r) + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        break;
      }
    }
  });
  const decisions = window.createDecisions({
    live,
    data: () => data,
    available,
    observing,
    area,
    esc,
    icon,
    clock,
    button,
    file,
    send: (action, opts) => command(action, null, opts),
    notify,
    confirmAction,
    refresh,
    go,
    done,
    states,
  });
  const brain = window.createBrain({
    data: () => data,
    live,
    available,
    send: (action, opts) => command(action, null, opts),
    notify,
    esc,
    icon,
    clock,
    scenarios,
    states,
    button,
    refresh,
    go,
    file,
    area,
    observing,
    confirmAction,
    summary,
    storeOffline,
  });
  if (file) {
    try {
      const saved = JSON.parse(sessionStorage.getItem("pg-team-lab-v2" + area.suffix));
      if (
        saved?.Runs?.length &&
        saved.Runs.every(
          (r) =>
            scenarios[r.Scenario] &&
            states[r.State] &&
            Number.isInteger(r.ID) &&
            r.Step >= 0 &&
            r.Step <= 6 &&
            Array.isArray(r.Events),
        )
      )
        data = saved;
    } catch (error) {
      notify("当前页面暂不保留离线运行历史");
    }
  }
  if (file)
    setInterval(() => {
      const overdue = decisions.late(live());
      if (overdue) {
        offline("decisionLate", null, true, { Base: overdue.ID });
        refresh();
      }
      if ((live()?.Auto || live()?.Brain?.Enabled) && live().State === "running") {
        offline("next", null, true);
        refresh();
      }
    }, 4000);
  else subscribe();
  function importEntry() {
    if (observing) return;
    go("pcview");
    desk.act("home");
    desk.act("import-browser");
  }
  if (location.hash === "#prototype" && !observing) go("prototype");
  else if (openImporter && !observing) importEntry();
  else go(route, route === desk.current() || observing);
  window.addEventListener("hashchange", () => {
    if (document.querySelector("dialog[open]") || desk.modal()) return;
    if (location.hash === "#browser-import") importEntry();
    else if (location.hash === "#prototype") go("prototype");
    else if (location.hash === "#tools") go("tools");
    else if (location.hash === "#super" && ["prototype", "tools"].includes(route)) go("super");
  });
};
