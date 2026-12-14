/** Two views over one catalogue. Only a local file may load the offline fixture. */
const flowOffline = location.protocol === "file:";
const flowPortals = {
  wisedevops: ["WiseDevOps", "GitBranch"],
  dbox: ["DBOX 文档", "Files"],
  code: ["代码仓", "CodeXml"],
  logs: ["日志平台", "History"],
  apitest: ["云龙 APITest", "FlaskConical"],
};
const flowErrors = {
  unconfigured: ["尚未接入 WiseDevOps", "请在 Windows 宿主中配置只读数据源，然后刷新。"],
  unauthenticated: ["未登录 WiseDevOps", "请在独立门户标签完成企业登录，返回后刷新。"],
  stale: ["WiseDevOps 未登录", "上次登录已过期，请在门户标签重新登录，然后返回工作台刷新。"],
  blocked: ["当前身份无权读取", "请在门户核对组织和访问范围。"],
  expired: ["数据已过期", "已隐藏上次读取的内容，请刷新获取新快照。"],
  unavailable: ["数据暂不可用", "请检查本机服务与企业网络，然后重试。"],
  invalid: ["无法核实数据来源或内容", "请核对读取时间、数据范围与服务关联。"],
};
let flowBoard = null,
  flowCatalog = new Map(),
  flowTimer,
  flowVersion = 0;
let flowView = "services",
  flowArea = "",
  flowService = "",
  flowScope = "",
  flowQuery = "",
  flowFilter = "";
const flowDate = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const flowWhen = (s) =>
  `<time datetime="${safe(s)}" title="${safe(s)}">${flowDate.format(new Date(s))}</time>`;
const flowSource = () => (flowOffline ? "演练数据" : "WiseDevOps");
function flowClearFilters() {
  flowScope = flowQuery = flowFilter = "";
}
function leaveDepartment() {
  clearTimeout(flowTimer);
  flowVersion++;
  if (dialogCtx?.flow) closePanel();
  if (!flowOffline) {
    flowBoard = null;
    flowCatalog.clear();
    flowArea = flowService = "";
    flowClearFilters();
  }
}
function flowCheckExpiry() {
  if (flowOffline || flowBoard?.state !== "ok" || Date.parse(flowBoard.expiresAt) > Date.now()) return false;
  leaveDepartment();
  flowBoard = { state: "expired" };
  render();
  return true;
}
async function flowLoad() {
  leaveDepartment();
  const version = flowVersion;
  flowBoard = { state: "loading" };
  render();
  let nextBoard;
  try {
    nextBoard = companyBoard(await wmRequest("wisedevops/board"));
  } catch (error) {
    nextBoard = { state: "unavailable" };
  }
  if (version !== flowVersion || page !== "department") return;
  flowBoard = nextBoard;
  if (flowBoard.state === "ok") {
    flowCatalog = flowIndex(flowBoard);
    flowTimer = setTimeout(flowCheckExpiry, Date.parse(flowBoard.expiresAt) - Date.now() + 1);
    if (flowBoard.scope === "todo" && !flowCatalog.size) flowView = "requirements";
  }
  render();
}
document.addEventListener("visibilitychange", () => {
  if (flowOffline || page !== "department") return;
  if (document.hidden) {
    leaveDepartment();
    flowBoard = { state: "hidden" };
    render();
  } else void flowLoad();
});
function flowPortal(id) {
  if (!Object.hasOwn(flowPortals, id)) return;
  const [name] = flowPortals[id];
  const bridge = !flowOffline && wmNative && window.top === window && window.chrome?.webview;
  if (bridge?.postMessage) {
    bridge.postMessage({ type: "paymentgo.portal.open", version: 1, portalId: id });
    toast("已请求宿主打开 " + name + "，请在门户标签确认。");
    return;
  }
  dialogCtx = { flow: true };
  openPanel(
    name,
    `<p>门户需要 Windows 工作台。使用独立标签登录，返回工作台后再刷新。这里不会收集账号或密码。</p>`,
    btn("知道了", "close", "outline"),
  );
}
function flowRows() {
  return flowBoard.items.filter(
    (item) =>
      (!flowArea || item.serviceIds.some((id) => flowCatalog.get(id).area === flowArea)) &&
      (!flowScope || item.serviceIds.includes(flowScope)),
  );
}
const flowIcon = (service) => icon({ ark: "Smartphone", java: "Server", shared: "Box" }[service.type], 18);
const flowStageLabel = (row) => (row.stage ? flowStages[row.stage][0] : "阶段未核实");
const flowHas = (r, status) => r.artifacts.some((a) => a.status === status);
const flowMatches = (r, query) =>
  [r.id, r.title, ...r.serviceIds.map((k) => flowCatalog.get(k).name)].some((t) =>
    t.toLowerCase().includes(query),
  );
const flowSignal = (item) =>
  item.artifacts.find((a) => a.status === "blocked") ||
  item.artifacts.find((a) => a.status === "review") ||
  item.artifacts.find((a) => a.status === "working");
function flowPill(status, label = flowStates[status]) {
  return `<span class="rf-state rf-${status}">${icon({ ready: "CircleCheck", blocked: "CircleAlert", review: "Clock", working: "CircleDot" }[status] || "CircleDashed", 14)}${label}</span>`;
}
function flowNavigation() {
  const areas = [...new Set([...flowCatalog.values()].map((s) => s.area))];
  const tab = (id, text, glyph) =>
    btn(
      text,
      "flow-view:" + id,
      flowView === id ? "on" : "",
      glyph,
      flowView === id ? 'aria-current="page"' : "",
    );
  return `<button tabindex="-1" data-do="nav" aria-label="收起导航" class="curtain ${mobileNav ? "open" : ""}"></button>
  <aside class="rf-nav ${mobileNav ? "reveal" : ""}">
  <div class="brand">${brand}</div>
  <nav aria-label="终端云服务">
    <label class="rf-select">${icon("FolderOpen")}<select id="rf-area" aria-label="切换业务">
    <option value="">全部业务</option>${areas.map((area) => `<option value="${safe(area)}" ${flowArea === area ? "selected" : ""}>${safe(area)}</option>`).join("")}</select>${icon("ChevronsUpDown", 15)}</label>
    ${tab("services", "服务", "Network")}${tab("requirements", "需求", "ListTree")}
    <span class="label">企业门户</span>
    ${Object.entries(flowPortals)
      .map(([id, [name, glyph]]) =>
        btn(name + icon("ArrowUpRight", 14), "flow-portal:" + id, "rf-portal", glyph),
      )
      .join("")}
  </nav>
  <div class="rf-foot">${btn("工作记忆", "page:memory", "plain", "BookOpen")}
  ${btn("交付流程演练", "page:home", "plain", "Play")}</div></aside>`;
}
function renderDepartment() {
  if (!flowBoard) {
    if (!flowOffline && wmNative && document.visibilityState === "visible") return void flowLoad();
    if (flowOffline) {
      flowBoard = flowSample();
      flowCatalog = flowIndex(flowBoard);
    } else flowBoard = { state: wmNative ? "hidden" : "unconfigured" };
  }
  el("helper-prototype").hidden = true;
  renderTools();
  const services = flowView === "services",
    state = flowBoard.state;
  const quick = (key, title) =>
    btn(title, "flow-view:" + key, "", "", "aria-pressed='" + (key === flowView) + "'");
  const name = services ? "服务目录" : "需求看板";
  el("workspace-nav").innerHTML = flowNavigation();
  el("workspace-header").innerHTML = `${mini("展开导航", "nav", "Menu")}
    <span class="crumb">终端云服务 ${icon("ChevronRight", 14)}</span><b>${safe(flowArea || "全部业务")}</b>
    <div class="spacer"></div>${wmNative ? wmTop() : ""}${flowOffline ? tag("演练数据", "amber", "FlaskConical") : tag("企业只读", "blue", "ShieldCheck")}`;
  document.title = name + " · 终端云服务 · PaymentGo";
  wmPaintBar();
  const ready = state === "ok";
  const source = ready ? `${flowSource()}　${flowWhen(flowBoard.fetchedAt)} 读取 · 北京时间` : "WiseDevOps";
  const scope =
    ready && flowBoard.scope === "todo"
      ? `<div class="rf-limit">仅覆盖当前可见的待办，共 ${flowBoard.todoCount} 条，已识别 ${flowBoard.items.length} 条 SR / AR。部门全量尚未接入。</div>`
      : "";
  el("workspace-heading").innerHTML =
    `<div class="rf-quick" role="group" aria-label="工作台视图">${quick("services", "服务")}${quick("requirements", "需求")}</div><div class="rf-heading"><h1>${name}</h1>
    ${ready ? `<label class="rf-search">${icon("Search")}<input type="search" id="rf-search" placeholder="搜索服务、单号或需求" aria-label="搜索服务、单号或需求" maxlength="100" value="${safe(flowQuery)}"></label>` : ""}
    ${wmNative ? btn("刷新", "flow-refresh", "outline", "RefreshCw", state === "loading" ? "disabled" : "") : ""}</div>${scope}`;
  el("workspace-footer").innerHTML =
    `<span class="rf-source">${source}</span>${flowOffline ? "　离线演练 · 未连接企业平台" : "　只读 · 不回写平台"}`;
  if (ready) return flowResult();
  const [title, detail] = flowErrors[state] || ["正在读取 WiseDevOps", "等待本机数据源响应。"];
  el("workspace-view").innerHTML =
    `<section class="rf-unavailable" role="status">${icon("GitBranch", 32)}<h2>${title}</h2><p>${detail}</p>
  ${["unauthenticated", "stale", "blocked"].includes(state) ? btn("打开 WiseDevOps", "flow-portal:wisedevops", "primary", "ExternalLink") : ""}</section>`;
}
function flowResult() {
  const q = flowQuery.toLowerCase().trim(),
    services = flowView === "services";
  const base = services
    ? [...flowCatalog.values()].filter(
        (s) =>
          (!flowArea || s.area === flowArea) &&
          (!q ||
            [s.name, s.area, flowTypes[s.type]].some((v) => v.toLowerCase().includes(q)) ||
            s.requirements.some((r) => [r.id, r.title].some((v) => v.toLowerCase().includes(q)))),
      )
    : flowRows().filter((r) => flowMatches(r, q));
  const test = (row, f) =>
    !f ||
    (f === "unlinked"
      ? !row.serviceIds.length
      : services
        ? row.requirements.some((r) => flowHas(r, f))
        : flowHas(row, f));
  const filtered = base.filter((row) => test(row, flowFilter));
  const filters = [
    ["", "全部"],
    ["blocked", services ? "关联受阻需求" : "受阻"],
    ["review", services ? "关联待评审需求" : "待评审"],
  ];
  if (!services && !flowArea && !flowScope) filters.push(["unlinked", "待关联服务"]);
  const focused = flowCatalog.get(flowScope);
  const bar = `<div class="rf-filters">${filters.map(([key, label]) => btn(label + `<span>${base.filter((row) => test(row, key)).length}</span>`, "flow-filter:" + key, flowFilter === key ? "rf-chosen" : "", "", `aria-pressed="${flowFilter === key}"`)).join("")}
    ${focused ? btn(safe(focused.name) + icon("X", 13), "flow-all", "rf-clear", "", "aria-label='清除服务筛选'") : ""}</div>`;
  const empty =
    flowFilter || q ? "没有匹配的结果" : services ? "尚未读取到关联服务" : "当前范围没有 SR 或 AR";
  const fallback = `<div class="rf-unavailable"><h3>${empty}</h3>${
    flowFilter || q
      ? btn("清除筛选", "flow-all", "link")
      : services
        ? btn("查看需求", "flow-view:requirements", "link", "ListTree")
        : ""
  }</div>`;
  el("workspace-view").innerHTML =
    `<section class="rf">${bar}${!filtered.length ? fallback : services ? flowServices(filtered) : flowRequirements(filtered)}</section>`;
  if (services) flowRevealSelection();
}
function flowRevealSelection() {
  const selected = $(".rf-item[aria-pressed=true]");
  if (!selected) return;
  const list = selected.parentElement;
  const x = selected.getBoundingClientRect(),
    area = list.getBoundingClientRect();
  if (x.left < area.left || x.right > area.right) list.scrollLeft += x.left - area.left;
  if (x.top < area.top || x.bottom > area.bottom) list.scrollTop += x.top - area.top;
}
window.matchMedia("(max-width: 870px)").addEventListener("change", flowRevealSelection);
function flowServices(list) {
  const chosen = list.find((s) => s.id === flowService) || list[0];
  flowService = chosen.id;
  const related = chosen.requirements;
  const links = [...new Set(related.flatMap((r) => r.serviceIds))].filter((id) => id !== chosen.id);
  const listItem = (s) => {
    const count = s.requirements.filter((r) => flowHas(r, "blocked")).length;
    return btn(
      `<span class="rf-type">${flowIcon(s)}</span><span><b>${safe(s.name)}</b><small>${safe(s.area)}　${flowTypes[s.type]}</small></span>
      ${count ? `<span class="rf-alert" title="${count} 条需求受阻">${icon("CircleAlert", 15)}</span>` : ""}<span class="rf-count" aria-label="${s.requirements.length} 条需求">${s.requirements.length}</span>`,
      "flow-service:" + s.id,
      "rf-item",
      "",
      "aria-pressed='" + (chosen.id === s.id) + "'",
    );
  };
  const ordered = [...related].sort((a, b) => Number(flowHas(b, "blocked")) - Number(flowHas(a, "blocked")));
  return `<div class="rf-split"><div class="rf-list">${list.map(listItem).join("")}</div>
    <div class="rf-info"><div class="rf-type-line">${flowIcon(chosen)} ${safe(chosen.area)} / ${flowTypes[chosen.type]}</div>
    <h2>${safe(chosen.name)}</h2>
    <div class="rf-links">${links.length ? `<span>共同交付</span>${links.map(flowServiceLink).join("")}` : "尚无跨服务关联"}</div>
    <div class="rf-group"><h3>关联需求 <small>${related.length}</small></h3>${related.length ? btn("在看板查看" + icon("ArrowRight", 15), "flow-scope:" + chosen.id, "link") : ""}</div>
    ${ordered.map(flowRelated).join("") || "<p>尚无已关联的需求。</p>"}
    ${chosen.fetchedAt === flowBoard.fetchedAt ? "" : `<div class="rf-meta">${flowSource()}　${flowWhen(chosen.fetchedAt)} 读取</div>`}
    </div></div>`;
}
function flowServiceLink(id) {
  const service = flowCatalog.get(id);
  return btn(flowIcon(service) + safe(service.name), "flow-jump:" + id, "rf-link");
}
function flowRelated(r) {
  const attention = flowSignal(r);
  return btn(
    `<span><small>${safe(r.id)}　/　${flowStageLabel(r)}</small><b>${safe(r.title)}</b>
    ${attention ? `<small class="rf-reason">${flowPill(attention.status)} ${safe(attention.ref)}</small>` : ""}</span>
    ${icon("ChevronRight", 16)}`,
    "flow-ticket:" + r.id,
    "rf-task",
  );
}
function flowRequirements(rows) {
  const stages = Object.keys(flowStages);
  const cell = (item, stage) => {
    const [label, kinds] = flowStages[stage];
    const docs = item.artifacts.filter((a) => kinds.includes(a.kind));
    const status = Object.keys(flowStates).find((key) => docs.some((a) => a.status === key));
    const alsoReview = status === "blocked" && docs.some((a) => a.status === "review");
    const value = status === "ready" && stage === "baseline" ? "已基线" : flowStates[status];
    return `<span class="rf-cell ${item.stage === stage ? "rf-current" : ""}"><small>${label}</small>${status ? flowPill(status, value) : '<span class="rf-unknown" aria-label="未核实" title="未核实">—</span>'}${alsoReview ? flowPill("review") : ""}</span>`;
  };
  return `<div class="rf-matrix"><div class="rf-columns rf-titles"><span>需求 / 当前阶段</span>${stages.map((k) => `<span>${{ requirement: "PRD", design: "SE 方案" }[k] || flowStages[k][0]}</span>`).join("")}<span></span></div>
    ${rows
      .map((item) =>
        btn(
          `<span class="rf-subject"><small>${safe(item.id)}　·　${flowStageLabel(item)}</small><b>${safe(item.title)}</b>
      <small>${item.serviceIds.length ? safe(item.serviceIds.map((id) => flowCatalog.get(id).name).join("、")) : "待关联服务"}</small></span>
      ${stages.map((key) => cell(item, key)).join("")}${icon("ChevronRight", 16)}`,
          "flow-ticket:" + item.id,
          "rf-columns",
        ),
      )
      .join("")}</div>
    <p class="rf-note">横线表示尚未核实。点击需求查看交付物来源和时间，材料就绪后仍需测试确认。</p>`;
}
function flowTicket(id) {
  const item = flowBoard.items.find((row) => row.id === id);
  if (!item) return;
  const detail = (a) => `<div class="rf-doc"><span><b>${flowKinds[a.kind]}</b>　${safe(a.ref)}
    <small>${flowSource()}　${flowWhen(a.updatedAt)} 更新　${flowWhen(a.fetchedAt)} 读取</small></span>
    ${flowPill(a.status, a.status === "ready" && a.kind === "baseline" ? "已基线" : flowStates[a.status])}</div>`;
  const stages = Object.values(flowStages).map(([stage, kinds]) => {
    const docs = item.artifacts.filter((d) => kinds.includes(d.kind));
    return `<div class="rf-stage"><b>${stage}</b><div>${docs.map(detail).join("") || "<small>未核实</small>"}</div></div>`;
  });
  dialogCtx = { flow: true };
  openPanel(
    safe(item.title),
    `<div class="rf-meta">${safe(item.id)}　·　${flowStageLabel(item)}　·　${flowSource()}　${flowWhen(item.fetchedAt)} 读取</div>
    <div class="rf-links"><span>关联服务</span>${item.serviceIds.map(flowServiceLink).join("") || "待关联"}</div>
    ${stages.join("")}<p class="rf-note">时间均为北京时间。报告入库不表示用例已通过，基线状态以平台回读为准。</p>`,
    btn("返回", "close", "outline") +
      (!flowOffline ? btn("打开 WiseDevOps", "flow-portal:wisedevops", "primary", "ExternalLink") : ""),
    "wide",
  );
}
function flowAction(action, arg) {
  if (action === "flow-home") return go("department");
  if (page !== "department" || flowCheckExpiry()) return;
  if (action === "flow-refresh" && wmNative && !flowOffline) return void flowLoad();
  if (action === "flow-portal") return flowPortal(arg);
  if (action === "flow-view") {
    flowClearFilters();
    flowView = arg;
    mobileNav = false;
    render();
    return;
  }
  if (flowBoard.state !== "ok") return;
  if (action === "flow-ticket") return flowTicket(arg);
  if (action === "flow-filter") flowFilter = arg;
  if (action === "flow-service" && flowCatalog.has(arg)) flowService = arg;
  if (action === "flow-all") flowClearFilters();
  if (action === "flow-scope" && flowCatalog.has(arg)) {
    flowClearFilters();
    flowScope = arg;
    flowView = "requirements";
  }
  if (action === "flow-jump" && flowCatalog.has(arg)) {
    closePanel();
    flowClearFilters();
    flowService = arg;
    if (flowArea && flowCatalog.get(arg).area !== flowArea) flowArea = "";
    flowView = "services";
  }
  render();
  if (action === "flow-jump" || action === "flow-scope") window.scrollTo(0, 0);
  if (action === "flow-service" || action === "flow-jump") {
    const selected = $(".rf-item[aria-pressed=true]");
    selected?.focus({ preventScroll: true });
  }
}
document.addEventListener("change", (e) => {
  if (e.target.id !== "rf-area" || flowCheckExpiry()) return;
  flowArea = e.target.value;
  flowClearFilters();
  mobileNav = false;
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "rf-search" || flowCheckExpiry()) return;
  flowQuery = e.target.value;
  flowResult();
});
