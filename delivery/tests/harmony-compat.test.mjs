import test from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { checkFixture, previewPlan, localReview } from "../harmony.mjs";
import { trackChecks } from "../harmony-records.mjs";
import { gesturePlan, trackExamples } from "../harmony-fixtures.mjs";
import { caseNumber } from "../case-design.mjs";

// Synthetic transport only. Neither CLI nor device access is needed for these failure cases.
function stub(t) {
  let reply;
  const spawn = t.mock.method(childProcess, "spawn", (_program, args) => {
    assert.deepEqual(args.slice(-4), ["--json", reply.op, "--file", "-"]);
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stdin = new PassThrough();
    child.stdin.once("finish", () => {
      child.stdout.end(JSON.stringify(reply));
      child.emit("close", 0);
    });
    return child;
  });
  syncBuiltinESMExports();
  t.after(() => {
    spawn.mock.restore();
    syncBuiltinESMExports();
  });
  return (data, version = "0.4.0", op = "check") => { reply = { data, version, op, ok: true }; };
}

function refresh04() {
  const { instances, evidence, skipped_by_threshold, needs_review, issues, ...counts } = trackChecks.refresh;
  const summary = {
    ...counts, count_matched: 1, count_coverage_percent: 100, time_window: 0, out_of_order: 0, review: 0,
  };
  return {
    ...structuredClone(trackChecks.refresh), ...summary, context: {}, deduplicated: 0, excluded: [],
    by_channel: { OPERATION: { ...summary, evidence: evidence.OPERATION } },
    by_step: [{ ...summary, channel: "OPERATION", step: "visit1" }],
  };
}

test("只接受已核对版本，旧字段、证据和扩展统计不能悄悄漂移", async (t) => {
  const send = stub(t);
  send(trackChecks.refresh, "0.2.0");
  assert.deepEqual(await checkFixture("refresh"), trackChecks.refresh);
  send(refresh04());
  assert.deepEqual(await checkFixture("refresh"), trackChecks.refresh);
  for (const version of ["0.3.0", "0.4.1", "0.4.0-rc", null]) {
    send(refresh04(), version);
    await assert.rejects(checkFixture("refresh"), /版本不匹配/);
  }
  for (const change of [
    (d) => { d.instances[0].object = "other"; },
    (d) => { delete d.evidence; },
    (d) => { d.by_channel.OPERATION.evidence = "VERIFIED_INPUT"; },
    (d) => { d.by_step[0].matched = 0; },
    (d) => { d.by_step[0].verdict = "FAIL"; },
    (d) => { delete d.count_coverage_percent; },
    (d) => { d.unknown = "unreviewed"; },
  ]) {
    const data = refresh04();
    change(data);
    send(data);
    await assert.rejects(checkFixture("refresh"), /插件/);
  }
});

test("本地核验保留 0.4.0 的步骤明细，不据此签收", async (t) => {
  const send = stub(t);
  const data = refresh04();
  send(data);
  const traceId = "TC-31";
  const result = await localReview(traceId, {
    traceId, caseNo: caseNumber(traceId), runRef: "demo", arkBuild: "demo", ruleRef: "demo",
    revision: 1, input: trackExamples.refresh.input,
  });
  assert.deepEqual(result.data, data);
  assert.equal(result.automationAccepted, false);
});

test("两个版本都必须明确返回预演且未接触设备，动作不得缺失", async (t) => {
  const send = stub(t);
  const operations = gesturePlan("TC-41").steps.map((s) => s.op);
  for (const version of ["0.2.0", "0.4.0"]) {
    for (const change of [{ preview: false }, { device_contacted: true }, { device_contacted: undefined }, { operations: [] }]) {
      send({ preview: true, device_contacted: false, operations, ...change }, version, "run");
      await assert.rejects(previewPlan("TC-41"), /插件|预演/);
    }
  }
});
