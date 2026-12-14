/** Read only freshly created, self-owned DSH logs to verify that every visible call really ran. */
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createDshDriver } from "../host/sdk.mjs";
import { requestNumber, secondCall } from "../host/trace-tools.mjs";

const sdkPath = process.env.PAYMENTGO_DSH_SDK;
const optIn = { skip: !sdkPath && "Set PAYMENTGO_DSH_SDK to run with an isolated DSH profile" };
const coupon = { workspaceId: "ws-pg-242-lead-main", sessionId: "session-pg-242" };
const coverage = { workspaceId: "ws-pg-248-qa-server", sessionId: "session-pg-248" };
const receiptTypes = ["agent/inbox/spliced", "turn/start", "assistant/message", "turn/end"];
const variant = "PG-242 弱网领券后出现了两次请求，请核对发券流水和成功事件。";

function startTrace(driver, scope, requestId, text) {
  const trace = [],
    events = [];
  const request = { ...scope, requestId, text };
  const task = driver.run({ ...request, onTrace: (e) => trace.push(e), onEvent: (e) => events.push(e) });
  return { request, task, trace, events };
}

async function setup(t) {
  const tempRoot = await mkdtemp(join(tmpdir(), "pg-trace-test-"));
  const driver = await createDshDriver({ sdkPath, tempRoot, maxActive: 1 });
  t.diagnostic("Using DSH SDK " + driver.version);
  t.after(async () => {
    await driver.close();
    assert.deepEqual(await readdir(tempRoot), []);
    await rm(tempRoot, { recursive: true, force: true });
  });
  return { tempRoot, driver };
}

async function readLog(root, sessionId, lastSeq) {
  // SDK returns at idle. JSONL commits in batches, so wait for the last complete line of this turn.
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const files = (await readdir(root, { recursive: true })).filter((path) =>
      /^session\.v\d+\.jsonl$/.test(basename(path)),
    );
    for (const file of files) {
      const lines = (await readFile(join(root, file), "utf8")).split("\n").slice(0, -1);
      if (!lines.length || JSON.parse(lines[0]).id !== sessionId) continue;
      const rows = new Map(
        lines.slice(1).map((line) => {
          const e = JSON.parse(line);
          return [e.seq, e];
        }),
      );
      if (rows.has(lastSeq)) return rows;
    }
    await delay(25);
  }
  assert.fail("Timed out waiting for the traced session to flush");
}

async function checkAgainstLog(tempRoot, { request, task, trace, events }) {
  const result = await task;
  assert.equal(result.sessionId, request.sessionId);
  assert.equal(result.workspaceId, request.workspaceId);
  assert.deepEqual(
    events.map((e) => e.type),
    receiptTypes,
  );
  assert.equal(events[2].seq, trace.findLast((e) => e.type === "assistant/message").seq);
  assert.equal(trace.filter((e) => e.type === "step/start").length, 3);
  assert.equal(trace.filter((e) => e.type === "step/end").length, 3);
  assert.equal(trace.at(-1).type, "turn/end");
  assert.equal(trace.at(-1).ok, true);
  assert.equal(trace.length, 16);
  assert.ok(!JSON.stringify(trace).includes(request.text));
  const records = await readLog(tempRoot, request.sessionId, trace.at(-1).seq);
  const calls = new Map();
  let seq = -1;
  for (const row of trace) {
    assert.equal(row.sessionId, request.sessionId);
    assert.equal(row.workspaceId, request.workspaceId);
    assert.equal(row.requestId, request.requestId);
    assert.ok(row.seq > seq);
    seq = row.seq;
    const event = records.get(row.seq);
    assert.equal(event.type, row.type);
    assert.equal(event.time, row.at);
    if (row.type === "tool/call") {
      assert.equal(event.data.name, row.tool);
      assert.equal(event.data.callId, row.callId);
      assert.deepEqual(JSON.parse(event.data.arguments), row.input);
      assert.equal(row.input.reqId, requestNumber(request.workspaceId));
      assert.ok(!calls.has(row.callId));
      calls.set(row.callId, row);
    }
    if (row.type === "tool/result") {
      const message = event.data.message;
      const start = calls.get(row.callId);
      assert.equal(row.tool, start.tool);
      assert.equal(message.toolCallId, row.callId);
      assert.equal(row.durationMs, row.at - start.at);
      assert.equal(row.ok, !message.isError);
      if (row.ok) assert.deepEqual(row.output, JSON.parse(message.content[0].text));
      else {
        assert.match(message.content[0].text, /SAMPLE_UNAVAILABLE/);
        assert.deepEqual(row.output, { code: "SAMPLE_UNAVAILABLE" });
      }
      calls.delete(row.callId);
    }
  }
  assert.equal(calls.size, 0);
  const toolRows = trace.filter((e) => e.type === "tool/result");
  assert.equal(toolRows.length, 2);
  assert.equal(toolRows[0].tool, "pg_requirement");
  assert.equal(toolRows[0].output.reqId, requestNumber(request.workspaceId));
  return toolRows[1];
}

test("the active workspace picks the operation, excluding raw text from tool arguments", () => {
  assert.equal(requestNumber(coupon.workspaceId), "PG-242");
  assert.equal(requestNumber("ws-pg-unknown"), "PG-DEMO");
  assert.deepEqual(secondCall(requestNumber(coverage.workspaceId), variant), {
    name: "pg_coverage_check",
    args: { reqId: "PG-248", scenario: "standard" },
  });
});

test(
  "three-step DSH turns retain their actual calls across independent workspaces and process resumes",
  optIn,
  async (t) => {
    const { driver, tempRoot } = await setup(t);
    const first = startTrace(driver, coupon, "req-242", variant);
    const duplicate = startTrace(driver, coupon, "req-242", variant);
    assert.deepEqual(await duplicate.task, await first.task);
    assert.deepEqual(duplicate.trace, []);
    await assert.rejects(driver.run(first.request), /请求编号/);
    const unrelated = startTrace(driver, coverage, "req-248", variant + " PG-242 反例 PRIVATE_STRING 临时标记");
    const second = startTrace(driver, coupon, "req-242-two", "反例，确认是否重复发券");
    await Promise.all([unrelated.task, second.task]);
    const one = await checkAgainstLog(tempRoot, first);
    assert.deepEqual(one.output, {
      requests: 2,
      issuances: 1,
      successEvents: 2,
      duplicateIssuance: false,
      duplicateEvent: true,
      verdict: "未发现重复发券，成功事件重复上报",
    });
    assert.equal(one.tool, "pg_coupon_check");
    const other = await checkAgainstLog(tempRoot, unrelated);
    assert.equal(other.tool, "pg_coverage_check");
    assert.equal(other.output.missing, 1);
    assert.doesNotMatch(
      JSON.stringify(unrelated.trace),
      /PRIVATE_STRING|PG-242|request\/header|user\/message|reasoning|\/Users\//,
    );
    const retry = await checkAgainstLog(tempRoot, second);
    assert.equal(retry.output.issuances, 2);
    assert.equal(retry.output.duplicateIssuance, true);
    assert.equal(retry.output.duplicateEvent, false);
    assert.notEqual(one.callId, retry.callId);
    assert.match((await second.task).text, /第 2 条输入/);
    assert.match((await unrelated.task).text, /第 1 条输入/);
    t.diagnostic("Verified 6 native tool calls and results in isolated JSONL session histories");
  },
);

test(
  "a tool can fail while its DSH turn finishes, with subsequent normal runs and no tool on plain receipt",
  optIn,
  async (t) => {
    const { driver, tempRoot } = await setup(t);
    await assert.rejects(
      driver.run({ ...coupon, requestId: "bad-observer", text: "测试", onTrace: true }),
      /轨迹处理器/,
    );
    const missing = startTrace(driver, coupon, "req-fail", "模拟失败");
    const failed = await checkAgainstLog(tempRoot, missing);
    assert.equal(failed.ok, false);
    assert.equal(failed.tool, "pg_coupon_check");
    assert.match((await missing.task).text, /工具调用失败/);
    const plain = await driver.run({ ...coupon, requestId: "req-plain", text: '{"mode":"trace"}' });
    assert.match(plain.text, /第 2 条输入。当前为本地固定回执/);
    const recovered = startTrace(driver, coupon, "req-again", "重新核对");
    const result = await checkAgainstLog(tempRoot, recovered);
    assert.equal(result.ok, true);
    assert.match((await recovered.task).text, /第 3 条输入/);
    const log = await readLog(tempRoot, coupon.sessionId, recovered.trace.at(-1).seq);
    const allTools = Array.from(log.values()).filter((e) => e.type === "tool/call");
    assert.deepEqual(
      allTools.map((e) => e.data.turn),
      [1, 1, 3, 3],
    );
  },
);
