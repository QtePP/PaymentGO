import test from "node:test";
import assert from "node:assert/strict";
import { initEvidence, evidenceView, evidenceAction } from "../ui/evidence.mjs";

const req = {
  id: "PG-248",
  workspaceId: "ws-pg-248",
  version: "v2.2",
  title: "负一屏通勤卡片",
  stage: "verify",
};
const qa = "沈越";

test("参考用例回读与顺序告警默认展示各自缺口", () => {
  const reference = { ...req, id: "PG-234", workspaceId: "ws-pg-234" };
  const alert = { ...req, id: "PG-232", workspaceId: "ws-pg-232", stage: "build" };
  assert.match(controls(initEvidence(reference), reference).text, /尚未执行/);
  assert.match(controls(initEvidence(alert), alert).text, /错序/);
});

function act(ev, action, context = {}, scope = req, person = qa) {
  return evidenceAction(scope, ev, person, "evidence." + action, context);
}
function controls(ev, scope = req, person = qa) {
  const list = [];
  function visit(c) {
    list.push(c);
    c.children?.forEach(visit);
  }
  visit(evidenceView(scope, ev, person));
  const action = (key) => list.find((c) => c.action?.event.name === "evidence." + key);
  return {
    text: list
      .map((c) => c.text)
      .filter(Boolean)
      .join(" "),
    fields: list.filter((c) => c.component === "Select"),
    confirm: action("confirm"),
    review: action("review"),
    revoke: action("revoke"),
  };
}

test("确认需同一位演练成员勾选和提交，确认后仍可撤销", () => {
  const ev = initEvidence(req);
  assert.equal(controls(ev).confirm.disabled, true);
  act(ev, "confirm");
  assert.equal(ev.confirmed, false);
  act(ev, "review");
  assert.equal(controls(ev, req, "李沐").confirm.disabled, true);
  act(ev, "confirm", {}, req, "李沐");
  assert.equal(ev.confirmed, false);
  assert.equal(controls(ev).confirm.disabled, false);
  act(ev, "confirm");
  assert.equal(ev.confirmed, true);
  assert.equal(ev.confirmedBy, qa);
  assert.match(controls(ev).text, /沈越 已确认/);
  assert.ok(controls(ev).revoke);
  act(ev, "revoke");
  assert.equal(ev.confirmed, false);
  assert.equal(controls(ev).review.checked, false);
});

test("所有可选反例都使签收失效，恢复正常样例仍需重新复核", () => {
  const fields = controls(initEvidence(req)).fields;
  assert.deepEqual(
    fields.map((f) => f.field),
    ["evidence.device", "evidence.cloud"],
  );
  for (const { field, value: initial, options } of fields) {
    for (const { value } of options) {
      if (value === initial) continue;
      const ev = initEvidence(req);
      act(ev, "review");
      act(ev, "confirm");
      act(ev, "field", { field, value });
      assert.equal(ev.confirmed, false, value);
      assert.equal(ev.confirmedBy, "");
      assert.equal(controls(ev).confirm.disabled, true, value);
      assert.equal(controls(ev).review, undefined, value);
      act(ev, "review");
      act(ev, "confirm");
      assert.equal(ev.confirmed, false, value);
      act(ev, "field", { field, value: initial });
      assert.equal(controls(ev).review.checked, false, value);
    }
  }
});

test("未到验证阶段只能演练，已交付后仅供回看", () => {
  for (const stage of ["discover", "design", "build", "release"]) {
    const scope = { ...req, stage };
    const ev = initEvidence(scope);
    act(ev, "field", { field: "evidence.cloud", value: "clone" }, scope);
    const view = controls(ev, scope);
    assert.equal(ev.cloud, stage === "release" ? "passed" : "clone");
    assert.equal(view.fields.length, stage === "release" ? 0 : 2);
    assert.equal(view.review, undefined);
    assert.equal(view.confirm, undefined);
    act(ev, "review", {}, scope);
    act(ev, "confirm", {}, scope);
    assert.equal(ev.confirmed, false);
  }
  const signed = initEvidence(req);
  act(signed, "review");
  act(signed, "confirm");
  const released = { ...req, stage: "release" };
  act(signed, "revoke", {}, released);
  assert.equal(signed.confirmed, true);
  assert.equal(controls(signed, released).revoke, undefined);
});

test("需求号、工作区或版本不同不能读取和签收这份证据", () => {
  const ev = initEvidence(req);
  act(ev, "review");
  for (const change of [{ id: "PG-247" }, { workspaceId: "ws-pg-247" }, { version: "v2.3" }]) {
    const other = { ...req, ...change };
    act(ev, "confirm", {}, other);
    assert.equal(ev.confirmed, false);
    const view = controls(ev, other);
    assert.equal(view.confirm, undefined);
    assert.doesNotMatch(view.text, /taskId|通勤卡片曝光/);
  }
});

test("同时标识打点漏重和运行了参考用例的差异，回读一致也不显示通过", () => {
  const ev = initEvidence(req);
  act(ev, "field", { field: "evidence.device", value: "duplicate" });
  act(ev, "field", { field: "evidence.cloud", value: "clone" });
  const { text } = controls(JSON.parse(JSON.stringify(ev)));
  for (const part of ["PG-248", "漏报", "重报", "内容一致", "REF-01", "实跑用例与目标不符"])
    assert.ok(text.includes(part), part);
  assert.doesNotMatch(text, /执行通过/);
});
