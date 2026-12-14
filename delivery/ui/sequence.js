/** Compare only after a separate forecast has been produced for this case and revision. */
let activeSequence = null;
const seqOpLabels = {
  mark: "标记",
  wait_for: "等待控件",
  swipe: "滑动",
  swipe_until: "滑动查找",
  observe: "观察控件",
  tap: "点击",
  back: "返回",
};
function seqEvent(row) {
  if (!row) return "—";
  return (
    safe(row.event) +
    " · " +
    safe(trackName(row.object)) +
    "<small>" +
    safe(channelNames[row.channel] || row.channel) +
    " / " +
    safe(moduleNames[row.module] || row.module) +
    " · " +
    safe(row.step) +
    "</small>"
  );
}
function seqMessage(data) {
  if (data.phase === "forecast")
    return `<div class="seq-message">已生成 ${data.expected} 个预期事件。尚未读取实际打点。${data.needs_review.length ? "有待复核的触发条件。" : ""}</div>`;
  const first = data.first_difference;
  const why = data.alert ? "序列异常告警" : data.verdict === "PASS" ? "打点序列一致" : "证据不足，暂不判定";
  const expected = first?.expected_pos,
    actual = first?.actual_pos;
  const position = first ? " · 首处分歧 #" + (actual || expected) : "";
  const lines = data.alerts
    .map((item) => {
      const desc = [
        issueLabels[item.issue] || "差异",
        item.event,
        trackName(item.object),
        item.expected_pos ? "预期 #" + item.expected_pos : "",
        item.actual_pos ? "实报 #" + item.actual_pos : "",
      ];
      return "<li>" + safe(desc.filter(Boolean).join(" · ")) + "</li>";
    })
    .join("");
  const review = data.needs_review.length
    ? "<p>有 " + data.needs_review.length + " 项待复核，需确认采集完整性、触发条件或事件顺序。</p>"
    : "";
  return `<div role="${data.alert ? "alert" : "status"}" class="seq-message ${labelTone(data)}">
    <b>${why}${position}</b><span>应打 ${data.expected} · 实打 ${data.logical_reports} · 物理上报 ${data.physical_reports}</span>
    ${lines ? "<ul>" + lines + "</ul>" : ""}${review}</div>`;
}
function renderSequence(t, data, source, imported = false) {
  const waiting = data.phase === "forecast";
  const actual = waiting ? [] : data.observed;
  const first = data.first_difference;
  const rows = Array.from({ length: Math.max(data.predicted.length, actual.length) }, (_, index) => {
    const n = index + 1;
    return `<div class="seq-row"><span>${n}</span><div class="${n === first?.expected_pos ? "seq-warn" : ""}">${seqEvent(data.predicted[index])}</div><div class="${n === first?.actual_pos ? "seq-warn" : ""}">${waiting ? "待比对" : seqEvent(actual[index])}</div></div>`;
  }).join("");
  const gestures = imported ? [] : gesturePlan(t.traceId).steps;
  const operationText = (step) => {
    const target = gestures[step.operation - 1];
    if (!target) return step.step;
    const directions = { up: "向上", down: "向下", right: "向右", left: "向左" };
    const detail = [directions[target.direction], target.id?.replace(/^REPLACE_/, ""), target.label]
      .filter(Boolean)
      .join(" ");
    return detail || step.step;
  };
  const moves = data.steps
    .map(
      (step) =>
        `<div><small>${step.operation}</small><b>${safe(seqOpLabels[step.op] || step.op)}</b><span>${safe(operationText(step))} · 应打 ${step.expected}</span></div>`,
    )
    .join("");
  const choices = imported
    ? ""
    : '<div class="hd-controls">' +
      btn("比对本例实报", "trackseq:sample", "primary", "ListChecks") +
      (sampleKey === "equal"
        ? btn("仅交换顺序", "trackseq:swapped", "outline", "ArrowRight") +
          btn("正常顺序", "trackseq:normal", "outline", "Check")
        : "") +
      "</div>";
  const actions = imported
    ? btn("关闭", "close", "outline")
    : btn("导出预测输入", "trackseqexport:plan", "outline", "Download") +
      (waiting ? "" : btn("导出实报样例", "trackseqexport:actual", "outline", "FileDown")) +
      btn(waiting ? "导出预测清单" : "导出比对结果", "trackseqexport:result", "outline", "FileDown");
  openPanel(
    "打点序列 · " + t.traceId,
    `<p class="meta">${safe(source)} · 预测编号 ${safe(data.prediction_id.slice(0, 12))}</p>
    <details class="seq-steps"><summary>${data.steps.length} 步操作，${data.steps.filter((step) => step.expected).length} 步触发打点</summary>
    <div class="op-list">${moves}</div></details>
    ${choices}${seqMessage(data)}
    <div class="seq-list"><div class="seq-row seq-header"><span>#</span><div>预测序列</div><div>实际序列</div></div>${rows}</div>
    <p class="meta">按原始位置展示，标色为首处分歧。对齐后再判断漏报、重报与错序。此结果不参与自动签收。</p>`,
    actions,
    "wide",
  );
}
async function showSequence(t, variant) {
  const key = sampleKey,
    scope = token(s, "tracking"),
    stored = sequenceRecords[key];
  if (variant === "forecast") activeSequence = null;
  else if (!activeSequence || activeSequence.scope !== scope || activeSequence.key !== key) {
    openPanel("请重新预测", "<p>当前用例或端包已变化。</p>", btn("重新预测", "trackseq:forecast", "primary"));
    return;
  }
  const prediction_id = activeSequence?.data.prediction_id;
  openPanel("打点序列 · " + t.traceId, "<p>正在计算…</p>");
  const panel = dialog.querySelector(".dbody");
  const current = () => dialog.open && panel === dialog.querySelector(".dbody") && sampleKey === key;
  try {
    const data = replayMode
      ? await hdRequest("sequence", t, undefined, { key, variant, prediction_id })
      : variant === "forecast"
        ? stored.forecast
        : { ...stored.forecast, ...stored[variant] };
    if (!current()) return;
    if (scope !== token(s, "tracking") || (prediction_id && data.prediction_id !== prediction_id))
      throw Error("预测编号或端包已变化，请重新预测。");
    activeSequence = { key, scope, data, variant };
    const variantLabel = { forecast: "操作预测", sample: t.label, normal: "正常顺序", swapped: "仅交换顺序" }[
      variant
    ];
    renderSequence(t, data, (replayMode ? "本机插件" : "离线回放") + " · 模拟数据 · " + variantLabel);
  } catch (err) {
    if (current())
      openPanel(
        "未完成序列核验",
        "<p>" + safe(err.message) + " 请确认已安装 Harmony Device 0.5.0。</p>",
        btn("关闭", "close", "outline"),
      );
  }
}
function exportSequence(t, kind) {
  if (!activeSequence || activeSequence.key !== sampleKey || activeSequence.scope !== token(s, "tracking"))
    throw Error("用例已变化，请重新预测。");
  if (kind === "actual") {
    if (activeSequence.data.phase !== "comparison") throw Error("请先执行比对。");
    const actual = sequenceActual(sampleKey, activeSequence.variant, activeSequence.data.prediction_id);
    saveAs(t.traceId + "-sequence-actual.json", JSON.stringify(actual, null, 2));
    return;
  }
  const record = {
    traceId: t.traceId,
    caseNo: t.caseNo,
    revision: s.version,
    arkBuild: s.ark?.ref || null,
    runRef: "sequence-" + sampleKey,
    ruleRef: "demo-0.2.0",
  };
  if (kind === "plan") record.input = sequenceInput(sampleKey);
  else
    Object.assign(record, {
      mode: "local-sequence",
      automationAccepted: false,
      simulation: true,
      data: activeSequence.data,
    });
  saveAs(t.traceId + "-sequence-" + kind + ".json", JSON.stringify(record, null, 2));
}
function showImportedSequence(t, data) {
  const list = (k) => Array.isArray(data[k]) && data[k].length <= 1000;
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  if (
    !data ||
    !["comparison", "forecast"].includes(data.phase) ||
    !/^[a-f0-9]{64}$/.test(data.prediction_id) ||
    !["PREDICTED", "PASS", "FAIL", "UNVERIFIED"].includes(data.verdict) ||
    !["alerts", "predicted", "needs_review", "steps"].every(list) ||
    data.predicted.length !== data.expected ||
    data.alert !== Boolean(data.alerts.length) ||
    data.alert !== (data.verdict === "FAIL") ||
    data.steps.some((row) => !count(row.operation) || !count(row.expected)) ||
    (data.first_difference &&
      [data.first_difference.expected_pos, data.first_difference.actual_pos].some(
        (n) => n !== null && !count(n),
      )) ||
    (data.phase === "comparison" &&
      (!list("observed") || data.observed.length !== data.logical_reports || !count(data.physical_reports)))
  )
    throw Error();
  renderSequence(t, data, "本地回执 · 来源未经核实", true);
}
