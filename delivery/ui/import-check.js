/** Local, transient view. Never persists imported report text or treats it as an approval. */
document.addEventListener("change", async (event) => {
  if (event.target.id !== "local-result") return;
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  const key = sampleKey, owner = workKey();
  try {
    if (file.size > 2 * 1024 * 1024) throw Error();
    const value = JSON.parse(await file.text());
    if (owner !== workKey() || page !== "tracking" || sampleKey !== key) return;
    const t = trackingDetails(key);
    const data = value?.data;
    if (value?.mode === "local-sequence") {
      if (
        !s.ark ||
        value.traceId !== t.traceId ||
        value.caseNo !== t.caseNo ||
        value.arkBuild !== s.ark.ref ||
        value.revision !== s.version ||
        value.automationAccepted !== false
      )
        throw Error("核验结果归属不符。");
      showImportedSequence(t, data);
      return;
    }
    const slots = [
      "expected",
      "logical_reports",
      "physical_reports",
      "matched",
      "missing",
      "duplicate",
      "unexpected",
      "invalid_params",
    ];
    if (
      !data ||
      !Object.hasOwn(trackLabels, data.verdict) ||
      !slots.every((k) => Number.isSafeInteger(data[k]) && data[k] >= 0) ||
      !Array.isArray(data.issues) ||
      data.matched > data.expected ||
      data.matched > data.logical_reports ||
      value.automationAccepted !== false ||
      !(value.mode === "local-review" || value.simulation === true)
    )
      throw Error();
    const bound =
      Boolean(s.ark) &&
      value.arkBuild === s.ark.ref &&
      value.traceId === t.traceId &&
      value.caseNo === t.caseNo &&
      value.revision === s.version;
    if (!bound) {
      openPanel(
        "摘要归属不符",
        "<p>请核对用例编号、端包和 PRD 快照。该文件未附加到当前任务。</p>",
        btn("关闭", "close", "outline"),
      );
      return;
    }
    const counts = [
      ["用例", t.caseNo],
      ["端包", safe(value.arkBuild)],
      ["文件声明", safe(data.verdict)],
      ["应报 / 匹配", data.expected + " / " + data.matched],
      ["逻辑 / 物理", data.logical_reports + " / " + data.physical_reports],
      ["漏报 / 重报", data.missing + " / " + data.duplicate],
      ["多报 / 参数错", data.unexpected + " / " + data.invalid_params],
    ];
    if (Object.hasOwn(data, "by_step")) {
      if (
        !Array.isArray(data.by_step) ||
        ![data.count_matched, data.time_window, data.out_of_order, data.deduplicated].every(
          (v) => Number.isSafeInteger(v) && v >= 0,
        )
      )
        throw Error();
      counts.push(
        ["按实例计数匹配", String(data.count_matched)],
        ["时间越界 / 顺序错", data.time_window + " / " + data.out_of_order],
        ["去重排除", String(data.deduplicated)],
      );
      for (const step of data.by_step.slice(0, 40)) {
        if (
          typeof step.step !== "string" ||
          typeof step.channel !== "string" ||
          !Object.hasOwn(channelNames, step.channel) ||
          ![step.expected, step.logical_reports, step.matched].every((v) => Number.isSafeInteger(v) && v >= 0)
        )
          throw Error();
        counts.push([
          channelNames[step.channel] + " · " + safe(step.step.slice(0, 72)),
          "应报 " + step.expected + "　实报 " + step.logical_reports + "　符合 " + step.matched,
        ]);
      }
    }
    const issues = data.issues
      .slice(0, 40)
      .map((i) => [
        Object.hasOwn(issueLabels, i.issue) ? issueLabels[i.issue] : "未识别",
        safe(
          [i.event, i.module, i.object, i.slot]
            .map((v) => (typeof v === "string" ? v.slice(0, 72) : "—"))
            .join(" / "),
        ),
      ]);
    openPanel(
      "本地摘要 · 只读预览",
      `<p>来源与完整性未核实，仅查看文件中的计数。不会同步、写入演练记录或作为验收结论。</p>${infoRows(counts)}${issues.length ? `<h4>文件中的差异（最多 40 项）</h4>${infoRows(issues)}` : ""}`,
      btn("关闭", "close", "outline"),
    );
  } catch (err) {
    if (owner !== workKey() || page !== "tracking" || sampleKey !== key) return;
    openPanel(
      "无法读取核验摘要",
      "<p>请选择此页面导出的本例对账结果，或使用 PC 适配器生成的 JSON 摘要，文件最大 2 MiB。</p>",
      btn("关闭", "close", "outline"),
    );
  }
});
