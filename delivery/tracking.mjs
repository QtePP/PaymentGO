/** The offline view only replays reviewed synthetic plugin data. No device pass or delivery approval. */
import { trackExamples, trackCases, gesturePlan } from "./harmony-fixtures.mjs";
import { trackChecks } from "./harmony-records.mjs";
import { harmony04 } from "./harmony-v04.mjs";
import { caseNumber } from "./case-design.mjs";
export const trackLabels = { PASS: "样例匹配", FAIL: "发现差异", UNVERIFIED: "待核对" };
export const issueLabels = {
  missing: "漏报",
  duplicate: "重报",
  unexpected: "多报",
  invalid_params: "参数不符",
  time_window:"时间越界",
  out_of_order:"顺序错误",
};
export const trackIdentity = ["channel", "step", "event", "page", "module", "object", "slot"];
const trackKey = (obj) => JSON.stringify(trackIdentity.map((k) => obj[k]));
export function trackingDetails(key) {
  if (!Object.hasOwn(trackExamples, key)) throw Error("找不到对应打点演练。");
  const { traceId, label, input } = trackExamples[key],
    data = trackChecks[key] && {...trackChecks[key], ...harmony04.extra[key]};
  if (!data) throw Error("没有对应插件回执。");
  const instances = new Map();
  const ensure = (item) => {
    const id = trackKey(item);
    if (!instances.has(id))
      instances.set(id, {
        ...Object.fromEntries(trackIdentity.map((k) => [k, item[k]])),
        expected: false,
        reports: [],
        issues: [],
        pending: false,
      });
    return instances.get(id);
  };
  for (const item of data.instances) ensure(item).expected = true;
  for (const item of data.needs_review) ensure(item).pending = true;
  input.reports.forEach((row, n) => {
    for (const child of row.instances || [{}]) ensure({ ...row, ...child }).reports.push(n + 1);
  });
  for (const issue of data.issues) ensure(issue).issues.push(issue);
  const rows = [...instances.values()].map((x) => {
    const pending = x.pending || !["VERIFIED_INPUT", "FIXTURE"].includes(data.evidence[x.channel]);
    const state = x.issues.length ? "issue" : pending ? "pending" : "match";
    return {
      ...x,
      state,
      status:
        state === "pending"
          ? "待核对"
          : state === "issue"
            ? x.issues.map((i) => issueLabels[i.issue]).join("、")
            : "匹配",
    };
  });
  return { traceId, label, input, data, rows, caseNo: caseNumber(traceId), verdict: trackLabels[data.verdict] };
}
export function trackingSnapshot(s, key) {
  const { traceId, label, data, caseNo } = trackingDetails(key);
  return {
    caseNo,
    traceId,
    label,
    variant: key,
    revision: s.version,
    arkBuild: s.ark?.ref || null,
    engine: "Harmony Device 0.4.0",
    data,
    simulation: true,
    deviceContacted: false,
    automationAccepted: false,
  };
}
export const trackingSummary = (s) => ({
  mode: "fixture",
  cases: trackCases.map((traceId) => ({
    traceId,
    caseNo: caseNumber(traceId),
    samples: Object.keys(trackExamples).filter((key) => trackExamples[key].traceId === traceId),
  })),
  records: s.tracking,
  automationAccepted: false,
});
export function trackingMarkdown(s) {
  const list = s.tracking.map((rec) => {
    const d = rec.data;
    return `### ${rec.traceId}　${rec.caseNo}　${rec.label}

${rec.arkBuild}　PRD v${rec.revision}　${trackLabels[d.verdict]}（${d.verdict}）

应报 ${d.expected}，逻辑实报 ${d.logical_reports}，物理上报 ${d.physical_reports}，匹配 ${d.matched}。匹配率为 ${d.match_percent === null ? "证据不足，不计算" : d.match_percent + "%"}。

${Object.entries(d.evidence)
  .map(([c, v]) => c + " / " + v)
  .join("，")}

${d.issues.map((i) => `- ${issueLabels[i.issue]}　${i.event} / ${i.module} / ${i.object} / 槽位 ${i.slot}　${i.fields?.join("、") || ""}`.trim()).join("\n")}
${d.needs_review.map((i) => "- 需复核　" + i.object + " / " + i.reason).join("\n")}`.trim();
  });
  return `# 端侧打点核验记录

本页记录本轮构建的离线演练结果。打点结论独立于端侧自动化验收、云龙执行与最终交付。任何模拟匹配都不能证明真机操作成功或 HA 入库。

${list.join("\n\n") || "当前构建尚未记录打点演练。"}

## 复核方式

独立操作事实决定预期。按链路、步骤、事件、页面、模块、对象和资源位对账，批次先展开。按 verdict 核对结论，不能从命令成功、总数相等或匹配率单独推导通过。曝光阈值及点位映射是示例。HiLog、采样或缺失云端证据均不足以判通过。
`;
}
