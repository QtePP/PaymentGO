const $ = (sel) => document.querySelector(sel);
const el = (id) => document.getElementById(id);
const safe = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[x],
  );
function icon(name, size = 17) {
  if (!glyphs[name]) throw Error(name);
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
}
const btn = (text, act, cls = "", glyph = "", attr = "") =>
  `<button type="button" class="${cls}" data-do="${act}" ${attr}>${glyph ? icon(glyph) : ""}${text}</button>`;
const mini = (title, act, glyph) => btn("", act, "iconbtn", glyph, `title="${title}" aria-label="${title}"`);
const tag = (text, tone = "", glyph = "") =>
  `<span class="tag ${tone}">${glyph ? icon(glyph, 14) : ""}${text}</span>`;
const person = (r, detail = false) =>
  `<span class="avatar ${r}" aria-hidden="true">${roles[r][1].slice(0, 1)}</span>${detail ? `<span class="who">${roles[r][1]}<small>${roleName(r)} · ${roles[r][2]}</small></span>` : ""}`;
const brand = `<svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#174bb9"/><path d="M7 25V7h11a7 7 0 0 1 0 14h-3v-5h3a2 2 0 1 0 0-4h-6v13Z" fill="white"/><path d="M15 23h8l-3 3h-5z" fill="#8ddcdf"/></svg>PaymentGo`;
const nav = {
  home: ["交付概览", "LayoutDashboard"],
  mine: ["我的待办", "Inbox"],
  log: ["决策与记录", "History"],
  helper: ["协作助手", "Workflow"],
  tools: ["工具选择", "Route"],
  memory: ["工作记忆", "BookOpen"],
  prd: ["PRD 需求", "FileText"],
  se: ["SE 方案", "Layers"],
  stories: ["Story 看板", "PanelsTopLeft"],
  cases: ["用例设计", "NotebookText"],
  tracking: ["端侧核验", "SmartphoneNfc"],
  qa: ["测试与验收", "ListChecks"],
  sources: ["来源与适配", "GitBranch"],
};
const slice = (a, b) => Object.keys(nav).slice(a, b);
const params = new URLSearchParams(location.search);
const live = location.protocol === "http:" && params.has("room");
const requestedScene = Object.hasOwn(scenes, params.get("scene"))
  ? params.get("scene")
  : document.documentElement.dataset.scene || "intro";
const cacheKey = "pg-harmony-desk-7-" + requestedScene + (document.documentElement.dataset.entry === "prototype" ? "-prototype" : "");
let s = initial(),
  who = Object.hasOwn(roles, params.get("role")) ? params.get("role") : scenes[requestedScene][2],
  page = scenes[requestedScene][3],
  mobileNav = false,
  events = [],
  proposal = false,
  age = 4,
  storyFilter = "all",
  storageOK = true,
  loadError = "",
  online = false,
  dialogCtx = null,
  toastTimer,
  submitting = false;
const dialog = el("modal");
function toast(t) {
  el("toast").textContent = t;
  el("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el("toast").classList.remove("show"), 3400);
}
const nextLabel = (k) => roleName(needs[k]) + " · " + titleOf[k];
const jump = (k, style = "primary") =>
  btn((who === needs[k] ? "" : "切换至 " + roleName(needs[k]) + " · ") + titleOf[k], "act:" + k, style);
const flag = () =>
  tag(status(s), s.ask || s.plan ? "amber" : failures(s).length ? "red" : !next(s).length ? "amber" : "blue");
let toolPanel, toolOwner;
const toolDrafts = new Map();
function renderTools() {
  const node = el("tool-plan");
  node.hidden = page !== "tools" || !selection?.item;
  if (toolPanel && (node.hidden || toolOwner !== workKey())) {
    if (!companyWorkspace) toolDrafts.set(toolOwner, node.querySelector('[data-pgt="task"]').value);
    toolPanel.dispose();
    toolPanel = null;
  }
  if (!node.hidden && !toolPanel) {
    toolOwner = workKey();
    const task = toolDrafts.get(toolOwner) ?? (originalTicket() ? undefined :
      "核对 " + selection.item.id + " 的测试报告，检查用例与构建是否一致");
    toolPanel = window.PaymentGoToolPlan.mount(node, { task });
  }
}
function render() {
  hidePicker();
  const exercise = originalTicket();
  const area = selection?.service?.area || (selection ? "全部服务" : "终端云服务");
  const menu = (names) =>
    names
      .map((p) =>
        btn(
          nav[p][0] +
            (p === "mine" && exercise && pending(s, who).length ? `<b class="num">${pending(s, who).length}</b>` : ""),
          "page:" + p,
          p === page ? "on" : "",
          nav[p][1],
          p === page ? 'aria-current="page"' : "",
        ),
      )
      .join("");
  // Keep the tool preview and prototype mounted when shared events refresh the workspace.
  el("workspace-nav").innerHTML = `
 <button tabindex="-1" data-do="nav" aria-label="收起导航" class="curtain ${mobileNav ? "open" : ""}"></button>
 <aside class="${mobileNav ? "reveal" : ""}">
 <div class="brand">${brand}</div>
 <nav aria-label="工作台">
 <div class="workspace">${icon("FolderOpen", 17)} ${safe(area)}</div>${menu(slice(0, 6))}
 <span class="label">交付物</span>${menu(slice(6))}
 ${companyWorkspace ? "" : `<span class="label">模拟角色</span>
 <div class="members">${Object.keys(roles)
   .map((r) =>
     btn(
       person(r) +
         `<span>${roleName(r)}</span><small>${roles[r][1]}</small>${exercise && pending(s, r).length ? '<span class="dot" title="有待办"></span>' : ""}`,
       "role:" + r,
       who === r ? "current" : "",
       "",
       `aria-pressed="${r === who}"`,
     ),
   )
   .join("")}</div>`}
 </nav>
 <div class="foot">${companyWorkspace ? btn("企业门户", "scope-portals", "plain", "ExternalLink") :
   btn("演练场景", "scenes", "plain", "Play") + (live ? "" : mini("重置演练", "reset", "RotateCcw"))}</div>
 </aside>`;
  el("workspace-header").innerHTML = `
 ${mini("展开导航", "nav", "Menu")}<span class="crumb"><span>终端云服务</span>${icon("ChevronRight", 14)}</span>${scopeButtons()}<span class="scope-end">${icon("ChevronRight", 14)}</span><b>${nav[page][0]}</b>
 <div class="spacer"></div>${wmNative ? wmTop() : companyWorkspace ? "" : btn(live ? (online ? "多人演练" : "同步中") : "离线演练", "help", "dim", "Monitor")}
 ${companyWorkspace ? btn("", "scope-refresh", "scope-refresh", "RefreshCw", 'aria-label="刷新需求" title="刷新需求"') : btn(person(who) + roleName(who) + icon("ChevronDown", 14), "roles", "user", "", 'aria-label="切换模拟角色"')}`;
  if (!exercise) return renderScopedPage();
  el("workspace-heading").innerHTML = `
 ${loadError ? `<div class="notice red">${safe(loadError)}${live ? "" : btn("重置", "reset", "plain")}</div>` : ""}
 ${
   page === "tools"
     ? '<div class="pgt-shell"><h1>工具选择</h1></div>'
     : page === "memory"
     ? wmHeader()
     : `<div class="headline"><div><div class="idline">WiseDevOps<span></span>${ticket}${scopeCaption()}</div>
 <h1>${page === "tracking" ? "端侧打点核验" : "通勤路况卡片"} ${flag()}</h1></div>
 <div class="toolbar">${btn("导出交付物", "export", "outline", "Download")}${btn("WeLink 预览", "card", "outline", "MessageCircle")}</div></div>`
 }`;
  el("helper-prototype").hidden = page !== "helper";
  renderTools();
  el("workspace-view").innerHTML = {
    tools: () => "",
    memory: memoryViewHtml, home: homeView, mine: mineView, prd: prdView, se: seView, helper: helperView,
    stories: storyView, qa: qaView, tracking: trackingView, cases: designView, log: logView, sources: sourceView,
  }[page]();
  el("workspace-footer").textContent =
    (wmNative ? "本机版 · 已授权音频仅写入本机，企业连接使用演练数据" : "演练数据 · 不连接公司平台或设备") +
    (storageOK || live ? "" : " · 当前页无法存储，刷新会丢失本次演练");
  document.title = `${nav[page][0]} · ${roleName(who)} · PaymentGo`;
  wmPaintBar();
}
function go(to) {
  if (page === "helper" && to !== "helper") helperPrototype?.collapse();
  if ((location.hash === "#prototype" && to !== "helper") || (location.hash === "#tools" && to !== "tools")) {
    history.replaceState(history.state, "", location.href.split("#")[0]);
  }
  page = to;
  mobileNav = false;
  render();
  window.scrollTo(0, 0);
}
function homeView() {
  return `<div class="spread"><div class="first">${attention()}${matrix()}${recentView()}</div>${phone()}</div>`;
}
function attention() {
  const n = next(s),
    other = n.filter((k) => needs[k] !== who),
    own = pending(s, who);
  const hero = {
    resolve: ["弱网时，路况估时保留多久？", s.ask ? safe(s.ask.why) : ""],
    sync: [
      "产品已同意，需求单更新了吗？",
      `现行快照仍为 ${s.minutes} 分钟。核对 WiseDevOps 中的 PRD 后，才能按 ${s.plan?.minutes} 分钟继续。`,
    ],
    design: ["确认有效期与过期态", "验收条件已更新。请核对端云字段、边界值和缺失数据的处理。"],
    ark: [
      failures(s).length ? "修正过期态的临界条件" : "端侧实现缓存降级",
      failures(s).length ? "对照失败用例提交修复，保留云侧构建。" : "使用同一份样例响应，可以先完成端侧自测。",
    ],
    java: [
      failures(s).length ? "修正云侧返回的时限" : "云侧下发有效期",
      failures(s).length ? "保留端侧构建，按当前方案修正云侧时限。" : "端侧可用模拟响应并行开发。",
    ],
    appTest: ["预演端侧行为", "本地模拟临界秒，不判定真机或自动化验证通过。"],
    apiPush: ["核对云龙推送与内容", "核对 tcId、number、步骤与断言定义。回读不完整时不能确认执行。"],
    apiTest: ["核对云龙执行结果", "确认任务实际执行的用例、步骤、断言和结果，与目标及平台回读一致。"],
    done: ["端侧通过判据待确认", "云龙两份报告已核对。端侧材料仅作记录，当前不能确认整条需求通过。"],
  };
  const k = own[0] || n[0] || "done",
    parallel = n.length === 2 && !failures(s).length;
  const [title, desc] = parallel
    ? n.every((a) => sides.includes(a))
      ? ["端云可以并行开发", `SE 已确认 ${contract(s)}。每侧提交构建后即可启动对应测试，无需等另一侧完成。`]
      : n.every((a) => testSide[a])
        ? ["两侧可以分开核对", "云侧先看内容再核实任务。端侧只预演界面行为，不自动判定通过。"]
        : [
            "一侧已就绪，可先验证",
            `${n.includes("appTest") ? "端侧预演" : "云龙 APITest"} 可先执行，另一侧继续开发。`,
          ]
    : hero[k];
  return `<section class="focusbox"><div class="focusline"><span>${icon("CircleDot", 16)} ${!n.length ? "验收暂停" : own.length ? "轮到我处理" : "当前待办"}</span>
 ${'<span class="muted">AC-02</span>'}
 <div class="spacer"></div>${[...new Map(n.map((a) => [needs[a], a])).values()].map((a) => `<span class="muted">${roles[needs[a]][1]} · ${roleName(needs[a])}</span>`).join("")}</div>
 <h2>${title}</h2><p>${desc}</p>
 ${s.ask ? `<div class="change"><span>现行 <strong>${s.minutes} 分钟</strong></span>${icon("ArrowRight")}<span>建议 <strong>${s.ask.minutes} 分钟</strong></span></div>` : ""}
 <div class="actions">${
   !n.length
     ? btn("查看验收记录", "page:qa", "primary") + btn("发起新变更", "act:raise", "outline")
     : own
         .concat(other)
         .map((a, i) => jump(a, i ? "outline" : "primary"))
         .join("")
 }
 ${page === "home" ? btn("试用交互原型", "page:helper", "outline", "CodeXml") : ""}
 ${n.length === 1 ? btn(s.ask ? "查看影响" : "查看关联", "trace:1", "link") : ""}</div></section>`;
}
function traceCell(a, key) {
  const f = a === focus,
    fail = f && failures(s).length;
  let state = key === "qa" ? "wait" : "ok",
    value = "基线";
  if (key === "prd") value = "r" + revision(s, a);
  if (key === "se") {
    value = f ? "C" + s.se : "C1";
    if (f && !current(s)) {
      value = "待确认";
      state = "wait";
    }
  }
  if (sides.includes(key)) {
    value = !f ? "基线" : scopeOK(s, key) ? "已验证" : key === "ark" ? "待确认" : "待核对";
    if (!f || !scopeOK(s, key)) state = "wait";
    if (f && failures(s).includes(key)) {
      state = "err";
      value = "待修复";
    } else if (f && !s[key]) {
      state = "wait";
      value = current(s) ? "待提交" : "待方案";
    }
  }
  if (key === "qa" && f) {
    if (s.ask || s.plan) {
      state = "warn";
      value = s.plan ? "待同步" : "待决策";
    } else if (fail) {
      state = "err";
      value = "未通过";
    } else {
      state = "wait";
      value = scopeOK(s, "java") ? "待判据" : "待复验";
    }
  }
  return `<span class="cell ${state}">${icon({ ok: "CircleCheck", wait: "CircleDashed", warn: "Clock", err: "CircleX" }[state], 15)}${value}</span>`;
}
function matrix() {
  return `<section class="block"><div class="sectitle"><h3>交付追踪</h3><span class="sub">2 条基线 · 1 条跟进</span></div>
 <div class="matrix"><div class="columns"><span>验收条件</span><span>PRD</span><span>SE</span><span>ArkTS</span><span>Java</span><span>测试</span><span></span></div>
 ${items.map((a, i) => `<button type="button" data-do="trace:${i}" class="columns ${a === focus ? "changed" : ""}"><span class="ac"><small>${a.id}</small>${a.title}</span>${["prd", "se", "ark", "java", "qa"].map((k) => traceCell(a, k)).join("")}${icon("ChevronRight", 14)}</button>`).join("")}</div></section>`;
}
function phone() {
  const min = s.ask && proposal ? s.ask.minutes : s.minutes;
  const shown = recent(age, min);
  return `<section class="preview"><div class="sectitle"><h3>${icon("Smartphone", 17)}负一屏预览</h3><small>示意</small></div>
 ${s.ask ? `<div class="toggle">${btn("现行 " + s.minutes + " 分钟", "preview:old", proposal ? "" : "picked")}${btn("建议 " + s.ask.minutes + " 分钟", "preview:new", proposal ? "picked" : "")}</div>` : `<p class="caption">快照 ${number(s)} · 缓存 ${s.minutes} 分钟后过期</p>`}
 <div class="phone"><div class="os"><div>08:26</div><div>${icon("WifiOff", 15)}<b>86</b></div></div>
 <div class="morning">早上好</div><div class="date">12 月 14 日　星期一 <span>${icon("CloudSun", 20)} 14°</span></div>
 <div class="routecard ${shown ? "" : "expired"}"><div class="routehead"><span>${icon("Navigation", 14)}去公司</span><small>${shown ? age + " 分钟前" : "弱网"}</small></div>
 ${shown ? '<div class="eta"><b>32</b> 分钟</div>' : `<div class="eta faded">路况已过期</div>`}
 <div class="routehint">${shown ? "途经湖滨路 · 缓存估时" : "网络恢复后请刷新"}</div>${streetMap(shown)}</div>
 <div class="daycard"><div>09:30<small>10:00</small></div><div>迭代晨会<small>线上会议</small></div></div><div class="phonebar"></div></div>
 <div class="age"><label for="slider">模拟断网</label><output id="duration" for="slider">${age} 分钟</output></div>
 <input id="slider" type="range" min="0" max="12" step="1" value="${age}" aria-label="模拟断网分钟数">
 <div class="ticks"><span>刚断网</span><span>12 分钟</span></div>
 <p class="explain">${icon("Info", 15)}${shown ? `再过 ${min - age} 分钟隐藏估时` : "已到时限，隐藏过期估时"}</p></section>`;
}
function streetMap(shown) {
  return `<svg class="street" viewBox="0 0 240 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <rect width="240" height="80" fill="#e9eff4"/><path d="M180 20h47v32h-47zM23 43h37v26H23zM84 0h29v23H84z" fill="#cee8d9"/>
 <path d="m-10 74 92-19 17-7 59 6 92-36" stroke="#c2e3fb" fill="none" stroke-width="11"/>
 <path d="M10-9 27 90M67-9l23 99m34-99-7 95m39-93 4 96m50-98 6 96M-9 25l137 2 112-17M-9 48l114-10 148 4M-9 63l155-4 110 7" fill="none" stroke="white" stroke-width="4"/>
 ${shown ? '<path d="M44 51 78 48 74 27h49l35-4v20l34-1" stroke="#236edf" stroke-linejoin="round" stroke-width="4" fill="none"/><circle cx="44" cy="51" r="6" fill="#226de3" stroke="white" stroke-width="2"/><circle cx="192" cy="42" r="6" fill="#088668" stroke="white" stroke-width="2"/>' : '<circle cx="120" cy="40" r="21" fill="white"/><path d="M128 40a8 8 0 1 1-2-5l2 2v-7m0 7h-7" fill="none" stroke="#506785" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'}</svg>`;
}
