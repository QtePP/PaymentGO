import assert from "node:assert/strict";
import test from "node:test";
import { demoRequests } from "../logic/domain.mjs";
import { cloudFixture, evaluateCloud, deviceFixture, evaluateDevice } from "../logic/evidence.mjs";
import { exposureTotals, outcome, prediction, validSamples } from "../logic/device.mjs";
import { deviceAction, deviceView, initDevice, reviewScenario } from "../ui/device.mjs";
import { initEvidence, evidenceView } from "../ui/evidence.mjs";
import { compile, createMessage, receive, eventFor } from "../logic/protocol.mjs";

const feeds = {
  "PG-233": [
    "游戏推荐",
    ["游戏卡片曝光", "游戏推荐点击", "游戏详情到达", "落地游戏核对"],
    { gameId: "game-A", landingGameId: "game-A" },
  ],
  "PG-222": [
    "元服务入口",
    ["元服务卡片曝光", "元服务入口点击", "首次打开成功", "再次打开失败", "兜底入口展示"],
    { serviceId: "service-A", fallbackAction: "retry" },
  ],
  "PG-194": [
    "内容分发",
    ["位置 1 · A 曝光", "位置 2 · A 曝光", "切换至内容 B", "位置 3 · B 曝光", "内容 B 详情到达"],
    { contentId: "content-B", detailContentId: "content-B", rawExposureCount: 3, distinctContentCount: 2 },
  ],
};
function exercise(id, scenario = "matched", tablet = false) {
  const req = demoRequests().find((r) => r.id === id);
  const state = initDevice(req);
  function send(name, match = {}, value) {
    const live = receive(null, [createMessage("handset", compile(deviceView(req, state)))]);
    const control = [...live.components.values()].find(
      (c) =>
        c.action?.event.name === name && Object.entries(match).every(([k, v]) => c.action.event.context[k] === v),
    );
    assert.ok(control, name);
    const event = eventFor(live, control.id, value).action;
    deviceAction(req, state, event.name === "field" ? "device.field" : event.name, event.context);
  }
  assert.deepEqual(state.selected, ["LAB-01", "LAB-02"]);
  if (tablet) send("device.pick", { phone: "LAB-03" });
  send("field", { field: "device.scenario" }, scenario);
  send("device.send");
  assert.ok(state.run.targets.every((t) => t.packets.length === 0));
  send("device.finish");
  const layout = compile(deviceView(req, state));
  const view = receive(null, [createMessage("review", layout)]);
  const c = [...view.components.values()].find((c) => c.action?.event.name === "device.toReview");
  return {
    req,
    state,
    send,
    report: outcome(state.run, state.run.targets.at(-1)),
    handoff: c ? eventFor(view, c.id).action.context : null,
    layout,
  };
}
for (const [id, [title, events, checks]] of Object.entries(feeds)) {
  test(title + "：指令预测、合成实报、批次解包、验收场景保持一致", () => {
    const plan = prediction({ id }, "core");
    assert.deepEqual(
      plan.map((r) => r[1]),
      events,
    );
    plan[0][1] = "篡改本轮预测";
    assert.deepEqual(deviceFixture(id).actual, events);
    for (const scenario of validSamples("core", id)) {
      const { req, state, report, handoff } = exercise(id, scenario);
      const expected = ["partial", "wrongGame", "noLanding"].includes(scenario)
        ? null
        : scenario === "batch"
          ? "matched"
          : scenario;
      assert.equal(reviewScenario(req, state), expected);
      assert.deepEqual(handoff, expected ? { id, scenario: expected } : null);
      if (scenario === "wrongGame") {
        assert.equal(report.tone, "red");
        assert.match(report.issues[0], /游戏 B/);
        continue;
      }
      if (scenario === "partial" || scenario === "noLanding") {
        assert.equal(report.tone, "amber");
        continue;
      }
      const record = deviceFixture(id, scenario, req);
      assert.deepEqual(
        report.actual.map((r) => r.label),
        record.actual,
      );
      assert.equal(evaluateDevice(id, record).matched, expected === "matched");
      assert.equal(report.tone, expected === "matched" ? "green" : "red");
      if (scenario === "batch") {
        assert.equal(state.run.targets[0].packets.length, 2);
        assert.deepEqual(
          report.actual.map((r) => r.label),
          events,
        );
      }
      if (scenario === "missing") assert.ok(report.issues.some((x) => x.includes("漏报")));
      if (scenario === "swapped") assert.ok(report.issues.some((x) => x.includes("错序")));
      if (scenario === "duplicate") assert.ok(report.issues.some((x) => x.includes("重报")));
    }
  });
  test(title + "：回读和执行按需求断言独立复核，不能凭执行码签收", () => {
    const { req } = exercise(id);
    const cloud = cloudFixture(id, "passed", req);
    const target = cloud.target;
    assert.ok(target.aw_instance[0].action.includes(title));
    assert.deepEqual(
      target.check_point_list,
      Object.entries(checks).map(([property, value]) => ({ property, comparison: "eq", value })),
    );
    assert.equal(evaluateCloud(id, cloud, req).passed, true);
    for (const example of ["missing", "pushed", "clone", "failed", "changed"])
      assert.equal(evaluateCloud(id, cloudFixture(id, example, req), req).passed, false);
    const revised = { ...req, revision: 2 };
    assert.equal(evaluateCloud(id, cloud, revised).passed, false);
    for (const point of target.check_point_list) {
      const wrong = structuredClone(cloud);
      wrong.execution.caseResults[0].executed.check_point_list.find((c) => c.property === point.property).value =
        "wrong";
      assert.equal(evaluateCloud(id, wrong, req).passed, false);
    }
    const ev = initEvidence(req);
    const frame = compile(evidenceView(req, ev, "沈越"));
    const output = JSON.stringify(frame.dataModel);
    for (const name of [...events, ...Object.keys(checks)]) assert.ok(output.includes(name), name);
    assert.equal(ev.confirmed, false);
  });
}
test("内容 A 的两个位置分别上报，缺一重一即使总数和内容种数正确也会告警", () => {
  const baseline = exercise("PG-194").report;
  const repeated = exercise("PG-194", "duplicate").report;
  assert.deepEqual(exposureTotals(baseline.actual), {
    rawExposureCount: 3,
    distinctContentCount: 2,
    distinctSlotCount: 3,
  });
  assert.deepEqual(exposureTotals(repeated.actual), {
    rawExposureCount: 3,
    distinctContentCount: 2,
    distinctSlotCount: 2,
  });
  assert.deepEqual(repeated.issues, ["重报「位置 1 · A 曝光」", "漏报「位置 2 · A 曝光」"]);
});
test("横屏平板可独立选择，失败兜底仍明确显示失败与重试", () => {
  const { state, layout } = exercise("PG-222", "matched", true);
  assert.equal(state.focus, "LAB-03");
  assert.deepEqual(
    state.run.targets.map((t) => t.phone),
    ["LAB-01", "LAB-02", "LAB-03"],
  );
  assert.ok(layout.components.some((c) => c.cls === "hd-display hd-tablet"));
  const result = JSON.stringify(layout.dataModel);
  assert.ok(result.includes("再次打开失败"));
  assert.ok(result.includes("重试"));
  assert.ok(result.includes("已收到平板结果"));
});

test("元服务失败与独立重试各有编号，重试不覆盖首次失败结果", () => {
  const { state, send } = exercise("PG-222");
  const target = state.run.targets[0];
  const before = structuredClone(target.attempts);
  assert.deepEqual(
    before.map((a) => a.opened),
    [true, false],
  );
  send("device.retry");
  assert.deepEqual(target.attempts.slice(0, 2), before);
  assert.deepEqual(
    target.attempts.map((a) => a.opened),
    [true, false, true],
  );
  assert.ok(target.attempts.every((a, i) => a.id === target.command + "-A0" + (i + 1)));
  assert.equal(state.run.targets[1].attempts.length, 2);
});
