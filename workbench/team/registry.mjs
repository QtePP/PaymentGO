/** Each label, trigger and reader is a synthetic fixture. No text supplied by a caller is executed. */
export const staff = {
  lead: "宋宁",
  qa: "沈越",
  ops: "赵晴",
  pm: "林芮",
  client: "李沐",
};
export const spaces = {
  "ws-pg-242": {
    req: "PG-242",
    issues: ["PG-108", "PG-109", "PG-110", "PG-111"],
    members: ["lead", "qa", "ops"],
  },
  "ws-pg-248": { req: "PG-248", issues: ["PG-114"], members: ["lead", "qa", "client", "pm"] },
};
export const methods = {
  story: ["核对需求和 Story 的版本", "已取得两条 Story 的演练快照"],
  logs: ["按同一业务编号核对重试记录", "同一编号有 2 条请求，一条为重试"],
  ledger: ["按业务号检查权益流水", "同一编号有 1 笔演练流水"],
  events: ["核对同一领取编号下的成功事件", "演练窗口内有 2 条成功事件，待排查"],
  deploy: ["对照测试环境的构建版本", "测试环境晚于上一基线，仍需核对本次提交"],
  device: ["检查指定设备的本次回执", "已收到 3 份模拟证据，仍需测试复核"],
  report: ["核对报告生成范围与投递回执", "报告已生成，送达另查员工助手回执"],
  api: ["按目标用例区分云龙回读与实际执行", "12 项演练，11 项符合预期，1 项待排查"],
};
export const skills = {
  report: ["api", "report"],
  events: ["logs", "ledger", "events"],
  device: ["device"],
  code: ["story", "deploy"],
  story: ["story"],
};
export const startMinute = 8 * 60 + 55;
export const simulatedDay = Date.UTC(2026, 11, 15);
export function clock(at) {
  return new Date(simulatedDay + at * 60000).toISOString().slice(0, 16) + "+08:00";
}
export function due(when, minute) {
  const time = new Date(simulatedDay + minute * 60000);
  if (when.startsWith("工作日") && [6, 0].includes(time.getUTCDay())) return false;
  return when.endsWith(time.toISOString().slice(11, 16));
}
export class Rejection extends Error {}
export function requireFixture(condition, code = "INVALID_INPUT") {
  if (!condition) throw new Rejection(code);
}
export function shape(data, required, permitted = required) {
  requireFixture(data && typeof data === "object" && !Array.isArray(data));
  requireFixture(
    required.every((k) => Object.hasOwn(data, k)) && Object.keys(data).every((k) => permitted.includes(k)),
  );
}
export function validText(value, max = 120) {
  return (
    typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value)
  );
}
export function validateBot(workspaceId, input) {
  shape(input, ["name", "goal", "skill", "req", "workspaceId", "when", "where", "to"]);
  requireFixture(input.workspaceId === workspaceId && input.req === spaces[workspaceId].req, "BAD_BINDING");
  requireFixture(validText(input.name, 32) && validText(input.goal, 240));
  requireFixture(
    ["server", "local"].includes(input.where) &&
      typeof input.skill === "string" &&
      Object.hasOwn(skills, input.skill),
    "MISSING_SKILL",
  );
  requireFixture(
    typeof input.when === "string" &&
      /^(?:(?:每天|工作日) (?:[01]\d|2[0-3]):[0-5]\d|按需触发|仅异常时)$/.test(input.when),
  );
  const to = spaces[workspaceId].members.find((key) => key === input.to || staff[key] === input.to);
  requireFixture(to, "RECIPIENT_OUT_OF_SCOPE");
  return { ...input, to };
}

export function dependency(tools, state) {
  const missing = tools.filter((tool) => !state.enabledTools.includes(tool));
  if (missing.length) return { reason: "MISSING_TOOLS", missing };
  if (tools.includes("device") && !state.pcOnline) return { reason: "WAITING_USB" };
  return null;
}
export function observe(tools, req, ref) {
  return tools.map((tool) => ({ tool, req, ref, summary: methods[tool][1] }));
}

/** A read-only assertion on the fixed TC-07 sample, with no network or transactional writes. */
export function qualityReport(run) {
  const { req, retryLimit = 0 } = run.config;
  requireFixture(Number.isInteger(retryLimit) && retryLimit >= 0 && retryLimit <= 3, "INVALID_RETRY_LIMIT");
  const tcId = "YL-" + req + "-07";
  const expected = "READY";
  function verify(attempt) {
    const actual = attempt === 0 ? "PENDING" : "READY";
    const passed = actual === expected;
    return {
      tcId,
      taskId: run.id + "-T" + attempt,
      attempt,
      expected,
      actual,
      result: passed ? 0 : 1,
      failureCause: passed ? "" : "第 7 条用例返回状态与目标断言不一致",
    };
  }
  const original = verify(0);
  const retries = [];
  let latest = original;
  while (latest.result !== 0 && retries.length < retryLimit) {
    latest = verify(retries.length + 1);
    retries.push(latest);
  }
  const summary =
    "初跑 12 项，11 项符合预期，1 项失败。" +
    (retries.length ? "第 7 项在第 " + retries.length + " 次重试后符合预期，保留原始失败记录" : "尚未重试");
  return { total: 12, initialPassed: 11, original, retryLimit, retries, summary };
}
