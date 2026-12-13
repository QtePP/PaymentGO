/** 云龙演练适配层。caseNo、buildRef、readbackRef 和 executed 是本地对照字段。 */
import { caseNumber } from "./case-design.mjs";
export const slotNames = ["taskReport", "screenshotEvidence", "deviceLogEvidence"];
export const emptySlots = () => Object.fromEntries(slotNames.map((k) => [k, null]));
export const pushSamples = {
  normal: "完整回读",
  noId: "缺少 tcId",
  noNumber: "缺少 number",
  emptyNodes: "回读节点数为 0",
  noSteps: "未回读步骤",
  wrongSteps: "回读到参考步骤",
  wrongPoint: "断言值不符",
};
export const executionSamples = {
  normal: "目标用例与断言一致",
  clone: "结果为 0，实跑参考用例",
  copied: "编号一致，实跑参考步骤",
  changed: "编号一致，执行断言不同",
  cause: "结果为 0，含失败原因",
  running: "任务尚未结束",
  noLogs: "任务缺少日志",
};
const filled = (x) => typeof x === "string" && x.trim().length > 0;
const goodId = (x) => filled(x) || (Number.isSafeInteger(x) && x > 0);
const list = (x) => (Array.isArray(x) ? x : []);
const sole = (xs) => (xs.length === 1 ? xs[0] : null);
const zero = (x) => x === 0 || x === "0";
const emptyCause = (x) => x === "" || x === null || (Array.isArray(x) && x.length === 0);
const hasLogs = (x) => filled(x) || list(x).some(filled);
const exact = (x, y) => {
  if (Object.is(x, y)) return true;
  if (Array.isArray(y)) return Array.isArray(x) && x.length === y.length && y.every((v, i) => exact(x[i], v));
  if (!y || !x || typeof y !== "object" || typeof x !== "object" || Array.isArray(x)) return false;
  return (
    Object.keys(x).length === Object.keys(y).length &&
    Object.keys(y).every((k) => Object.hasOwn(x, k) && exact(x[k], y[k]))
  );
};
/** Independent reviewed targets, never inferred from a successful task or an imported readback. */
export function targets(s) {
  const ttl = s.minutes * 60;
  return [
    ["TC-20", "查询估时", "ttlSec", "eq", ttl],
    ["TC-27", "核对生成时间", "generatedAtMs", "digits", 13],
    ["TC-28", "重读同一缓存", "expiresAfterSec", "eq", ttl],
  ].map(([traceId, action, property, comparison, value], i) => ({
    traceId,
    caseNo: caseNumber(traceId),
    tcId: "YL-" + s.version + "0" + (41 + i),
    number: "COMMUTE-" + traceId.slice(-2),
    aw_instance: [{ action, cardId: "commute-demo" }],
    check_point_list: [{ property, comparison, value }],
  }));
}
function compareDefinition(actual, target) {
  const steps = exact(actual?.aw_instance, target.aw_instance);
  const assertions = exact(actual?.check_point_list, target.check_point_list);
  return { steps, assertions };
}
export function inspectCloud(s) {
  return assessCloud({
    targets: targets(s),
    revision: s.version,
    buildRef: s.java?.v === s.version && s.se === s.version ? s.java.ref : null,
    pushAndContent: s.apiPush,
    execution: s.apiTest,
  });
}
/** Accepts reviewed target definitions and independently normalized readback and execution records. */
export function assessCloud({
  targets: catalog,
  revision,
  buildRef: build,
  pushAndContent: push,
  execution: run,
}) {
  const unique = (k) => new Set(catalog.map((t) => t?.[k])).size === catalog.length;
  const validTarget = (t) =>
    filled(t?.caseNo) &&
    goodId(t.tcId) &&
    goodId(t.number) &&
    list(t.aw_instance).length > 0 &&
    t.aw_instance.every(
      (step) => step && typeof step === "object" && !Array.isArray(step) && Object.keys(step).length > 0,
    ) &&
    list(t.check_point_list).length > 0 &&
    t.check_point_list.every(
      (p) =>
        filled(p?.property) &&
        filled(p.comparison) &&
        Object.hasOwn(p, "value") &&
        (p.value === null || ["string", "boolean"].includes(typeof p.value) || Number.isFinite(p.value)),
    );
  if (!list(catalog).length || !catalog.every(validTarget) || !["caseNo", "tcId", "number"].every(unique))
    throw Error("目标用例缺失、重复或定义不完整，无法核对报告。");
  const submitted = list(push?.cases),
    executions = list(run?.caseResults);
  const validScope = filled(build) && Number.isSafeInteger(revision) && revision > 0;
  const pushBound = validScope && filled(push?.id) && push.buildRef === build && push.revision === revision;
  const runBound =
    pushBound &&
    goodId(run?.taskId) &&
    run.buildRef === build &&
    run.revision === revision &&
    run.readbackRef === push.id;
  const rows = catalog.map((target) => {
    const read = sole(submitted.filter((c) => c?.caseNo === target.caseNo));
    const result = sole(executions.filter((c) => c?.caseNo === target.caseNo));
    const matches = (x, set) =>
      goodId(x?.tcId) &&
      x.tcId === target.tcId &&
      x.number === target.number &&
      set.filter((y) => y?.tcId === target.tcId || y?.number === target.number).length === 1;
    const pushed = pushBound && push.identitySource === "v3" && matches(read, submitted);
    const content = compareDefinition(read, target),
      executed = compareDefinition(result?.executed, target);
    const readIssue = !push
      ? "尚无推送回读"
      : !pushBound
        ? "回读与当前构建或版本不符"
        : !read
          ? "缺少或重复回读"
          : !goodId(read.tcId)
            ? "缺少 tcId"
            : !goodId(read.number)
              ? "缺少 number"
              : !pushed
                ? "用例身份来源不符或重复"
                : push.definitionSource !== "v1"
                  ? "缺少 v1 步骤回读"
                  : !Number.isInteger(read.nodes) || read.nodes < 1
                    ? "回读节点为空或未确认"
                    : !content.steps
                      ? "步骤缺失或与目标不符"
                      : !content.assertions
                        ? "断言缺失或与目标不符"
                        : "";
    const runIssue = !run
      ? "尚无执行报告"
      : readIssue
        ? "目标内容未核实"
        : !goodId(run.taskId)
          ? "缺少 taskId"
          : !runBound
            ? "任务与回读版本不符"
            : run.taskStatus !== "completed"
              ? "任务终态尚未确认"
              : !result
                ? "缺少或重复执行项"
                : !matches(result, executions)
                  ? "执行用例身份不符"
                  : !executed.steps
                    ? "执行步骤与目标不符"
                    : !executed.assertions
                      ? "执行断言与目标不符"
                      : !hasLogs(result.logs)
                        ? "缺少执行日志"
                        : !Object.hasOwn(result, "failureCause")
                          ? "缺少 failureCause"
                          : !filled(result.result) && !Number.isFinite(result.result)
                            ? "缺少有效 result"
                            : "";
    const failed = !runIssue && (!zero(result.result) || !emptyCause(result.failureCause));
    const reason =
      runIssue || (failed ? (!emptyCause(result.failureCause) ? "存在失败原因" : "执行结果非零") : "");
    return { target, read, result, pushed, readIssue, content, executed, reason, failed, pass: !reason };
  });
  const pushed = rows.filter((x) => x.pushed).length;
  const matched = rows.filter((x) => !x.readIssue).length;
  const passed = rows.filter((x) => x.pass).length;
  const count = rows.length;
  const contentOK = matched === count && submitted.length === count;
  const outcomeOK = contentOK && passed === count && executions.length === count;
  const failed = contentOK && rows.some((x) => x.failed);
  const pushLabel = !push ? "待回读" : contentOK ? "内容一致" : pushed < count ? "推送未确认" : "内容待核对";
  const runLabel = !run ? "未执行" : outcomeOK ? "执行通过" : failed ? "执行失败" : "证据不足";
  const issue =
    (!contentOK && (rows.find((x) => x.readIssue)?.readIssue || "回读集合不匹配")) ||
    (!outcomeOK && (rows.find((x) => x.reason)?.reason || "执行集合不匹配")) ||
    "";
  return { rows, count, pushed, matched, passed, contentOK, outcomeOK, failed, pushLabel, runLabel, issue };
}
/** Only synthetic responses enter the demo. Values have no connection to real accounts or test assets. */
export function demoReadback(s, id, variant) {
  if (!Object.hasOwn(pushSamples, variant)) throw Error("未知的回读样例。");
  const cases = targets(s).map((c) => ({ ...c, nodes: c.aw_instance.length })),
    first = cases[0];
  switch (variant) {
    case "noId":
      delete first.tcId;
      break;
    case "noNumber":
      delete first.number;
      break;
    case "emptyNodes":
      first.nodes = 0;
      break;
    case "noSteps":
      first.nodes = 0;
      first.aw_instance = [];
      break;
    case "wrongSteps":
      first.aw_instance[0].cardId = "reference-demo";
      break;
    case "wrongPoint":
      first.check_point_list[0].value += 60;
      break;
  }
  return { id, identitySource: "v3", definitionSource: "v1", buildRef: s.java.ref, revision: s.version, cases };
}
export function demoRun(s, taskId, variant, observed) {
  if (!Object.hasOwn(executionSamples, variant)) throw Error("未知的执行样例。");
  const caseResults = targets(s).map(({ caseNo, traceId, tcId, number, aw_instance, check_point_list }, i) => {
    const check = observed.find((c) => c.id === traceId);
    const executed = { aw_instance, check_point_list };
    return {
      caseNo,
      tcId,
      number,
      executed,
      result: check.pass ? (i === 0 ? 0 : "0") : 1,
      failureCause: check.pass ? (i === 1 ? [] : "") : `预期 ${check.e}，实际 ${check.got}`,
      logs: [`${taskId} • ${number} • ${check.t} • ${check.got}`],
      actual: check.got,
    };
  });
  const first = caseResults[0];
  switch (variant) {
    case "clone":
      first.tcId = "YL-REF-01";
      first.number = "REF-20";
      first.executed.aw_instance[0].cardId = "reference-demo";
      first.logs = [taskId + " • REF-20 • 参考用例"];
      break;
    case "copied":
      first.executed.aw_instance[0].cardId = "reference-demo";
      break;
    case "changed":
      first.executed.check_point_list[0].comparison = "gte";
      break;
    case "cause":
      first.failureCause = "前置步骤失败，目标断言未完成";
      break;
    case "noLogs":
      first.logs = [];
      break;
  }
  return {
    taskId,
    taskStatus: variant === "running" ? "running" : "completed",
    buildRef: s.java.ref,
    revision: s.version,
    readbackRef: s.apiPush?.id || "未关联",
    caseResults,
  };
}
export function evidenceSummary(s) {
  const { rows, ...cloud } = inspectCloud(s);
  return {
    platform: "云龙 APITest",
    revision: s.version,
    buildRef: s.java?.ref || null,
    targets: rows.map((x) => x.target),
    pushAndContent: s.apiPush || null,
    execution: s.apiTest || null,
    cloud,
    cases: rows.map((x) => ({
      caseNo: x.target.caseNo,
      traceId: x.target.traceId,
      pushed: x.pushed,
      readback: x.readIssue || "内容一致",
      execution: x.reason || "执行通过",
      passed: x.pass,
    })),
    app: {
      status: "判据待确认",
      buildRef: s.ark?.ref || null,
      slots: s.materials || emptySlots(),
      simulationRef: s.appTest?.id || null,
    },
  };
}
