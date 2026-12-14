import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createDshDriver } from "./sdk.mjs";

const sdkPath = process.env.PAYMENTGO_DSH_SDK;
const select = { skip: !sdkPath && "Set PAYMENTGO_DSH_SDK to opt in to isolated DSH subprocess tests" };
const first = {
  workspaceId: "ws-pg-243",
  sessionId: "session-pg-243",
  requestId: "req-243",
  text: "/help 检查分级提醒",
};
const second = {
  workspaceId: "ws-pg-247",
  sessionId: "session-pg-247",
  requestId: "req-247",
  text: "比较券后价展示",
};

async function makeDriver(t, maxActive) {
  const tempRoot = await mkdtemp(join(tmpdir(), "pg-check-"));
  const driver = await createDshDriver({ sdkPath, maxActive, tempRoot });
  t.diagnostic("Loaded DSH SDK " + driver.version);
  t.after(async () => {
    await driver.close();
    assert.deepEqual(await readdir(tempRoot), [], "private files must be deleted after reaping");
    await rm(tempRoot, { recursive: true, force: true });
  });
  return { driver, tempRoot };
}

// Only inspect sessions owned by this test. Application code never reads serialized DSH files.
async function persisted(root, expectedTurns) {
  // The JSONL writer batches events independently of the SDK's idle notification.
  const deadline = Date.now() + 5000;
  while (true) {
    const docs = await snapshot(root);
    if (Array.from(docs.values()).reduce((sum, doc) => sum + doc.turns, 0) >= expectedTurns) return docs;
    assert.ok(Date.now() < deadline, "timed out waiting for the expected session history");
    await delay(30);
  }
}

async function snapshot(root) {
  const files = (await readdir(root, { recursive: true })).filter((path) =>
    /^session\.v[0-9]+\.jsonl$/.test(basename(path)),
  );
  const entries = await Promise.all(
    files.map(async (path) => {
      const lines = (await readFile(join(root, path), "utf8")).split("\n");
      const records = lines.slice(0, -1).map((line) => JSON.parse(line));
      if (!records.length) return null;
      const [header] = records;
      const turns = records.filter((e) => e.type === "turn/end" && e.data.reason.kind === "completed");
      assert.equal(header.type, "session");
      assert.equal(basename(header.cwd), "work");
      assert.ok(path.split(/[\\/]/).includes(basename(dirname(header.cwd))));
      assert.ok(!records.some((event) => event.type === "tool/call"));
      return [
        header.id,
        { cwd: await realpath(header.cwd), turns: turns.length, content: JSON.stringify(records) },
      ];
    }),
  );
  return new Map(entries.filter(Boolean));
}

test("driver refuses invalid host setup before running DSH", async () => {
  await assert.rejects(createDshDriver({ maxActive: 0 }), /并发上限/);
  await assert.rejects(createDshDriver({ sdkPath: "./wrong.mjs" }), /绝对路径/);
  await assert.rejects(createDshDriver({ tempRoot: "../work" }), /绝对路径/);
});

test(
  "two workspaces use distinct SDK directories, protected bindings and non-overlapping session logs",
  select,
  async (t) => {
    const { driver, tempRoot } = await makeDriver(t, 2);
    for (const patch of [
      { workspaceId: ".." },
      { workspaceId: "/etc" },
      { sessionId: "../docs" },
      { sessionId: "AUX" },
      { requestId: "" },
      { text: " " },
      { text: "0".repeat(16385) },
    ]) {
      await assert.rejects(driver.run({ ...first, ...patch }));
    }
    assert.equal((await readdir(tempRoot, { recursive: true })).length, 1, "no workspace before a valid run");
    const events = [];
    const observed = { ...first, onEvent: (e) => events.push(e) };
    const a = driver.run(observed);
    const b = driver.run(second);
    const duplicate = driver.run(observed);
    await assert.rejects(
      driver.run({ ...first, workspaceId: second.workspaceId, requestId: "foreign" }),
      /其他工作区/,
    );
    await assert.rejects(driver.run({ ...first, sessionId: first.sessionId.toUpperCase() }), /大小写/);
    await assert.rejects(driver.run({ ...first, text: "不同内容" }), /请求编号/);
    const [one, other, repeat] = await Promise.all([a, b, duplicate]);
    assert.deepEqual(one, repeat);
    for (const [request, result] of [
      [first, one],
      [second, other],
    ]) {
      assert.equal(result.workspaceId, request.workspaceId);
      assert.equal(result.sessionId, request.sessionId);
      assert.match(result.text, /第 1 条输入/);
    }
    assert.deepEqual(
      events.map((e) => e.type),
      ["agent/inbox/spliced", "turn/start", "assistant/message", "turn/end"],
    );
    for (const [i, e] of events.entries()) {
      assert.deepEqual(Object.keys(e).sort(), ["requestId", "seq", "sessionId", "type", "workspaceId"]);
      assert.equal(e.sessionId, first.sessionId);
      assert.equal(e.workspaceId, first.workspaceId);
      assert.equal(e.requestId, first.requestId);
      assert.ok(e.seq > (events[i - 1]?.seq ?? -1));
    }
    const docs = await persisted(tempRoot, 2);
    assert.equal(docs.size, 2);
    const oneDoc = docs.get(first.sessionId);
    const otherDoc = docs.get(second.sessionId);
    assert.notEqual(oneDoc.cwd, otherDoc.cwd);
    assert.ok(oneDoc.content.includes(first.requestId));
    assert.ok(otherDoc.content.includes(second.requestId));
    assert.equal(oneDoc.turns, 1);
    assert.equal(otherDoc.turns, 1);
    assert.ok(oneDoc.content.includes(first.text) && !oneDoc.content.includes(second.text));
    assert.ok(otherDoc.content.includes(second.text) && !otherDoc.content.includes(first.text));
  },
);

test(
  "a single runtime slot serializes messages and resumes persisted sessions after workspace switches",
  select,
  async (t) => {
    const { driver, tempRoot } = await makeDriver(t, 1);
    const outputs = await Promise.all(
      [
        first,
        { ...first, requestId: "req-next", text: "细化流程" },
        second,
        { ...first, sessionId: "session-independent", requestId: "req-sibling" },
      ].map((input) => driver.run(input)),
    );
    assert.deepEqual(
      outputs.map((output) => output.text.match(/第 (\d+) 条/)[1]),
      ["1", "2", "1", "1"],
    );
    await driver.run({ ...second, requestId: "req-b-next" });
    const last = await driver.run({ ...first, requestId: "req-final", text: "复核" });
    assert.match(last.text, /第 3 条输入/);
    const docs = await persisted(tempRoot, 6);
    assert.equal(docs.size, 3);
    assert.equal(docs.get(first.sessionId).cwd, docs.get("session-independent").cwd);
    assert.notEqual(docs.get(first.sessionId).cwd, docs.get(second.sessionId).cwd);
    assert.equal(docs.get(first.sessionId).turns, 3);
    assert.equal(docs.get(second.sessionId).turns, 2);
    const after = driver.run({ ...first, requestId: "req-shutdown" });
    const shutdown = driver.close();
    await assert.rejects(driver.run(first), /已关闭/);
    assert.match((await after).text, /第 4 条输入/);
    await shutdown;
  },
);

test(
  "unconfirmed completion blocks a second send in that workspace and does not poison a different workspace",
  select,
  async (t) => {
    const { driver } = await makeDriver(t, 1);
    await assert.rejects(
      driver.run({
        ...first,
        onEvent() {
          throw new Error("subscriber closed");
        },
      }),
      /待核对/,
    );
    await assert.rejects(driver.run({ ...first, requestId: "cannot-retry" }), /待核对/);
    assert.match((await driver.run(second)).text, /第 1 条输入/);
  },
);
