import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, symlinkSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import routing from "../web/tool-routing.js";
import { apply, routeVisibleRead } from "./tool-routing.mjs";
import { createVisibleTabGate } from "./visible-tab.mjs";

const web = "打开测试网页 https://example.org/demo/PRIVATE_TEXT 并点击查看报告";
const message = (text, id = "u1", kind = "user") => ({
  id, role: "user", source: { kind }, content: [{ type: "text", text }],
});
function setup(t) {
  const tmp = mkdtempSync(join(tmpdir(), "pg-routing-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const root = join(tmp, "PaymentGo");
  const sub = join(root, "交付 目录");
  const sibling = root + "-copy";
  mkdirSync(sub, { recursive: true });
  mkdirSync(sibling);
  const link = join(root, "sibling");
  symlinkSync(sibling, link, "junction");
  const agent = { session: { header: { cwd: root } } };
  const inventory = new Map([[agent, ["browser_task", "web_fetch", "bash", "cua_run_code"]]]);
  const logs = [], queries = [];
  function mount(options = {}) {
    let preStep, unload;
    const ctx = {
      effect(fn) { unload = fn(); },
      on(event, fn) {
        assert.equal(event, "agent/pre-step");
        preStep = fn;
      },
      get(key) {
        assert.equal(key, "tools");
        return {
          getAll(owner) {
            queries.push(owner);
            if (!inventory.has(owner)) throw Error("registry-unavailable");
            return inventory.get(owner).map((name) => ({ name }));
          },
        };
      },
      logger: { info: (line) => logs.push(line) },
    };
    apply(ctx, { root, ...options });
    return { preStep, unload };
  }
  return { root, sub, sibling, link, agent, inventory, queries, logs, mount };
}

async function run(hook, agent, { messages = [message(web)], decision, signal } = {}) {
  const original = decision || { kind: "enter", messages, extra: 42 };
  const before = structuredClone(original);
  let calls = 0;
  const result = await hook({ agent, messages, signal }, async () => { calls++; return original; });
  assert.equal(calls, 1);
  assert.deepEqual(original, before);
  if (result === original) return "";
  assert.equal(result.extra, original.extra);
  assert.deepEqual(result.messages.slice(0, -1), original.messages);
  const added = result.messages.at(-1);
  assert.equal(added.source.kind, "paymentgo-tool-route");
  assert.ok(added.id && !messages.some((m) => m.id === added.id));
  assert.equal(added.content.length, 1);
  const text = added.content[0].text;
  assert.match(text, /工具选择/);
  assert.doesNotMatch(text, /PRIVATE_TEXT|example\.org/);
  return text;
}

test("only absolute, existing PaymentGo folders qualify, including real children but not outward links", async (t) => {
  const { root, sub, sibling, link, agent, mount, queries } = setup(t);
  for (const invalid of [undefined, ".", "", join(root, "missing")]) {
    assert.equal(mount({ root: invalid }).preStep, undefined);
  }
  const { preStep } = mount();
  for (const cwd of [sub, root]) {
    agent.session.header = { cwd };
    assert.ok(await run(preStep, agent));
  }
  for (const header of [{ cwd: sibling }, { cwd: link }, { cwd: "." }, {}, { cwd: root, preset: "dafish" },
    { cwd: root, agentPreset: "dafish" }, { cwd: join(root, "missing") }]) {
    agent.session.header = header;
    assert.equal(await run(preStep, agent), "");
  }
  assert.equal(queries.length, 2);
});

test("each live agent sees only its current inventory and explicitly configured CLI", async (t) => {
  const { agent, mount, inventory, queries, logs } = setup(t);
  const second = { session: agent.session };
  inventory.set(second, ["bash"]);
  const { preStep } = mount();
  const mobile = "读取鸿蒙手机控件树";
  const expected = (harmonyCLI) => routing.hint(routing.plan(mobile, {
    tools: ["bash"], platform: process.platform, harmonyCLI,
  })) || "";
  assert.notEqual(expected(true), expected(false));
  assert.equal(await run(preStep, second, { messages: [message(mobile)] }), expected(false));
  const armed = mount({ harmonyCLI: true });
  assert.equal(await run(armed.preStep, second, { messages: [message(mobile)] }), expected(true));
  assert.equal(queries[0], second);
  assert.equal(queries[1], second);
  assert.ok(await run(preStep, agent));
  inventory.delete(agent);
  assert.equal(await run(preStep, agent), "");
  assert.deepEqual(logs, Array(2).fill("PaymentGo tool-routing v1 mounted"));
});

test("ignore unclaimed, cancelled, already routed or withdrawn requests and preserve downstream errors", async (t) => {
  const { agent, mount, queries } = setup(t);
  const { preStep } = mount();
  for (const messages of [[], [message(web, "t", "tool")], [message(web, "m", "schedule")],
    [message(web), message("context", "c", "paymentgo-tool-route")],
    [message(web), message("context", "c", "dsh-tool-route")],
    [message(web), message("【系统提醒】" + web, "u2")], [message(web.repeat(200))]]) {
    assert.equal(await run(preStep, agent, { messages }), "");
  }
  assert.equal(await run(preStep, agent, { signal: AbortSignal.abort() }), "");
  assert.equal(await run(preStep, agent, { decision: { kind: "reject" } }), "");
  assert.equal(await run(preStep, agent, { decision: { kind: "enter", messages: [] } }), "");
  assert.equal(queries.length, 0);
  const failure = Error("host-rejection");
  await assert.rejects(preStep({ agent, messages: [message(web)] }, async () => { throw failure; }),
    (error) => error === failure);
});

test("a hot reload during the host waterfall cannot add a stale recommendation", async (t) => {
  const { agent, mount } = setup(t);
  const { preStep, unload } = mount();
  const messages = [message(web)];
  const next = Promise.withResolvers();
  const pending = preStep({ agent, messages }, () => next.promise);
  unload();
  const decision = { kind: "enter", messages };
  next.resolve(decision);
  assert.equal(await pending, decision);
  assert.ok(await run(mount().preStep, agent));
});

const actions = [
  ["读取当前门户标签的 Story", "readStory"],
  ["读取当前标签页的状态", "readStatus"],
  ["读取当前门户标签的证据", "readEvidence"],
];
const visible = (text, tool) => routing.plan(text, { tools: [tool] });
function portal() {
  const binding = {
    businessId: "wallet", memberId: "member", sessionId: "S", documentId: "D",
    windowId: "W", viewId: "V", tabId: "T",
  };
  const view = { ...binding, visible: true, foreground: true };
  const calls = [];
  const host = {
    currentView: () => view,
    grantFromUI: () => true,
    blockNow: () => true,
    async dispatchRead(job) { job.assertVisible(); calls.push(job.kind); return job.kind; },
  };
  return { gate: createVisibleTabGate(host, binding), calls, host, view };
}

test("only an original, single visible-tab read can reach an explicitly handed-over document", async () => {
  const { gate, calls } = portal();
  for (const [text, tool] of actions) {
    const plan = visible(text, tool);
    await assert.rejects(routeVisibleRead(plan, gate), /not-agent/);
    gate.allowByUser();
    assert.equal(await routeVisibleRead(plan, gate), tool);
    gate.pause();
    await assert.rejects(routeVisibleRead(plan, gate), /not-agent/);
  }
  gate.allowByUser();
  const plan = visible(...actions[0]);
  for (const invalid of [undefined, structuredClone(plan), { ...plan, steps: [...plan.steps, ...plan.steps] },
    routing.plan(actions[0][0], { tools: [] }), routing.plan(web, { tools: ["browser_task"] })]) {
    await assert.rejects(routeVisibleRead(invalid, gate), /invalid-visible-read-plan/);
  }
  assert.deepEqual(calls, actions.map(([, tool]) => tool));
});

test("native takeover or a replaced document prevents use of late results and implicit retry", async () => {
  const { gate, host, view } = portal();
  const plan = visible(...actions[0]);
  const pending = Promise.withResolvers();
  let call;
  host.dispatchRead = (job) => { call = job; return pending.promise; };
  gate.allowByUser();
  const read = routeVisibleRead(plan, gate);
  gate.takeOver();
  assert.ok(call.signal.aborted);
  pending.resolve("stale");
  await assert.rejects(read, /changed/);
  gate.allowByUser();
  view.documentId = "different";
  await assert.rejects(routeVisibleRead(plan, gate), /changed/);
  gate.invalidate();
  await assert.rejects(routeVisibleRead(plan, gate), /not-agent/);
});
