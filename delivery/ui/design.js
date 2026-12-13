/** 本地测试设计和来源适配视图。切换查看范围不触发企业读写。 */
let activeBranch = "MGMT",
  stage = requestedScene === "archive" ? "sdd" : "reference",
  platform = "WiseDevOps",
  ticketType = "SR",
  locale = "zh-CN";
const stages = {
  prd: "PRD 读取",
  reference: "SE 参考与基线",
  sdd: "SDD 归档",
  story: "Story",
  design: "测试设计",
};
const selectButton = (text, key, chosen) =>
  btn(text, key, chosen ? "picked" : "", "", `aria-pressed="${chosen}"`);
const infoRows = (pairs) =>
  pairs
    .map(([name, value]) => `<div class="caseLine"><small>${name}</small><span>${value}</span></div>`)
    .join("");
function designAction(act, arg) {
  switch (act) {
    case "open-branch":
      activeBranch = arg;
      closePanel();
      go("cases");
      save();
      break;
    case "branch":
      activeBranch = arg;
      render();
      break;
    case "schema":
      schemaPanel();
      break;
    case "design-map":
      saveAs(
        "用例设计-" + number(s) + ".json",
        JSON.stringify({ snapshot: number(s), minutes: s.minutes, rows: sheetRows(caseRows(s)) }, null, 2) +
          "\n",
      );
      break;
    case "material": {
      const name = arg === "sheet" ? "测试用例.xlsx" : "评审脑图.xmind";
      const bytes = Uint8Array.from(atob(samples[name]), (ch) => ch.charCodeAt(0));
      saveAs(name, bytes);
      break;
    }
    case "route":
      stage = arg;
      render();
      break;
    case "platform":
      platform = arg;
      render();
      break;
    case "ticket-type":
      ticketType = arg;
      render();
      break;
    case "locale":
      locale = arg;
      render();
      break;
    case "recognize": {
      const entry = el("doc-reference");
      const match = identify(entry.value);
      el("recognized").textContent = match
        ? `识别为 ${match.platform} · ${match.kind}，仅在本页预览。`
        : "未识别来源。请检查单号，或选择下面的来源。";
      if (match) {
        platform = match.platform;
        document.querySelectorAll(".origin [data-do^='platform:']").forEach((b) => {
          const selected = b.dataset.do === "platform:" + platform;
          b.setAttribute("aria-pressed", String(selected));
          b.classList.toggle("picked", selected);
        });
        el("source-tip").textContent = sourceHints[platform];
      }
      entry.value = "";
      break;
    }
    default:
      return false;
  }
  return true;
}
const sourceHints = {
  DTS: "缺陷和问题线索。按 DTS 单号识别，关联后仍需核对影响范围。",
  WiseDevOps: "按需求单定位 PRD 与平台设计基线，SR、RR、AR 依资料阶段分别处理。",
  Wiki: "查阅评审说明或历史参考页，保留对应章节和读取时间。",
  DBOX: "可读取文档，也可承接已选定的本地 SDD 产物归档。",
  "3ms": "读取知识文档，支持带分组和文档标识的详情页。",
};
function stageView() {
  const item = prdRoute(ticketType, locale);
  if (stage === "prd")
    return `<h3>WiseDevOps · 产品需求</h3><p>按单号读取。未确认 PRD 写入口，本页不会改动原件。</p>
 <div class="filterpair"><div class="filters">${["SR", "RR"].map((k) => selectButton(k + " 单", "ticket-type:" + k, ticketType === k)).join("")}</div><div class="filters">${["zh-CN", "en-US"].map((k) => selectButton(k, "locale:" + k, locale === k)).join("")}</div></div>
 ${infoRows([
   ["单据", ticketType === "RR" ? "RR-DEMO-24" : "SR-DEMO-217"],
   ["读取选项", item.flags.join(" ")],
   ["版本", "本地快照 " + number(s) + "。独立平台版本号待核实。"],
 ])}
 ${btn("查看需求", "page:prd", "link", "FileText")}`;
  if (stage === "reference")
    return `<div class="sectitle"><h3>WiseDevOps · 平台参考与基线</h3>${tag("设计基线 v" + s.se + ".0", "blue")}</div>
 <p>SR / AR 的需求设计说明书用于核对平台参考。归档、基线化与解基线的权限分别确认。</p>
 ${infoRows([
   ["只读能力", wiseDesign.read.join(" / ")],
   ["归档能力", "archive / batch-archive"],
   ["基线操作", "baseline / unbaseline"],
   ["正式槽位", "按网页 design 槽位核对。other 归档不能代替正式设计。"],
 ])}
 <div class="actions">${btn("查看 SE 方案", "page:se", "outline", "Layers")}${btn("转到本地 SDD 归档", "route:sdd", "link", "ArrowRight")}</div>`;
  if (stage === "sdd")
    return `<div class="sectitle"><h3>DBOX · 本地 SDD 归档</h3>${tag(s.sdd.label, s.sdd.verified ? "green" : s.sdd.variant === "idle" ? "" : "amber")}</div>
 <p>本地 v${s.sdd.revision} 的四份资料分别回读。处理结果不改变 WiseDevOps 基线。</p>
 <div class="sdd-parts">${s.sdd.files.map((f) => `<span>${icon(f.observed ? "CircleCheck" : "FileText", 15)} ${f.kind} <small>${f.observed ? "已回读" : s.sdd.variant === "missing" ? "缺失" : "待核对"}</small></span>`).join("")}</div>
 <ol class="sdd-flow">${s.sdd.steps.map((t, i) => `<li><span>${i + 1}</span>${t.label}<small>${t.state}</small></li>`).join("")}</ol>
 ${jump("sdd")}`;
  if (stage === "story")
    return `<h3>端云仓库 · Git 版本</h3><p>每个仓库按特性目录和设计章节定位 Story。工作台通过文件路径与提交关联，不需要假设存在外部 Story 单。</p>
 ${infoRows(
   sides.map((k) => {
     const r = storyRef(s, focus, k);
     return [roleName(k), r.repo + "/" + r.path + "　" + (r.commit || "待提交")];
   }),
 )}
 <div class="actions">${btn("查看 Story 看板", "page:stories", "outline", "PanelsTopLeft")}</div>`;
  return `<h3>测试方案、Excel 与评审脑图</h3><p>三件套由本地 Git 维护版本，统一使用文内用例编号。执行凭证单独核对。</p>${infoRows(
    [
      ["方案", "目标、范围、风险与四个分支的检查点"],
      ["用例表", "53 列，中英文两行表头"],
      ["评审脑图", "按分支展开检查点和用例"],
    ],
  )}<div class="actions">${btn("查看用例设计", "page:cases", "outline", "NotebookText")}</div>`;
}
function sourceView() {
  return `<div class="reading source-desk">
 <section class="route-section">
 <div class="sectitle"><h3>按阶段确定资料去向</h3>${btn("下载适配样例", "adapter", "outline", "Download")}</div>
 <div class="segmented">${Object.entries(stages)
   .map(([k, v]) => selectButton(v, "route:" + k, k === stage))
   .join("")}</div>
 <div class="route-content">${stageView()}</div></section>
 <section class="origin"><h3>五个取数来源</h3>
 <p>选择来源，或填写示例单号与示例链接。输入只在本页识别，不保存、不访问。</p>
 <div class="lookup"><input id="doc-reference" aria-label="示例单号或链接" placeholder="例如 DTS0001 或 SR-DEMO-217" maxlength="600" autocomplete="off">${btn("识别来源", "recognize", "outline")}</div>
 <p id="recognized" role="status"></p><div class="segmented">${inputs.map((k) => selectButton(k, "platform:" + k, k === platform)).join("")}</div><p id="source-tip">${sourceHints[platform]}</p></section>
 <section class="line-note">${icon("Info", 16)}<span>当前仅演练识别和归档结果，不调用企业工具。云龙 APITest 单独核验任务。</span>${btn("查看执行证据", "page:qa", "link")}</section></div>`;
}
function archiveForm() {
  return `<div class="sectitle"><h3>本地 SDD v${s.sdd.revision}</h3>${tag("模拟 · 无外部写入", "blue")}</div>
 <p>${sddParts.join(" / ")}。先确认状态、目录和重复项，再检查可选值、模拟批量上传并逐项回读。</p>
 ${[
   ["verified", "四份内容回读一致"],
   ["duplicate", "同目录重名，暂停上传"],
   ["missing", "已提交但未回读到 spec"],
 ]
   .map(
     ([key, label], i) =>
       `<label class="option"><input type="radio" name="variant" value="${key}" ${i === 0 ? "checked" : ""}>${label}</label>`,
   )
   .join("")}`;
}
function designView() {
  const plan = planData(s),
    branch = plan.branches.find((b) => b.code === activeBranch);
  return `<div class="test-design">
 <div class="sectitle design-header"><h3>测试三件套 <span class="sub">${plan.feature}　${plan.count} 条用例</span></h3>${btn("查看 53 列", "schema", "outline", "ListFilter")}</div>
 <div class="deliverables">${[
   ["FileText", "测试方案", "目标、范围、风险和检查点", "file:7", "MD"],
   ["ListChecks", "测试用例", "53 列双语表头，步骤与预期配对", "material:sheet", "XLSX"],
   ["GitBranch", "评审脑图", "从检查点展开到具体测试点", "material:mind", "XMind"],
 ]
   .map(([ico, title, note, action, ext]) =>
     btn(
       `<div class="inline">${icon(ico, 18)}<b>${title}</b><small>${ext}</small>${icon("Download", 15)}</div><span>${note}</span>`,
       action,
       "download-tile",
     ),
   )
   .join("")}</div>
 <div class="file-version"><span>方案随当前快照生成。Excel 和 XMind 为 3 分钟演练样例。</span>${btn("当前 53 列数据", "design-map", "link", "FileDown")}</div>
 <section class="design-summary"><h3>目标与风险</h3><p>${plan.goal}</p><p>${plan.risk}</p><details><summary>查看范围与限制</summary><p>${plan.scope}</p><p>${plan.exclusion}</p></details></section>
 <section><div class="sectitle"><h3>分支检查点</h3>${btn("查看评审树", "mindmap", "link", "ListTree")}</div>
 <div class="segmented">${plan.branches.map((b) => selectButton(b.title + `<small>${b.count}</small>`, "branch:" + b.code, b.code === activeBranch)).join("")}</div>
 <div class="branch-brief"><b>${branch.code}</b><p>${branch.goal} ${branch.evidence}</p></div>
 ${branch.points.map((p) => `<div class="point"><h4>${p.name}</h4>${p.cases.map((c) => btn(`<span class="case-number">${c.caseNo}</span><b>${c.title}</b><span>${c.expected}</span><small>${c.ac}</small>${icon("ChevronRight", 15)}`, "testcase:" + c.id, "design-case")).join("")}</div>`).join("")}
 </section></div>`;
}
function casePanel(id) {
  const c = caseRows(s).find((t) => t.id === id);
  const row = templateRow(c);
  const hasCloud = inspectCloud(s).rows.some((x) => x.target.caseNo === c.caseNo);
  openPanel(
    c.title,
    `<p class="meta">${c.caseNo}　/　${c.id}　/　${c.ac}</p>
 ${infoRows([
   ["检查分支", branchNames[row.branch] + " · " + c.track],
   ["前提条件", c.pre],
   ["输入场景", c.input],
 ])}
 <div class="pair-list"><div><span>序号</span><span>测试步骤</span><span>预期结果</span></div>${row.pairs.map(([action, result], i) => `<div><span>${i + 1}</span><span>${action}</span><span>${result}</span></div>`).join("")}</div>
 <p class="meta">${c.tracking ? "打点演练" : hasCloud ? "任务记录" : c.suite === "appTest" ? "行为预演" : "关联记录"}　${c.ref || "尚无"}。文内编号与平台身份分开核对。</p>`,
    btn("评审脑图", "mindmap", "outline", "ListTree") +
      btn("返回设计", "open-branch:" + row.branch, "outline") +
      (c.tracking
        ? btn("核对端侧打点", "trackcase:" + id, "primary")
        : hasCloud
          ? btn("核对云龙凭证", "proof:" + id, "primary")
          : btn("测试与验收", "page:qa", "primary")),
    "wide",
  );
}
function mapPanel() {
  const data = planData(s);
  openPanel(
    "评审脑图 · " + data.feature,
    `<p class="meta">分支、检查点与测试点。点选一条用例查看步骤和预期。</p>${data.branches.map((b) => `<details class="acTree" ${b.code === activeBranch ? "open" : ""}><summary>${b.title}　${b.code} · ${b.count} 条</summary>${b.points.map((point) => `<div><b>${point.name}</b>${point.cases.map((c) => btn(c.caseNo + "　" + c.title, "testcase:" + c.id, "link")).join("")}</div>`).join("")}</details>`).join("")}`,
    btn("关闭", "close", "outline") + btn("下载 3 分钟样例", "material:mind", "primary", "Download"),
    "wide",
  );
}
function schemaPanel() {
  openPanel(
    "测试用例 · 53 列",
    `<p>第 1 行中文，第 2 行英文标识，第 3 行起为特性和用例。系统 URI 只保留列定义，不向用户展示字段值。</p>
 <p class="meta">第 8 列是字符串 "false"，不区分端云。第 36、39 列不参与执行判定。</p>
 <input type="search" id="column-search" aria-label="搜索表头" placeholder="查找列序、中文或英文标识" autocomplete="off">
 <div id="column-list">${columns.map(([name, key], i) => `<div><small>${i + 1}</small><span>${name}</span><span>${key}</span></div>`).join("")}</div><div class="empty" id="no-column" hidden>没有匹配的表头。</div>`,
    btn("关闭", "close", "outline") + btn("下载 3 分钟样表", "material:sheet", "primary", "Download"),
    "wide",
  );
  el("column-search").addEventListener("input", (event) => {
    const q = event.target.value.trim().toLowerCase();
    let count = 0;
    for (const row of el("column-list").children) {
      row.hidden = ![...row.children].some((t) => t.textContent.toLowerCase().includes(q));
      if (!row.hidden) count++;
    }
    el("no-column").hidden = count > 0;
  });
}
