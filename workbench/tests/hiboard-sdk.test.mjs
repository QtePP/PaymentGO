import { strict as assert } from "node:assert";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createDshDriver } from "../host/sdk.mjs";
import { requestNumber, secondCall, summarizeTablet } from "../host/trace-tools.mjs";
import geometry from "../tablet/geometry.json" with { type: "json" };

const expected = {
  frames: 6,
  partialFrames: 5,
  partial: true,
  shortcuts: 4,
  rows: 2,
  columns: 4,
  serviceSlots: 8,
  actionColumns: 2,
  sameMarket: true,
  headerBefore: 920,
  headerAfter: 340,
  headerDelta: -580,
  telemetry: "UNVERIFIED",
  accepted: false,
  verdict: "随包快照核对，未实时访问设备，不能证明打点上报或验收通过",
};

test("the layout tool is bound to the three designated workspaces, not a number in the question", () => {
  for (const ws of ["ws-pg-233", "ws-pg-222-pm-main", "ws-pg-194-qa-server"]) {
    const key = requestNumber(ws);
    assert.deepEqual(secondCall(key, "PG-242 反例"), {
      name: "pg_tablet_layout",
      args: { reqId: key, scenario: "standard" },
    });
    assert.equal(secondCall(key, "模拟失败").args.scenario, "missing");
  }
  for (const ws of [
    "ws-pg-2330",
    "ws-pg-0222",
    "ws-pg-194-invalid-server",
    "ws-pg-222-pm-main-extra",
    "ws-pg-248",
    "ws-pg-242",
  ]) {
    assert.notEqual(secondCall(requestNumber(ws), "PG-233 平板核验").name, "pg_tablet_layout");
  }
});

test("the recorded entry actions are mandatory and all fields are measured from the packaged geometry", () => {
  assert.deepEqual(summarizeTablet(geometry), expected);
  const different = structuredClone(geometry);
  different.frames[1].layout.header[1] += 25;
  different.frames[0].layout.shortcuts = 3;
  different.frames[4].layout.banner[1] += 2;
  different.frames[3].layout.partial = false;
  assert.deepEqual(summarizeTablet(different), {
    ...expected,
    shortcuts: 3,
    headerAfter: 365,
    headerDelta: -555,
    sameMarket: false,
    partialFrames: 4,
  });
  different.frames[4].action = "未记录入口";
  assert.throws(() => summarizeTablet(different), /SAMPLE_UNAVAILABLE/);
  for (const claim of [{ accepted: true }, { telemetry: "PASSED" }, { partial: null }]) {
    const unsafe = structuredClone(geometry);
    Object.assign(unsafe.frames[0].layout, claim);
    assert.throws(() => summarizeTablet(unsafe), /SAMPLE_UNAVAILABLE/);
  }
});

const sdkPath = process.env.PAYMENTGO_DSH_SDK;
test(
  "isolated DSH executes a real read-only layout tool, handles a missing sample and restores the same session",
  {
    skip: !sdkPath && "Set PAYMENTGO_DSH_SDK to opt into isolated SDK runs",
  },
  async (t) => {
    const tempRoot = await mkdtemp(join(tmpdir(), "pg-layout-test-"));
    const driver = await createDshDriver({ sdkPath, tempRoot, maxActive: 1 });
    t.after(async () => {
      await driver.close();
      assert.deepEqual(await readdir(tempRoot), []);
      await rm(tempRoot, { recursive: true, force: true });
    });
    t.diagnostic("DSH " + driver.version);
    const ids = new Set();
    const run = async (n, turn, fail = false) => {
      const trace = [],
        events = [];
      const scope = {
        workspaceId: "ws-pg-" + n + "-lead-main",
        sessionId: "session-hi-" + n,
        requestId: "request-hi-" + n + "-" + turn,
      };
      const answer = await driver.run({
        ...scope,
        text: fail ? "模拟失败" : "PG-242 PRIVATE_LAYOUT_INPUT 检查平板布局",
        onEvent: (e) => events.push(e),
        onTrace: (e) => trace.push(e),
      });
      assert.equal(answer.sessionId, scope.sessionId);
      assert.equal(answer.workspaceId, scope.workspaceId);
      assert.deepEqual(
        events.map((e) => e.type),
        ["agent/inbox/spliced", "turn/start", "assistant/message", "turn/end"],
      );
      assert.equal(trace.filter((e) => e.type === "step/start").length, 3);
      assert.equal(trace.at(-1).type, "turn/end");
      assert.equal(trace.at(-1).ok, true);
      assert.doesNotMatch(
        JSON.stringify(trace),
        /PRIVATE_LAYOUT_INPUT|PG-242|user\/message|request\/context|reasoning|viewport|serviceZone|manual-sequence/,
      );
      for (const e of trace) {
        assert.equal(e.sessionId, scope.sessionId);
        assert.equal(e.requestId, scope.requestId);
        assert.equal(e.workspaceId, scope.workspaceId);
      }
      const calls = trace.filter((e) => e.type === "tool/call");
      const results = trace.filter((e) => e.type === "tool/result");
      assert.deepEqual(
        calls.map((e) => e.tool),
        ["pg_requirement", "pg_tablet_layout"],
      );
      assert.deepEqual(
        results.map((e) => e.callId),
        calls.map((e) => e.callId),
      );
      assert.equal(results[0].output.reqId, "PG-" + n);
      assert.deepEqual(calls[1].input, { reqId: "PG-" + n, scenario: fail ? "missing" : "standard" });
      for (const [i, call] of calls.entries()) {
        assert.ok(!ids.has(call.callId));
        ids.add(call.callId);
        assert.ok(call.seq < results[i].seq);
        assert.equal(results[i].durationMs, results[i].at - call.at);
      }
      assert.equal(results[1].ok, !fail);
      assert.deepEqual(results[1].output, fail ? { code: "SAMPLE_UNAVAILABLE" } : expected);
      assert.ok(answer.text.includes("第 " + turn + " 条输入"));
      if (fail) {
        assert.match(answer.text, /调用失败/);
        assert.doesNotMatch(answer.text, /快捷入口/);
      } else {
        assert.match(answer.text, /4 个快捷入口.*2 行 4 列.*920.*340.*6 份快照中 5 份有截断/);
        assert.ok(answer.text.includes(expected.verdict));
      }
    };
    for (const n of [233, 222, 194]) await run(n, 1);
    await run(233, 2, true);
    await run(233, 3);
    assert.equal(ids.size, 10);
    t.diagnostic("5 turns, 10 distinct native tool calls, one expected failure and successful recovery");
  },
);
