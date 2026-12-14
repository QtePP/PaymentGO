import { acceptanceSource, usesOntology } from "./knowledge.mjs";
import { cacheLimit } from "./limits.mjs";
import { cloudFixture, deviceFixture, evaluateCloud, evaluateDevice } from "./evidence.mjs";

/** This module projects the PG-248 evidence slots. Only the exported Python verifier runs SHACL. */
export const reviewOutcomes = {
  EVIDENCE_REQUIRED: ["待补证", "amber"],
  CLOUD_MISMATCH: ["云侧不符", "red"],
  DEVICE_MISMATCH: ["端侧不符", "red"],
  REVIEW: ["待人工复核", "green"],
};
export const acceptanceTrials = [
  ["aligned", "两端材料一致", "passed", "matched", "REVIEW"],
  ["identity", "回读缺少 tcId", "missing", "matched", "EVIDENCE_REQUIRED"],
  ["pushed", "只完成推送和回读", "pushed", "matched", "EVIDENCE_REQUIRED"],
  ["changed", "回读断言被改动", "changed", "matched", "CLOUD_MISMATCH"],
  ["clone", "参考用例返回 0", "clone", "matched", "CLOUD_MISMATCH"],
  ["failed", "目标用例执行失败", "failed", "matched", "CLOUD_MISMATCH"],
  ["swapped", "两次打点顺序颠倒", "passed", "swapped", "DEVICE_MISMATCH"],
  ["duplicate", "漏报和重报相抵", "passed", "duplicate", "DEVICE_MISMATCH"],
  ["missing", "缺少一次打点", "passed", "missing", "DEVICE_MISMATCH"],
].map(([key, label, cloud, device, expected]) => ({ key, label, cloud, device, expected }));

export function canInspect(req) {
  return (
    req?.id === "PG-248" &&
    req.workspaceId === "ws-pg-248" &&
    req.version === "v2.2" &&
    usesOntology(req, acceptanceSource)
  );
}
export function methodScope(req) {
  return [
    req.id,
    req.workspaceId,
    req.version,
    req.revision ?? 1,
    req.assets?.rev ?? 1,
    cacheLimit(req) ?? "?",
    acceptanceSource.version,
  ].join("/");
}

/** Use the same two source reports as the evidence tab. A counterexample never edits those reports. */
export function acceptanceSample(req, review, example = "current") {
  if (!canInspect(req)) throw Error("请先在 PG-248 需求工作区绑定负一屏端云验收本体。");
  const revision = req.revision ?? 1;
  const trial = acceptanceTrials.find((row) => row.key === example);
  if (example !== "current" && !trial) throw Error("此回放样例不存在。");
  const stale =
    !cacheLimit(req) ||
    (!trial &&
      !!review &&
      Boolean(
        review.stale ||
        review.reqId !== req.id ||
        review.workspaceId !== req.workspaceId ||
        review.version !== req.version ||
        (review.revision ?? 1) !== revision,
      ));
  const concrete = trial || review || { cloud: "passed", device: "matched" };
  return {
    schema: "urn:paymentgo:acceptance:1",
    reqId: req.id,
    workspaceId: req.workspaceId,
    version: req.version,
    revision,
    expiresAfterSec: cacheLimit(req),
    stale,
    cloud: stale ? null : cloudFixture(req.id, concrete.cloud, req),
    device: stale ? null : deviceFixture(req.id, concrete.device, req),
  };
}

export function inspectSample(req, sample) {
  const empty = (reason) => ({ code: "EVIDENCE_REQUIRED", reasons: [reason], accepted: false });
  if (
    !canInspect(req) ||
    sample?.schema !== "urn:paymentgo:acceptance:1" ||
    sample.reqId !== req.id ||
    sample.workspaceId !== req.workspaceId ||
    sample.version !== req.version ||
    sample.revision !== (req.revision ?? 1) ||
    sample.expiresAfterSec !== cacheLimit(req)
  )
    return empty("证据所属需求或修订不匹配。");
  if (!sample.expiresAfterSec) return empty("PRD 没有唯一的缓存过期时限，请先澄清。");
  if (sample.stale || !sample.cloud || !sample.device)
    return empty("口径已变更，旧凭证已失效。请按新修订复测。");
  const cloud = evaluateCloud(req.id, sample.cloud, req);
  const device = evaluateDevice(req.id, sample.device);
  const { readback, execution } = sample.cloud;
  const code =
    !readback?.tcId || !readback.number || !execution?.taskId
      ? "EVIDENCE_REQUIRED"
      : !cloud.passed
        ? "CLOUD_MISMATCH"
        : !device.matched
          ? "DEVICE_MISMATCH"
          : "REVIEW";
  return { code, cloud, device, reasons: [...cloud.reasons, ...device.reasons], accepted: false };
}

export function replayMethod(req) {
  if (!canInspect(req) || !cacheLimit(req)) throw Error("请先核对本体绑定和时限。");
  const checks = acceptanceTrials.map((trial) => {
    const sample = acceptanceSample(req, null, trial.key);
    const { code } = inspectSample(req, sample);
    return { key: trial.key, code, matched: code === trial.expected };
  });
  return { scope: methodScope(req), checks };
}

/** Method acknowledgement is separate from the test review and invalid after any baseline change. */
export function confirmMethod(req, test, member) {
  const current = replayMethod(req);
  if (
    !member?.name ||
    test?.scope !== current.scope ||
    !current.checks.every((c) => c.matched) ||
    JSON.stringify(test?.checks) !== JSON.stringify(current.checks)
  )
    throw Error("检查范围已变化，请重新回放。");
  req.methodReview = {
    scope: current.scope,
    reviewer: member.name,
    total: current.checks.length,
    at: new Date().toISOString(),
  };
}

export function acceptanceBlocks(req, review, query) {
  if (
    !canInspect(req) ||
    !/本体|ontology|\bowl\b|云龙|用例|打点|验收|弱网|缓存|过期|通勤|APITest/i.test(query)
  )
    return [];
  const sample = acceptanceSample(req, review);
  const { code, reasons, cloud, device } = inspectSample(req, sample);
  const [state, tone] = reviewOutcomes[code];
  return [
    {
      type: "heading",
      title: "本体依据 · 负一屏端云验收",
      body: "PG-248 · R" + sample.revision + " · 读取当前验收页的演练材料",
    },
    {
      type: "steps",
      items: [
        {
          label: "缓存时限",
          value: sample.expiresAfterSec ? sample.expiresAfterSec + " 秒" : "待澄清",
          sub: "从 PRD 提取，核对 expiresAfterSec。",
        },
        {
          label: "云侧用例",
          value: !cloud ? "待补证" : cloud.passed ? "目标一致" : "需核对",
          sub: "回读、任务、实跑断言与日志分开确认。",
        },
        {
          label: "端侧顺序",
          value: !device ? "待补证" : device.matched ? "顺序一致" : "打点有差异",
          sub: "按操作序列逐项比对，漏报和重报不能抵消。",
        },
      ],
    },
    { type: "note", tone, text: state + " · " + (reasons[0] || "仅预检材料，测试确认在验收页单独记录。") },
  ];
}
