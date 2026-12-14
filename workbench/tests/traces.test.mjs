import assert from "node:assert/strict";
import test from "node:test";
import { traceView, traceAction } from "../ui/traces.mjs";
import { newDb, profileFor } from "../logic/storage.mjs";
import { memberById, addIssue, importable } from "../logic/domain.mjs";
import { ensureSession, ensureSpace, selectSession } from "../logic/workspaces.mjs";
import { logEvent, connectIssue, startTurn } from "../logic/conversation.mjs";
import { startBrain, stepBrain, guideRun, pauseBrain } from "../logic/routing.mjs";
import { compile, createMessage, receive, eventFor, changes } from "../logic/protocol.mjs";

function mount(id = "PG-242", key = "main") {
  const db = newDb(),
    member = memberById("lead"),
    p = profileFor(db, member);
  const req = db.reqs.find((r) => r.id === id) || importable.find((r) => r.id === id);
  const ws = ensureSpace(p, req, member),
    t = ensureSession(ws, req, key);
  let previous, frame;
  function render() {
    const layout = compile(traceView(db, req, ws, t));
    const updates = previous ? changes("tr", previous, layout) : [createMessage("tr", layout)];
    if (updates.length) frame = receive(frame, updates);
    previous = layout;
    const view = JSON.stringify(layout);
    function button(name, step) {
      return layout.components.find(
        (c) => c.action?.event.name === name && (!step || c.action.event.context.key === step),
      );
    }
    function hit(name, step, value) {
      const c = button(name, step);
      assert.ok(c, "missing action " + name + " " + step);
      const a = eventFor(frame, c.id, value).action;
      return traceAction(db, req, ws, t, a.name === "field" ? "trace.field" : a.name, a.context);
    }
    return { view, button, hit };
  }
  const send = (query, caseId, via = "pc") =>
    new Promise((refresh) =>
      startTurn({ db, p, member, req, ws, key, query, caseId, via, why: "案例编号", sdk: false, refresh }),
    );
  return { db, p, member, req, ws, t, render, send };
}
test("all initial and importable requirements can preview a method without claiming a completed run", () => {
  for (const r of [...newDb().reqs, ...importable]) {
    const { render } = mount(r.id);
    const first = render();
    assert.match(first.view, /方法预览/);
    assert.doesNotMatch(first.view, /已取得样例|模型已调用|运行已结束|本轮采用|DSH · turn\/end/);
    assert.equal(first.button("trace.step", "model"), undefined);
    for (const step of ["context", "route", "match", "tools", "result"]) render().hit("trace.step", step);
  }
});
test("current turn and earlier turn retain separate matches across patches, with fresh candidate rankings", async () => {
  const { render, send, t } = mount();
  await send("弱网领券两次请求", "C120 v2");
  const id = t.events[0].requestId;
  const previous = render();
  assert.match(previous.view, /C120 v2/);
  assert.match(previous.view, /C42 v2/);
  assert.match(previous.view, /H-871/);
  assert.match(previous.view, /按当前目录重算/);
  await send("第二次为重试，同一编号", "C42 v2");
  const latest = render();
  assert.match(latest.view, /H-736/);
  latest.hit("field", null, id);
  assert.match(render().view, /H-871/);
  render().hit("trace.step", "tools");
  assert.match(render().view, /真机回执查询/);
  assert.doesNotMatch(render().view, /已取得样例/);
});
test("SDK timeline exposes public receipts without raw stream content or an invented cost", () => {
  const { t, render } = mount("PG-248", "server");
  for (const [i, type] of ["agent/inbox/spliced", "turn/start", "assistant/message", "turn/end"].entries())
    logEvent(t, "DSH · " + type, "序号 " + i, "req-1");
  logEvent(t, "private", "unpublished", "req-1");
  for (let n = 0; n < 10; n++) logEvent(t, "人工引导", "private fragment", "req-1");
  const { view, hit } = render();
  assert.match(view, /DSH · turn\/end/);
  assert.match(view, /查看 DSH 会话/);
  assert.doesNotMatch(view, /unpublished|private fragment|费用已确认/);
  hit("trace.history");
  render().hit("trace.step", "model");
  assert.match(render().view, /未采集/);
  assert.doesNotMatch(render().view, /private fragment/);
});
test("a real local run is distinguished from the plan and another session cannot use its controls", () => {
  const { p, db, req, t, ws, render, member } = mount();
  const item = addIssue(db, { reqId: req.id, title: "重复领券", steps: ["核对权益"], actor: member.name });
  startBrain(db, item, req, member.id, "C42 v2");
  item.run.sessionId = t.id;
  const tick = () => {
    stepBrain(db, p, item, req, member.id);
    connectIssue(db, ws, req, item);
  };
  tick();
  assert.match(render().view, /团队服务器/);
  tick();
  pauseBrain(item);
  guideRun(item, req, member.id, item.run.id, "当前检查还要回查运营事件", "events");
  for (let k = 0; k < 5; k++) tick();
  const ui = render();
  ui.hit("trace.step", "guidance");
  assert.match(render().view, /当前检查还要回查运营事件/);
  render().hit("trace.step", "tools");
  assert.match(render().view, /已取得样例/);
  assert.match(render().view, /不一致/);
  const stale = ui.button("trace.step", "model") || ui.button("trace.step", "tools");
  const copy = selectSession(ws, req, "main");
  assert.match(traceAction(db, req, ws, copy, "trace.step", stale.action.event.context), /变化/);
  assert.doesNotMatch(JSON.stringify(traceView(db, req, ws, copy)), /当前检查还要回查运营事件|不一致/);
});
test("cross-workspace views keep the source session private and rejected selections do not change state", () => {
  const { db, req, ws, t, render } = mount();
  logEvent(t, "等待确认", "未取得", "req-2");
  assert.match(render().view, /结果待核对/);
  const other = { ...req, workspaceId: "ws-other" };
  assert.match(JSON.stringify(traceView(db, other, ws, t)), /会话已切换/);
  assert.doesNotMatch(JSON.stringify(traceView(db, other, ws, t)), /结果待核对/);
  assert.match(traceAction(db, req, ws, t, "trace.field", { field: "trace.run." + t.id, value: "old" }), /未找到/);
  assert.equal(t.trace, undefined);
});

function stream(thread, requestId = "req-fixture") {
  const out = [];
  const emit = (type, fields = {}) =>
    out.push({
      workspaceId: thread.scope,
      sessionId: thread.id,
      requestId,
      seq: out.length,
      at: 1760000000000 + out.length * 20,
      summary: "演练事件",
      type,
      ...fields,
    });
  emit("agent/inbox/spliced");
  emit("turn/start");
  emit("step/start", { step: 1 });
  emit("assistant/message", { step: 1, summary: "请求调用工具" });
  emit("tool/call", {
    tool: "pg_requirement",
    callId: "cid-1",
    input: { reqId: "PG-242", secret: "do-not-show" },
  });
  emit("tool/result", {
    tool: "pg_requirement",
    callId: "cid-1",
    ok: true,
    output: { title: "核对券流水", internal: "do-not-show" },
  });
  emit("step/end", { step: 1 });
  emit("step/start", { step: 2 });
  emit("assistant/message", { step: 2, summary: "请求调用工具" });
  emit("tool/call", { tool: "pg_coupon_check", callId: "cid-2", input: { reqId: "PG-242", scenario: "repeat" } });
  emit("tool/result", {
    tool: "pg_coupon_check",
    callId: "cid-2",
    ok: true,
    durationMs: 13,
    output: {
      requests: 2,
      issuances: 1,
      successEvents: 2,
      duplicateEvent: true,
      duplicateIssuance: false,
      verdict: "重复上报",
      extra: "do-not-show",
    },
  });
  emit("step/end", { step: 2 });
  emit("step/start", { step: 3 });
  emit("assistant/message", { step: 3, summary: "生成本轮答复" });
  emit("step/end", { step: 3 });
  emit("turn/end", { ok: true });
  return out;
}

test("ordered public events pair tools by call ID, with only approved receipt fields and selectable details", () => {
  const { render, t } = mount();
  const trail = stream(t);
  t.trajectory = [
    ...trail.slice().reverse(),
    trail[4],
    { ...trail[1], seq: 43, workspaceId: "ws-pg-248", summary: "do-not-show" },
    { ...trail[1], seq: 44, sessionId: "other", summary: "do-not-show" },
    { ...trail[1], seq: 45, type: "internal/hint", summary: "do-not-show" },
  ];
  const { view, hit } = render();
  for (const item of [
    "DSH 本轮实测",
    "本轮已结束",
    "3 步",
    "16 项事件",
    "2 次调用",
    "13 ms",
    "pg_coupon_check",
    "cid-2",
    "成功事件",
    "重复上报",
    "DSH · turn/end",
  ])
    assert.ok(view.includes(item), item);
  assert.doesNotMatch(view, /do-not-show|DSH 录制回放/);
  assert.ok(view.indexOf("DSH · step\/start") < view.indexOf("DSH · tool\/call"));
  hit("trace.inspect");
  const other = render().view;
  assert.match(other, /pg_requirement/);
  assert.match(other, /cid-1/);
  assert.match(other, /核对券流水/);
  assert.doesNotMatch(other, /do-not-show/);
});

test("a tool error outranks a normal turn end, while a missing return stays unconfirmed", () => {
  const { t, render } = mount();
  t.trajectory = stream(t);
  const result = t.trajectory[10];
  result.ok = false;
  result.output = { code: "SAMPLE_UNAVAILABLE" };
  assert.match(render().view, /工具失败/);
  assert.match(render().view, /SAMPLE_UNAVAILABLE/);
  t.trajectory = t.trajectory.filter((e) => e !== result);
  const pending = render().view;
  assert.match(pending, /未返回/);
  assert.match(pending, /调用待核对/);
  assert.doesNotMatch(pending, /本轮已结束/);
  t.trajectory.push({ ...result, tool: "pg_requirement" });
  assert.match(render().view, /关联待核对/);
  assert.doesNotMatch(render().view, /SAMPLE_UNAVAILABLE/);
});

test("replay belongs to one request and does not relabel a new live run or mix their tool receipts", () => {
  const { t, render, req, db, ws } = mount();
  t.trajectory = stream(t, "req-history");
  t.replay = { version: "0.3.0-rc.2", requestId: "req-history", recordedAt: "2026-12-14" };
  const first = render();
  const previous = first.button("trace.inspect").action.event.context;
  assert.match(first.view, /DSH 录制回放/);
  assert.doesNotMatch(first.view, /DSH 本轮实测/);
  const live = stream(t, "req-live");
  live[10].output.verdict = "当前采集记录";
  t.trajectory.push(...live);
  assert.match(render().view, /DSH 本轮实测/);
  assert.match(render().view, /当前采集记录/);
  assert.match(traceAction(db, req, ws, t, "trace.inspect", previous), /当前轮次已变化/);
  render().hit("field", null, "req-history");
  assert.match(render().view, /DSH 录制回放/);
  assert.doesNotMatch(render().view, /当前采集记录/);
});

test("several calls within one step can return in the opposite order, preserving attribution", () => {
  const { t, render } = mount();
  const records = stream(t);
  const order = [0, 1, 2, 4, 9, 10, 5, 6, 15];
  t.trajectory = order.map((i, seq) => ({ ...records[i], seq, at: 1760000000000 + seq * 10 }));
  assert.match(render().view, /pg_coupon_check/);
  assert.match(render().view, /重复上报/);
  render().hit("trace.inspect");
  assert.match(render().view, /pg_requirement/);
  assert.match(render().view, /核对券流水/);
  assert.match(render().view, /30 ms/);
});
