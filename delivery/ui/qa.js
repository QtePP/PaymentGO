function proofIssue(c) {
  const x = c.rows.find((r) => r.readIssue || r.reason);
  return x ? x.target.traceId + " · " + (x.readIssue || x.reason) : c.issue;
}
function proofCard(c, run) {
  const counted = run ? c.passed : c.matched;
  const ok = run ? c.outcomeOK : c.contentOK;
  const active = run ? !!s.apiTest : !!s.apiPush;
  const tone = ok ? "green" : !active ? "" : run && c.failed ? "red" : "amber";
  const title = run ? "执行结果报告" : "推送与内容校验报告";
  const code = run ? s.apiTest?.taskId : s.apiPush?.id;
  const extra = run
    ? ok
      ? "实跑目标与结果已核对"
      : c.failed
        ? "请核对失败原因"
        : "需核对任务归属与证据"
    : `${c.pushed} 项推送已确认`;
  const action = run ? "apiTest" : "apiPush";
  return `<section class="proof-card">
 <div class="proof-title"><span>${icon(run ? "Play" : "FileCheck2", 17)}${title}</span>${tag(run ? c.runLabel : c.pushLabel, tone)}</div>
 <div class="proof-count"><strong>${counted}</strong> / ${c.count}　${run ? "可确认通过" : "内容一致"}<small>${run ? "taskId" : "回读批次"}　${code || "—"}${run && s.apiTest ? " · " + (s.apiTest.taskStatus === "completed" ? "已结束" : "未结束") : ""}</small></div>
 <div class="proof-bars">${c.rows.map((x) => `<i class="${run ? (x.pass ? "ok" : x.failed ? "error" : active ? "gap" : "") : !x.readIssue ? "ok" : active ? "gap" : ""}"></i>`).join("")}</div>
 <div class="proof-foot"><small>${run && !c.contentOK ? "尚未核实目标内容" : run && !active ? "等待任务与日志" : extra}</small>
 ${next(s).includes(action) ? jump(action, "primary") : btn("查看报告", "stage:" + (run ? "run" : "push"), "link")}</div></section>`;
}
function proofReason(c) {
  if (c.outcomeOK && failures(s).includes("ark"))
    return `<div class="cloud-note caution">云侧两份报告已核对。端侧 TC-22 在临界秒仍显示估时，详见下方本地预演。</div>`;
  if (c.outcomeOK)
    return `<div class="cloud-note">${icon("CircleCheck", 16)}<span>云侧两份证据已对齐。端侧判据仍待确认，整条需求尚未验收。</span></div>`;
  if (!s.apiPush && !s.apiTest)
    return `<div class="cloud-note">先核对平台回读，再核对实际任务。缺少 tcId 时无法确认推送。</div>`;
  const x = c.rows.find((r) => r.readIssue || r.reason);
  let extra = "";
  if (x?.result && x.result.tcId !== x.target.tcId)
    extra = `目标 ${x.target.tcId}，实跑 ${x.result.tcId}。result 为 ${JSON.stringify(x.result.result)} 也不能采信。`;
  else if (c.failed) extra = "任务记录有失败信息，请核对 failureCause 与 logs。";
  else if (!c.contentOK) extra = "补齐身份、步骤和断言回读后再核对任务。";
  else if (!s.apiTest) extra = "已回读目标内容，尚无执行记录。";
  else extra = "请查看任务中的实际步骤、断言和日志。";
  return `<div class="cloud-note ${c.failed ? "red" : s.apiTest || !c.contentOK ? "caution" : ""}">${icon("CircleAlert", 16)}<div><b>${safe(proofIssue(c))}</b>　${safe(extra)}</div>${x ? btn("比对明细", "proof:" + x.target.traceId, "link") : ""}</div>`;
}
function targetTable(c) {
  return `<div class="proof-table">
 <div><span>目标用例</span><span>回读身份</span><span>回读步骤与断言</span><span>result</span><span>执行结论</span><span></span></div>
 ${c.rows
   .map((x) => {
     const title = caseRows(s).find((row) => row.id === x.target.traceId).title;
     const result = x.result?.result;
     return btn(
       `<span><b>${x.target.traceId}</b>　${title}<small class="full-case-number">${x.target.caseNo}</small></span>
 <span class="idpair">${x.read?.tcId || "—"}<small>${x.read?.number || "—"}</small></span>
 <span class="${x.readIssue && s.apiPush ? "warn" : ""}">${!s.apiPush ? "待回读" : !x.pushed ? "身份待核" : s.apiPush.definitionSource !== "v1" ? "来源待核" : !x.read?.nodes ? "节点缺失" : !x.content.steps ? "步骤不符" : !x.content.assertions ? "断言不符" : "一致"}</span>
 <span class="result-code">${result === undefined ? "—" : safe(JSON.stringify(result))}</span>
 <span>${x.pass ? tag("通过", "green") : x.failed ? tag("失败", "red") : s.apiTest ? tag("证据不足", "amber") : tag("未执行")}</span>${icon("ChevronRight", 14)}`,
       "proof:" + x.target.traceId,
       "proof-row",
     );
   })
   .join("")}</div>`;
}
function branchActions() {
  return next(s)
    .filter((k) => !["apiPush", "apiTest", "appTest"].includes(k))
    .map((k) => jump(k, "outline"))
    .join("");
}
function appPanel() {
  const actions = next(s);
  const preview = s.appTest?.cases || [];
  return `<section class="mobile-evidence">
 <div class="line-note track-entry">${icon("GitBranch", 17)}<span>端侧打点核验　${s.tracking.length ? "本轮已登记 " + s.tracking.length + " 组演练" : "刷新、重入、八宫格、运维与 H5"}</span>${btn("核对实例", "page:tracking", "link", "ChevronRight")}</div>
 <div class="sectitle"><h3>${icon("Smartphone")}端侧自动化 ${tag("判据待确认", "amber")}</h3>${s.ark && !s.ask && !s.plan ? jump("materials", "outline") : ""}</div>
 <p>仅登记材料，不按数量或组合判定通过。${s.ark ? "端包 " + s.ark.ref : "等待端包。"}</p>
 <div class="slots">${slotNames.map((k) => `<div><b>${k}</b><small>${s.materials[k] ? safe(s.materials[k]) : "未登记"}</small></div>`).join("")}</div>
 <div class="preview-line">${actions.includes("appTest") ? jump("appTest", "outline") : ""}${btn("查看真机场景示意", "evidence", "link")}</div>
 <details class="app-observations" ${preview.some((c) => c.deviation) ? "open" : ""}><summary>端侧行为预演　${preview.length ? (preview.some((c) => c.deviation) ? "发现模拟差异" : "本地示意") : "预期用例"}</summary><p>此处只检查样例逻辑，未执行真机自动化。</p>${results(testsFor(s, focus).filter((c) => caseLane(c) === "appTest"))}</details>
 </section>`;
}
function qaView() {
  const cloud = inspectCloud(s),
    other = branchActions();
  return `<div class="qa-desk">
 ${other ? `<div class="boardhelp"><b>${status(s)}</b><span class="spacer"></span>${other}</div>` : ""}
 <div class="sectitle test-head"><h3>云龙 APITest<span class="sub">AC-02　弱网缓存降级　·　${s.java?.ref || "待提交"}</span></h3>
 <div class="toolbar">${btn("切换样例", "scenes", "plain", "Play")}${btn("评审脑图", "mindmap", "outline", "ListTree")}</div></div>
 <div class="proof-pair">${proofCard(cloud, false)}${proofCard(cloud, true)}</div>
 ${proofReason(cloud)}${targetTable(cloud)}
 <div class="proof-links">${btn("推送与内容报告", "stage:push", "link", "FileText")}${btn("执行结果报告", "stage:run", "link", "FileText")}<span class="spacer"></span>${btn("导出验收记录", "file:3", "link", "Download")}</div>
 ${appPanel()}
 <details class="app-observations archive-lines"><summary>运营管理台 · 两条待复核</summary><p>管理台用例独立留档，不纳入云龙执行计数。</p>${results(testsFor(s, focus).filter((c) => caseLane(c) === "mgmt"))}</details>
 <details class="app-observations archive-lines"><summary>其他验收条件 · 6 条基线与 2 条专项对照</summary><p>只保留原始用例，不计为本次已执行。</p>${items
   .filter((a) => a !== focus)
   .map((a) => section(a.id + " · " + a.title, "", results(fixedChecks(a))))
   .join("")}</details></div>`;
}
const fieldValue = (x) => (x === undefined ? "未提供" : safe(JSON.stringify(x)));
function proofDetail(id) {
  const x = inspectCloud(s).rows.find((r) => r.target.traceId === id);
  const rows = [
    ["目标定义", x.target, x.target],
    ["平台回读", x.read, x.read],
    ["任务实跑", x.result, x.result?.executed],
  ];
  const point = x.target.check_point_list[0];
  const prop = (v, k) => v?.check_point_list?.[0]?.[k];
  const cell = (value, target) =>
    `<span class="${exact(value, target) ? "" : "different"}">${fieldValue(value)}</span>`;
  openPanel(
    id + " · 三方比对",
    `<p class="meta">${x.target.caseNo} · v3 核对身份，v1 核对步骤，回读节点数 ${x.read?.nodes ?? "—"}。</p>
 <div class="compareGrid"><div><b>字段</b>${rows.map(([name]) => `<b>${name}</b>`).join("")}</div>
 ${["tcId", "number"].map((k) => `<div><small>${k}</small>${rows.map(([, o]) => cell(o?.[k], x.target[k])).join("")}</div>`).join("")}
 <div><small>aw_instance</small>${rows.map(([, , o]) => cell(o?.aw_instance, x.target.aw_instance)).join("")}</div>
 ${["property", "comparison", "value"].map((k) => `<div><small>${k}</small>${rows.map(([, , o]) => cell(prop(o, k), point[k])).join("")}</div>`).join("")}</div>
 <p class="meta">最后三行对应 check_point_list。核对所有步骤与断言，缺项或被替换时不采信结果。</p>
 <h4>任务记录　${s.apiTest?.taskId || "未提供"}　${s.apiTest?.taskStatus || ""}</h4>
 ${["result", "failureCause", "logs"].map((k) => `<div class="caseLine"><small>${k}</small><span>${fieldValue(x.result?.[k])}</span></div>`).join("")}
 <div class="notice">${x.readIssue || "推送内容一致"}　·　${x.reason || "执行通过"}</div>`,
    btn("查看用例", "testcase:" + id, "outline") + btn("关闭", "close", "primary"),
    "wide",
  );
}
function stageReport(k) {
  const run = k === "run",
    cloud = inspectCloud(s);
  const data = run ? s.apiTest : s.apiPush;
  openPanel(
    run ? "执行结果报告" : "推送与内容校验报告",
    `<div class="meta">云龙 APITest · ${s.java?.ref || "未提交"} · ${run ? cloud.runLabel : cloud.pushLabel}</div>
 <p>${run ? "核对任务终态，结果须为数字 0 或字符串 “0”，失败原因需为空。任务、日志、实际用例、步骤与断言均需核对。" : "v3 取 tcId 和 number，v1 核对非空节点、aw_instance 和 check_point_list。v4 更新需先读取，不能充当步骤回读。"}</p>
 ${cloud.rows.map((x) => btn(`<b>${x.target.traceId}</b><span>${run ? x.reason || "执行通过" : x.readIssue || "内容一致"}</span><span class="spacer"></span>${icon("ChevronRight", 14)}`, "proof:" + x.target.traceId, "linebtn")).join("")}
 <details class="app-observations"><summary>查看标准化样例 JSON</summary><pre>${safe(JSON.stringify(data || null, null, 2))}</pre></details>`,
    btn("下载本报告", "file:" + (run ? "6" : "5"), "primary", "Download"),
    "wide",
  );
}
function sampleOptions(k) {
  const run = k === "apiTest";
  const variants = run ? executionSamples : { ...pushSamples, unbound: "只有结果，缺少推送与回读" };
  return `<p>${run ? "模拟取得执行结果，核对它是否来自已回读的同一组用例。" : "模拟从云龙读取三个目标用例。仅生成演练数据，不向平台写入。"}</p>
 <p class="meta">${s.java.ref}　·　${run ? s.apiPush.id : "AC-02"}</p>
 ${Object.entries(variants)
   .map(
     ([key, desc]) =>
       `<label class="option compact"><input type="radio" name="variant" value="${key}" ${key === "normal" ? "checked" : ""}><span>${desc}</span></label>`,
   )
   .join("")}`;
}
