import test from "node:test";
import assert from "node:assert/strict";
import { createPrototypeReply } from "./prototype-reply.mjs";

const identity = {
  businessId: "payment", memberId: "pm", sessionId: "s1",
  windowId: "w1", tabId: "t1", viewId: "v1", documentId: "d1",
};
const prototype = "```prototype 选择时段\n<button>上午</button>\n```";
const text = (value) => ({ type: "text", text: value });
const start = { type: "turn/start", data: { turn: 1 } };
const end = (kind = "completed") => ({ type: "turn/end", data: { turn: 1, reason: { kind } } });
const step = (type, n = 1) => ({ type, data: { turn: 1, step: n } });
function message(content, n = 1) {
  return {
    type: "assistant/message", surfaceOp: "append",
    data: { turn: 1, step: n, message: { id: "m" + n, role: "assistant", content }, stream: [] },
  };
}
function events(reply = prototype) {
  return [start, step("step/start"), message([text(reply)]), step("step/end"), end()];
}
function fixture(options) {
  const received = [];
  const view = { ...identity, visible: true, foreground: true };
  const host = { currentView: () => view };
  const relay = createPrototypeReply(host, identity, (body) => { received.push(body); return true; }, options);
  const send = (event, seq, sessionId = identity.sessionId) => relay.push({sessionId, event: {...event, seq}});
  const run = (rows) => rows.map((row, i) => send(row, i));
  return { received, view, host, relay, send, run };
}

test("only the completed final text reaches the page, without reasoning, tool traffic or live chunks", () => {
  const { send, received } = fixture();
  const rows = [
    start, step("step/start"), { type: "user/message", data: { message: { content: [text(prototype)] } } },
    message([text(prototype), { type: "tool-call", name: "read" }]),
    step("tool/call"), step("tool/result"), step("step/end"), step("step/start", 2),
    message([{ type: "reasoning", text: "private" }, text("试用\n"), text(prototype)], 2), step("step/end", 2),
  ];
  rows.forEach((row, i) => assert.equal(send(row, i), false));
  assert.equal(send({type: "assistant/live-chunk"}, 99), false);
  assert.equal(send(end(), 99, "another-session"), false);
  assert.deepEqual(received, []);
  assert.equal(send(end(), rows.length), true);
  assert.deepEqual(received, ["试用\n" + prototype]);
});

test("require an explicit complete top-level fence, with a matching marker", () => {
  for (const label of ["dsh-prototype", "Prototype 标题"]) {
    const { run, received } = fixture();
    const reply = "  ~~~" + label + "\n<h1>原型</h1>\n~~~~";
    run(events(reply));
    assert.deepEqual(received, [reply]);
  }
  for (const reply of [
    "<p>plain</p>", "```html\n<p>plain</p>\n```", "```prototype\n \n```",
    "```prototype\n<p>open</p>\n~~~", "````md\n" + prototype + "\n````", prototype.replace("prototype", "prototype.html"),
  ]) {
    const {run, received} = fixture();
    run(events(reply));
    assert.deepEqual(received, []);
  }
});

test("cancellations, failures, interrupted replies and non-final steps never publish a preview", () => {
  const base = events();
  const partial = message([text(prototype)]);
  partial.data.interrupted = true;
  const wrongRole = message([text(prototype)]);
  wrongRole.data.message.role = "user";
  for (const rows of [
    ...["aborted", "error", "blocked", "interrupted", "forked", "max-tokens"].map(kind => [...base.slice(0, -1), end(kind)]),
    ...[partial, wrongRole, message([{type: "reasoning", text: prototype}]), message([text(prototype), {type: "tool-call"}]),
      { ...base[2], surfaceOp: { op: "replace" } }].map(event => [start, base[1], event, base[3], end()]),
    ...["tool/call", "tool/result", "assistant/attempt", "llm/retry"].map(type => [...base.slice(0, 3), step(type), base[3], end()]),
    [...base.slice(0, 4), step("step/start", 2), message([text("done")], 2), step("step/end", 2), end()],
    [...base.slice(0, 3), end()], [start, base[1], base[2], step("step/end", 2), end()],
    [...base.slice(0, 4), {...end(), data: {turn: 2, reason: {kind: "completed"}}}],
  ]) {
    const {run, received} = fixture();
    run(rows);
    assert.deepEqual(received, []);
  }
});

test("a lost binding, focus change or explicit disposal retires a pending turn", () => {
  for (const key of [...Object.keys(identity), "visible", "foreground", "dispose"]) {
    const {relay, view, run, send, received} = fixture();
    run(events().slice(0, -1));
    if (key === "dispose") relay.invalidate();
    else view[key] = false;
    assert.equal(send(end(), 4), false);
    Object.assign(view, identity, {visible: true, foreground: true});
    events().forEach((event, i) => send(event, i + 5));
    assert.deepEqual(received, []);
  }
});

test("a view lookup failure retires the subscription before propagating the host error", () => {
  const {host, run, send, received} = fixture();
  run(events().slice(0, -1));
  const current = host.currentView;
  host.currentView = () => { throw Error("view-lookup-failed"); };
  assert.throws(() => send(end(), 4), /view-lookup-failed/);
  host.currentView = current;
  assert.equal(send(end(), 5), false);
  assert.deepEqual(received, []);
});

test("replay and resumed subscriptions use the same cursor, while a gap discards pending output", () => {
  const {run, received, relay} = fixture();
  run(events());
  run(events());
  assert.deepEqual(received, [prototype]);
  const next = fixture({afterSeq: relay.cursor()});
  next.run(events());
  assert.deepEqual(next.received, []);
  events().forEach((event, i) => next.send(event, i + 5));
  assert.deepEqual(next.received, [prototype]);
  const gap = fixture();
  gap.run(events().slice(0, -1));
  assert.equal(gap.send(end(), 5), false);
  assert.deepEqual(gap.received, []);
});

test("missing UI, invalid bindings and refused handoffs cannot report success", () => {
  const {host} = fixture();
  assert.throws(() => createPrototypeReply(host, identity, null), /missing-receiver/);
  assert.throws(() => createPrototypeReply(host, {...identity, memberId:""}, () => true), /invalid-binding/);
  assert.throws(() => createPrototypeReply(host, identity, () => true, {afterSeq: NaN}), /invalid-cursor/);
  let calls = 0;
  const relay = createPrototypeReply(host, identity, () => { calls++; return false; });
  const replay = () => events().forEach((event, seq) => {
    assert.equal(relay.push({sessionId: identity.sessionId, event: {...event, seq}}), false);
  });
  replay();
  replay();
  assert.equal(calls, 1);
});
