/** Pure tools over packaged examples, plus the allowlisted projection of their DSH events. */
import { demoRequests, importable, members, stages } from "../logic/domain.mjs";
import geometry from "../tablet/geometry.json" with { type: "json" };

const snapshots = new Map([...demoRequests(), ...importable].map((item) => [item.id, item]));

const tabletRequests = new Set(["PG-233", "PG-222", "PG-194"]);
const labels = {
  pg_requirement: "读取演练需求",
  pg_coupon_check: "核对发券流水与成功事件",
  pg_coverage_check: "核对交付证据",
  pg_tablet_layout: "核对平板负一屏布局快照",
};
const scenarios = {
  pg_requirement: [],
  pg_coupon_check: ["repeat", "double", "missing"],
  pg_coverage_check: ["standard", "missing"],
  pg_tablet_layout: ["standard", "missing"],
};
const sampleUnavailable = "SAMPLE_UNAVAILABLE";
const couponVerdicts = ["未发现重复发券，成功事件重复上报", "发现重复发券，需阻断验收"];
const coverageVerdicts = ["仍需补充证据", "证据齐备，待人工复核"];

/** Select from the host's workspace binding, never from a number mentioned in free text. */
export function requestNumber(workspaceId) {
  const number = /^ws-pg-(\d{3,8})(?:-|$)/i.exec(workspaceId)?.[1];
  const reqId = number ? "PG-" + number : "PG-DEMO";
  if (tabletRequests.has(reqId) && workspaceId !== "ws-pg-" + number) {
    const match = /^ws-pg-\d{3}-([a-z]{2,10})-(?:main|server)$/.exec(workspaceId);
    if (!match || !members.some((member) => member.id === match[1])) return "PG-DEMO";
  }
  return reqId;
}

function requirement({ reqId }) {
  const item = snapshots.get(reqId);
  return {
    reqId,
    title: item?.title ?? "暂无内置需求快照",
    stage: stages[item?.stage] ?? "待确认",
    version: item?.version ?? "未提供",
    evidenceDone: item?.evidenceDone ?? 0,
    evidenceTotal: item ? 5 : 0,
  };
}

function couponCheck({ scenario }) {
  // Two simulated request attempts can reference a single issuance. Count the ledger and event identities separately.
  const attempts = [
    { request: "R1", ledger: "L1", event: "E1" },
    { request: "R2", ledger: scenario === "double" ? "L2" : "L1", event: "E2" },
  ];
  const count = (key) => new Set(attempts.map((attempt) => attempt[key])).size;
  const issuances = count("ledger");
  const successEvents = count("event");
  return {
    requests: count("request"),
    issuances,
    successEvents,
    duplicateIssuance: issuances > 1,
    duplicateEvent: successEvents > issuances,
    verdict: couponVerdicts[issuances > 1 ? 1 : 0],
  };
}

function coverageCheck(input) {
  const { evidenceDone: completed, evidenceTotal: total } = requirement(input);
  if (!total) throw new Error(sampleUnavailable);
  return { completed, total, missing: total - completed, verdict: coverageVerdicts[completed === total ? 1 : 0] };
}

/** Read the two independent entry descriptions before comparing the observed destination layouts. */
export function summarizeTablet(record) {
  const { frames } = record;
  if (
    record.format !== "pg.tablet.layout/1" ||
    record.traceKind !== "manual-sequence" ||
    !Array.isArray(frames) ||
    !frames.every(
      (frame) =>
        frame.layout?.telemetry === "UNVERIFIED" &&
        frame.layout?.accepted === false &&
        typeof frame.layout?.partial === "boolean",
    )
  )
    throw new Error(sampleUnavailable);
  const byAction = new Map(frames.map(({ action, layout }) => [action, layout]));
  const top = byAction.get("负一屏顶部");
  const scroll = byAction.get("向上滑动");
  const more = byAction.get("服务 · 更多");
  const service = byAction.get("返回顶部后选择元服务");
  const validBox = (box) => Array.isArray(box) && box.length === 4 && box.every(Number.isSafeInteger);
  const sameBox = (a, b) => validBox(a) && validBox(b) && a.every((v, i) => v === b[i]);
  if (
    byAction.size !== frames.length ||
    top?.screenKind !== "HIBOARD" ||
    scroll?.screenKind !== "HIBOARD" ||
    !validBox(top.header) ||
    !validBox(scroll.header) ||
    !service ||
    !more ||
    ![top.shortcuts, top.rows, top.columns, top.serviceSlots, more.actionColumns].every(
      (v) => Number.isSafeInteger(v) && v > 0,
    ) ||
    top.serviceSlots !== top.rows * top.columns
  )
    throw new Error(sampleUnavailable);
  const sameMarket =
    more.screenKind === "SERVICE_MARKET" &&
    service.screenKind === "SERVICE_MARKET" &&
    sameBox(more.banner, service.banner) &&
    sameBox(more.categories, service.categories) &&
    more.actionColumns === service.actionColumns;
  const partialFrames = frames.filter(({ layout }) => layout.partial).length;
  return {
    frames: frames.length,
    partialFrames,
    partial: partialFrames > 0,
    shortcuts: top.shortcuts,
    rows: top.rows,
    columns: top.columns,
    serviceSlots: top.serviceSlots,
    actionColumns: more.actionColumns,
    sameMarket,
    headerBefore: top.header[1],
    headerAfter: scroll.header[1],
    headerDelta: scroll.header[1] - top.header[1],
    telemetry: "UNVERIFIED",
    accepted: false,
    verdict: "随包快照核对，未实时访问设备，不能证明打点上报或验收通过",
  };
}

function operationFor(reqId) {
  if (tabletRequests.has(reqId)) return "pg_tablet_layout";
  return reqId === "PG-242" ? "pg_coupon_check" : "pg_coverage_check";
}

const operations = {
  pg_requirement: requirement,
  pg_coupon_check: couponCheck,
  pg_coverage_check: coverageCheck,
  pg_tablet_layout: () => summarizeTablet(geometry),
};
const outputs = {
  pg_tablet_layout: {
    frames: "integer",
    partialFrames: "integer",
    partial: "boolean",
    shortcuts: "integer",
    rows: "integer",
    columns: "integer",
    serviceSlots: "integer",
    actionColumns: "integer",
    sameMarket: "boolean",
    headerBefore: "integer",
    headerAfter: "integer",
    headerDelta: "integer",
    telemetry: "string",
    accepted: "boolean",
    verdict: "string",
  },
  pg_requirement: {
    reqId: "string",
    title: "string",
    stage: "string",
    version: "string",
    evidenceDone: "integer",
    evidenceTotal: "integer",
  },
  pg_coupon_check: {
    requests: "integer",
    issuances: "integer",
    successEvents: "integer",
    duplicateIssuance: "boolean",
    duplicateEvent: "boolean",
    verdict: "string",
  },
  pg_coverage_check: { completed: "integer", total: "integer", missing: "integer", verdict: "string" },
};

/** Native DSH tools. No shell, workspace reads, network clients or user-defined callbacks. */
export function registerExamples(ctx, defineTool) {
  for (const [name, execute] of Object.entries(operations)) {
    const allowed = scenarios[name];
    ctx.tools.register(
      defineTool({
        name,
        description: labels[name],
        host: "independent",
        parameters: {
          reqId: { required: true, type: "string" },
          ...(allowed.length && { scenario: { required: true, type: "string", enum: allowed } }),
        },
        output: {
          schema: {
            type: "object",
            additionalProperties: false,
            properties: Object.fromEntries(
              Object.entries(outputs[name]).map(([key, type]) => [key, { type, required: true }]),
            ),
          },
          render: (_, result) => [{ type: "text", text: JSON.stringify(result) }],
        },
        async execute(input) {
          if (
            !/^PG-(?:\d{3,8}|DEMO)$/.test(input.reqId) ||
            (name !== "pg_requirement" && name !== operationFor(input.reqId))
          )
            throw new Error("SAMPLE_MISMATCH");
          if (input.scenario === "missing") throw new Error(sampleUnavailable);
          return execute(input);
        },
      }),
    );
  }
}

/** A fixed second operation only follows a successful, scoped first result. */
export function secondCall(reqId, text) {
  const unavailable = text.includes("模拟失败");
  if (reqId === "PG-242") {
    return {
      name: "pg_coupon_check",
      args: { reqId, scenario: unavailable ? "missing" : text.includes("反例") ? "double" : "repeat" },
    };
  }
  return { name: operationFor(reqId), args: { reqId, scenario: unavailable ? "missing" : "standard" } };
}

function projectOutput(tool, message, reqId) {
  const raw = message.content.find((block) => block.type === "text")?.text;
  if (message.isError) return { code: raw?.includes(sampleUnavailable) ? sampleUnavailable : "TOOL_ERROR" };
  const result = JSON.parse(raw);
  const output = {};
  for (const [key, type] of Object.entries(outputs[tool])) {
    const value = result[key];
    if (type === "integer" ? !Number.isSafeInteger(value) : typeof value !== type)
      throw new Error("工具返回格式不符");
    output[key] = value;
  }
  // Only literal scenario labels and the requested sample's own metadata may leave the host.
  if (tool === "pg_requirement" || tool === "pg_tablet_layout") {
    const fixture = operations[tool]({ reqId });
    if (Object.keys(output).some((key) => output[key] !== fixture[key])) throw new Error("轨迹需求快照不符");
  } else {
    const allowed = tool === "pg_coupon_check" ? couponVerdicts : coverageVerdicts;
    if (!allowed.includes(output.verdict)) throw new Error("轨迹结论不在演练范围");
  }
  return output;
}

const summaries = {
  "agent/inbox/spliced": "输入已入队",
  "turn/start": "会话开始处理",
  "step/start": "开始处理步骤",
  "assistant/message": "生成本轮答复",
  "step/end": "步骤结束",
  "turn/end": "本轮结束",
};

/** Publish only approved fields from notifications emitted by this run's actual SDK session. */
export function projectTrace({ workspaceId, sessionId, requestId, onTrace }) {
  const calls = new Map();
  const reqId = requestNumber(workspaceId);
  let received = false;
  let previousSeq = -1;
  return ({ type, seq, time: at, data }) => {
    if (type === "agent/inbox/spliced") {
      if (received) return;
      received = true;
    }
    if (type !== "tool/call" && type !== "tool/result" && !Object.hasOwn(summaries, type)) return;
    if (!Number.isSafeInteger(seq) || seq <= previousSeq || !Number.isSafeInteger(at))
      throw new Error("轨迹时间或序号异常");
    previousSeq = seq;
    const row = { workspaceId, sessionId, requestId, seq, type, at };
    if (Number.isSafeInteger(data.turn)) row.turn = data.turn;
    if (Number.isSafeInteger(data.step)) row.step = data.step;
    if (type === "tool/call") {
      const { name: tool, callId } = data;
      if (calls.has(callId) || !Object.hasOwn(labels, tool) || !/^pg_[a-f0-9]{32}$/.test(callId))
        throw new Error("出现非演练工具调用");
      const parsed = JSON.parse(data.arguments);
      if (parsed.reqId !== reqId || (tool !== "pg_requirement" && tool !== operationFor(reqId)))
        throw new Error("调用与当前工作区不符");
      const input = { reqId: parsed.reqId };
      if (scenarios[tool].length) {
        if (!scenarios[tool].includes(parsed.scenario)) throw new Error("调用与演练范围不符");
        input.scenario = parsed.scenario;
      }
      calls.set(callId, { tool, at });
      onTrace({ ...row, tool, callId, input, summary: labels[tool] });
    } else if (type === "tool/result") {
      const { message } = data;
      const callId = message.toolCallId;
      const start = calls.get(callId);
      if (!start) throw new Error("缺少对应工具调用");
      calls.delete(callId);
      const { tool } = start;
      const output = projectOutput(tool, message, reqId);
      const ok = !message.isError;
      const summary = !ok ? "工具未完成，结果待核对" : tool === "pg_requirement" ? output.title : output.verdict;
      onTrace({ ...row, tool, callId, output, durationMs: at - start.at, ok, summary });
    } else {
      const summary =
        type === "assistant/message" && data.message.content.some((block) => block.type === "tool-call")
          ? "请求调用工具"
          : summaries[type];
      if (type === "turn/end") {
        if (calls.size) throw new Error("存在未取得回执的调用");
        row.ok = data.reason.kind === "completed";
      }
      onTrace({ ...row, summary });
    }
  };
}
