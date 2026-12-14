"use strict";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  sheet = $("#sheet");
const esc = (t) =>
  String(t ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const ico = (name, size = 16) => `<i data-lucide="${name}" width="${size}" height="${size}"></i>`;
const icons = () => lucide.createIcons();
const btn = (action, label, icon = "", cls = "", props = "") =>
  `<button type="button" data-a="${action}" class="${cls}" ${props}>${icon ? ico(icon) : ""}${label}</button>`;
const opts = (items, val) =>
  items
    .map(
      ([id, t]) => `<option value="${esc(id)}" ${String(id) === String(val) ? "selected" : ""}>${esc(t)}</option>`,
    )
    .join("");
const versions = ["6.4.0", "6.3.2", "6.3.1", "6.3.0"];
const services = bundle.sample.services;
const service = (id) => services.find((s) => s.id === id)?.name || "待关联服务";
const stages = ["需求评审", "SE 方案", "开发中", "测试验收", "已交付"];
const nextActions = ["确认产品范围", "评审端云方案", "核对提测内容", "测试确认通过", "查看交付记录"];
const phaseText = ["等待产品评审", "等待 SE 确认", "端云联调", "回归验证", "测试已确认"];
const owners = ["林芮", "高远", "李沐", "顾川", "沈越", "宋宁"];
const source = "WiseDevOps";
const topics = [
  "弱网下隐藏过期通勤路况|合并同一路线的重复请求|调整早高峰卡片展示时段|八宫格曝光事件去重|按场景调整服务卡片排序|快捷支付限额展示|支付失败原因上报|恢复最近使用的卡片",
  "延迟刷新时保留上次出发地|支持公交换乘提醒|跨时区更新到家时间|地铁行程卡片深色模式|雨天提前出发提醒|骑行时间估算|跨城通勤路线收藏|无定位权限时手动选择城市",
  "折叠屏展开后恢复卡片顺序|天气预警卡片优先展示|桌面字号与负一屏同步|锁屏时隐藏敏感通知|卡片骨架屏加载优化|通知红点已读同步|出行提醒支持稍后处理|下拉刷新失败重试",
  "高峰期按区域分批下发|重复曝光按访问周期统计|卡片超时自动降级|离线事件补发去重|灰度配置按机型生效|多端上报时间校正|卡片素材增量更新|服务下架后的入口清理",
  "卡包余额延迟刷新提示|限额校验超时回退|车钥匙卡面排序|支付结果防重复通知|会员卡到期消息提醒|新设备登录额度复核|乘车码离线状态|退款进度同步",
  "支付完成后展示可用权益|交易地异常提醒|支付渠道维护提示|大额支付二次确认|快捷支付解绑状态更新|卡券领取频次校验|付款码亮度自动恢复|风险拦截文案优化",
].flatMap((s) => s.split("|"));
const blockers = {
  1: "等待云侧返回去重标识",
  5: "额度查询接口超时",
  14: "跨城路线缺少测试数据",
  23: "弱网回归未通过",
  26: "降级策略待 SE 确认",
  39: "缺少退款回执",
};
const decisions = {
  0: "确认弱网缓存时限",
  2: "评审跨时区方案",
  3: "复核曝光事件计数",
  12: "确认雨天触发条件",
  18: "验收大字号适配",
  27: "核对补发策略",
};
function seed() {
  return topics.map((title, i) => {
    const linked = bundle.sample.items[i],
      stage =
        [0, 2, 1, 3, 4, 2, 0, 1][i] ??
        { 12: 0, 18: 3, 27: 1, 14: 3, 23: 3, 26: 1, 39: 2 }[i] ??
        (i * 3 + Math.floor(i / 8)) % 5;
    const s = linked
      ? linked.serviceIds
      : [services[[0, 0, 1, i % 2 ? 3 : 2, i % 2 ? 5 : 4, i % 2 ? 5 : 6][Math.floor(i / 8)]].id];
    return {
      id: linked?.id || "SR-DEMO-" + (400 + i),
      title,
      services: s,
      stage,
      version: versions[i % 4],
      source: i % 10 === 9 ? "本地新建" : source,
      goal:
        linked?.goal ||
        (!i ? "在通勤卡片断网时明确提示时效，避免误用旧估时。" : title + "，保证异常分支有清晰的状态反馈。"),
      check:
        linked?.check ||
        (!i
          ? "比较离线 3 分钟与 5 分钟的体验，过期后收起估时。"
          : "覆盖正常、异常、重入，核对端云状态和事件上报。"),
      owner: decisions[i] ? "我" : owners[(i * 5 + 2) % 6],
      todo: decisions[i] || "",
      block: blockers[i] || "",
      history: [],
      artifacts: linked?.artifacts || [],
    };
  });
}
const incoming = [
  "锁屏后恢复出行卡片内容",
  "省电模式延迟更新路况",
  "权益到账提醒合并",
  "支付异常码统一展示",
  "卡片置顶规则优化",
  "上报事件增加来源字段",
  "夜间切换乘车码主题",
  "卡包刷新失败提示",
].map((title, i) => ({
  id: (i % 3 ? "SR" : "AR") + "-DEMO-" + (620 + i),
  title,
  version: versions[i % 3],
  stage: i % 3,
  services: [["cards"], ["commute"], ["wallet"], ["pay"], ["feed", "cards"], ["analytics"], ["cards"], ["wallet"]][
    i
  ],
  owner: owners[i % 6],
  source,
  goal: title + "，同步端侧展示与服务策略。",
  check: "核对首屏、重试和异常恢复，确认接口返回与客户端一致。",
  artifacts: [],
  block: "",
  todo: "",
  history: [],
  age: 0,
}));
const storageKey = "paymentgo.focus.review.1";
let state;
try {
  state = JSON.parse(localStorage.getItem(storageKey));
} catch {}
if (!state?.rows) state = { rows: seed(), next: 1, model: "DeepSeek V4", draft: {} };
let route = "board",
  version = "",
  svc = "",
  filter = "",
  q = "",
  selected = null,
  messageTimer,
  chat;
let scrollState = null;
function captureScroll() {
  const lanes = $(".lanes");
  if (lanes)
    scrollState = {
      scope: [version, svc, filter, q].join("|"),
      left: lanes.scrollLeft,
      top: [...lanes.querySelectorAll(".stack")].map((el) => el.scrollTop),
    };
}
function restoreScroll() {
  const lanes = $(".lanes");
  if (!lanes || scrollState?.scope !== [version, svc, filter, q].join("|")) return;
  lanes.scrollLeft = scrollState.left;
  lanes.querySelectorAll(".stack").forEach((el, i) => (el.scrollTop = scrollState.top[i]));
}
const get = (id) => state.rows.find((x) => x.id === id);
const pages = { board: "交付概览", mine: "我的待办", bots: "Bot 平台", models: "Agent2 API", more: "更多工具" };
const say = (t) => {
  const box = $("#toast");
  box.textContent = t;
  box.classList.add("on");
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => box.classList.remove("on"), 2600);
};
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    say("当前浏览器仅在此页面保留更改");
  }
}
function count(rows) {
  return rows.filter((r) => r.todo).length;
}
function rail() {
  const link = (id, sym) =>
    btn(
      "route:" + id,
      pages[id] + (id === "mine" ? `<small>${count(state.rows)}</small>` : ""),
      sym,
      route === id ? "active" : "",
    );
  return `<aside><div class="brand"><svg width="28" height="28" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#174bb9"/><path d="M7 25V7h11a7 7 0 0 1 0 14h-3v-5h3a2 2 0 1 0 0-4h-6v13Z" fill="white"/><path d="M15 23h8l-3 3h-5z" fill="#8ddcdf"/></svg>PaymentGo</div>
 <nav>${link("board", "panels-top-left")}${link("mine", "inbox")}
 <h4>交付版本</h4>${["", ...versions].map((v) => btn("version:" + v, (v ? "V" + v : "全部版本") + `<small>${state.rows.filter((r) => !v || r.version === v).length}</small>`, v ? "milestone" : "layers", version === v && ["board", "mine"].includes(route) ? "chosen" : "")).join("")}
 <h4>运行与工具</h4>${link("bots", "bot")}${link("models", "activity")}${link("more", "grid-2x2")}</nav>
 <div class="foot">${ico("flask-conical")} 离线演练</div></aside>`;
}
function render() {
  const board = ["board", "mine"].includes(route);
  app.innerHTML =
    rail() +
    `<div id="surface"><header>${btn("menu", "", "menu", "toggle", 'aria-label="打开菜单"')}<b>终端云服务</b>${ico("chevron-right", 14)}
 ${
   board
     ? `<select id="service" aria-label="选择服务">${opts([["", "全部服务"], ...services.map((s) => [s.id, s.name])], svc)}</select>
 <select id="ticket" aria-label="跳转需求">${opts([["", "选择需求"], ...base().map((r) => [r.id, r.id + " · " + r.title])], "")}</select>`
     : pages[route]
 }
 <div class="grow"></div>${board ? btn("import", "从 " + source + " 导入", "download", "blue") + btn("new", "新建需求", "plus", "outline") : ""}</header>
 <main id="page"></main></div>${btn("menu", "", "", "mask", 'aria-label="收起菜单"')}`;
  if (board) {
    $("#page").innerHTML =
      `<div class="heading"><h1>${version ? "V" + version + " · " : ""}${pages[route]}</h1><div id="filters"></div>
 <label class="search">${ico("search")}<input type="search" id="search" placeholder="搜索需求或单号" value="${esc(q)}"></label></div><div id="results"></div>`;
    results();
  } else if (route === "models") models();
  else if (route === "bots") showFrame("bot");
  else more();
  icons();
}
function base() {
  return state.rows.filter(
    (r) =>
      (!version || r.version === version) && (!svc || r.services.includes(svc)) && (route !== "mine" || r.todo),
  );
}
const priority = (r) => (r.todo ? 0 : r.block ? 1 : 2);
function results() {
  const rows = base()
    .filter((r) =>
      [r.id, r.title, r.owner, ...r.services.map(service)]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => priority(a) - priority(b));
  const blocked = rows.filter((r) => r.block).length;
  $("#filters").innerHTML =
    route === "mine"
      ? `<small>${rows.length} 项</small>`
      : [
          ["", "全部", rows.length],
          ["todo", "需我处理", count(rows)],
          ["block", "受阻", blocked],
        ]
          .map(([id, t, n]) => btn("filter:" + id, t + " " + n, "", filter === id ? "pick" : ""))
          .join("");
  const shown = rows.filter((r) => !filter || r[filter]);
  const content = $("#results");
  if (!shown.length)
    content.innerHTML = `<div class="empty">${route === "mine" && !count(state.rows) ? "待办已处理完" : "当前范围没有匹配的需求"}${btn("reset", "查看全部需求", "arrow-left", "outline")}</div>`;
  else if (route === "mine")
    content.innerHTML = `<section class="list">${shown.map((r) => btn("open:" + r.id, `<span class="key">${r.id}</span><span><strong>${esc(r.title)}</strong><small>${esc(r.todo)} · ${service(r.services[0])}</small></span><span>${stages[r.stage]}</span><span>V${r.version}</span>${ico("chevron-right")}`, "", "task")).join("")}</section>`;
  else
    content.innerHTML = `<div class="lanes">${stages
      .map((name, i) => {
        const subset = shown.filter((r) => r.stage === i);
        return `<section class="lane l${i}" data-stage="${i}"><h3><i></i>${name}<small>${subset.length}</small></h3><div class="stack">${subset.map(card).join("") || '<p class="blank">暂无需求</p>'}</div></section>`;
      })
      .join("")}</div>`;
  restoreScroll();
  icons();
}
function card(r) {
  return btn(
    "open:" + r.id,
    `<span class="meta">${r.id}<small>V${r.version}</small></span><strong>${esc(r.title)}</strong>
 ${r.todo || r.block ? `<span class="reason ${r.block ? "bad" : ""}">${ico(r.block ? "circle-alert" : "circle-dot", 14)}${esc(r.block || r.todo)}</span>` : ""}
 <span class="bottom"><span>${service(r.services[0])}${r.services.length > 1 ? " +" + (r.services.length - 1) : ""}</span><span>${esc(r.owner)}</span></span>`,
    "",
    "card",
    'draggable="true" data-id="' + r.id + '"',
  );
}
function showFrame(key) {
  let frame = document.getElementById("frame-" + key);
  if (!frame) {
    frame = document.createElement("iframe");
    frame.id = "frame-" + key;
    frame.title = key === "bot" ? "本机和服务器 Bot" : "综合工作台";
    frame.onload = () =>
      frame.contentDocument.addEventListener("click", (e) => {
        const op = e.target.closest("[data-act]")?.dataset.act;
        if (op)
          embedded("offline", null, op === "go:team" ? "team" : op.startsWith("reviewRun:") ? "lab" : "super");
      });
    frame.srcdoc = bundle[key];
    document.body.append(frame);
  }
  frame.hidden = false;
}
function more() {
  $("#page").innerHTML = `<div class="heading"><h1>更多工具</h1></div><div class="tools">${[
    ["legacy", "综合工作台", "sparkles", "SuperAgent、协同决策、端侧大脑与专家树"],
    ["desk", "本地与服务器", "panels-top-left", "多标签门户、服务器 DSH、Issue 和会话"],
    ["detail:memory", "工作记忆", "book-open", "时间线、承诺与隐私设置"],
    ["detail:tools", "工具选择", "route", "网页、鸿蒙设备和本地任务"],
    ["detail:tracking", "端侧核验", "smartphone", "逐实例打点与序列对比"],
    ["detail:qa", "云龙 APITest", "list-checks", "用例回读、执行结果与验收"],
  ]
    .map(([id, t, s, d]) =>
      btn(id, `<span><strong>${t}</strong><small>${d}</small></span>${ico("arrow-up-right")}`, s, "outline"),
    )
    .join("")}</div>`;
}

function panel(title, html, cls = "") {
  $("#toast").classList.remove("on");
  captureScroll();
  if (chat) {
    chat.dispose();
    chat = null;
  }
  sheet.className = cls;
  sheet.innerHTML = `<div class="cap"><strong>${esc(title)}</strong><div class="grow"></div>${btn("close", "", "x", "icon", 'aria-label="关闭"')}</div><div class="body">${html}</div>`;
  if (!sheet.open) sheet.showModal();
  if (cls === "mid") sheet.querySelector("input:not([type=checkbox]),textarea")?.focus();
  icons();
}
function close() {
  if (chat) {
    chat.dispose();
    chat = null;
  }
  sheet.close();
  sheet.replaceChildren();
}
sheet.oncancel = (e) => {
  e.preventDefault();
  close();
};
sheet.onclick = (e) => {
  if (e.target === sheet) {
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  }
};
const log = (r, text) => r.history.unshift({ text, at: new Date().toLocaleString("zh-CN", { hour12: false }) });
function importRows() {
  const rows = [state.rows.find((r) => r.id === "SR-DEMO-217"), ...incoming];
  panel(
    "从 WiseDevOps 导入",
    `<p>使用离线样例选择需求。已有单号会自动跳过。</p><input type="search" id="find" placeholder="输入 SR / AR 单号或标题" aria-label="查找可导入需求">
 <label class="entry"><input type="checkbox" id="all">选择可见的新需求</label>
 <div class="imports">${rows.map((r) => `<label class="entry"><input type="checkbox" name="import" value="${r.id}" ${get(r.id) ? "disabled" : ""}><span><b>${esc(r.title)}</b><small>${r.id} · V${r.version} · ${service(r.services[0])}</small></span><small>${get(r.id) ? "已在看板" : stages[r.stage]}</small></label>`).join("")}</div><p id="no-match" hidden>没有匹配的需求。</p><div class="end">${btn("close", "取消", "", "outline")}${btn("confirmImport", "导入 0 条", "", "blue", "disabled")}</div>`,
    "mid",
  );
  const checks = [...sheet.querySelectorAll("input[name=import]")];
  function update() {
    const count = checks.filter((c) => c.checked).length;
    const submit = sheet.querySelector("[data-a=confirmImport]");
    submit.disabled = !count;
    submit.textContent = "导入 " + count + " 条";
    const possible = checks.filter((c) => !c.disabled && !c.parentElement.hidden);
    $("#all").checked = possible.length > 0 && possible.every((c) => c.checked);
    $("#all").disabled = !possible.length;
    $("#no-match").hidden = checks.some((c) => !c.parentElement.hidden);
  }
  $("#find").oninput = (e) => {
    for (const c of checks) {
      c.parentElement.hidden = !c.parentElement.textContent
        .toLowerCase()
        .includes(e.target.value.toLowerCase().trim());
    }
    update();
  };
  $("#all").onchange = (e) => {
    for (const c of checks) if (!c.disabled && !c.parentElement.hidden) c.checked = e.target.checked;
    update();
  };
  for (const c of checks) c.onchange = update;
  update();
}
function create(kind = "prd") {
  const d = state.draft;
  panel(
    "新建需求",
    `<div class="pair">${[
      ["prd", "产品需求助手", "file-text", "从用户目标整理 PRD"],
      ["proto", "原型助手", "panels-top-left", "先试交互，再补验收条件"],
    ]
      .map(([key, name, sym, hint]) =>
        btn(
          "create:" + key,
          `<span><b>${name}</b><small>${hint}</small></span>`,
          sym,
          key === kind ? "select" : "outline",
        ),
      )
      .join("")}</div>
 <form id="editor"><label>需求标题<input required name="title" maxlength="80" placeholder="例如，负一屏显示下一班地铁" value="${esc(d.title)}"></label>
 <div class="pair"><label>服务<select name="svc">${opts(
   services.map((s) => [s.id, s.name]),
   d.svc || svc,
 )}</select></label><label>版本<select name="version">${opts(
   versions.map((v) => [v, "V" + v]),
   d.version || version,
 )}</select></label></div>
 <label>用户场景与目标<textarea name="goal" required placeholder="谁在什么场景下，需要完成什么？">${esc(d.goal)}</textarea></label>
 <label>验收条件<textarea name="check" placeholder="填写边界条件或用助手整理">${esc(d.check)}</textarea></label>
 <small>助手使用本地模板 · 草稿仅保存在这台设备</small>
 <div class="end">${btn("outline", "整理验收条件", "sparkles", "outline")}<button class="blue" type="submit">${kind === "proto" ? "创建并打开原型对话" : "创建并查看 PRD"}</button></div></form>`,
    "mid",
  );
  const form = $("#editor");
  const draft = () => {
    state.draft = Object.fromEntries(new FormData(form));
    save();
  };
  form.oninput = draft;
  form.onsubmit = (e) => {
    e.preventDefault();
    draft();
    const d = state.draft;
    if (!d.title.trim() || !d.goal.trim()) return sayInPanel("请填写标题和用户目标");
    const row = {
      id: "PG-" + String(state.next++).padStart(3, "0"),
      title: d.title.trim(),
      goal: d.goal.trim(),
      check: d.check.trim() || "待补充验收条件",
      services: [d.svc],
      version: d.version,
      stage: 0,
      owner: "我",
      source: "本地新建",
      todo: "确认需求范围",
      block: "",
      artifacts: [],
      history: [],
    };
    log(row, "通过" + (kind === "proto" ? "原型助手" : "产品需求助手") + "创建");
    state.rows.unshift(row);
    state.draft = {};
    save();
    reset();
    detail(row.id, kind);
  };
}
function sayInPanel(t) {
  let n = $("#warning");
  if (!n) {
    n = document.createElement("p");
    n.id = "warning";
    n.setAttribute("role", "status");
    $(".body").prepend(n);
  }
  n.textContent = t;
  $(".body").scrollTop = 0;
}
const tabs = [
  ["prd", "产品需求"],
  ["proto", "原型对话"],
  ["docs", "交付物"],
  ["history", "变更记录"],
];
function detail(id, view = "prd") {
  selected = get(id);
  const r = selected;
  const current = `<div class="facts">${esc(r.source)} · V${r.version} · ${esc(r.owner)}</div><h2>${esc(r.title)}</h2>
 <div class="steps">${stages.map((t, i) => `<span class="${i === r.stage ? "current" : i < r.stage ? "done" : ""}">${i < r.stage ? "✓ " : ""}${t}</span>`).join("")}</div>
 <div class="callout ${r.block ? "danger" : ""}"><span><b>${esc(r.block || r.todo || phaseText[r.stage])}</b><small>${r.services.map(service).join("、") || "待关联服务"}</small></span>
 ${r.stage < 4 ? btn("move", r.block ? "记录解阻" : nextActions[r.stage], "arrow-right", "blue") : btn("tab:history", "交付记录", "history", "outline")}</div>`;
  let content = "";
  if (view === "prd")
    content = `<div class="line"><h3>用户目标</h3>${btn("edit", "编辑草稿", "pencil")}</div><p class="pre">${esc(r.goal)}</p><h3>验收条件</h3><p class="pre">${esc(r.check)}</p>
 <div class="line">${btn("tab:proto", "打开原型助手", "panels-top-left", "outline")}${btn("brief", "导出 PRD", "download", "outline")}${btn("tab:docs", "查看交付物", "files", "outline")}</div>`;
  if (view === "docs") {
    const linked = bundle.sample.items.some((x) => x.id === id);
    content = `<p>材料与阶段分别记录，未提供的证据保持待核对。</p>${r.savedAt ? btn("tab:proto", "已保存原型 · " + esc(r.savedAt), "panels-top-left", "doc") : ""}${[
      ["prd", "PRD 需求", "proposal"],
      ["se", "SE 方案", "design"],
      ["stories", "端云 Story", "ark java"],
      ["cases", "用例设计", "cases"],
      ["tracking", "端侧核验", "appTest"],
      ["qa", "云龙 APITest 与验收", "apiTest report"],
    ]
      .map(([k, t, keys]) => {
        const evidence = r.artifacts.filter((a) => keys.split(" ").includes(a.kind)).map((a) => a.ref);
        return btn(
          linked ? "legacyDoc:" + k : k === "prd" ? "tab:prd" : "material:" + k,
          `<span><b>${t}</b><small>${esc(r.notes?.[k]?.slice(0, 68) || evidence.join(" · ") || (k === "prd" ? r.title : id === "SR-DEMO-217" ? "打开通勤专项演练" : linked ? "暂无关联材料" : "添加材料说明"))}</small></span>${linked ? ico("arrow-up-right") : ""}`,
          "file-text",
          "doc",
          "",
        );
      })
      .join("")}`;
  }
  if (view === "history")
    content =
      r.history.map((x) => `<article><b>${esc(x.text)}</b><small>${esc(x.at)}</small></article>`).join("") +
      `<article>来源 · ${r.source}<small>${r.id}</small></article>`;
  panel(
    id,
    `${current}<div class="tabs">${tabs.map(([k, t]) => btn("tab:" + k, t, "", k === view ? "under" : "")).join("")}</div>${view === "proto" ? '<div class="line saved"><small id="attached"></small><button data-a="attach" class="outline">保存原型到需求</button></div><div id="chat"></div>' : content}
 <div class="end">${btn("mark", r.todo ? "移出我的待办" : "加入我的待办", "inbox", "outline")}${!r.block && r.stage < 4 ? btn("block", "标记受阻", "flag", "outline") : ""}${btn("move", "调整阶段", "milestone", "outline")}</div>`,
    view === "proto" ? "wide" : "drawer",
  );
  if (view === "proto") {
    $("#attached").textContent =
      "演练模型 · " + state.model + (r.savedAt ? "　已存档 " + r.savedAt : "　尚未存档");
    const intro = previewFor(r);
    chat = PaymentGoPrototype.mount($("#chat"), {
      scope: "focus-" + id,
      variant: id === "SR-DEMO-217" && !r.snapshot ? "commute" : "requirement",
      title: "原型助手",
      minutes: 5,
      proposed: 3,
      requirementPreview: {
        title: r.title,
        prompt: "为 " + r.id + " 设计交互原型",
        intro: "本地需求卡片，可编辑或导入 DSH 回复。",
        html: r.snapshot || intro,
      },
    });
  }
}
function edit() {
  const r = selected;
  panel(
    "编辑产品需求 · " + r.id,
    `<form id="editor"><label>标题<input required name="title" maxlength="80" value="${esc(r.title)}"></label><label>用户目标<textarea required name="goal">${esc(r.goal)}</textarea></label><label>验收条件<textarea required name="check">${esc(r.check)}</textarea></label>
 <small>仅更新本地草稿，不回写 WiseDevOps。</small><div class="end">${btn("tab:prd", "取消", "", "outline")}<button class="blue">保存草稿</button></div></form>`,
    "mid",
  );
  $("#editor").onsubmit = (e) => {
    e.preventDefault();
    const changes = Object.fromEntries(new FormData(e.target));
    if (Object.values(changes).some((v) => !v.trim())) return sayInPanel("不能只填空白");
    Object.assign(r, changes);
    log(r, "更新本地 PRD 草稿");
    save();
    render();
    detail(r.id);
  };
}
function move(r, target) {
  selected = r;
  const blocked = !!r.block;
  panel(
    blocked ? "记录解阻" : "调整阶段",
    `<h2>${esc(r.title)}</h2>
 <form id="moveForm">${
   blocked
     ? `<p>${esc(r.block)}</p>`
     : `<label>目标阶段<select name="stage">${opts(
         stages.map((s, i) => [i, s]),
         target ?? Math.min(r.stage + 1, 4),
       )}</select></label>`
 }
 <label>${blocked ? "解决方式" : "交接说明"}<textarea name="note" ${blocked ? "required" : ""}></textarea></label>
 <label class="confirm" id="confirm" hidden><input type="checkbox" name="confirmed">测试已核对端云证据并确认通过</label>
 <div class="end">${btn("tab:prd", "返回", "", "outline")}<button class="blue">${blocked ? "解除阻塞" : "确认调整"}</button></div></form>`,
    "mid",
  );
  const f = $("#moveForm");
  function check() {
    if (!blocked) $("#confirm").hidden = Number(f.elements.stage.value) !== 4;
  }
  check();
  f.onchange = check;
  f.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(f),
      note = data.get("note").trim(),
      dst = blocked ? r.stage : Number(data.get("stage"));
    if (blocked && !note) return sayInPanel("请记录解决方式。");
    if (!blocked && dst === 4 && (r.stage !== 3 || !data.has("confirmed")))
      return sayInPanel("只有测试验收阶段的需求可由测试确认交付。");
    if (!blocked && dst === r.stage) return sayInPanel("请选择不同的阶段。");
    log(r, (blocked ? "解除阻塞" : stages[r.stage] + " → " + stages[dst]) + (note ? " · " + note : ""));
    r.block = "";
    r.todo = "";
    r.stage = dst;
    save();
    close();
    render();
    say(r.id + " · " + stages[dst]);
  };
}
function reset() {
  scrollState = null;
  route = "board";
  svc = version = q = filter = "";
  render();
}

const modelData = [
  ["DeepSeek V4", "通用推理", 14386, 99.8, 820, 28.4, "可用"],
  ["CodeAgent", "代码与测试", 8524, 99.5, 1120, 20.6, "可用"],
  ["Qwen Coder", "代码补全", 3921, 98.9, 640, 6.1, "可用"],
  ["GLM", "文档分析", 2658, 96.2, 2800, 4.2, "延迟偏高"],
  ["Vision", "图像理解", 128, 71.1, 4200, 0.6, "不可用"],
];
let range = 1;
function models() {
  const rows = modelData.map(([name, type, n, ok, ms, tok, status], i) => [
    name,
    type,
    Math.round(n * range * (range === 1 ? 1 : 0.91 + i * 0.03)),
    range === 1 ? ok : Math.min(100, ok + 0.1 * i),
    Math.round(ms * (range === 1 ? 1 : 0.92)),
    tok * range * (range === 1 ? 1 : 0.88),
    status,
  ]);
  const total = rows.reduce((a, r) => a + r[2], 0);
  $("#page").innerHTML =
    `<div class="heading"><h1>Agent2 API</h1><div id="filters">${[1, 7, 30].map((d) => btn("range:" + d, d === 1 ? "近 24 小时" : "近 " + d + " 天", "", range === d ? "pick" : "")).join("")}</div></div>
 <div class="summary">${[
   ["当前默认", esc(state.model)],
   ["可用模型", "4 / 5"],
   ["请求总量", total.toLocaleString()],
   ["成功率", (rows.reduce((t, r) => t + r[2] * r[3], 0) / total).toFixed(2) + "%"],
   ["Token 用量", rows.reduce((t, r) => t + r[5], 0).toFixed(1) + " M"],
 ]
   .map(([k, v]) => `<span>${k}<strong>${v}</strong></span>`)
   .join("")}</div>
 <div class="scroll"><table><thead><tr>${["模型", "状态", "请求量", "成功率", "P95 延迟", "Token 用量", "默认模型"].map((x) => "<th>" + x + "</th>").join("")}</tr></thead>
 <tbody>${rows.map(([name, type, n, ok, ms, tok, status], i) => `<tr><td><b>${name}</b><small>${type}</small></td><td class="${i < 3 ? "ok" : "bad"}">● ${status}</td><td>${n.toLocaleString()}<div class="meter" style="width:${(n / rows[0][2]) * 100}%"></div></td><td>${ok.toFixed(1)}%</td><td>${ms} ms</td><td>${tok.toFixed(1)} M</td><td>${state.model === name ? "✓ 已默认" : btn("model:" + i, "设为默认", "", "outline", i === 4 ? "disabled" : "")}</td></tr>`).join("")}</tbody></table></div>
 <p>模拟数据 · 默认设置仅供本工作台演练，不改变运行中的任务或实际网关配置。</p>`;
  icons();
}
function embedded(key, doc, target) {
  panel(
    key === "offline" ? "综合工作台 · 独立演练" : "专项演练 · 与看板记录分开保存",
    '<iframe title="专项演练" id="full"></iframe>',
    "full",
  );
  const frame = $("#full");
  frame.onload = () => {
    if (key === "offline" && target) {
      const root = frame.contentDocument;
      const open = () => {
        const link = root.querySelector('[data-page="' + target + '"]');
        if (link) {
          watch.disconnect();
          link.click();
        }
      };
      const watch = new MutationObserver(open);
      watch.observe(root.body, { childList: true, subtree: true });
      open();
      return;
    }
    if (key !== "detail" || !frame.contentDocument.querySelector("#scope-requirement")) return;
    const tap = (op) => frame.contentDocument.querySelector('[data-do="' + op + '"]')?.click();
    if (doc) {
      tap("scope:requirement");
      tap("choose:" + doc.id);
    }
    tap("page:" + keyPage);
  };
  frame.srcdoc = bundle[key];
}
let keyPage = "";
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const [a, arg] = b.dataset.a.split(":");
  switch (a) {
    case "menu":
      app.classList.toggle("nav-open");
      break;
    case "route":
    case "version":
      captureScroll();
      app.classList.remove("nav-open");
      document.querySelectorAll("body>iframe").forEach((f) => (f.hidden = true));
      if (a === "version") {
        version = arg;
        route = "board";
        svc = "";
      } else route = arg;
      q = filter = "";
      render();
      if (route === "bots" && $("#frame-bot").contentWindow.paymentDesk?.current() !== "bots")
        $("#frame-bot").contentWindow.paymentDesk?.act("bots");
      break;
    case "filter":
      captureScroll();
      filter = arg;
      results();
      break;
    case "open":
      detail(arg);
      break;
    case "new":
      create();
      break;
    case "create":
      create(arg);
      break;
    case "outline": {
      const f = $("#editor"),
        t = f.elements.title.value.trim();
      if (!t) return sayInPanel("请先写需求标题。");
      const c = f.elements.check;
      const suggested = draftCriteria(t, f.elements.goal.value, f.elements.svc.value);
      if (!c.value.includes(suggested)) c.value = (c.value.trim() ? c.value.trim() + "\n" : "") + suggested;
      c.dispatchEvent(new Event("input", { bubbles: true }));
      c.focus();
      break;
    }
    case "import":
      importRows();
      break;
    case "confirmImport": {
      const ids = [...sheet.querySelectorAll("input[name=import]:checked")].map((c) => c.value);
      const added = incoming.filter((r) => ids.includes(r.id) && !get(r.id)).map((r) => structuredClone(r));
      added.forEach((r) => log(r, "从 WiseDevOps 导入样例"));
      state.rows.unshift(...added);
      save();
      close();
      reset();
      say("已导入 " + added.length + " 条需求");
      break;
    }
    case "material":
      editMaterial(arg);
      break;
    case "tab":
      detail(selected.id, arg);
      break;
    case "brief":
      exportBrief(selected);
      break;
    case "edit":
      edit();
      break;
    case "attach": {
      const editor = sheet.querySelector(".pgp-editor");
      if (!editor?.value.trim()) return sayInPanel("请先生成或导入原型。");
      if (new TextEncoder().encode(editor.value).length > 200000)
        return sayInPanel("请将原型精简至 200 KB 以内。");
      const before = selected.snapshot,
        stamp = selected.savedAt;
      if (!/<[a-z][\s\S]*>/i.test(editor.value)) return sayInPanel("未找到可预览的 HTML");
      selected.snapshot = editor.value;
      selected.savedAt = new Date().toLocaleString("zh-CN", { hour12: false });
      log(selected, "保存原型快照");
      try {
        localStorage.setItem(storageKey, JSON.stringify(state));
        $("#attached").textContent = "已保存到 " + selected.id + " · " + selected.savedAt;
      } catch {
        selected.snapshot = before;
        selected.savedAt = stamp;
        selected.history.shift();
        sayInPanel("本地存储不足，请使用原型工具栏下载 HTML。");
      }
      break;
    }

    case "mark":
      selected.todo = selected.todo ? "" : "跟进" + stages[selected.stage];
      log(selected, selected.todo ? "加入我的待办" : "移出我的待办");
      save();
      close();
      render();
      break;
    case "block":
      panel(
        "标记受阻",
        '<form id="blockForm"><label>阻塞原因<input name="reason" maxlength="80" required></label><div class="end">' +
          btn("tab:prd", "取消", "", "outline") +
          '<button class="blue">记录阻塞</button></div></form>',
        "mid",
      );
      $("#blockForm").onsubmit = (e) => {
        e.preventDefault();
        const reason = e.target.elements.reason.value.trim();
        if (!reason) return;
        selected.block = reason;
        log(selected, "受阻 · " + reason);
        save();
        close();
        render();
      };
      break;
    case "move":
      move(selected);
      break;
    case "close":
      close();
      break;
    case "reset":
      reset();
      break;
    case "range":
      range = Number(arg);
      models();
      break;
    case "model":
      if (modelData[arg] && modelData[arg][6] !== "不可用") {
        state.model = modelData[arg][0];
        save();
        models();
        say("演练默认模型已切换为 " + state.model);
      }
      break;
    case "legacy":
      embedded("offline");
      break;
    case "desk":
      route = "bots";
      render();
      {
        const f = $("#frame-bot");
        if (f.contentWindow.paymentDesk) f.contentWindow.paymentDesk.act("pcview");
        else f.addEventListener("load", () => f.contentWindow.paymentDesk?.act("pcview"), { once: true });
      }
      break;
    case "detail":
    case "legacyDoc":
      keyPage = arg;
      embedded("detail", a === "legacyDoc" ? selected : null);
      break;
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "service") {
    svc = e.target.value;
    q = filter = "";
    render();
  }
  if (e.target.id === "ticket" && e.target.value) {
    detail(e.target.value);
    e.target.value = "";
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    captureScroll();
    q = e.target.value;
    results();
  }
});
document.addEventListener("dragstart", (e) => {
  const r = e.target.closest(".card");
  if (r) e.dataTransfer.setData("text/plain", r.dataset.id);
});
document.addEventListener("dragover", (e) => {
  if (e.target.closest(".lane")) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  const lane = e.target.closest(".lane");
  if (lane) {
    e.preventDefault();
    const r = get(e.dataTransfer.getData("text/plain"));
    if (r && r.stage !== Number(lane.dataset.stage)) move(r, Number(lane.dataset.stage));
  }
});
render();

const materials = {
  se: ["SE 方案", "补充端云职责、接口字段和异常处理"],
  stories: ["端云 Story", "分别记录 ArkTS 与 Java 任务、仓内路径或提交号"],
  cases: ["用例设计", "补充目标、风险、范围、测试点与用例编号"],
  tracking: ["端侧核验", "记录端包、真机任务报告和打点核验结论"],
  qa: ["云龙 APITest 与验收", "分别记录推送回读、目标断言和执行报告"],
};
function editMaterial(key) {
  const r = selected,
    [title, guide] = materials[key];
  panel(
    r.id + " · " + title,
    `<h2>${esc(r.title)}</h2><p>${guide}。仅保留本地笔记，不作为已通过的凭证。</p>
 <form id="material"><label>关联材料或说明<textarea name="body" maxlength="5000" style="min-height:180px" placeholder="填写演练内容">${esc(r.notes?.[key])}</textarea></label>
 <div class="end">${btn("tab:docs", "取消", "", "outline")}<button class="blue">保存到需求</button></div></form>`,
    "mid",
  );
  $("#material").onsubmit = (e) => {
    e.preventDefault();
    r.notes ??= {};
    r.notes[key] = e.target.elements.body.value.trim();
    log(r, "更新" + title + "笔记");
    save();
    detail(r.id, "docs");
  };
}
