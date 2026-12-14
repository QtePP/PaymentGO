/** The original commute exercise owns its editable state. Other tickets show only their own evidence. */
const scopePortals = {
  wisedevops: ["WiseDevOps", "GitBranch"],
  dbox: ["DBOX 文档", "Files"],
  code: ["代码仓", "CodeXml"],
  logs: ["日志平台", "History"],
  apitest: ["云龙 APITest", "FlaskConical"],
};
const scopeColors = { blocked: "red", review: "amber", working: "blue", ready: "green" };
const scopedFilters = new Map();
const scopeStage = (row) => flowStages[row.stage]?.[0] || "阶段未核实";
const scopeSource = () => (companyWorkspace ? "WiseDevOps" : "演练数据");
const scopeStatus = (a) =>
  tag(a.kind === "baseline" && a.status === "ready" ? "已基线" : flowStates[a.status], scopeColors[a.status]);
const scopeRefresh = () =>
  btn("刷新", "scope-refresh", "outline", "RefreshCw", scopeData.state === "loading" ? "disabled" : "");
const scopeOpen = () => btn("打开 WiseDevOps", "scope-portal:wisedevops", "outline", "ExternalLink");
function scopeAction(action, arg) {
  if (action === "scope-refresh") return void readWorkspace();
  if (action === "scope-portals" && companyWorkspace) {
    dialogCtx = { scope: true };
    return openPanel(
      "企业门户",
      Object.entries(scopePortals)
        .map(([id, [title, glyph]]) =>
          btn(
            title + '<span class="spacer"></span>' + icon("ArrowUpRight", 15),
            "scope-portal:" + id,
            "linebtn",
            glyph,
          ),
        )
        .join(""),
    );
  }
  if (action === "scope-portal" && companyWorkspace && Object.hasOwn(scopePortals, arg)) {
    if (dialog.open) closePanel();
    const bridge = wmNative && window.top === window && window.chrome?.webview;
    if (!bridge?.postMessage) return toast("请在 Windows 工作台打开企业门户。");
    bridge.postMessage({ type: "paymentgo.portal.open", version: 1, portalId: arg });
    return toast("已请求宿主打开 " + scopePortals[arg][0] + "。");
  }
  if (scopeExpired() || !selection?.item) return;
  if (action === "scope-service") return changeScope("service", arg, selection.item.id);
  if (action === "scope-item") return changeScope("requirement", arg);
  if (action === "scope-filter") {
    scopedFilters.set(workKey(), arg);
    return render();
  }
  if (action === "scope-doc") {
    const item = selection.item,
      a = item.artifacts[Number(arg)];
    if (!a) return;
    dialogCtx = { scope: true };
    openPanel(
      flowKinds[a.kind],
      infoRows([
        ["需求", safe(item.id) + "　" + safe(item.title)],
        ["引用", safe(a.ref)],
        ["状态", scopeStatus(a)],
        ["来源", scopeSource()],
        ["更新时间", scopeTime(a.updatedAt)],
        ["读取时间", scopeTime(a.fetchedAt)],
      ]),
      btn("返回", "close", "outline") + (companyWorkspace ? scopeOpen() : ""),
    );
  }
}
function scopeDocuments(row, docs, missing = "暂无已关联的材料") {
  return (
    docs
      .map((a) =>
        btn(
          `<span><b>${flowKinds[a.kind]}</b><small>${safe(a.ref)}</small></span><span class="spacer"></span>${scopeStatus(a)}${icon("ChevronRight", 14)}`,
          "scope-doc:" + row.artifacts.indexOf(a),
          "linebtn",
          "FileText",
        ),
      )
      .join("") || `<p class="empty">${missing}</p>`
  );
}
function scopeLinks(row) {
  const services = row.serviceIds
    .map((id) => {
      const entry = selection.services.get(id);
      return btn(
        `<span><b>${safe(entry.name)}</b><small>${safe(entry.area)} · ${flowTypes[entry.type]}</small></span>
      <span class="spacer"></span>${icon(selection.service === entry ? "Check" : "ChevronRight", 15)}`,
        "scope-service:" + id,
        "linebtn",
      );
    })
    .join("");
  const related = selection.choices.filter((r) => r !== row);
  return `<div class="first">${section("关联服务", "", services || '<p class="empty">待关联服务</p>')}
    ${
      related.length
        ? section(
            selection.service ? "同服务需求" : "其他需求",
            "",
            related
              .slice(0, 4)
              .map((r) =>
                btn(
                  `<span><b>${safe(r.title)}</b><small>${safe(r.id)}</small></span><span class="spacer"></span>${icon("ChevronRight", 14)}`,
                  "scope-item:" + r.id,
                  "linebtn",
                ),
              )
              .join(""),
          )
        : ""
    }</div>`;
}
function scopeStories(row) {
  const filter = scopedFilters.get(workKey()) || "all";
  const stories = row.artifacts.filter(
    (a) => sides.includes(a.kind) && (filter === "all" || a.kind === filter),
  );
  const lanes = [
    ["等待依赖", ["pending", "unknown"], "Clock"],
    ["开发与修复", ["working", "blocked"], "GitPullRequest"],
    ["待评审", ["review"], "Eye"],
    ["已就绪", ["ready"], "FileCheck2"],
  ];
  return `<div class="bar"><div class="filters">${Object.entries({ all: "全部", ark: "ArkTS", java: "Java" })
    .map(([id, label]) => selectButton(label, "scope-filter:" + id, filter === id))
    .join("")}</div><small>${stories.length} 份已关联 Story</small></div>
    <div class="board">${lanes
      .map(([label, statuses, glyph]) => {
        const list = stories.filter((a) => statuses.includes(a.status));
        return `<section class="lane"><h4>${icon(glyph)}${label}<small>${list.length}</small></h4>
        ${
          list
            .map((a) =>
              btn(
                `<span class="taskid">${flowKinds[a.kind]}</span><strong>${safe(a.ref)}</strong>
          <span class="taskinfo">${safe(row.id)} · ${scopeTime(a.updatedAt)}</span>${scopeStatus(a)}`,
                "scope-doc:" + row.artifacts.indexOf(a),
                "task scope-story",
              ),
            )
            .join("") || '<div class="empty">暂无任务</div>'
        }</section>`;
      })
      .join("")}</div>`;
}
function scopeAssistant(row) {
  if (companyWorkspace) return;
  const chat = el("helper-prototype");
  chat.hidden = false;
  helperPrototype = window.PaymentGoPrototype.mount(chat, {
    scope: prototypeScope(who),
    variant: "requirement",
    title: nav.helper[0],
    requirementPreview: {
      title: row.title,
      prompt: "查看 " + row.id + " 的需求和验收条件",
      intro: "可编辑本地需求卡片，或导入 DSH 回复。",
      html: `<article style="font:14px/1.7 system-ui;color:#192537;padding:16px">
      <small>${safe(row.id)}</small><h2>${safe(row.title)}</h2><p>${safe(row.goal)}</p>
      <details><summary>验收条件</summary><p>${safe(row.check)}</p></details></article>`,
    },
  });
}
function scopeBody(row) {
  const docs = (...kinds) => row.artifacts.filter((a) => kinds.includes(a.kind));
  const timeline = [...row.artifacts].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const changes = (list) =>
    list
      .map(
        (a) =>
          `<div class="kv"><span>${scopeTime(a.updatedAt)}　${flowKinds[a.kind]} · ${safe(a.ref)}</span>${scopeStatus(a)}</div>`,
      )
      .join("") || '<p class="empty">暂无更新记录</p>';
  const linked = () => scopeLinks(row);
  const spread = (content) =>
    `<div class="spread scope-detail"><div class="first">${content}</div>${linked()}</div>`;
  const nextDoc = ["blocked", "review", "working", "pending"]
    .map((state) => row.artifacts.find((a) => a.status === state))
    .find(Boolean);
  const stageLinks = {
    requirement: "prd",
    design: "se",
    development: "stories",
    test: "qa",
    baseline: "sources",
  };
  const sections = Object.entries(flowStages)
    .map(([key, [label, kinds]]) => {
      const records = docs(...kinds);
      return btn(
        `<b>${label}</b><span>${records.map((a) => flowKinds[a.kind]).join("、") || "未核实"}</span><span class="spacer"></span>${records.length ? tag(records.length + " 份") : ""}${icon("ChevronRight", 15)}`,
        "page:" + stageLinks[key],
        "linebtn",
      );
    })
    .join("");
  switch (page) {
    case "home":
      return spread(
        `<section class="focusbox"><div class="focusline"><span>${icon("CircleDot", 16)} 当前进展</span></div>
       <h2>${nextDoc ? safe(nextDoc.ref) : scopeStage(row)}</h2><p>${nextDoc ? flowKinds[nextDoc.kind] + " · " + flowStates[nextDoc.status] : "已关联 " + row.artifacts.length + " 份交付物"}</p>
       <div class="actions">${nextDoc ? btn("查看材料", "scope-doc:" + row.artifacts.indexOf(nextDoc), "primary") : btn("查看来源", "page:sources", "primary")}
       ${btn("查看 Story", "page:stories", "outline")}</div></section>` +
          section("交付追踪", "", sections) +
          section("最近动态", "", changes(timeline.slice(0, 2)), btn("全部记录", "page:log", "link")),
      );
    case "mine":
      return spread(
        section(
          "待跟进的交付物",
          "当前需求没有可核实的个人分派记录。",
          scopeDocuments(
            row,
            row.artifacts.filter((a) => ["review", "blocked"].includes(a.status)),
            "暂无受阻或待评审的材料",
          ),
        ),
      );
    case "log":
      return spread(section("交付物更新", "按更新时间倒序排列 · 北京时间", changes(timeline)));
    case "prd":
      return spread(
        section(
          "PRD 需求",
          safe(row.goal || ""),
          scopeDocuments(row, docs("proposal"), "未读取到这条需求的 PRD。"),
        ) + (row.check ? section("验收条件", "", `<p>${safe(row.check)}</p>`) : ""),
      );
    case "se":
      return spread(
        section(
          "SE 方案",
          "",
          scopeDocuments(row, docs("design", "api", "spec"), "尚未关联设计说明、API 或规格文件。"),
        ) + section("基线", "", scopeDocuments(row, docs("baseline"), "基线状态待核实。")),
      );
    case "stories":
      return scopeStories(row);
    case "cases":
      return spread(
        section(
          "用例设计",
          "",
          row.check
            ? `<article><h4>测试点</h4><p>${safe(row.check)}</p></article>`
            : '<p class="empty">未读取到当前需求的用例。</p>',
        ) + section("关联报告", "", scopeDocuments(row, docs("appTest", "apiTest", "report"))),
      );
    case "tracking":
      return spread(
        section(
          "端侧核验",
          "当前需求的端侧材料需单独核验。",
          scopeDocuments(row, docs("appTest"), "暂无已关联的端侧记录。"),
        ),
      );
    case "qa":
      return spread(
        section(
          "测试与验收",
          "报告状态仅表示材料进度，测试结论需另行确认。",
          scopeDocuments(row, docs("appTest", "apiTest", "report"), "暂无已关联的测试报告。"),
        ),
      );
    case "sources":
      return spread(
        section(
          "交付物来源",
          scopeSource() + " · " + row.artifacts.length + " 份材料",
          scopeDocuments(row, row.artifacts),
        ),
      );
    case "tools":
      return "";
    case "memory":
      return section(
        "工作记忆",
        "",
        "<p>这条需求还没有关联的工作记忆。</p>",
        btn("记忆与隐私", "wm-tab:privacy", "link"),
      );
    case "helper":
      scopeAssistant(row);
      return spread(
        section("当前需求简报", "", `<p>${safe(row.goal || row.title)}</p>`) +
          section("关联交付物", "", scopeDocuments(row, row.artifacts)),
      );
  }
}
function renderScopedPage() {
  const row = selection?.item;
  const heading = el("workspace-heading"),
    content = el("workspace-view");
  el("helper-prototype").hidden = true;
  renderTools();
  document.title = nav[page][0] + " · " + (row?.id || "终端云服务") + " · PaymentGo";
  wmPaintBar();
  el("workspace-footer").innerHTML = companyWorkspace
    ? `WiseDevOps · 企业只读${row ? " · " + scopeTime(row.fetchedAt) + " 读取 · 北京时间" : ""}`
    : "演练数据 · 不连接公司平台或设备";
  if (page === "memory" && wmTab === "privacy") {
    heading.innerHTML = `<div class="headline"><h1>工作记忆</h1>${btn("返回工作记忆", "wm-tab:today", "outline", "ChevronLeft")}</div>`;
    content.innerHTML = wmPrivacy();
    wmPaintBar();
    return;
  }
  if (!row) {
    const [title, detail] =
      scopeErrors[scopeData.state] ||
      (selection
        ? ["暂无关联需求", "切换其他服务或查看全部需求。"]
        : ["正在读取 WiseDevOps", "等待本机数据源响应。"]);
    heading.innerHTML = `<div class="headline"><h1>${nav[page][0]}</h1></div>`;
    content.innerHTML = `<section class="focusbox" role="status"><h2>${title}</h2><p>${detail}</p><div class="actions">
      ${selection?.services.size ? btn("切换服务", "scope:service", "outline") : ""}
      ${["unauthenticated", "stale", "blocked"].includes(scopeData.state) ? scopeOpen() : ""}
      ${companyWorkspace ? scopeRefresh() : ""}</div></section>`;
    return;
  }
  heading.innerHTML = `<div class="headline scope-title"><div><div class="idline">WiseDevOps<span></span>${safe(row.id)}${scopeCaption()}</div>
    <h1>${safe(row.title)} ${tag(scopeStage(row), "blue")}</h1></div>
    <div class="toolbar">${companyWorkspace ? scopeOpen() : tag("只读样例")}</div></div>
    ${scopeData.scope === "todo" ? `<div class="notice">仅覆盖当前待办，共 ${scopeData.todoCount} 条，已识别 ${scopeData.items.length} 条 SR / AR。</div>` : ""}`;
  content.innerHTML = scopeBody(row);
}
