import { test } from "node:test";
import assert from "node:assert/strict";
import { trackExamples } from "../harmony-fixtures.mjs";
import { sequenceInput, sequenceActual } from "../harmony-sequence.mjs";
import { sequenceRecords } from "../harmony-sequence-records.mjs";
import { sampleSequence, localSequence } from "../harmony.mjs";
import { caseNumber } from "../case-design.mjs";
import { fixture } from "../scenes.mjs";
import { replay, token } from "../model.mjs";
import { demo } from "../demo.mjs";

test("操作预测不读取实报，且与现有用例编号对应", () => {
  for (const [key, ex] of Object.entries(trackExamples)) {
    const reports = ex.input.reports;
    const plan = sequenceInput(key);
    try {
      ex.input.reports = [];
      assert.deepEqual(sequenceInput(key), plan);
      assert.equal(Object.hasOwn(plan, "actual"), false);
      assert.equal(plan.operations.length, sequenceRecords[key].forecast.steps.length);
      assert.ok(plan.operations.every((x) => !Object.hasOwn(x, "execute")));
    } finally {
      ex.input.reports = reports;
    }
  }
  assert.deepEqual(
    sequenceRecords.equal.forecast.predicted.map((p) => p.operation),
    [7, 7, 7, 7, 7, 7, 7, 9],
  );
});
test("等量错序、漏重相抵、批量正常和采集不足有不同结论", () => {
  assert.equal(sequenceRecords.equal.normal.verdict, "PASS");
  assert.deepEqual(sequenceRecords.equal.swapped.counts, { out_of_order: 1 });
  assert.equal(sequenceRecords.equal.swapped.first_difference.expected_pos, 7);
  assert.equal(sequenceRecords.equal.swapped.observed[6].event, "C001");
  assert.deepEqual(sequenceRecords.equal.sample.counts, { duplicate: 1, missing: 1 });
  assert.equal(sequenceRecords.batch.sample.verdict, "PASS");
  assert.equal(sequenceRecords.batch.sample.physical_reports, 4);
  for (const k of ["exposure", "hilog", "h5"]) {
    assert.equal(sequenceRecords[k].sample.verdict, "UNVERIFIED");
    assert.equal(sequenceRecords[k].sample.alert, false);
  }
});
const plugin = { skip: process.env.PAYMENTGO_TEST_SEQUENCE !== "1" };
test("独立预测后冻结编号，错序回执触发告警，外部声明不得升级可信度", plugin, async () => {
  const record = {
    traceId: "TC-41",
    caseNo: caseNumber("TC-41"),
    revision: 2,
    runRef: "demo",
    arkBuild: "v1",
    ruleRef: "r1",
    input: sequenceInput("equal"),
  };
  const predicted = await localSequence("TC-41", record);
  assert.equal(predicted.data.phase, "forecast");
  const observed = sequenceActual("equal", "swapped", predicted.data.prediction_id);
  const checked = await localSequence("TC-41", record, observed);
  assert.equal(checked.data.verdict, "FAIL");
  assert.equal(checked.automationAccepted, false);
  assert.equal(checked.data.counts.out_of_order, 1);
  await assert.rejects(localSequence("TC-41", record, { ...observed, prediction_id: "x" }));
  await assert.rejects(localSequence("TC-42", record, observed));
  const partial = await localSequence("TC-41", record, {
    ...observed,
    sources: { OPERATION: "ha_verified" },
  });
  assert.equal(partial.sourceRecheckRequired, true);
  assert.equal(partial.data.verdict, "UNVERIFIED");
  assert.equal(partial.data.alert, false);
});
test("工作台只接受绑定的固定样例和预测编号", plugin, async (t) => {
  const server = demo("<body></body>", "tracking", true);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const payload = {
    op: "sequence",
    traceId: "TC-41",
    role: "qa",
    expected: token(replay(fixture("tracking")), "tracking"),
    key: "equal",
    variant: "forecast",
  };
  const post = async (extra) =>
    fetch(origin + "/demo/harmony", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ ...payload, ...extra }),
    });
  assert.equal((await post({ key: "h5" })).status, 400);
  assert.equal((await post({ actual: {} })).status, 400);
  assert.equal((await post({ variant: "swapped" })).status, 409);
  const pred = await (await post({})).json();
  assert.equal(pred.phase, "forecast");
  const r = await (await post({ variant: "swapped", prediction_id: pred.prediction_id })).json();
  assert.equal(r.alert, true);
  assert.equal(r.prediction_id, pred.prediction_id);
  await assert.rejects(sampleSequence("equal", "swapped", "other"));
});
