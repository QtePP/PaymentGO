import test from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { demo } from "../demo.mjs";
import { replay, token } from "../model.mjs";
import { fixture } from "../scenes.mjs";
import { caseNumber } from "../case-design.mjs";
import { gesturePlan, trackExamples, trackCases } from "../harmony-fixtures.mjs";
import { harmony04 } from "../harmony-v04.mjs";
import { sampleAnalysis, compareRecords, localReview } from "../harmony.mjs";
import { deviceRunner } from "../harmony-runner.mjs";

const state = replay(fixture("tracking"));
const profile = {
  traceId: "TC-41",
  caseNo: caseNumber("TC-41"),
  revision: state.version,
  arkBuild: state.ark.ref,
  device: "dev-000000000000",
  controls: {
    home_root: "home",
    feed_root: "feed",
    grid_root: "grid",
    service_3: "Third",
    service_detail: "Detail",
  },
};
const req = { role: "qa", traceId: "TC-41", expected: token(state, "tracking"), op: "preview" };
// Only stubs can execute. Integration tests below use real offline commands exclusively.
function stub(t) {
  const calls = [];
  const mock = t.mock.method(childProcess, "spawn", (_exe, args, opts) => {
    assert.equal(opts.shell, false);
    const p = new EventEmitter();
    p.stdin = new PassThrough();
    p.stdout = new PassThrough();
    let body = "";
    p.stdin.on("data", (buf) => (body += buf));
    p.stdin.on("finish", () => {
      const plan = JSON.parse(body);
      const execute = args.includes("--execute");
      calls.push({ plan, execute });
      const data = execute
        ? {
            execution: "completed",
            device: plan.device,
            steps: plan.steps.length,
            run_id: "demo-5",
            directory: "private-path",
          }
        : {
            preview: true,
            device_contacted: false,
            device: plan.device,
            steps: plan.steps,
            operations: plan.steps.map((x) => x.op),
          };
      p.stdout.end(JSON.stringify({ ok: true, op: "run", version: "0.4.0", data }));
      p.emit("close", 0);
    });
    return p;
  });
  syncBuiltinESMExports();
  t.after(() => {
    mock.mock.restore();
    syncBuiltinESMExports();
  });
  return calls;
}
async function room(t, setup) {
  const server = demo("<body></body>", "tracking", true, setup);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  return async (body, from = origin) =>
    fetch(origin + "/demo/harmony", {
      method: "POST",
      headers: { "content-type": "application/json", origin: from },
      body: JSON.stringify(body),
    });
}
test("不启用设备配置时拒绝执行，拒绝额外字段和不同来源", async (t) => {
  const send = await room(t, null);
  assert.equal((await send(req)).status, 403);
  assert.equal((await send({ ...req, op: "execute", steps: [] })).status, 400);
  assert.equal((await send(req, "http://example.invalid")).status, 403);
  assert.throws(() => demo("<body></body>", "tracking", false, profile), /harmony/);
});
test("固定模板和一次确认不能被篡改、重放或跨快照复用", async (t) => {
  const calls = stub(t);
  const send = await room(t, profile);
  assert.equal((await send({ ...req, role: "ark" })).status, 409);
  assert.equal((await send({ ...req, expected: "stale" })).status, 400);
  assert.equal((await send({ ...req, op: "execute" })).status, 409);
  assert.equal((await send({ ...req, traceId: "TC-42" })).status, 409);
  assert.equal(calls.length, 0);
  const preview = await (await send(req)).json();
  assert.equal(preview.deviceContacted, false);
  assert.equal(preview.steps.find((x) => x.op === "tap").id, "Third");
  assert.equal(preview.steps.find((x) => x.op === "swipe_until").container_id, "feed");
  const exec = { ...req, op: "execute", confirmation: preview.confirmation };
  assert.equal((await send({ ...exec, device: "another" })).status, 400);
  const success = await (await send(exec)).json();
  assert.equal(success.automationAccepted, false);
  assert.equal(success.execution, "completed");
  assert.ok(!JSON.stringify(success).includes("private-path"));
  assert.equal((await send(exec)).status, 409);
  assert.deepEqual(
    calls.map((c) => c.execute),
    [false, true],
  );
  assert.deepEqual(calls[0].plan, calls[1].plan);
  assert.equal(calls[1].plan.steps.length, gesturePlan("TC-41").steps.length);
});
test("占位符、缺失映射、错误设备、任意动作均不可启动", () => {
  for (const changed of [
    { controls: {} },
    { controls: { ...profile.controls, service_3: "REPLACE_target" } },
    { steps: [] },
    { device: "test" },
    { caseNo: "other" },
    { controls: { ...profile.controls, extra: "x" } },
  ]) {
    assert.throws(() => deviceRunner({ ...profile, ...changed }));
  }
});
test("退出重入时重复的相同控件每次都使用同一个映射", async (t) => {
  stub(t);
  const traceId = "TC-32";
  const run = deviceRunner({
    ...profile,
    traceId,
    caseNo: caseNumber(traceId),
    controls: {
      home_root: "home",
      feed_root: "feed",
      commute_card: "card",
    },
  });
  const preview = await run({ ...req, traceId }, () => state);
  assert.equal(preview.steps.filter((step) => step.id === "feed").length, 2);
  assert.ok(preview.steps.every((step) => !step.id?.startsWith("REPLACE_")));
});
test("确认过期和预演期间构建变化都停止在执行前", async (t) => {
  const calls = stub(t);
  const run = deviceRunner(profile);
  const preview = await run(req, () => state);
  const old = Date.now();
  t.mock.method(Date, "now", () => old + 61000);
  await assert.rejects(
    run({ ...req, op: "execute", confirmation: preview.confirmation }, () => state),
    /失效/,
  );
  await assert.rejects(
    run(req, () => ({ ...state, revision: 100, ark: { ref: "other" } })),
    /范围/,
  );
  assert.deepEqual(
    calls.map((c) => c.execute),
    [false],
  );
});
test(
  "真实离线插件复算每条预期、版本差异和 HTML 报告，保留来源降级",
  { skip: process.env.PAYMENTGO_TEST_HARMONY !== "1" },
  async (t) => {
    for (const id of trackCases) assert.deepEqual(await sampleAnalysis(id), harmony04.cases[id]);
    const out = mkdtempSync(join(tmpdir(), "核验 报告 "));
    t.after(() => rmSync(out, { recursive: true, force: true }));
    const record = (k) => ({
      traceId: "TC-41",
      caseNo: caseNumber("TC-41"),
      runRef: k,
      ruleRef: "rule1",
      arkBuild: "rev-" + k,
      revision: 2,
      input: structuredClone(trackExamples[k].input),
    });
    const old = record("equal"),
      next = record("batch");
    const reviewed = await localReview("TC-41", old, out);
    assert.match(reviewed.engine, /^Harmony Device 0\.[45]\.0$/);
    assert.equal(reviewed.data.by_step[0].matched, 6);
    const pair = await compareRecords("TC-41", old, next, out);
    assert.equal(pair.automationAccepted, false);
    assert.equal(pair.data.resolved.length, 2);
    assert.match(readFileSync(pair.data.artifacts.html, "utf8"), /已解决/);
    assert.equal(JSON.parse(readFileSync(pair.data.artifacts.json, "utf8")).after.physical_reports, 4);
    await assert.rejects(compareRecords("TC-41", old, { ...next, revision: 3 }), /快照/);
    old.input.context = { filled: 6 };
    next.input.context = { filled: 5 };
    const changed = await compareRecords("TC-41", old, next);
    assert.equal(changed.data.comparable, false);
    assert.ok(changed.data.reasons.includes("FILLED_CHANGED"));
    old.input.sources.OPERATION = next.input.sources.OPERATION = "ha_verified";
    const missing = await compareRecords("TC-41", old, next);
    assert.equal(missing.sourceRecheckRequired, true);
    assert.equal(missing.data.verdict, "UNVERIFIED");
    const send = await room(t, null);
    const res = await send({ ...req, op: "analysis" });
    assert.equal(res.status, 200);
    assert.deepEqual(
      (await res.json()).resolved.map((x) => x.object),
      ["svc_2", "svc_4"],
    );
  },
);
