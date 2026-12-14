import assert from "node:assert/strict";
import test from "node:test";
import { cloudFixture, evaluateCloud, deviceFixture, evaluateDevice } from "../logic/evidence.mjs";

const id = "PG-248";
const cloud = (sample) => evaluateCloud(id, sample);

test("推送、内容与执行分别核实，单段证据不能替代另一段", () => {
  for (const [scenario, expected] of [
    ["passed", [true, true, true, true]],
    ["pushed", [true, true, false, false]],
    ["missing", [false, false, true, false]],
    ["changed", [true, false, true, false]],
    ["clone", [true, true, false, false]],
    ["failed", [true, true, false, false]],
  ]) {
    const report = cloudFixture(id, scenario);
    const { pushed, content, execution, passed, reasons } = cloud(JSON.parse(JSON.stringify(report)));
    assert.deepEqual([pushed, content, execution, passed], expected, scenario);
    assert.equal(reasons.length === 0, passed, scenario);
  }
});

test("独立基准拦截其他需求、篡改后的三份同源凭证、缺号和重复结果", () => {
  for (const sample of [null, {}, cloudFixture("PG-247")]) assert.equal(cloud(sample).passed, false);
  for (const mutate of [
    (f) => delete f.readback.number,
    (f) => (f.readback = cloudFixture("PG-247").readback),
    (f) => (f.execution = cloudFixture("PG-247").execution),
    (f) => (f.execution.readbackRef = "old"),
    (f) => f.execution.caseResults.push(f.execution.caseResults[0]),
    (f) => (f.execution.caseResults = []),
    (f) => delete f.execution.taskId,
    (f) => delete f.execution.caseResults[0].tcId,
    (f) => {
      for (const row of [f.target, f.readback, f.execution.caseResults[0].executed])
        row.check_point_list[0].value = 999;
    },
  ]) {
    const sample = cloudFixture(id);
    mutate(sample);
    assert.equal(cloud(sample).passed, false, String(mutate));
  }
});

test("步骤与断言在回读和实跑逐字段核对，字段类型也须相同", () => {
  for (const mutate of [
    (x) => delete x.aw_instance,
    (x) => (x.aw_instance[0].reqId = "PG-247"),
    (x) => (x.aw_instance[0].action = "参考步骤"),
    (x) => (x.check_point_list[0].value = "600"),
    (x) => delete x.check_point_list[0].value,
    (x) => (x.check_point_list[0].comparison = "gte"),
    (x) => (x.check_point_list[0].property = "other"),
    (x) => x.check_point_list.push(x.check_point_list[0]),
  ]) {
    for (const read of [true, false]) {
      const sample = cloudFixture(id);
      mutate(read ? sample.readback : sample.execution.caseResults[0].executed);
      const score = cloud(sample);
      assert.equal(score.passed, false, String(mutate));
      assert.equal(score.content, !read);
      assert.equal(score.execution, read);
    }
  }
});

test("结果只接受数值或字符串 0，失败原因须显式为空且日志有内容", () => {
  for (const [key, good, bad] of [
    ["result", [0, "0"], ["", false, null, 1, -1, "00", "0 ", undefined]],
    ["failureCause", ["", null, []], [undefined, false, " ", "timeout", ["错误"]]],
    ["logs", ["ok", ["ok"]], [null, undefined, " ", [], [" "], false]],
  ]) {
    for (const v of [...good, ...bad]) {
      const sample = cloudFixture(id);
      sample.execution.caseResults[0][key] = v;
      assert.equal(cloud(sample).passed, good.includes(v), key + " " + JSON.stringify(v));
    }
  }
});

test("端侧逐实例识别错序、漏报、重报和同数量漏重", () => {
  const reasons = (scenario) => {
    const report = deviceFixture(id, scenario);
    const result = evaluateDevice(id, report);
    assert.equal(result.matched, false);
    return result.reasons.join(" ");
  };
  assert.match(reasons("swapped"), /错序/);
  assert.match(reasons("missing"), /漏报/);
  const sameLength = deviceFixture(id, "duplicate");
  assert.equal(sameLength.expected.length, sameLength.actual.length);
  assert.match(reasons("duplicate"), /漏报/);
  assert.match(reasons("duplicate"), /重报/);
  const report = deviceFixture(id);
  report.actual.push("多余的事件");
  assert.match(evaluateDevice(id, report).reasons[0], /多报/);
  report.expected = [...report.actual];
  assert.equal(evaluateDevice(id, report).matched, false);
  assert.equal(evaluateDevice(id, deviceFixture("PG-247")).matched, false);
});

test("端侧三种凭证任意组合都不产生自动化通过结论", () => {
  for (let mask = 0; mask < 8; mask++) {
    const report = deviceFixture(id);
    for (const [i, name] of ["taskReport", "screenshotEvidence", "deviceLogEvidence"].entries()) {
      if (!(mask & (1 << i))) report[name] = null;
    }
    assert.deepEqual(evaluateDevice(id, report), { matched: true, reasons: [] });
  }
});
