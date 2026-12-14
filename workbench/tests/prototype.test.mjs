import assert from "node:assert/strict";
import { test } from "node:test";
import { compile, createMessage, changes, receive, eventFor, resolve } from "../logic/protocol.mjs";
import {
  initPrototype,
  prototypeView,
  prototypeAction,
  applyPrototypeHint,
  prototypeIcons,
} from "../ui/prototype.mjs";
const sample = (num = 243, workspaceId = "ws-pg-" + num) => ({
  id: "PG-" + num,
  workspaceId,
  title: "交互样例 · " + num,
  service: "测试服务",
  summary: "检查当前需求的真实预览文案。",
});

function all(tree) {
  return [tree, ...(tree.children ?? []).flatMap(all)];
}
function play(req) {
  const proto = initPrototype(req);
  const surface = () => all(prototypeView(req, proto));
  const action = (name, ctx) => prototypeAction(req, proto, "proto." + name, ctx);
  return {
    proto,
    surface,
    action,
    text: () =>
      surface()
        .map((n) => n.text ?? "")
        .filter(Boolean)
        .join(" "),
    input: (key, value) => action("field", { field: "proto." + key, value }),
    tap: (label) => {
      const b = surface().find((n) => n.component === "Button" && n.children?.some((c) => c.text === label));
      assert.ok(b && !b.disabled, "No enabled button: " + label);
      return prototypeAction(req, proto, b.action.event.name, b.action.event.context);
    },
  };
}

test("catalog actions are serializable and session tabs preserve the caller", () => {
  for (const n of [243, 248, 242, 247, 999]) {
    const req = sample(n);
    const { proto, surface } = play(req);
    assert.deepEqual(proto, JSON.parse(JSON.stringify(proto)));
    const nodes = surface();
    for (const node of nodes) {
      if (node.component === "Icon") assert.ok(prototypeIcons.includes(node.icon));
      if (node.component === "Button") assert.match(node.action.event.name, /^(?:proto\.[a-z]+|tab\.open)$/u);
    }
    const session = nodes.find((node) => node.action?.event.name === "tab.open");
    assert.deepEqual(session.action.event.context, { id: req.id, kind: "session", key: "main" });
  }
});

test("risk preview reacts to the selected scheme and a local decision", () => {
  const { tap, text, action } = play(sample());
  assert.match(text(), /中风险/);
  tap("强提醒");
  assert.match(text(), /新设备登录 · 高风险/);
  action("toggle", { index: 1 });
  assert.doesNotMatch(text(), /上海/);
  tap("不是我，拒绝");
  assert.match(text(), /已拒绝本次登录/);
  tap("重新体验");
  tap("是本人");
  assert.match(text(), /已确认本人操作/);
  tap("延迟确认");
  assert.match(text(), /2 分钟后失效/);
});

test("expired commute hides the estimate and explicit refresh restores a current value", () => {
  const { tap, text } = play(sample(248));
  assert.match(text(), /缓存 · 4 分钟前/);
  tap("刚好到期");
  assert.doesNotMatch(text(), /32 分钟/);
  tap("刷新路况");
  assert.match(text(), /28 分钟/);
  tap("重置预览");
  assert.match(text(), /缓存已过期/);
});

test("the coupon retry and receipt are distinct, with independent controls", () => {
  const retry = play(sample(242));
  retry.action("toggle", { index: 1 });
  retry.tap("弹窗重试");
  retry.tap("重新领券");
  assert.match(retry.text(), /仍未领到/);
  retry.action("toggle", { index: 1 });
  retry.tap("重新领券");
  assert.match(retry.text(), /领券成功/);
  const receipt = play(sample(247));
  assert.doesNotMatch(receipt.text(), /满 100 减 15/);
  receipt.tap("已用 2 张券");
  assert.match(receipt.text(), /满 100 减 15/);
  receipt.tap("金额明细优先");
  receipt.tap("查看账单");
  assert.match(receipt.text(), /实付 ¥81\.00/);
});

test("custom requests preview their own text and avoid sample-specific details", () => {
  const { text, tap, input } = play(sample(777));
  assert.match(text(), /当前需求的真实预览文案/);
  assert.doesNotMatch(text(), /券包|领券|上班路况|异地登录|支付成功/);
  input("caption", "<标题>");
  input("cta", "我要试试");
  assert.match(text(), /<标题>/);
  tap("我要试试");
  assert.match(text(), /已完成操作/);
  tap("重置预览");
  tap("详情页");
  tap("取消");
  assert.match(text(), /已取消/);
});

test("restoring an edition keeps unfinished work as a separate immutable revision", () => {
  const { proto, tap, input, action } = play(sample());
  tap("强提醒");
  input("caption", "你发起了登录吗？");
  input("cta", "确认登录");
  tap("保存版本");
  assert.equal(proto.activeVersion, 2);
  action("toggle", { index: 0 });
  input("version", "1");
  tap("恢复所选");
  assert.equal(proto.activeVersion, 1);
  assert.equal(proto.editions.length, 3);
  assert.equal(proto.variant, "分级提醒");
  assert.equal(proto.editions[1].options[0], true);
  assert.equal(proto.editions[2].options[0], false);
  input("version", "3");
  tap("恢复所选");
  assert.equal(proto.cta, "确认登录");
  assert.equal(proto.caption, "你发起了登录吗？");
  assert.equal(proto.options[0], false);
  assert.equal(proto.editions.length, 3);
  action("save");
  assert.equal(proto.editions.length, 3);
  assert.deepEqual(proto, JSON.parse(JSON.stringify(proto)));
});

test("a stale workspace cannot read or edit another workspace draft", () => {
  const req = sample(243);
  const { proto } = play(req);
  const before = structuredClone(proto);
  for (const stale of [sample(248), sample(243, "ws-other")]) {
    prototypeAction(stale, proto, "proto.variant", { variant: "强提醒" });
    prototypeAction(stale, proto, "proto.field", { field: "proto.caption", value: "串线" });
    assert.equal(applyPrototypeHint(stale, proto, "改用强提醒"), null);
    const view = prototypeView(stale, proto);
    assert.match(view.text, /无法加载/);
  }
  assert.deepEqual(proto, before);
});

test("a precise local suggestion changes only its requested field or named variant", () => {
  const req = sample();
  const proto = initPrototype(req);
  for (const text of [
    "切到内联重试",
    "把按钮改为",
    "标题设置为 “无匹配引号",
    "先讨论一下切到分级提醒",
    "主按钮设置为" + "测".repeat(20),
  ]) {
    assert.equal(applyPrototypeHint(req, proto, text), null);
  }
  assert.match(applyPrototypeHint(req, proto, "把按钮文案改为 重新加载"), /重新加载/);
  assert.equal(proto.cta, "重新加载");
  assert.match(applyPrototypeHint(req, proto, "请把页面标题改为「测试」"), /测试/);
  assert.equal(proto.caption, "测试");
  assert.match(applyPrototypeHint(req, proto, "切换到“强提醒”"), /强提醒/);
  assert.equal(proto.variant, "强提醒");
  assert.match(applyPrototypeHint(req, proto, "切到分级提醒"), /分级提醒/);
  assert.equal(proto.variant, "分级提醒");
});

test("phone actions survive catalog compilation, event capture and partial updates", () => {
  for (const id of [243, 248, 242, 247, 999]) {
    const req = sample(id);
    const proto = initPrototype(req);
    const surfaceId = req.workspaceId + "-preview";
    const before = compile(prototypeView(req, proto));
    const frame = receive(null, [createMessage(surfaceId, before)]);
    const press = before.components.find((c) => c.action?.event.name === "proto.primary");
    const { action } = eventFor(frame, press.id);
    prototypeAction(req, proto, action.name, action.context);
    const after = compile(prototypeView(req, proto));
    const updated = receive(frame, changes(surfaceId, before, after));
    const actions = [...updated.reachable].map((k) => updated.components.get(k).action?.event?.name);
    assert.ok(actions.includes("proto.reset"));
    assert.ok(!actions.includes("proto.primary"));
    assert.throws(() => eventFor(updated, "missing"));
    const label = after.components.find((c) => c.component === "Heading");
    assert.equal(resolve(label.text, updated), "交互原型");
  }
});

import { phoneCatalog, phoneProfile } from "../logic/phone-catalog.mjs";
import { demoRequests, importable } from "../logic/domain.mjs";

test("the catalog classifies new requirements by their own content without a known id", () => {
  const examples = [
    ["换乘提醒", "选择班车出发时间 08:10 或 08:25", "departure"],
    ["服务分发", "服务：票据、门禁、饭卡", "service"],
    ["支付结果页 · 退款异常", "退款金额 42.70 元", "refund"],
    ["智慧停车", "到期提醒", "parking"],
    ["分享预览", "提供暗色和浅色", "theme"],
    ["可选服务", "运营指标。采样：8、7、3", "metrics"],
    ["个人任务", "只有设备本地信息", "generic"],
  ];
  for (const [title, summary, key] of examples)
    assert.equal(phoneProfile({ ...sample(774), title, summary }).key, key);
  const custom = { ...sample(321), title: "班车查询", summary: "08:10 和 08:25 两个时刻" };
  const page = play(custom);
  assert.match(page.text(), /08:10/);
  page.tap("08:25");
  page.tap("设置提醒");
  assert.match(page.text(), /选中班次 08:25/);
});

test("all template variants compile with the A2UI catalog and dispatch only local actions", () => {
  const req = sample(999);
  for (const [key, spec] of Object.entries(phoneCatalog)) {
    const { proto, action, input } = play(req);
    input("scene", key);
    for (const variant of spec.variants) {
      action("variant", { variant });
      action("arrange");
      const page = compile(prototypeView(req, proto));
      const frame = receive(null, [createMessage("phone", page)]);
      for (const c of page.components) {
        if (c.component === "Icon") assert.ok(prototypeIcons.includes(c.icon), c.icon);
        if (c.component === "Button") assert.match(c.action.event.name, /^(?:proto\.[a-z]+|tab\.open)$/);
        if (c.action?.event.name === "proto.move") assert.match(c.label, /^(上移|下移)(?!undefined)/);
      }
      const primary = page.components.find((c) => c.action?.event.name === "proto.primary");
      assert.ok(primary, key + " " + variant);
      const event = eventFor(frame, primary.id).action;
      prototypeAction(req, proto, event.name, event.context);
      const updated = compile(prototypeView(req, proto));
      assert.ok(updated.components.some((c) => c.action?.event.name === "proto.reset"));
      receive(frame, changes("phone", page, updated));
    }
  }
  const used = [...demoRequests(), ...importable].map((r) => phoneProfile(r).key);
  assert.ok(new Set(used).size >= 16);
});

test("each saved layout freezes its own data and block order, and ignores stale reorder events", () => {
  const req = { ...sample(901), title: "服务入口", service: "服务分发", summary: "服务：报修、餐厅、访客" };
  const { proto, text, action, tap, input } = play(req);
  assert.match(text(), /访客/);
  input("content", "班车、请假、体检");
  tap("体检");
  tap("进入服务");
  assert.match(text(), /已进入服务详情/);
  action("reset");
  action("move", { token: "service-0", index: 1, delta: -1 });
  assert.deepEqual(proto.orders["service-0"], ["recommend", "services"]);
  action("save");
  input("scene", "refund");
  action("move", { token: "service-0", index: 1, delta: -1 });
  input("content", "7.20");
  assert.match(text(), /¥7.20/);
  input("version", "2");
  action("restore");
  assert.equal(proto.content, "班车、请假、体检");
  assert.deepEqual(proto.orders["service-0"], ["recommend", "services"]);
  action("order");
  assert.deepEqual(proto.orders, {});
  assert.deepEqual(proto.editions[1].orders["service-0"], ["recommend", "services"]);
});

test("a custom sequence changes both the trend and the difference summary", () => {
  const req = { ...sample(902), title: "运营指标" };
  const { proto, input, tap, text, surface, action } = play(req);
  input("content", "4、4、3、4");
  assert.deepEqual(surface().find((item) => item.component === "Sparkline").points, [4, 4, 3, 4]);
  tap("核对明细");
  assert.match(text(), /第 3 个采样点/);
  input("content", "4、5、错误");
  assert.match(text(), /请输入至少两个非负整数/);
  action("save");
  assert.equal(proto.editions.length, 1);
  assert.equal(applyPrototypeHint(req, proto, "改用场景通知中心"), "已切换到通知中心");
  input("content", "航班起飞提醒、快递已到");
  tap("展开全部 2 条");
  action("read", { index: 1 });
  assert.match(text(), /1 条未读/);
});
