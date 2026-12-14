import assert from "node:assert/strict";
import { test } from "node:test";
import { phoneProfile } from "../logic/phone-catalog.mjs";
import {
  initPrototype,
  prototypeView,
  inlinePrototype,
  prototypeAction,
  applyPrototypeHint,
} from "../ui/prototype.mjs";
import { compile, receive, createMessage, eventFor, changes } from "../logic/protocol.mjs";
import { demoRequests } from "../logic/domain.mjs";

const requests = demoRequests();
const sample = (id) => requests.find((r) => r.id === "PG-" + id);
function open(id, inline = false) {
  const req = sample(id);
  const proto = initPrototype(req);
  const source = inline ? inlinePrototype : prototypeView;
  let previous, frame;
  function redraw() {
    const layout = compile(source(req, proto));
    const batch = frame ? changes(req.workspaceId, previous, layout) : [createMessage(req.workspaceId, layout)];
    if (batch.length) frame = receive(frame, batch);
    previous = layout;
    return layout.components;
  }
  function action(name, match = {}, value) {
    const component = redraw().find(
      (c) =>
        c.action?.event.name === name &&
        !c.disabled &&
        Object.entries(match).every(([k, v]) => c.action.event.context[k] === v),
    );
    assert.ok(component, "not available " + name + " " + JSON.stringify(match));
    return eventFor(frame, component.id, value).action;
  }
  function apply(a) {
    prototypeAction(req, proto, a.name === "field" ? "proto.field" : a.name, a.context);
    redraw();
  }
  const tap = (name, params) => apply(action("proto." + name, params));
  const write = (field, value) => apply(action("field", { field: "proto." + field }, value));
  function text() {
    redraw();
    return Object.values(frame.dataModel.values)
      .map((n) => n.text)
      .filter(Boolean)
      .join(" ");
  }
  return { req, proto, redraw, action, apply, tap, write, text };
}

test("all three feeds infer independently of ticket numbers and expose the same interactive inline view", () => {
  for (const [num, key] of [
    [233, "game"],
    [222, "atomic"],
    [194, "feed"],
  ]) {
    const req = sample(num);
    assert.equal(phoneProfile(req).key, key);
    assert.equal(phoneProfile({ ...req, id: "PG-99999", workspaceId: "ws-pg-99999" }).key, key);
    const inline = open(num, true);
    inline.tap("primary");
    assert.notEqual(inline.proto.step, "initial");
    inline.tap("reset");
    assert.equal(inline.proto.step, "initial");
  }
});
test("game recommendation distinguishes click, landing, unavailable title and a stale tap", () => {
  const { tap, action, apply, proto, text } = open(233);
  const old = action("proto.cover");
  tap("pick", { index: 1 });
  apply(old);
  assert.equal(proto.step, "initial");
  tap("cover");
  assert.match(text(), /灯塔飞行记 .*已到达游戏详情/);
  tap("reset", { preserve: true });
  assert.equal(proto.pick, 1);
  tap("variant", { variant: "点击未到达" });
  tap("primary");
  assert.match(text(), /尚未到达详情/);
  assert.doesNotMatch(text(), /已到达游戏详情/);
  tap("variant", { variant: "已下架" });
  tap("primary");
  assert.match(text(), /游戏已下架/);
  assert.doesNotMatch(text(), /已到达游戏详情/);
});
test("a retry does not report a successful open until explicit recovery and a new attempt", () => {
  const { tap, action, apply, text } = open(222);
  tap("primary");
  assert.match(text(), /元服务已打开/);
  tap("variant", { variant: "失败兜底" });
  tap("primary");
  const stale = action("proto.retry");
  apply(stale);
  assert.match(text(), /重试未成功/);
  tap("recover");
  apply(stale);
  assert.match(text(), /网络已恢复，等待重试/);
  assert.doesNotMatch(text(), /重试后已打开/);
  tap("retry");
  assert.match(text(), /重试后已打开/);
  tap("variant", { variant: "恢复" });
  tap("primary");
  assert.match(text(), /重试后已打开/);
});
test("content preserves source placement and article through navigation without assuming telemetry", () => {
  const { tap, text, write, proto, req } = open(194);
  write("content", "海湾、木屋");
  assert.match(text(), /位置 1 内容 A 海湾/);
  tap("switch", { slot: 1 });
  assert.match(text(), /位置 2 内容 A 海湾/);
  tap("switch", { slot: 2 });
  tap("primary");
  assert.match(text(), /位置 3 内容 B 木屋 内容详情/);
  assert.doesNotMatch(text(), /曝光次数|曝光成功|验收通过/);
  tap("reset", { preserve: true });
  assert.equal(proto.pick, 2);
  applyPrototypeHint(req, proto, "把标题改为 本地阅读");
  applyPrototypeHint(req, proto, "把主按钮改为 阅读全文");
  tap("save");
  write("content", "松林、山溪");
  write("version", "2");
  tap("restore");
  assert.match(text(), /本地阅读.*海湾.*阅读全文/);
  assert.equal(proto.activeVersion, 2);
});
test("custom scene fields and editor controls remain separate from other workspaces", () => {
  const { tap, write, action, apply, proto, req, redraw } = open(233);
  write("content", "橘子海、夜航记");
  const stale = action("proto.primary");
  const before = structuredClone(proto);
  prototypeAction({ ...req, workspaceId: "ws-another" }, proto, stale.name, stale.context);
  assert.deepEqual(proto, before);
  tap("variant", { variant: "点击未到达" });
  apply(stale);
  assert.equal(proto.step, "initial");
  assert.deepEqual(redraw().find((c) => c.action?.event.name === "tab.open").action.event.context, {
    id: req.id,
    kind: "session",
    key: "main",
  });
});
