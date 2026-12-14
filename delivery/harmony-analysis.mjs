/** Inputs are derived from fixture facts only. The Python plugin owns scoring. */
import { trackDefault, trackExamples } from "./harmony-fixtures.mjs";

export function branchInput(id) {
  const input = trackExamples[trackDefault(id)]?.input;
  if (!input) throw Error("没有该端侧用例。");
  const { rules, facts } = input;
  const branches = [];
  const add = (name, path) => branches.push({ name, facts: path });
  switch (id) {
    case "TC-41":
      add("曝光并点击", facts);
      add(
        "仅曝光",
        facts.filter((f) => f.action !== "click"),
      );
      add(
        "仅填充三个服务",
        facts.filter((f) => f.module !== "grid" || Number(f.slot) <= 3),
      );
      add("连续时长未知", trackExamples.exposure.input.facts);
      break;
    case "TC-42":
      add("完成请求并进入H5", facts);
      add(
        "未打开H5",
        facts.filter((f) => f.action !== "enter"),
      );
      break;
    case "TC-31":
      add("首次达标", facts);
      add(
        "曝光未达标",
        facts.map((f) => ({ ...f, ratio: 0.25 })),
      );
      break;
    case "TC-32":
      add("退出后重入", facts);
      add("未重入", facts.slice(0, 1));
      break;
  }
  return { rules, branches };
}

export function samplePair(id) {
  const example = (key) => trackExamples[key].input;
  switch (id) {
    case "TC-41":
      return ["漏重相抵", "合并上报", example("equal"), example("batch")];
    case "TC-42":
      return ["运维缺参", "补齐运维参数", example("param"), example("h5")];
    case "TC-31":
      return ["刷新重报", "同次刷新去重", example("repeated"), example("refresh")];
    case "TC-32": {
      const next = example("reenter");
      return ["缺少重入曝光", "重入后达标", { ...next, reports: next.reports.slice(0, 1) }, next];
    }
    default:
      throw Error("没有该端侧用例。");
  }
}

export function summarizeAnalysis(plan, diff, before, after) {
  const stats = (row) => ({
    verdict: row.verdict,
    expected: row.expected,
    logical: row.logical_reports,
    physical: row.physical_reports,
    matched: row.matched,
    percent: row.match_percent,
  });
  return {
    branches: plan.branches.map((b) => ({
      name: b.name,
      expected: b.expected,
      channels: b.by_channel,
      review: b.needs_review.length,
    })),
    before: { name: before, ...stats(diff.before) },
    after: { name: after, ...stats(diff.after) },
    comparable: diff.comparable,
    reasons: diff.reasons,
    ...(diff.comparable
      ? { introduced: diff.introduced, resolved: diff.resolved, persistent: diff.persistent }
      : {}),
  };
}
