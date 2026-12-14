import { cacheLimit } from "./limits.mjs";
/** Synthetic, normalized evidence for one reviewed case per requirement. No network or device access. */
const filled = (value) => typeof value === "string" && value.trim().length > 0;

function requireId(id) {
  if (!filled(id)) throw new TypeError("需求编号不能为空");
}

// Fictional business labels and local fixture assertions, independent of internal IDs.
const feeds = {
  "PG-233": {
    action: "查询游戏推荐与落地目标",
    checks: { gameId: "game-A", landingGameId: "game-A" },
    steps: [
      ["展示推荐卡片", "游戏卡片曝光"],
      ["点击游戏 A", "游戏推荐点击"],
      ["等待详情加载", "游戏详情到达"],
      ["对照推荐与落地", "落地游戏核对"],
    ],
  },
  "PG-222": {
    action: "查询元服务入口与失败兜底",
    checks: { serviceId: "service-A", fallbackAction: "retry" },
    steps: [
      ["展示入口卡片", "元服务卡片曝光"],
      ["点击服务 A", "元服务入口点击"],
      ["检查首次唤起", "首次打开成功"],
      ["返回并模拟异常", "再次打开失败"],
      ["检查重试按钮", "兜底入口展示"],
    ],
  },
  "PG-194": {
    action: "查询内容分发与详情目标",
    checks: { contentId: "content-B", detailContentId: "content-B", rawExposureCount: 3, distinctContentCount: 2 },
    steps: [
      ["展示第一张卡", "位置 1 · A 曝光"],
      ["展示同内容卡", "位置 2 · A 曝光"],
      ["切换推荐内容", "切换至内容 B"],
      ["展示第三张卡", "位置 3 · B 曝光"],
      ["打开详情 B", "内容 B 详情到达"],
    ],
  },
};
export const isFeedCase = (id) => Object.hasOwn(feeds, id);
export const feedPlan = (id) => (isFeedCase(id) ? structuredClone(feeds[id].steps) : null);

// Derive the reviewed expectation separately from every readback and result.
function definition(reqId, basis) {
  const { action, checks } = isFeedCase(reqId)
    ? feeds[reqId]
    : reqId === "PG-248"
      ? { action: "获取通勤卡片", checks: { expiresAfterSec: 600 } }
      : reqId === "PG-247"
        ? { action: "查询券后价", checks: { displayPriceSource: "paid" } }
        : { action: "查询业务结果", checks: { status: "SUCCESS" } };
  const revised = basis?.revision > 1;
  const assertions = Object.entries(checks).map(([property, value]) => ({ property, comparison: "eq", value }));
  if (revised) {
    if (reqId === "PG-248") {
      const limit = cacheLimit(basis);
      if (limit) assertions[0].value = limit;
      else assertions.length = 0;
    }
    assertions.push({ property: "criteriaRevision", comparison: "eq", value: "R" + basis.revision });
  }
  return {
    aw_instance: [{ action, reqId, ...(revised ? { revision: basis.revision } : {}) }],
    check_point_list: assertions,
  };
}

function target(reqId, basis) {
  return { tcId: `YL-${reqId}-01`, number: `${reqId}_API_001`, ...definition(reqId, basis) };
}

/** Construct a fresh report. The clone scenario deliberately returns zero for a different case. */
export function cloudFixture(reqId, scenario = "passed", basis) {
  requireId(reqId);
  const suffix = basis?.revision > 1 ? "-R" + basis.revision : "";
  const readback = { ...target(reqId, basis), id: `READ-${reqId}-01${suffix}` };
  const runId = scenario === "clone" ? "REF-01" : reqId;
  const { tcId, number } = target(runId);
  const failed = scenario === "failed";
  const taskId = `TASK-${reqId}-01${suffix}`;
  const result = {
    tcId,
    number,
    executed: definition(runId, basis),
    result: failed ? 1 : 0,
    failureCause: failed ? "目标字段与预期不符" : "",
    logs: [`${taskId} · ${number} · ${failed ? "断言失败" : "断言命中"}`],
  };
  const execution = { taskId, readbackRef: readback.id, caseResults: [result] };
  switch (scenario) {
    case "missing":
      delete readback.tcId;
      break;
    case "pushed":
      return { reqId, target: target(reqId, basis), readback, execution: null };
    case "changed":
      readback.check_point_list[0].comparison = "ne";
      break;
    case "passed":
    case "failed":
    case "clone":
      break;
    default:
      throw new Error("未知云侧演练场景");
  }
  return { reqId, target: target(reqId, basis), readback, execution };
}

function sameRows(rows, expected) {
  return (
    Array.isArray(rows) &&
    rows.length === expected.length &&
    expected.every((entry, i) => {
      const row = rows[i];
      return (
        row &&
        typeof row === "object" &&
        !Array.isArray(row) &&
        Object.keys(row).length === Object.keys(entry).length &&
        Object.entries(entry).every(([k, v]) => Object.hasOwn(row, k) && row[k] === v)
      );
    })
  );
}

/** Score execution independently. Only passed combines identity, content and execution. */
export function evaluateCloud(reqId, fixture, basis) {
  const reasons = [];
  const reject = (reason) => ({
    pushed: false,
    content: false,
    execution: false,
    passed: false,
    reasons: [reason],
  });
  if (!filled(reqId) || reqId !== fixture?.reqId) return reject("报告不属于当前需求");
  const expected = target(reqId, basis);
  const identity = (c) => c?.tcId === expected.tcId && c.number === expected.number;
  const steps = (c) => sameRows(c?.aw_instance, expected.aw_instance);
  const points = (c) => sameRows(c?.check_point_list, expected.check_point_list);
  if (!identity(fixture.target) || !steps(fixture.target) || !points(fixture.target))
    return reject("目标定义与已评审用例不符");
  const { readback, execution: run } = fixture;
  const pushed = identity(readback);
  if (!pushed) reasons.push("未确认推送，tcId 或 number 缺失或不符");
  if (!steps(readback)) reasons.push("回读步骤与目标不符");
  if (!points(readback)) reasons.push("回读断言与目标不符");
  const content = reasons.length === 0;
  const pushIssues = reasons.length;
  const rows = run?.caseResults;
  if (!filled(run?.taskId)) reasons.push("缺少 taskId 或尚未执行");
  else if (!filled(readback?.id) || run.readbackRef !== readback.id) reasons.push("执行任务与回读批次不符");
  else if (!Array.isArray(rows) || rows.length !== 1 || !identity(rows[0])) reasons.push("实跑用例与目标不符");
  else {
    const { executed, result, failureCause, logs } = rows[0];
    if (!steps(executed)) reasons.push("实跑步骤与目标不符");
    if (!points(executed)) reasons.push("实跑断言与目标不符");
    if (result !== 0 && result !== "0") reasons.push("执行结果未返回 0");
    if (failureCause !== "" && failureCause !== null && !(Array.isArray(failureCause) && !failureCause.length))
      reasons.push("failureCause 缺失或含失败原因");
    if (!filled(logs) && !(Array.isArray(logs) && logs.some(filled))) reasons.push("缺少执行日志");
  }
  const execution = reasons.length === pushIssues;
  return { pushed, content, execution, passed: content && execution, reasons };
}

function sequence(reqId) {
  if (isFeedCase(reqId)) return feeds[reqId].steps.map(([, event]) => event);
  return reqId === "PG-248"
    ? ["通勤卡片曝光", "弱网命中缓存", "缓存过期", "联网刷新"]
    : ["页面曝光", "服务入口曝光", "入口点击", "结果页曝光"];
}

// An independently authored packet replay, never constructed from the predicted steps.
function syntheticEvents(reqId) {
  switch (reqId) {
    case "PG-233":
      return ["游戏卡片曝光", "游戏推荐点击", "游戏详情到达", "落地游戏核对"];
    case "PG-222":
      return ["元服务卡片曝光", "元服务入口点击", "首次打开成功", "再次打开失败", "兜底入口展示"];
    case "PG-194":
      return ["位置 1 · A 曝光", "位置 2 · A 曝光", "切换至内容 B", "位置 3 · B 曝光", "内容 B 详情到达"];
    default:
      return sequence(reqId);
  }
}

/** Evidence slots are references to simulated files only. Duplicate replaces one expected event. */
export function deviceFixture(reqId, scenario = "matched", basis) {
  requireId(reqId);
  const rev = basis?.revision > 1 ? "-R" + basis.revision : "";
  const expected = sequence(reqId);
  const actual = syntheticEvents(reqId);
  const affected = reqId === "PG-194" ? 1 : reqId === "PG-222" ? 4 : 2;
  switch (scenario) {
    case "matched":
      break;
    case "batch":
      if (!isFeedCase(reqId)) throw new Error("当前需求不提供合并上报样例");
      break;
    case "swapped":
      [actual[affected - 1], actual[affected]] = [actual[affected], actual[affected - 1]];
      break;
    case "duplicate":
      actual[affected] = actual[affected - 1];
      break;
    case "missing":
      actual.splice(affected, 1);
      break;
    default:
      throw new Error("未知端侧演练场景");
  }
  return {
    reqId,
    expected,
    actual,
    taskReport: `${reqId}${rev}-task.json`,
    screenshotEvidence: `${reqId}${rev}-screen.png`,
    deviceLogEvidence: `${reqId}${rev}-device.log`,
  };
}

/** Sequence agreement never implies device acceptance. QA confirmation is a separate action. */
export function evaluateDevice(reqId, fixture) {
  const unknown = (reason) => ({ matched: false, reasons: [reason] });
  if (!filled(reqId) || reqId !== fixture?.reqId) return unknown("打点记录不属于当前需求");
  const expected = sequence(reqId);
  const same = (events) =>
    Array.isArray(events) && events.length === expected.length && expected.every((name, i) => name === events[i]);
  if (!same(fixture.expected)) return unknown("预期打点与已评审序列不符");
  const actual = fixture.actual;
  if (!Array.isArray(actual) || !Array.from(actual).every(filled)) return unknown("实报序列需要核实");
  const reasons = [];
  for (const name of new Set([...expected, ...actual])) {
    const count = actual.filter((event) => event === name).length;
    if (!count) reasons.push(`漏报「${name}」`);
    else if (!expected.includes(name)) reasons.push(`多报「${name}」`);
    else if (count > 1) reasons.push(`重报「${name}」`);
  }
  if (!reasons.length && !same(actual)) {
    const i = expected.findIndex((name, index) => name !== actual[index]);
    reasons.push(`第 ${i + 1} 个打点错序，预期「${expected[i]}」，实报「${actual[i]}」`);
  }
  return { matched: reasons.length === 0, reasons };
}
