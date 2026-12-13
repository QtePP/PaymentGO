/** Local, transient view. Never persists imported report text or treats it as an approval. */
document.addEventListener("change", async (event) => {
  if (event.target.id !== "local-result") return;
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  const key = sampleKey;
  try {
    if (file.size > 2 * 1024 * 1024) throw Error();
    const value = JSON.parse(await file.text());
    if (page !== "tracking" || sampleKey !== key) return;
    const t = trackingDetails(key);
    const data = value?.data;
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
    openPanel(
      "无法读取核验摘要",
      "<p>请选择此页面导出的本例对账结果，或使用 PC 适配器生成的 JSON 摘要，文件最大 2 MiB。</p>",
      btn("关闭", "close", "outline"),
    );
  }
});
