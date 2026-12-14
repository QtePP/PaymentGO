/** Shared state transitions for the Windows sidecar and the isolated HTML preview. */
export const wmScope = "DEMO217_ASYNC_008";
export const wmExamples = {
  meeting: {
    source: "minutes",
    eventId: "meeting-01",
    op: "proposal",
    thresholdMs: 800,
    market: "CN",
    consent: true,
  },
  delay: {
    source: "assistant",
    eventId: "assistant-02",
    op: "delay",
    thresholdMs: 800,
    market: "CN",
    consent: true,
  },
};
export function memoryState(seed = false) {
  return {
    revision: 0,
    assistant: false,
    phase: seed ? "proposed" : "empty",
    baselineMs: 500,
    targetMs: seed ? 800 : null,
    overseasMs: 500,
    session: "running",
    step: 1,
    prior: null,
    commitment: seed ? "open" : "none",
    timeline: seed ? [{ kind: "proposal", time: "09:30", source: "minutes", thresholdMs: 800 }] : [],
    seen: seed ? { "minutes/meeting-01": "proposal/CN/800" } : {},
    receipts: {},
  };
}
export const wmSteps = {
  empty: ["没有待核对事项", "导入一份会议样例，预览变更影响。"],
  proposed: ["八宫格曝光时长需要调整吗？", "会议提出仅调整国内，海外维持现行规则。等待产品确认。"],
  kept: ["沿用现行曝光时长", "建议已归档，没有改动正式条件。"],
  approved: ["等待 SE 核对需求快照", "产品决定已记录。正式来源对齐前，不改变执行规则。"],
  aligned: ["国内规则已对齐", "请测试复核新的临界时长，海外与 H5 仍按各自规则执行。"],
  delayReview: ["收到延期提议", "消息仅供核对。选择是否延期，再通知受影响的会话。"],
  pausePending: ["正在等待暂停回执", "只向国内曝光复测会话发出模拟请求。尚未确认停止。"],
  paused: ["国内曝光复测已暂停", "其他任务继续。恢复需要用户明确操作。"],
  resumePending: ["正在等待恢复回执", "未收到匹配的回执前，不显示为运行中。"],
};
export const wmOps = {
  events: ["proposal", "delay"],
  decisions: ["confirm", "keep", "baseline", "defer", "dismiss"],
  sessions: ["ack-pause", "resume", "ack-resume"],
  commitments: ["done", "reopen"],
  privacy: ["enable", "disable", "forget"],
};
export const wmActors = {
  confirm: "pm",
  keep: "pm",
  baseline: "se",
  defer: "pm",
  dismiss: "pm",
  resume: "qa",
  "ack-pause": "host",
  "ack-resume": "host",
  done: "qa",
  reopen: "qa",
  enable: "owner",
  disable: "owner",
  forget: "owner",
  proposal: "owner",
  delay: "assistant",
};
export class MemoryError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function wmGuard(ok, code, text) {
  if (!ok) throw new MemoryError(code, text);
}
const wmId = (v) =>
  typeof v === "string" &&
  /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(v) &&
  !["constructor", "prototype", "__proto__"].includes(v);
export function memoryView(s) {
  const { seen, receipts, ...state } = s;
  return structuredClone({ ...state, caseNo: wmScope, mode: "demo", externalWrites: false });
}
export function wmApply(prev, route, req, now = Date.now()) {
  wmGuard(
    req &&
      typeof req === "object" &&
      !Array.isArray(req) &&
      wmId(req.requestId) &&
      Number.isSafeInteger(req.revision) &&
      req.revision >= 0,
    400,
    "请提供请求编号与当前版本。",
  );
  const { op, actor, requestId } = req;
  wmGuard(Object.hasOwn(wmOps, route) && wmOps[route].includes(op), 400, "未知操作。");
  wmGuard(actor === wmActors[op], 403, "当前模拟角色不能处理此步骤。");
  const fields = [
    "requestId",
    "revision",
    "actor",
    "op",
    ...(route === "events" ? ["eventId", "source", "market", "thresholdMs", "consent"] : []),
    ...(route === "sessions" ? ["caseNo", "step"] : []),
  ];
  wmGuard(
    Object.keys(req).length === fields.length && fields.every((k) => Object.hasOwn(req, k)),
    400,
    "字段不匹配，仅接受已选择的结构化信息。",
  );
  const fingerprint = JSON.stringify([route, ...fields.map((k) => req[k])]);
  if (Object.hasOwn(prev.receipts, requestId)) {
    wmGuard(prev.receipts[requestId] === fingerprint, 409, "请求编号已用于其他内容。");
    return { state: prev, duplicate: true };
  }
  let key, identity;
  if (route === "events") {
    wmGuard(
      req.consent === true &&
        wmId(req.eventId) &&
        req.market === "CN" &&
        Number.isSafeInteger(req.thresholdMs) &&
        req.thresholdMs > 0 &&
        req.thresholdMs <= 60000,
      400,
      "请核对授权、来源和国内曝光时长。",
    );
    wmGuard(
      op === "proposal" ? req.source === "minutes" : req.source === "assistant" && prev.assistant,
      403,
      "未启用该来源，或内容不在允许范围内。",
    );
    key = req.source + "/" + req.eventId;
    identity = [op, req.market, req.thresholdMs].join("/");
    if (Object.hasOwn(prev.seen, key)) {
      wmGuard(prev.seen[key] === identity, 409, "同一事件编号的内容发生变化。");
      return { state: prev, duplicate: true };
    }
  }
  wmGuard(req.revision === prev.revision, 409, "内容已更新，请重新核对当前决定。");
  const s = structuredClone(prev);
  const expect = (...phases) => wmGuard(phases.includes(prev.phase), 409, "当前阶段不支持这项操作。");
  if (route === "sessions")
    wmGuard(req.caseNo === wmScope && req.step === s.step, 409, "会话归属或步骤不一致。");
  if (op === "forget") {
    wmGuard(s.session === "running", 409, "请先核对并处理未完成的会话控制，再清除摘要。");
    const cleared = memoryState(false);
    cleared.revision = s.revision + 1;
    cleared.receipts[requestId] = fingerprint;
    return { state: cleared, duplicate: false };
  }
  switch (op) {
    case "enable":
      s.assistant = true;
      break;
    case "disable":
      s.assistant = false;
      break;
    case "proposal":
      expect("empty", "kept", "aligned");
      wmGuard(req.thresholdMs !== s.baselineMs, 409, "时长与现行规则一致，无需提交。");
      s.phase = "proposed";
      s.targetMs = req.thresholdMs;
      s.commitment = "open";
      break;
    case "delay":
      expect("proposed", "approved", "aligned");
      wmGuard(req.thresholdMs === s.targetMs, 409, "延期对象与当前建议不符。");
      s.prior = s.phase;
      s.phase = "delayReview";
      break;
    case "confirm":
      expect("proposed");
      s.phase = "approved";
      break;
    case "keep":
      expect("proposed");
      s.phase = "kept";
      s.commitment = "none";
      break;
    case "baseline":
      expect("approved");
      s.phase = "aligned";
      s.baselineMs = s.targetMs;
      break;
    case "defer":
      expect("delayReview");
      s.session = "pausing";
      s.phase = "pausePending";
      s.step++;
      break;
    case "dismiss":
      expect("delayReview");
      s.phase = s.prior;
      s.prior = null;
      break;
    case "ack-pause":
      expect("pausePending");
      s.session = "paused";
      s.phase = "paused";
      break;
    case "resume":
      expect("paused");
      s.session = "resuming";
      s.phase = "resumePending";
      s.step++;
      break;
    case "ack-resume":
      expect("resumePending");
      s.session = "running";
      s.phase = s.prior;
      s.prior = null;
      break;
    case "done":
      expect("aligned");
      wmGuard(s.commitment === "open", 409, "没有这条待办。");
      s.commitment = "done";
      break;
    case "reopen":
      wmGuard(s.commitment === "done", 409, "待办尚未完成。");
      s.commitment = "open";
      break;
  }
  if (key) s.seen[key] = identity;
  const time = new Date(now + 8 * 3600000).toISOString().slice(11, 16);
  s.timeline.unshift({ kind: op, time, source: req.source || actor, thresholdMs: s.targetMs });
  s.revision++;
  s.receipts[requestId] = fingerprint;
  return { state: s, duplicate: false };
}
/** Only explicit, reviewable Chinese threshold changes. No external text reaches a command channel. */
export function extractMeeting(text) {
  const values = [
    ...String(text).matchAll(
      /(?:调整为|改成|改为|升至|调整到|调到|提高到|变更为|改到)\s*(\d{1,5})\s*(?:ms|毫秒)/gi,
    ),
  ];
  if (
    values.length !== 1 ||
    !text.includes("国内") ||
    !text.includes("曝光") ||
    !/海外.{0,5}(不变|维持|保持|不改)/.test(text)
  )
    return null;
  const ms = Number(values[0][1]);
  return ms > 0 && ms <= 60000 ? ms : null;
}
