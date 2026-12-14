/** Built-in samples are always isolated from device actions and real sign-off. */
let sampleKey = "equal",
  onlyGaps = false;
const replayMode = live && document.body.dataset.engine === "harmony";
const trackTitle = {
  "TC-41": "八宫格与橱窗",
  "TC-42": "运维与 H5",
  "TC-31": "同次刷新",
  "TC-32": "退出重入",
};
const moduleNames = {
  showcase: "橱窗卡",
  grid_module: "八宫格模块",
  grid: "八宫格",
  commute: "通勤卡",
  gift: "H5 礼遇页",
};
const channelNames = { OPERATION: "运营", MAINTENANCE: "运维", H5: "H5" };
const trackName = (obj) =>
  obj.startsWith("svc_")
    ? "服务 " + obj.slice(4)
    : { card_a: "橱窗内容", grid_root: "宫格容器", gift_home: "H5 首页", commute_card: "通勤估时" }[obj] ||
      obj;
const labelTone = (d) => ({ PASS: "green", FAIL: "red", UNVERIFIED: "amber" })[d.verdict];
function whyTrack(t) {
  return {
    equal: "总数相等仍有差异。服务 2 多报一次，服务 4 缺少一次曝光。",
    batch: "五个服务共用一次 S003 上报。展开批次后，8 个逻辑实例全部匹配。",
    hilog: "只有 HiLog 线索，无法判断数据是否完整。不计算匹配率，也不推断漏报。",
    exposure: "服务 1 的连续曝光时长缺失。该实例待核对，不能按漏报或已通过处理。",
    extra: "服务 6 只露出 45%，未达示例阈值。预期实例均已匹配，额外上报仍然是差异。",
    h5: "运维请求结束记录匹配。H5 尚无云端凭证，保留待核对。",
    param: "运维实例缺少 requestId。H5 独立保持待核对，不将其计作漏报。",
    refresh: "同一访问内刷新三次。按示例规则，仅首次达标的通勤卡曝光计入预期。",
    repeated: "预期只有首次达标曝光。刷新产生了重复上报，即使匹配率为 100% 也不能通过。",
    reenter: "两个独立访问周期各有一次有效曝光。退出重入规则仅用于本次演练。",
  }[sampleKey];
}
function renderGrid(t) {
  const gridFacts = t.input.facts.filter((f) => f.module === "grid" && f.action === "show");
  const positions = Array.from({ length: 8 }, (_, i) => {
    const f = gridFacts.find((g) => g.slot === String(i + 1));
    if (!f) return '<span class="slot unused"><b>位置 ' + (i + 1) + "</b><small>未填充</small></span>";
    const row = t.rows.find((x) => x.event === "S003" && x.module === "grid" && x.slot === f.slot);
    const state = row?.state || "unused";
    return btn(
      `<b>${trackName(f.object)}</b><small>${Math.round(f.ratio * 100)}% · ${f.continuous_ms === undefined ? "时长未知" : f.continuous_ms + " ms"}</small><span>${row ? row.status : "未达阈值"}</span>`,
      "trackslot:" + i,
      "slot " + state,
    );
  }).join("");
  return `<section class="track-grid"><div class="sectitle"><h3>八宫格实况</h3><small>模拟轨迹</small></div>
 <div class="slot-grid">${positions}</div><p>8 个位置，6 个填充。演练阈值为露出至少 50%，且连续 500 ms。点击第 3 项单独核对 C001。</p></section>`;
}
function trackingRail(t) {
  const channels = Object.entries(t.data.evidence)
    .map(
      ([k, v]) =>
        `<div class="kv"><b>${channelNames[k]}</b>${tag({ FIXTURE: "模拟来源", CLOUD_REQUIRED: "缺云端凭证", INSUFFICIENT_EVIDENCE: "来源不完整", VERIFIED_INPUT: "来源已核对" }[v] || "待核对", v === "FIXTURE" ? "" : "amber")}</div>`,
    )
    .join("");
  const scope = s.ark?.ref || "待提交";
  return `<div class="track-rail">${t.traceId === "TC-41" ? renderGrid(t) : ""}
 <section class="track-info"><h3>采集与证据</h3>${channels}
 <div class="kv"><span>关联端包</span><b>${scope}</b></div>
 <div class="kv"><span>动作模板</span>${btn(gesturePlan(t.traceId).steps.length + " 步 · 查看", "trackplan", "link")}</div>
 <p>本页数字来自模拟样例。预演、应用回执或日志不能证明 HA 入库。真机记录单独保存。</p></section>
 <section class="track-info"><h3>对接材料</h3>${btn("打开本地核验摘要", "trackopen", "linebtn", "FolderOpen")}<input type="file" accept=".json,application/json" id="local-result" hidden>${btn("导出本例输入", "trackinput", "linebtn", "FileDown")}${btn("导出动作模板", "trackscript", "linebtn", "FileDown")}${btn("导出本例对账结果", "trackresult", "linebtn", "FileDown")}</section>
 </div>`;
}
function trackingView() {
  const t = trackingDetails(sampleKey),
    d = t.data,
    rec = s.tracking.some((r) => r.variant === sampleKey);
  const choices = Object.entries(trackExamples).filter(([, o]) => o.traceId === t.traceId);
  const stats = [
    ["应报实例", d.expected],
    ["逻辑实报", d.logical_reports],
    ["物理上报", d.physical_reports],
    ["已匹配", d.matched],
    ["匹配率", d.match_percent === null ? "—" : d.match_percent + "%"],
  ];
  const problems = t.rows.filter((x) => x.state !== "match").length;
  return `<div class="tracking-desk">
 <div class="segmented">${trackCases.map((id) => selectButton(trackTitle[id], "trackcase:" + id, t.traceId === id)).join("")}</div>
 <div class="track-lead">${btn(t.caseNo + " · " + t.traceId, "testcase:" + t.traceId, "link", "ListChecks")}<span class="spacer"></span><small>Harmony Device · 序列 0.5.0 · ${replayMode ? "本机复核模式" : "离线回放"}</small></div>
 <div class="hd-controls">
 ${btn("预测打点序列", "trackseq:forecast", "primary", "Route")}
 ${btn("分支预估", "trackbranches", "outline", "GitBranch")}
 ${btn("版本对比", "trackdiff", "outline", "GitCompareArrows")}
 ${btn("离线报告", "trackhtml", "outline", "FileDown")}
 ${replayMode && document.body.dataset.deviceCase === t.traceId && who === "qa" ? btn("真机预演", "trackdevice", "primary", "Smartphone") : ""}
 </div>
 <div class="track-columns"><div class="track-main">
 <div class="sample-options">${choices.map(([key, x]) => selectButton(x.label, "variant:" + key, key === sampleKey)).join("")}</div>
 <div class="track-stats">${stats.map(([name, v]) => `<div><small>${name}</small><strong>${v}</strong></div>`).join("")}</div>
 <div class="track-finding ${labelTone(d)}"><b>${t.verdict}</b><span>${whyTrack(t)}</span></div>
 <div class="track-toolbar"><h3>逐实例核对</h3><div class="spacer"></div><div class="filters">${selectButton("全部 " + t.rows.length, "trackfilter:all", !onlyGaps)}${selectButton("差异与待核 " + problems, "trackfilter:gaps", onlyGaps)}</div></div>
 <div class="track-results">
 <div><span>链路 / 事件</span><span>模块与对象</span><span>应报</span><span>实报</span><span>结论</span><span></span></div>
 ${t.rows.map((x, i) => (onlyGaps && x.state === "match" ? "" : btn(`<span><b>${x.event}</b><small>${channelNames[x.channel]}</small></span><span>${trackName(x.object)}<small>${moduleNames[x.module]} · ${x.step}</small></span><span>${x.pending ? "—" : x.expected ? 1 : 0}</span><span>${x.reports.length}</span><span>${tag(x.status, x.state === "issue" ? "red" : x.state === "pending" ? "amber" : "")}</span>${icon("ChevronRight", 13)}`, "trackitem:" + i, "track-row " + x.state))).join("")}
 ${onlyGaps && !problems ? '<p class="empty">本组样例没有差异或待核对项。</p>' : ""}</div>
 <div class="track-actions">${rec ? tag("本端包已登记", "blue", "Check") : s.ark && !s.ask && !s.plan ? btn(replayMode ? "插件复核并登记" : "登记本次演练", "trackrecord", "primary", "FileCheck2") : tag("端包或需求待确认", "amber")}
 ${btn("本轮记录 " + s.tracking.length, "trackhistory", "outline", "History")}${btn("回到测试与验收", "page:qa", "link")}</div>
 </div>${trackingRail(t)}</div></div>`;
}
function trackDetail(i) {
  const t = trackingDetails(sampleKey),
    row = t.rows[i];
  const fact = t.input.facts.find(
    (f) => f.step === row.step && f.module === row.module && f.object === row.object && f.slot === row.slot,
  );
  const rule = t.input.rules.find((r) => r.event === row.event && r.module === row.module);
  const meta = [
    ["独立动作", fact?.action || "无对应事实"],
    ["识别维度", [row.channel, row.step, row.event, row.page, row.module, row.object, row.slot].join(" / ")],
    ["物理记录", row.reports.length ? row.reports.map((n) => "#" + n).join("、") : "未观察到"],
    ["来源", t.input.sources[row.channel] || "未知"],
  ];
  if (fact?.action === "show")
    meta.push([
      "曝光依据",
      `露出 ${Math.round(fact.ratio * 100)}%，连续时长 ${fact.continuous_ms === undefined ? "未取得" : fact.continuous_ms + " ms"}`,
    ]);
  openPanel(
    trackName(row.object) + " · " + row.status,
    `${infoRows(meta)}
 ${row.issues.length ? `<div class="notice red">${row.issues.map((x) => issueLabels[x.issue] + (x.fields ? "　" + x.fields.join("、") : "")).join("，")}</div>` : ""}
 <details open class="app-observations"><summary>核验规则与独立操作事实</summary><pre>${safe(JSON.stringify({ rule, fact }, null, 2))}</pre></details>
 <details class="app-observations"><summary>查看对应的物理上报</summary><pre>${safe(
   JSON.stringify(
     row.reports.map((n) => t.input.reports[n - 1]),
     null,
     2,
   ),
 )}</pre></details>`,
    btn("关闭", "close", "outline"),
    "wide",
  );
}
function trackPlanPanel(id) {
  const plan = gesturePlan(id);
  openPanel(
    "动作模板 · " + id,
    `<p>仅预演，未操作设备。REPLACE 开头的控件标识需在授权测试环境映射。滑动、点击后应核对目标页面，采样不能证明连续曝光。</p>
 <div class="op-list">${plan.steps.map((step, i) => `<div><small>${i + 1}</small><b>${step.op}</b><span>${safe(step.id || step.direction || step.label || "返回上页")}</span></div>`).join("")}</div>`,
    btn("关闭", "close", "outline") +
      btn("导出控件映射", "trackmap", "outline") +
      btn("导出模板", "trackscript", "primary", "FileDown"),
    "wide",
  );
}
function trackingAction(act, arg) {
  if (act === "variant" || act === "trackcase") {
    const key = act === "variant" ? arg : trackDefault(arg);
    if (!Object.hasOwn(trackExamples, key)) throw Error("没有关联的端侧样例。");
    sampleKey = key;
    onlyGaps = false;
    closePanel();
    if (page === "tracking") render();
    else go("tracking");
    save();
    return true;
  }
  if (!act.startsWith("track")) return false;
  const t = trackingDetails(sampleKey),
    id = t.traceId;
  switch (act) {
    case "trackseq":
      void showSequence(t, arg);
      break;
    case "trackseqexport":
      exportSequence(t, arg);
      break;
    case "trackbranches":
    case "trackdiff":
    case "trackhtml":
    case "trackdevice":
    case "trackexecute":
      void harmonyAction(act, t);
      break;
    case "trackmap": {
      const controls = {};
      for (const step of gesturePlan(id).steps)
        for (const name of [step.id, step.container_id])
          if (name) controls[name.replace(/^REPLACE_/, "")] = name;
      saveAs(
        id + ".local.json",
        JSON.stringify(
          {
            traceId: id,
            caseNo: t.caseNo,
            revision: s.version,
            arkBuild: s.ark?.ref,
            device: "REPLACE_DEVICE",
            controls,
          },
          null,
          2,
        ),
      );
      break;
    }
    case "trackopen":
      el("local-result").click();
      break;
    case "trackfilter":
      onlyGaps = arg === "gaps";
      render();
      break;
    case "trackitem":
      trackDetail(Number(arg));
      break;
    case "trackslot": {
      const pos = String(Number(arg) + 1),
        i = t.rows.findIndex((x) => x.slot === pos && x.module === "grid" && x.event === "S003");
      if (i < 0)
        openPanel(
          "服务 " + pos + " · 未达阈值",
          "<p>本次演练露出 45%，低于示例阈值 50%，不计入应报实例。</p>",
          btn("关闭", "close", "outline"),
        );
      else trackDetail(i);
      break;
    }
    case "trackplan":
      trackPlanPanel(id);
      break;
    case "trackhistory":
      openPanel(
        "当前端包 · 演练记录",
        s.tracking
          .map((r) =>
            btn(
              `<span>${r.traceId}　${r.label}</span><span class="spacer"></span>${tag(trackLabels[r.data.verdict], labelTone(r.data))}`,
              "variant:" + r.variant,
              "linebtn",
            ),
          )
          .join("") || "<p>登记本轮样例后可在这里复查。</p>",
        btn("下载记录", "file:8", "primary", "Download"),
      );
      break;
    case "trackscript":
      saveAs(id + "-run.json", JSON.stringify(gesturePlan(id), null, 2));
      break;
    case "trackinput":
      saveAs(
        id + "-" + sampleKey + ".json",
        JSON.stringify(
          {
            traceId: id,
            caseNo: t.caseNo,
            revision: s.version,
            arkBuild: s.ark?.ref || null,
            ruleRef: "demo-0.2.0",
            runRef: "demo-" + sampleKey,
            input: t.input,
          },
          null,
          2,
        ),
      );
      break;
    case "trackresult":
      saveAs(
        t.caseNo + "-" + sampleKey + "-check.json",
        JSON.stringify(trackingSnapshot(s, sampleKey), null, 2),
      );
      break;
    case "trackrecord": {
      if (who !== "qa") {
        who = "qa";
        render();
      }
      dialogCtx = { kind: "tracking", role: who, expected: token(s, "tracking") };
      openPanel(
        "登记端侧打点演练",
        `<p>${t.caseNo}　${s.ark.ref}　${t.label}</p><p>${replayMode ? "本机将调用 Harmony Device 的离线 check，仅在复核结果与留存样例一致时登记。" : "使用已留存的离线插件结果。"}不会发送设备动作，也不会将结果改为自动化验收通过。</p>`,
        back() + btn("确认登记", "submit:" + sampleKey, "primary"),
      );
      break;
    }
    default:
      return false;
  }
  return true;
}

const hdPercent = (n) => (n === null ? "待核" : n + "%");
function hdTable(headers, rows) {
  return (
    '<div class="hd-scroll"><table><thead><tr>' +
    headers.map((v) => "<th>" + safe(v) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((row) => "<tr>" + row.map((v) => "<td>" + safe(v) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table></div>"
  );
}
function hdBranches(view) {
  return (
    "<p>各分支按独立动作预估，次数不累加。待复核项不计入确定的预期。</p>" +
    hdTable(
      ["场景分支", "运营", "运维", "H5", "已知应打", "待复核"],
      view.branches.map((b) => [
        b.name,
        b.channels.OPERATION || 0,
        b.channels.MAINTENANCE || 0,
        b.channels.H5 || 0,
        b.expected,
        b.review,
      ]),
    )
  );
}
function hdComparison(view) {
  const pair = hdTable(
    ["模拟版本", "应报", "逻辑实报", "物理上报", "符合率", "结论"],
    [view.before, view.after].map((r) => [
      r.name,
      r.expected,
      r.logical,
      r.physical,
      hdPercent(r.percent),
      trackLabels[r.verdict],
    ]),
  );
  if (!view.comparable)
    return pair + '<p class="hd-warning">证据不足，暂不判断版本回归。H5 还需云端明细核对。</p>';
  const rows = [];
  for (const [key, title] of [
    ["introduced", "新增"],
    ["resolved", "已解决"],
    ["persistent", "仍存在"],
  ])
    for (const item of view[key])
      rows.push([title, item.event, trackName(item.object), issueLabels[item.issue], item.count]);
  return (
    pair + (rows.length ? hdTable(["变化", "事件", "对象", "差异", "次数"], rows) : "<p>未发现差异变化。</p>")
  );
}
function hdReport(t, view) {
  const d = t.data;
  const summaries = d.by_step.map((row) => [
    channelNames[row.channel],
    row.step,
    row.expected,
    row.logical_reports,
    row.physical_reports,
    hdPercent(row.count_coverage_percent),
    hdPercent(row.match_percent),
  ]);
  const instances = t.rows.map((row) => [
    row.event,
    row.step,
    trackName(row.object),
    row.slot,
    row.pending ? "待核" : row.expected ? 1 : 0,
    row.reports.length,
    row.status,
  ]);
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>PaymentGo · ${safe(t.caseNo)} 核验报告</title>
  <style>body{font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;max-width:1000px;margin:36px auto;padding:0 20px;color:#192537}
  h1{font-size:26px}h2{margin:28px 0 10px;font-size:18px}strong{color:#174fb9}.hd-scroll{overflow:auto;margin:14px 0}
  th,td{padding:9px 12px;text-align:left;border-bottom:1px solid #dce2ed}table{width:100%;white-space:nowrap;border-collapse:collapse}th{background:#edf4ff}
  .hd-warning{color:#87560a}@media print{table{white-space:normal}th,td{padding:5px}.hd-scroll{overflow:visible}}</style>
  <strong>PaymentGo · Harmony Device 0.4.0</strong><h1>${safe(t.traceId)} · ${safe(t.label)}</h1>
  <p>${safe(t.caseNo)}　PRD v${safe(s.version)}　${safe(s.ark?.ref || "未绑定端包")}</p>
  <p>离线模拟数据 · ${safe(t.verdict)} · 本报告不代表真机验收或 HA 入库。</p>
  <h2>逐步核验</h2>${hdTable(["链路", "步骤", "应报", "逻辑实报", "物理上报", "数量覆盖", "严格符合"], summaries)}
  <h2>逐实例核验</h2>${hdTable(["事件", "步骤", "对象", "位置", "应报", "实报", "结论"], instances)}
  <h2>分支预估</h2>${hdBranches(view)}<h2>固定版本对比样例</h2>${hdComparison(view)}</html>`;
}

async function hdRequest(op, t, confirmation, extra = {}) {
  const expected = token(s, "tracking");
  const response = await fetch("/demo/harmony", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, traceId: t.traceId, role: who, expected, confirmation, ...extra }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "本机插件未返回结果。");
  if (
    expected !== token(s, "tracking") ||
    page !== "tracking" ||
    trackExamples[sampleKey].traceId !== t.traceId
  )
    throw Error("当前版本已切换，请重新核对。");
  return data;
}

async function harmonyAction(act, t) {
  const title =
    {
      trackbranches: "分支预估",
      trackdiff: "版本对比",
      trackhtml: "离线报告",
      trackdevice: "真机预演",
      trackexecute: "真机执行",
    }[act] +
    " · " +
    t.traceId;
  const confirmation = dialog.querySelector('[data-do="trackexecute"]')?.dataset.confirm;
  const device = act === "trackdevice" || act === "trackexecute";
  if (device && (!replayMode || who !== "qa" || document.body.dataset.deviceCase !== t.traceId)) return;
  if (act === "trackexecute" && !confirmation) return;
  const key = sampleKey;
  const pending =
    act === "trackexecute"
      ? "正在执行固定动作。关闭此窗口不会取消已发出的操作，请勿重复提交。"
      : "正在核对本机插件回执…";
  const online = device || replayMode;
  if (online) openPanel(title, "<p>" + pending + "</p>");
  const panel = dialog.querySelector(".dbody");
  const stillHere = () =>
    !online || (dialog.open && panel === dialog.querySelector(".dbody") && key === sampleKey);
  try {
    const op = act === "trackdevice" ? "preview" : act === "trackexecute" ? "execute" : "analysis";
    const view = online ? await hdRequest(op, t, confirmation) : harmony04.cases[t.traceId];
    if (!stillHere()) return;
    const close = btn("关闭", "close", "outline");
    if (act === "trackdevice") {
      openPanel(
        title,
        `<p>测试设备 ${safe(view.device)}　${safe(view.arkBuild)} · PRD v${safe(view.revision)}</p>
        <p>当前只预演。确认后将在这台设备执行以下操作，可能切换页面或打开服务。60 秒内仅可确认一次。</p>
        <div class="op-list">${view.steps.map((step, i) => `<div><small>${i + 1}</small><b>${safe(step.op)}</b><span>${safe([step.direction, step.container_id, step.id, step.label].filter(Boolean).join(" · ") || "返回上页")}</span></div>`).join("")}</div>`,
        btn("取消", "close", "outline") +
          btn(
            "确认在测试机执行",
            "trackexecute",
            "primary",
            "Play",
            'data-confirm="' + safe(view.confirmation) + '"',
          ),
        "wide",
      );
    } else if (act === "trackexecute") {
      openPanel(
        title,
        infoRows([
          ["设备", safe(view.device)],
          ["运行编号", safe(view.runId)],
          ["已完成动作", view.steps],
        ]) + "<p>操作已完成。轨迹保存在本机，打点与自动化验收仍须另行核对。</p>",
        close,
      );
    } else if (act === "trackhtml") {
      saveAs(t.caseNo + "-" + key + "-report.html", hdReport(t, view));
      if (online) closePanel();
    } else {
      const subtitle = online ? "本机插件复核 · 固定模拟样例" : "留存的 0.4.0 模拟结果";
      openPanel(
        title,
        '<p class="meta">' +
          subtitle +
          "</p>" +
          (act === "trackbranches" ? hdBranches(view) : hdComparison(view)),
        close + btn("导出离线报告", "trackhtml", "primary", "FileDown"),
        "wide",
      );
    }
  } catch (error) {
    if (stillHere()) openPanel(title, "<p>" + safe(error.message) + "</p>", btn("关闭", "close", "outline"));
  }
}
