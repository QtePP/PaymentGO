import { createHash } from "node:crypto";
import { storage } from "./storage.mjs";
import {
  spaces,
  staff,
  skills,
  methods,
  dependency,
  observe,
  qualityReport,
  due,
  clock,
  requireFixture as expect,
  shape,
  validText,
  validateBot,
} from "./registry.mjs";

const commands = {
  draft: "botId revision config",
  trial: "botId revision",
  publish: "botId revision",
  disable: "botId revision",
  run: "botId revision",
  ask: "botId text",
  trigger: "botId revision",
  reply: "messageId revision answer",
  "case.propose": "caseId base runId title condition tools",
  "case.approve": "id",
  "case.search": "query",
  "case.pull": "id",
  "case.apply": "id issueId",
  snapshot: "",
  inbox: "",
  signal: "workspaceId botId revision",
  advance: "minutes",
  power: "online",
  channel: "online",
  tool: "tool enabled",
  work: "",
  flush: "",
  status: "",
};
const control = new Set(["signal", "advance", "power", "channel", "tool", "work", "flush", "status"]);
const reading = new Set(["snapshot", "inbox", "status", "work", "flush", "case.search", "case.pull"]);
const viaCard = new Set(["ask", "reply", "inbox", "trigger"]);
const idOk = (value) => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value);
const seq = (state, kind) => kind + "-" + ++state.seq;
const event = (state, space, kind, ref, who = "service") =>
  space.events.push({ at: clock(state.minute), kind, ref, who });
const find = (rows, id) => {
  const item = rows.find((row) => row.id === id);
  expect(item, "NOT_IN_SCOPE");
  return item;
};
const cardOf = (space, run) => space.messages.find((m) => m.runId === run?.id && m.kind === "card");

function inspect(input, principal) {
  expect(input && typeof input.op === "string" && Object.hasOwn(commands, input.op), "UNKNOWN_OPERATION");
  const { op, workspaceId, requestId } = input;
  const admin = control.has(op);
  expect(admin === (principal === "service"), "WRONG_CHANNEL");
  if (!admin) {
    const from = principal.startsWith("welink.");
    expect(from === viaCard.has(op), "WRONG_CHANNEL");
    const account = from ? principal.slice(7) : principal;
    expect(
      typeof workspaceId === "string" &&
        Object.hasOwn(spaces, workspaceId) &&
        spaces[workspaceId].members.includes(account),
      "OUT_OF_SCOPE",
    );
  }
  const required = [
    "op",
    ...(admin ? [] : ["workspaceId"]),
    ...(reading.has(op) ? [] : ["requestId"]),
    ...commands[op].split(" ").filter(Boolean),
  ];
  shape(input, required);
  if (!reading.has(op)) expect(idOk(requestId));
  if (input.botId !== undefined) expect(idOk(input.botId));
  if (input.revision !== undefined) expect(Number.isSafeInteger(input.revision) && input.revision >= 0);
}

function start(state, space, bot, config, kind) {
  const run = {
    id: seq(state, "R"),
    botId: bot.id,
    kind,
    revision: config.revision,
    config,
    queuedAt: clock(state.minute),
    phase: "queued",
  };
  if (config.where === "local" && !state.pcOnline) run.phase = "skipped";
  space.runs.push(run);
  event(state, space, "run." + run.phase, run.id, bot.owner);
  return { runId: run.id, phase: run.phase, revision: run.revision };
}
function activeTrial(bot, run) {
  return bot.draft?.revision === run.revision && bot.trial === run.id;
}
function current(bot, run) {
  return run.kind === "trial" ? activeTrial(bot, run) : bot.live?.revision === run.revision && bot.enabled;
}
function schedule(state, minutes) {
  expect(Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440);
  const queued = [];
  for (let n = 0; n < minutes; n++) {
    state.minute++;
    for (const space of Object.values(state.spaces)) {
      for (const bot of space.bots) {
        if (bot.enabled && due(bot.live.when, state.minute)) {
          queued.push(start(state, space, bot, bot.live, "scheduled").runId);
        }
      }
    }
  }
  return { at: clock(state.minute), queued };
}
function notice(state, space, run, kind, to, summary, bot) {
  const config = run?.config || bot.live;
  const message = {
    id: seq(state, "M"),
    kind,
    to,
    workspaceId: config.workspaceId,
    botId: bot.id,
    runId: run?.id || null,
    revision: config.revision,
    summary,
    createdAt: clock(state.minute),
    delivery: "queued",
    attempts: 0,
  };
  const choices = {
    card: ["detail", "return", "confirm"],
    retry: ["1", "2", "3"],
    publication: ["cancel", "publish"],
  }[kind];
  if (choices) Object.assign(message, { choices, ack: "waiting", expires: state.minute + 15 });
  space.messages.push(message);
  event(state, space, "message.queued", message.id);
  return message;
}
function publish(state, space, bot, actor, approvalId) {
  expect(bot.owner === actor, "OWNER_REQUIRED");
  const run = space.runs.find((r) => r.id === bot.trial);
  const card = cardOf(space, run);
  expect(
    run?.phase === "completed" &&
      activeTrial(bot, run) &&
      card?.delivery === "delivered" &&
      card.ack === "confirmed" &&
      card.by === bot.draft.to,
    "TRIAL_ACK_REQUIRED",
  );
  if (bot.draft.retryLimit) expect(approvalId && approvalId === bot.approvalId, "PUBLISH_CARD_REQUIRED");
  bot.live = bot.draft;
  bot.draft = null;
  bot.enabled = true;
  bot.approvalId = null;
  event(state, space, "bot.published", bot.id, actor);
  return { revision: bot.live.revision, enabled: true };
}
function actionable(space, bot, card) {
  if (card.kind === "retry")
    return bot.enabled && bot.live.revision === card.revision && !bot.draft && bot.questionId === card.id;
  if (card.kind === "publication" && (bot.approvalId !== card.id || !bot.enabled)) return false;
  return current(bot, find(space.runs, card.runId));
}
function mark(state, space, card, actor, ack) {
  card.ack = ack;
  card.by = actor;
  card.at = clock(state.minute);
  event(state, space, "card." + ack, card.id, actor);
}
function askRetry(state, space, bot, actor) {
  expect(bot.live.where === "server" && bot.live.skill === "report", "REMOTE_REPORT_ONLY");
  const existing = space.messages.find((m) => m.id === bot.questionId);
  expect(!bot.draft && (!existing || existing.expires <= state.minute), "CHANGE_IN_PROGRESS");
  const question = notice(
    state,
    space,
    null,
    "retry",
    actor,
    "日报仅重跑失败的只读用例，成功即止。最多重试几次？请选择 1、2 或 3 次。选择后试跑草稿，线上版保持不变。",
    bot,
  );
  bot.questionId = question.id;
  event(state, space, "revision.requested", question.id, actor);
  return { messageId: question.id, delivery: "queued" };
}
function revise(state, space, bot, card, actor, answer) {
  expect(actionable(space, bot, card), "STALE_VERSION");
  expect(card.choices.includes(answer), "INVALID_CHOICE");
  if (card.kind === "retry") {
    expect(
      bot.live.where === "server" && bot.live.skill === "report" && bot.live.to === actor,
      "REMOTE_REPORT_ONLY",
    );
    const retryLimit = Number(answer);
    expect([1, 2, 3].includes(retryLimit), "INVALID_RETRY_LIMIT");
    expect(retryLimit !== bot.live.retryLimit, "UNCHANGED");
    // Only the bounded count is editable in chat. Scope, data source and recipient stay on the live policy.
    bot.draft = { ...bot.live, revision: ++bot.revision, retryLimit };
    bot.questionId = null;
    mark(state, space, card, actor, "selected");
    event(state, space, "bot.drafted", bot.id, actor);
    const trial = start(state, space, bot, bot.draft, "trial");
    bot.trial = trial.runId;
    return { ...trial, retryLimit, liveRevision: bot.live.revision };
  }
  expect(bot.owner === actor, "OWNER_REQUIRED");
  if (answer === "cancel") {
    bot.draft = null;
    bot.trial = null;
    bot.approvalId = null;
    mark(state, space, card, actor, "cancelled");
    return { ack: "cancelled", liveRevision: bot.live.revision };
  }
  expect(answer === "publish", "INVALID_CHOICE");
  mark(state, space, card, actor, "published");
  return publish(state, space, bot, actor, card.id);
}
function accept(state, space, card, actor, answer) {
  const run = find(space.runs, card.runId);
  const bot = find(space.bots, run.botId);
  expect(current(bot, run), "STALE_VERSION");
  expect(card.expires > state.minute, "EXPIRED");
  if (answer === "detail") {
    const more = notice(state, space, run, "answer", actor, run.output.map((o) => o.summary).join("。"), bot);
    return { ack: "waiting", detailId: more.id };
  }
  mark(state, space, card, actor, answer === "confirm" ? "confirmed" : "returned");
  if (run.kind === "trial" && run.config.retryLimit) {
    if (card.ack === "confirmed") {
      const approval = notice(
        state,
        space,
        run,
        "publication",
        bot.owner,
        run.config.name +
          " v" +
          run.revision +
          " 试跑已确认。仅重试失败用例，最多 " +
          run.config.retryLimit +
          " 次。是否替换 v" +
          bot.live.revision +
          "？",
        bot,
      );
      bot.approvalId = approval.id;
    } else {
      bot.draft = null;
      bot.trial = null;
    }
  }
  return { ack: card.ack };
}
function power(state, online) {
  expect(typeof online === "boolean");
  state.pcOnline = online;
  if (online) {
    for (const space of Object.values(state.spaces)) {
      for (const m of space.messages.filter((m) => m.deferred)) {
        const { actor, answer } = m.deferred;
        const run = find(space.runs, m.runId);
        delete m.deferred;
        if (m.expires <= state.minute || !current(find(space.bots, m.botId), run)) {
          m.ack = "expired";
          event(state, space, "card.expired", m.id);
        } else accept(state, space, m, actor, answer);
      }
    }
  }
  return { pcOnline: state.pcOnline };
}
function visibleMessage(state, space, m) {
  if (m.ack !== "waiting") return m;
  const active = actionable(space, find(space.bots, m.botId), m);
  return { ...m, ack: m.expires <= state.minute || !active ? "expired" : m.deferred ? "held" : "waiting" };
}

function botAnswer(state, space, bot, text) {
  if (/时间|几点|何时|频率/.test(text)) return bot.live.when;
  if (bot.live.where === "local" && !state.pcOnline) return "本机离线，未执行新任务。";
  const recent = space.runs.findLast(
    (r) => r.botId === bot.id && r.revision === bot.live.revision && r.kind !== "trial",
  );
  if (!recent) return "当前版本还没有正式运行记录。";
  if (recent.phase === "completed") return recent.output.map((o) => o.summary).join("。");
  if (recent.phase === "blocked") {
    if (recent.block.reason === "WAITING_USB") return "已接单，等待本机 USB 设备恢复。";
    return "缺少工具，待补齐 " + recent.block.missing.join("、");
  }
  return (
    { queued: "等待执行。", running: "正在执行，请稍后核对结果。", skipped: "本机离线，已跳过本次任务。" }[
      recent.phase
    ] || "最近一次结果待核对，未重发任务。"
  );
}

function handleCard(state, space, actor, c) {
  if (c.op === "inbox")
    return space.messages
      .filter((m) => m.to === actor && m.delivery === "delivered")
      .map((m) => visibleMessage(state, space, m));
  if (c.op === "trigger") {
    const bot = find(space.bots, c.botId);
    expect(bot.enabled && bot.live.where === "server" && bot.live.revision === c.revision, "NOT_ACTIVE");
    expect(actor === bot.live.to || actor === bot.owner, "WRONG_RECIPIENT");
    const run = start(state, space, bot, bot.live, "welink");
    event(state, space, "run.triggered", run.runId, actor);
    return run;
  }
  if (c.op === "ask") {
    const bot = find(space.bots, c.botId);
    expect(bot.enabled && bot.live.to === actor, "WRONG_RECIPIENT");
    expect(validText(c.text, 200));
    if (/^(?:以后)?(?:质量)?日报(?:加上|增加)失败重试[。！!]?$|^调整失败重试次数$/.test(c.text.trim()))
      return askRetry(state, space, bot, actor);
    const answer = botAnswer(state, space, bot, c.text);
    return { messageId: notice(state, space, null, "answer", actor, answer, bot).id, delivery: "queued" };
  }
  const card = find(space.messages, c.messageId);
  expect(card.to === actor, "WRONG_RECIPIENT");
  expect(["card", "publication", "retry"].includes(card.kind) && card.revision === c.revision, "STALE_VERSION");
  expect(card.delivery === "delivered", "NOT_DELIVERED");
  expect(card.ack === "waiting" && !card.deferred, "ALREADY_ANSWERED");
  expect(card.expires > state.minute, "EXPIRED");
  if (card.kind !== "card") return revise(state, space, find(space.bots, card.botId), card, actor, c.answer);
  expect(["confirm", "return", "detail"].includes(c.answer), "INVALID_CHOICE");
  const run = find(space.runs, card.runId);
  expect(current(find(space.bots, run.botId), run), "STALE_VERSION");
  if (run.config.where === "local" && !state.pcOnline) {
    card.deferred = { actor, answer: c.answer };
    event(state, space, "callback.held", card.id, actor);
    return { ack: "held" };
  }
  return accept(state, space, card, actor, c.answer);
}

function methodOf(item) {
  return {
    id: item.id,
    history: item.history,
    title: item.title,
    condition: item.condition,
    tools: [...item.tools],
    steps: item.tools.map((k) => methods[k][0]),
  };
}
function handleCase(state, space, actor, c) {
  if (c.op === "case.search") {
    expect(validText(c.query, 64));
    const q = c.query.trim().toLowerCase();
    return space.cases
      .filter(
        (item) =>
          item.approvedBy &&
          [item.id, item.history, item.title, item.condition].some((text) => text.toLowerCase().includes(q)),
      )
      .reverse()
      .map(methodOf);
  }
  if (c.op === "case.propose") {
    expect(typeof c.caseId === "string" && /^C[1-9]\d{1,6}$/.test(c.caseId));
    const run = find(space.runs, c.runId);
    const card = cardOf(space, run);
    expect(
      run.kind !== "trial" && run.phase === "completed" && card?.ack === "confirmed" && card.by === actor,
      "NO_RECEIPT",
    );
    expect(validText(c.title, 72) && validText(c.condition));
    const tools = c.tools;
    expect(
      Array.isArray(tools) &&
        tools.length >= 1 &&
        tools.length <= 8 &&
        new Set(tools).size === tools.length &&
        tools.every(
          (tool) =>
            typeof tool === "string" && Object.hasOwn(methods, tool) && run.output.some((o) => o.tool === tool),
        ),
      "UNVERIFIED_TOOLS",
    );
    const prior = space.cases.findLast((i) => i.caseId === c.caseId);
    expect((prior?.version || 0) === c.base && (!prior || prior.approvedBy), "STALE_VERSION");
    const version = c.base + 1;
    const item = {
      id: c.caseId + " v" + version,
      caseId: c.caseId,
      version,
      history: null,
      author: actor,
      title: c.title,
      condition: c.condition,
      tools,
      runId: run.id,
    };
    space.cases.push(item);
    event(state, space, "case.proposed", item.id, actor);
    return { id: item.id, status: "pending" };
  }
  const item = find(space.cases, c.id);
  if (c.op === "case.approve") {
    expect(actor !== item.author && ["lead", "qa"].includes(actor), "INDEPENDENT_REVIEW_REQUIRED");
    expect(!item.approvedBy, "ALREADY_REVIEWED");
    item.approvedBy = actor;
    item.history = seq(state, "H");
    event(state, space, "case.published", item.id, actor);
    return { id: item.id, status: "published", history: item.history };
  }
  expect(item.approvedBy, "REVIEW_REQUIRED");
  if (c.op === "case.pull") return methodOf(item);
  expect(spaces[c.workspaceId].issues.includes(c.issueId), "ISSUE_OUT_OF_SCOPE");
  const missing = dependency(item.tools, state);
  if (!state.pcOnline || missing)
    return { status: "blocked", reason: missing?.reason || "PC_OFFLINE", missing: missing?.missing || [] };
  const ref = seq(state, "A");
  event(state, space, "case.rechecked", ref, actor);
  return {
    status: "review",
    issueId: c.issueId,
    methodId: item.id,
    observations: observe(item.tools, spaces[c.workspaceId].req, ref),
  };
}

function change(state, c, actor) {
  if (c.op === "signal") {
    expect(typeof c.workspaceId === "string" && Object.hasOwn(spaces, c.workspaceId), "OUT_OF_SCOPE");
    const space = state.spaces[c.workspaceId];
    const bot = find(space.bots, c.botId);
    expect(bot.enabled && bot.live.revision === c.revision && bot.live.when === "仅异常时", "NOT_SUBSCRIBED");
    return start(state, space, bot, bot.live, "signal");
  }
  if (c.op === "advance") return schedule(state, c.minutes);
  if (c.op === "power") return power(state, c.online);
  if (c.op === "channel") {
    expect(typeof c.online === "boolean");
    state.channelOnline = c.online;
    return { channelOnline: state.channelOnline };
  }
  if (c.op === "tool") {
    expect(typeof c.enabled === "boolean" && typeof c.tool === "string" && Object.hasOwn(methods, c.tool));
    state.enabledTools = state.enabledTools.filter((k) => k !== c.tool);
    if (c.enabled) state.enabledTools.push(c.tool);
    return { enabledTools: state.enabledTools };
  }
  const space = state.spaces[c.workspaceId];
  if (viaCard.has(c.op)) return handleCard(state, space, actor.slice(7), c);
  if (c.op.startsWith("case.")) return handleCase(state, space, actor, c);
  if (c.op === "snapshot") {
    const bots = space.bots.filter((b) => b.owner === actor);
    const mine = (item) => bots.some((b) => b.id === item.botId);
    const ownRuns = space.runs.filter(mine);
    const messages = space.messages.filter(mine).map((m) => visibleMessage(state, space, m));
    const reviewing = ["lead", "qa"].includes(actor);
    const visibleCases = space.cases.filter((i) => i.approvedBy || i.author === actor || reviewing);
    const refs = new Set([...bots, ...ownRuns, ...messages, ...visibleCases].map((item) => item.id));
    return {
      workspaceId: c.workspaceId,
      at: clock(state.minute),
      pcOnline: state.pcOnline,
      bots,
      runs: ownRuns,
      messages,
      cases: visibleCases.map((i) => ({ ...methodOf(i), status: i.approvedBy ? "published" : "pending" })),
      events: space.events.filter((e) => refs.has(e.ref)),
    };
  }
  let bot = space.bots.find((b) => b.id === c.botId);
  if (c.op === "draft" && !bot) {
    bot = { id: c.botId, owner: actor, revision: 0, enabled: false };
    space.bots.push(bot);
  }
  expect(bot?.owner === actor, "NOT_IN_SCOPE");
  if (c.op === "draft") {
    expect(bot.revision === c.revision, "STALE_VERSION");
    const config = validateBot(c.workspaceId, c.config);
    bot.questionId = null;
    bot.approvalId = null;
    bot.draft = { ...config, revision: ++bot.revision };
    bot.trial = null;
    event(state, space, "bot.drafted", bot.id, actor);
    return { revision: bot.revision };
  }
  if (c.op === "trial" || c.op === "publish") {
    expect(bot.draft?.revision === c.revision, "STALE_VERSION");
    const run = space.runs.find((r) => r.id === bot.trial);
    const card = cardOf(space, run);
    if (c.op === "trial") {
      expect(
        !run || run.phase === "skipped" || card?.ack === "returned" || card?.expires <= state.minute,
        "ACTIVE_OR_UNKNOWN_TRIAL",
      );
      const started = start(state, space, bot, bot.draft, "trial");
      bot.trial = started.runId;
      return started;
    }
    return publish(state, space, bot, actor);
  }
  expect(bot.enabled && bot.live.revision === c.revision, "NOT_ACTIVE");
  if (c.op === "run") return start(state, space, bot, bot.live, "manual");
  if (bot.draft?.retryLimit) {
    bot.draft = null;
    bot.trial = null;
  }
  bot.questionId = null;
  bot.approvalId = null;
  bot.enabled = false;
  event(state, space, "bot.disabled", bot.id, actor);
  return { enabled: false };
}

function take(state, mode) {
  state.mode ??= mode;
  expect(state.mode === mode, "RUNTIME_MISMATCH");
  for (const [workspaceId, space] of Object.entries(state.spaces)) {
    for (const run of space.runs) {
      if (run.phase === "running" && state.minute - run.claimed >= 60) {
        run.phase = "unknown";
        event(state, space, "run.unconfirmed", run.id);
      }
      if (!["queued", "blocked"].includes(run.phase)) continue;
      const bot = find(space.bots, run.botId);
      if (!current(bot, run)) run.phase = "obsolete";
      else if (run.config.where === "local" && !state.pcOnline) run.phase = "skipped";
      else {
        const tools = skills[run.config.skill];
        const reason = dependency(tools, state);
        if (reason) {
          if (run.phase !== "blocked") event(state, space, "run.blocked", run.id);
          run.phase = "blocked";
          run.block = reason;
          continue;
        }
        delete run.block;
        run.phase = "running";
        run.claimed = state.minute;
        event(state, space, "run.claimed", run.id);
        return { workspaceId, run, tools };
      }
      event(state, space, "run." + run.phase, run.id);
    }
  }
  return null;
}

/** The durable claim precedes SDK execution. Ambiguous execution must not be repeated automatically. */
async function processQueue(db, driver) {
  const processed = [];
  let claim;
  while ((claim = db.transaction((state) => take(state, driver?.version || "fixtures")))) {
    const { workspaceId, run, tools } = claim;
    const output = observe(tools, run.config.req, run.id);
    const report = run.config.skill === "report" ? qualityReport(run) : null;
    if (report) output[0].summary = report.summary;
    let dsh;
    if (driver && run.config.where === "server") {
      const events = [];
      try {
        const sessionId = "team-" + workspaceId + "-" + run.botId + "-" + run.id;
        const receipt = await driver.run({
          workspaceId,
          sessionId,
          requestId: "team-" + workspaceId + "-" + run.id,
          text: JSON.stringify({
            req: run.config.req,
            runId: run.id,
            tools,
            ...(report ? { retryLimit: report.retryLimit } : {}),
          }),
          onEvent: ({ type, seq }) => events.push({ type, seq }),
        });
        expect(
          receipt.workspaceId === workspaceId && receipt.sessionId === sessionId && validText(receipt.text, 500),
          "BAD_RECEIPT",
        );
        dsh = { version: driver.version, sessionId, events, receipt: receipt.text };
      } catch (error) {
        // The runtime may have consumed the prompt. Keep the run unresolved, never send a success card.
        dsh = { failed: true, events, reason: error.name };
      }
    }
    processed.push(
      db.transaction((state) => {
        const space = state.spaces[workspaceId];
        const record = find(space.runs, run.id);
        const bot = find(space.bots, record.botId);
        if (record.phase !== "running") return { id: record.id, phase: record.phase };
        if (dsh) record.dsh = dsh;
        if (dsh?.failed) record.phase = "unknown";
        else if (!current(bot, record)) record.phase = "obsolete";
        else {
          record.phase = "completed";
          record.output = output;
          if (report) {
            record.report = report;
            event(state, space, "report.initial-failure", record.id);
            for (const retry of report.retries) event(state, space, "report.retry-" + retry.attempt, record.id);
          }
          record.finishedAt = clock(state.minute);
        }
        event(state, space, "run." + record.phase, record.id);
        if (record.phase === "completed") {
          const summary =
            record.config.req +
            " · " +
            record.config.name +
            (report ? " v" + record.revision : "") +
            "。" +
            (output.find((o) => o.tool === "events") || output[0]).summary +
            "。回复仅确认本轮结果已收到。";
          notice(state, space, record, "card", record.config.to, summary, bot);
        }
        return { id: record.id, phase: record.phase };
      }),
    );
  }
  return { processed };
}

function deliver(db) {
  return db.transaction((state) => {
    const delivered = [],
      held = [];
    for (const space of Object.values(state.spaces)) {
      for (const m of space.messages) {
        if (m.delivery !== "queued") continue;
        const bot = find(space.bots, m.botId);
        if (m.kind !== "answer" && (m.expires <= state.minute || !actionable(space, bot, m))) {
          m.delivery = "expired";
          m.ack = "expired";
          event(state, space, "message.expired", m.id);
          continue;
        }
        if (
          m.kind === "answer" &&
          !(bot.enabled && bot.live.revision === m.revision) &&
          bot.draft?.revision !== m.revision
        ) {
          m.delivery = "expired";
          continue;
        }
        m.attempts++;
        if (!state.channelOnline) {
          held.push(m.id);
          continue;
        }
        const { id, kind, to, workspaceId, botId, runId, revision, summary, createdAt } = m;
        db.deposit({
          id,
          kind,
          to,
          workspaceId,
          botId,
          runId,
          revision,
          summary,
          createdAt,
          ...(kind !== "answer"
            ? { expiresAt: clock(m.expires), choices: m.choices ?? ["detail", "return", "confirm"] }
            : {}),
          simulation: true,
        });
        m.delivery = "delivered";
        m.deliveredAt = clock(state.minute);
        delivered.push(id);
        event(state, space, "message.delivered", id);
      }
    }
    return { delivered, held };
  });
}

function digest(data) {
  // Equivalent JSON objects may arrive with different key order. Array order still matters.
  const canonical = (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((key) => [key, v[key]]),
        )
      : v;
  return createHash("sha256").update(JSON.stringify(data, canonical)).digest("hex");
}

/** principal is injected by a local test launcher, never read from the submitted message. */
export function openTeam(folder, principal, driver) {
  const account = principal?.replace(/^welink\./, "");
  expect(principal === "service" || Object.hasOwn(staff, account), "UNKNOWN_ACTOR");
  const db = storage(folder);
  async function request(input) {
    const c = structuredClone(input);
    inspect(c, principal);
    switch (c.op) {
      case "status": {
        const state = db.get();
        return { at: clock(state.minute), pcOnline: state.pcOnline, channelOnline: state.channelOnline };
      }
      case "work":
        return processQueue(db, driver);
      case "flush":
        return deliver(db);
      case "snapshot":
      case "case.search":
      case "case.pull":
      case "inbox":
        return change(db.get(), c, principal);
      default:
        return db.transaction((state) => change(state, c, principal), {
          id: JSON.stringify([principal, c.workspaceId, c.requestId]),
          digest: digest(c),
          card: c.op === "reply",
        });
    }
  }
  return { request, close: db.close };
}
