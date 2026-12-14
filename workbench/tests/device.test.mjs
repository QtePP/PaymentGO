import test from "node:test";
import assert from "node:assert/strict";
import { demoRequests, importable } from "../logic/domain.mjs";
import { compile, receive, createMessage, eventFor, changes } from "../logic/protocol.mjs";
import { outcome, complete, deviceContext, prediction, validSamples } from "../logic/device.mjs";
import { deviceView, deviceAction, initDevice, reviewScenario } from "../ui/device.mjs";

const sample = demoRequests().find((r) => r.id === "PG-248");
function rehearsal(req = sample) {
  const s = initDevice(req);
  let previous, live;
  const render = (offline = false) => {
    const layout = compile(deviceView(req, s, offline));
    const messages = previous ? changes("device", previous, layout) : [createMessage("device", layout)];
    if (messages.length) live = receive(live ?? null, messages);
    previous = layout;
    return live;
  };
  function event(name, params = {}, offline = false, optional = false) {
    const snapshot = render(offline);
    const node = [...snapshot.reachable]
      .map((id) => snapshot.components.get(id))
      .find(
        (c) =>
          c.action?.event.name === name &&
          !c.disabled &&
          Object.entries(params).every(([key, value]) => c.action.event.context[key] === value),
      );
    if (optional && !node) return null;
    assert.ok(node, "Missing " + name + " " + JSON.stringify(params));
    return eventFor(snapshot, node.id).action;
  }
  function send(name, params, offline = false) {
    const e = event(name, params, offline);
    return deviceAction(req, s, e.name, e.context, offline);
  }
  function choose(field, value) {
    const snapshot = render();
    const node = [...snapshot.components.values()].find((c) => c.field === field && snapshot.reachable.has(c.id));
    const e = eventFor(snapshot, node.id, value).action;
    deviceAction(req, s, "device.field", e.context);
  }
  return {
    s,
    req,
    event,
    send,
    choose,
    render,
    transfer: () => event("device.toReview", {}, false, true)?.context,
  };
}

test("each device acknowledges, executes, and sends the receipt separately", () => {
  const { s, send, event, transfer, req } = rehearsal();
  const initial = event("device.send");
  send("device.send");
  assert.deepEqual(s.run.plan, prediction(req, "core"));
  assert.deepEqual(
    s.run.targets.map((t) => t.step),
    [0, 0],
  );
  assert.match(deviceAction(req, s, initial.name, initial.context), /页面已变化/);
  const earlier = event("device.next");
  send("device.next");
  send("device.next");
  assert.equal(s.run.targets[0].packets.length, 0);
  send("device.drop");
  assert.equal(s.run.targets[0].interrupted, true);
  assert.equal(transfer(), undefined);
  send("device.next");
  assert.equal(s.run.targets[0].step, 3);
  assert.equal(s.run.targets[1].step, 0);
  assert.equal(complete(s.run), false);
  assert.equal(transfer(), undefined);
  send("device.pick", { phone: "LAB-02" });
  assert.match(deviceAction(req, s, earlier.name, earlier.context), /页面已变化/);
  send("device.finish");
  assert.equal(complete(s.run), true);
  assert.deepEqual(transfer(), { id: req.id, scenario: "matched" });
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  const original = s.run.id;
  send("device.clear");
  send("device.send");
  assert.notEqual(s.run.id, original);
  assert.match(deviceAction(req, s, earlier.name, earlier.context), /页面已变化/);
});

test("lab devices continue when the PC goes offline, USB stays queued until explicit recovery", () => {
  const { s, send, event, transfer } = rehearsal();
  send("device.toggle", { phone: "USB-01" });
  send("device.send", {}, true);
  const usb = s.run.targets[2];
  assert.equal(usb.queued, true);
  send("device.finish", {}, true);
  assert.deepEqual(
    s.run.targets.map((t) => t.step),
    [3, 3, 0],
  );
  assert.equal(transfer(), undefined);
  assert.equal(event("device.finish", {}, true, true), null);
  send("device.pick", { phone: "USB-01" });
  assert.equal(event("device.next", {}, true, true), null);
  send("device.next");
  assert.equal(usb.queued, false);
  assert.equal(usb.step, 0);
  send("device.next");
  const packet = event("device.next");
  assert.match(deviceAction(sample, s, packet.name, packet.context, true), /本机恢复/);
  assert.equal(usb.step, 1);
  send("device.finish");
  assert.equal(transfer().scenario, "matched");
  send("device.clear");
  send("device.toggle", { phone: "LAB-01" });
  send("device.toggle", { phone: "LAB-02" });
  assert.equal(event("device.send", {}, true, true), null);
  send("device.toggle", { phone: "USB-01" });
  assert.equal(event("device.send", {}, false, true), null);
});

test("core failures stay failures in the handoff; partial logs never yield a signed result", () => {
  for (const scenario of validSamples("core")) {
    const { s, req, choose, send, transfer } = rehearsal();
    choose("device.scenario", scenario);
    send("device.send");
    send("device.finish");
    const compare = outcome(s.run, s.run.targets[0]);
    if (scenario === "partial") {
      assert.equal(compare.tone, "amber");
      assert.equal(transfer(), undefined);
    } else {
      assert.equal(compare.tone, scenario === "matched" ? "green" : "red");
      assert.equal(transfer().scenario, scenario);
      const damaged = structuredClone(s);
      damaged.run.targets[1].packets[0][0] = "另一个设备";
      assert.equal(reviewScenario(req, damaged), null);
    }
    assert.equal(reviewScenario({ ...req, stage: "release" }, s), null);
  }
});
test("TC-41 keeps eight ordered logical instances including in a four-packet report", () => {
  for (const scenario of validSamples("grid")) {
    const { s, choose, send, transfer } = rehearsal();
    choose("device.mode", "grid");
    choose("device.scenario", scenario);
    send("device.send");
    assert.equal(s.run.plan.length, 8);
    send("device.finish");
    const cmp = outcome(s.run, s.run.targets[0]);
    if (scenario === "batch") {
      assert.equal(cmp.issues.length, 0);
      assert.equal(cmp.actual.length, 8);
      assert.deepEqual(
        cmp.actual.map((x) => x.packet),
        [1, 2, 3, 3, 3, 3, 3, 4],
      );
    } else if (scenario === "swapped") {
      assert.equal(cmp.first, 7);
      assert.equal(cmp.actual.length, 8);
      assert.match(cmp.issues[0], /错序/);
    } else if (scenario === "duplicate") {
      assert.equal(cmp.actual.length, 8);
      assert.ok(cmp.issues.some((line) => /重报.*服务 2/.test(line)));
      assert.ok(cmp.issues.some((line) => /漏报.*服务 4/.test(line)));
    } else if (scenario === "missing") assert.deepEqual(cmp.issues, ["漏报「S003 · 服务 4」"]);
    else if (scenario === "partial") assert.equal(cmp.tone, "amber");
    else assert.equal(cmp.tone, "green");
    assert.equal(transfer(), undefined);
  }
});
test("H5 requires one matching cloud sample per phone even with a full set of app receipts", () => {
  const { s, choose, send, transfer } = rehearsal();
  choose("device.mode", "web");
  send("device.send");
  send("device.finish");
  assert.equal(complete(s.run), false);
  assert.equal(outcome(s.run, s.run.targets[0]).status, "待云端证据");
  send("device.cloud");
  assert.equal(complete(s.run), false);
  send("device.pick", { phone: "LAB-02" });
  send("device.cloud");
  assert.equal(complete(s.run), true);
  assert.equal(transfer(), undefined);
});
test("the operating scope fixes requirement, workspace, version, revision and command", () => {
  const { s, req, send, transfer } = rehearsal();
  send("device.send");
  send("device.finish");
  assert.equal(transfer().scenario, "matched");
  for (const delta of [{ workspaceId: "other" }, { id: "PG-242" }, { revision: 2 }, { version: "v3.0" }]) {
    const next = { ...req, ...delta };
    const body = compile(deviceView(next, s));
    assert.equal(reviewScenario(next, s), null);
    assert.ok(body.components.some((c) => c.action?.event.name === "device.reset"));
    assert.match(deviceAction(next, s, "device.clear", deviceContext(s)), /口径|需求版本/);
  }
  const updated = { ...req, revision: 2, acceptance: ["超过 360 秒隐藏估时"] };
  deviceAction(updated, s, "device.reset");
  assert.equal(s.run, null);
  assert.deepEqual(prediction(updated, "core")[2], ["等待 6 分钟", "缓存过期"]);
});
test("all requirement surfaces and both runtime availability settings use catalog messages", () => {
  for (const req of [...demoRequests(), ...importable]) {
    const d = rehearsal(req);
    d.render();
    d.send("device.send");
    d.send("device.finish");
    d.render(true);
    assert.equal(d.transfer()?.scenario, req.stage === "release" ? undefined : "matched");
  }
});
test("an ambiguous cache revision blocks the main scenario before the first command", () => {
  const req = { ...sample, revision: 2, acceptance: ["超过 360 秒隐藏时长", "超过 180 秒隐藏时长"] };
  const d = rehearsal(req);
  assert.equal(d.event("device.send", {}, false, true), null);
  assert.match(deviceAction(req, d.s, "device.send", deviceContext(d.s)), /过期时限/);
  assert.equal(d.s.run, null);
  d.choose("device.mode", "grid");
  d.send("device.send");
  d.send("device.finish");
  assert.equal(d.transfer(), undefined);
});
test("frozen plans and handset receipts cannot move across independent runs", () => {
  const a = rehearsal(),
    b = rehearsal();
  for (const d of [a, b]) {
    d.send("device.send");
    d.send("device.finish");
  }
  assert.notEqual(a.s.run.id, b.s.run.id);
  a.s.run.targets[0] = structuredClone(b.s.run.targets[0]);
  assert.equal(a.transfer(), undefined);
  b.s.run.plan[0][1] = "新内容";
  assert.equal(b.transfer(), undefined);
});
