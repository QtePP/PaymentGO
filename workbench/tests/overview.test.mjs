import { initEvidence, evidenceAction } from "../ui/evidence.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { newDb, newState, profileFor } from "../logic/storage.mjs";
import { memberById, makeRequest } from "../logic/domain.mjs";
import { requestsPage, board } from "../ui/board.mjs";
import { compile, changes, createMessage, receive, eventFor, resolve } from "../logic/protocol.mjs";

function page() {
  const db = newDb();
  const s = { ...newState(), page: "requests" };
  const p = profileFor(db, memberById("lead"));
  let before, frame;
  function show() {
    const now = compile(requestsPage(db, s, p));
    const messages = before ? changes("overview", before, now) : [createMessage("overview", now)];
    if (messages.length) frame = receive(frame, messages);
    before = now;
    const all = [...frame.reachable].map((id) => frame.components.get(id));
    const byClass = (name) => all.filter((c) => c.cls?.split(" ").includes(name));
    const text = (component) => resolve(component.text, frame);
    const field = (name) => all.find((v) => v.field === name);
    const action = (component, input) => eventFor(frame, component.id, input).action;
    const ids = (name) => byClass(name).map((item) => action(item).context.id);
    return { all, text, field, action, byClass, ids, messages };
  }
  return { s, p, db, show };
}

test("one priority strip and five phase lanes open the same requests, with no duplicated service selector", () => {
  const { show, db } = page();
  const { all, ids, byClass, action, text, field } = show();
  assert.equal(text(all.find((c) => c.component === "Heading")), "交付概览");
  assert.equal(text(byClass("dl-count-number")[0]), "3");
  assert.match(text(byClass("dl-count-hint")[0]), /3 条外部等待 · 42 条无需介入/);
  assert.equal(ids("req-card").length, 48);
  assert.equal(new Set(ids("req-card")).size, 48);
  assert.deepEqual(
    ids("dl-hot"),
    db.reqs.filter((r) => r.health === "attention").map((r) => r.id),
  );
  assert.deepEqual(ids("dl-hot"), ids("health-attention"));
  assert.equal(ids("health-blocked").length, 3);
  for (const c of [...byClass("req-card"), ...byClass("dl-hot")]) assert.equal(action(c).name, "delivery.detail");
  assert.equal(byClass("demand-column").length, 5);
  assert.deepEqual(byClass("dl-lane-name").map(text), ["澄清 · 原型", "方案", "实现", "验证", "交付"]);
  assert.deepEqual(byClass("dl-count-chip").map(text).slice(-5), ["10", "9", "10", "9", "10"]);
  assert.equal(field("service"), undefined);
  assert.deepEqual(
    field("delivery.business").options.map((o) => o.label),
    ["全部业务", "支付业务", "钱包", "风控", "服务分发", "公共"],
  );
  assert.equal(action(byClass("dl-service-filter")[0]).name, "delivery.service");
  assert.equal(action(byClass("dl-focus-toggle")[0]).name, "delivery.focus");
  assert.equal(action(byClass("dl-inspector")[0]).name, "debug");
});

test("filter changes update the same A2UI surface, even when all visible cards are removed", () => {
  const { s, show } = page();
  const initial = show();
  assert.deepEqual(initial.action(initial.field("search"), "PG-108").context, {
    field: "search",
    value: "PG-108",
  });
  s.search = "PG-108";
  let current = show();
  assert.deepEqual(current.ids("req-card"), ["PG-242"]);
  assert.ok(current.messages.some((m) => m.updateComponents));
  assert.ok(current.messages.some((m) => m.updateDataModel));
  s.search = "zzzzz";
  current = show();
  assert.equal(current.ids("req-card").length, 0);
  assert.equal(current.ids("dl-hot").length, 0);
  assert.equal(current.action(current.field("search"), "沈越").context.value, "沈越");
  s.search = "";
  s.showService = true;
  current = show();
  assert.deepEqual(current.action(current.field("service"), "风控").context, { field: "service", value: "风控" });
  s.service = "风控";
  s.version = "v2";
  s.business = "风控";
  current = show();
  assert.deepEqual(current.ids("req-card"), ["PG-243", "PG-227"]);
  assert.deepEqual(current.ids("dl-hot"), ["PG-243"]);
  assert.match(current.text(current.byClass("dl-count-hint")[0]), /1 条外部等待 · 0 条无需介入/);
  s.attention = true;
  current = show();
  assert.deepEqual(current.ids("req-card"), ["PG-243"]);
  assert.equal(current.byClass("demand-column").length, 1);
  assert.equal(current.text(current.byClass("dl-total")[0]), "1 / 48");
  assert.equal(current.byClass("dl-focus-toggle")[0].pressed, true);
});

test("resolved attention, confirmed evidence and a fresh PRD revision are reflected on the next frame", () => {
  const { show, db } = page();
  const design = db.reqs.find((r) => r.health === "attention" && r.stage === "design");
  const verify = db.reqs.find((r) => r.health === "attention" && r.stage === "verify");
  show();
  design.health = "ok";
  design.signal = design.resolvedText = "已确认券包折叠";
  const proof = initEvidence(verify);
  db.reviews[verify.id] = proof;
  for (const action of ["evidence.review", "evidence.confirm"]) evidenceAction(verify, proof, "沈越", action);
  let out = show();
  assert.deepEqual(out.ids("dl-hot"), ["PG-243"]);
  assert.ok(out.byClass("dl-signal").map(out.text).includes("已确认券包折叠"));
  assert.ok(out.byClass("dl-signal").map(out.text).includes("测试已确认 · 待交付"));
  design.stage = "build";
  design.signal = "进入端云实现";
  verify.revision = 2;
  db.reviews[verify.id].stale = true;
  out = show();
  assert.ok(out.ids("dl-hot").includes(verify.id));
  assert.ok(out.byClass("dl-cta").length);
  assert.ok(out.byClass("dl-signal").map(out.text).includes("进入端云实现"));
  assert.ok(out.byClass("dl-signal").map(out.text).includes("口径变更 · 需重新复测"));
});

test("new demand content, versions and current member activity drive the card projection", () => {
  const { db, s, p, show } = page();
  const fresh = makeRequest({
    id: "PG-9527",
    title: "钱包 · 新增地铁换乘",
    version: "v10.2",
    stage: "discover",
    source: "新建",
    business: "钱包",
    owner: "测试员",
    updated: "刚刚",
    health: "ok",
    signal: "新建需求",
    evidenceDone: 1,
  });
  db.reqs.unshift(fresh);
  s.reqView = "version";
  s.version = "v1";
  const older = show();
  assert.ok(!older.ids("req-card").includes(fresh.id));
  s.version = "v10";
  p.spaces[fresh.workspaceId] = {
    sessions: { main: { actor: "qa", workspaceId: fresh.workspaceId, pending: { id: "request-1" } } },
  };
  let out = show();
  assert.deepEqual(out.ids("req-card"), [fresh.id]);
  assert.equal(out.text(out.byClass("dl-kind")[0]), "钱包");
  assert.equal(out.text(out.byClass("dl-signal")[0]), "新建需求");
  p.spaces[fresh.workspaceId].sessions.main.actor = p.id;
  out = show();
  assert.equal(out.text(out.byClass("dl-signal")[0]), "会话执行中");
  assert.equal(out.byClass("dl-pip").length, 5);
  assert.equal(out.byClass("filled").length, 1);
});

test("the three-lane Issue view remains accessible from personal tasks only", () => {
  const { db, s } = page();
  const actions = (todos) =>
    compile(board(db, s, todos))
      .components.map((c) => c.action?.event)
      .filter(Boolean);
  const isLink = (a) => a.name === "nav" && a.context.page === "board";
  assert.equal(actions(true).filter(isLink).length, 1);
  assert.ok(!actions(false).some(isLink));
});
