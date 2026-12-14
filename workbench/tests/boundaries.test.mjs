import test from "node:test";
import assert from "node:assert/strict";
import { serve } from "../server.mjs";
import { control } from "../control.mjs";
import { btn, col, txt } from "../ui/dsl.mjs";
import {
  compile,
  changes,
  createMessage,
  removeMessage,
  receive,
  eventFor,
  readPath,
} from "../logic/protocol.mjs";
import { findCases } from "../logic/routing.mjs";
import { demoRequests, memberById, uid } from "../logic/domain.mjs";
import { freshSpace, ensureSession } from "../logic/workspaces.mjs";
import { cacheLimit } from "../logic/limits.mjs";

const req = demoRequests().find((r) => r.id === "PG-242");
function wireFixture() {
  const one = compile(col("panel", txt("A"), btn("打开", "workspace.open", { id: req.id })));
  const two = compile(col("panel", txt("B")));
  const before = receive(null, [createMessage("s1", one)]);
  return { one, two, before };
}
test("an update for a closed or different surface cannot alter the active one", () => {
  const { one, two, before } = wireFixture();
  assert.throws(() => receive(before, changes("s2", one, two)));
  const latest = receive(before, changes("s1", one, two));
  assert.equal(readPath(before.dataModel, "/values/c1/text"), "A");
  assert.equal(readPath(latest.dataModel, "/values/c1/text"), "B");
  assert.throws(() => eventFor(latest, "c2"));
  assert.equal(receive(latest, [removeMessage("s1")]), null);
  assert.throws(() => receive(null, changes("s1", one, two)));
});
test("ambiguous, incomplete and cyclic UI batches leave the last valid frame intact", () => {
  const { one, before } = wireFixture();
  const bad = structuredClone(one);
  bad.components[0].children = ["root"];
  assert.throws(() => receive(null, [createMessage("s1", bad)]));
  assert.throws(() =>
    receive(before, [
      { version: "1.0", updateDataModel: { surfaceId: "s1", path: "/values/c1/text", value: 100 } },
    ]),
  );
  assert.throws(() => receive(null, [{ ...createMessage("s1", one), extra: "wrong" }]));
  assert.deepEqual(eventFor(before, "c2").action.context, { id: req.id });
});
test("explicit version pins survive later approved case releases", () => {
  const revisions = ["C42 v2", "C42 v10"].map((id) => ({
    id,
    title: "同一编号有两次调用",
    history: "H1",
    steps: ["a"],
  }));
  assert.equal(findCases("同一编号有两次调用", revisions)[0].entry.id, "C42 v10");
  assert.equal(findCases("C42 v2", revisions)[0].entry.id, "C42 v2");
  assert.equal(findCases("C42 v1", revisions).length, 0);
});
test("ambiguous updated deadlines cannot silently reuse the initial limit", () => {
  assert.equal(cacheLimit({ revision: 1 }), 600);
  assert.equal(cacheLimit({ revision: 2, acceptance: ["超过 360 秒", "达到 4 分钟"] }), null);
  assert.equal(cacheLimit({ revision: 2, acceptance: ["待业务确认"] }), null);
  assert.equal(cacheLimit({ revision: 2, acceptance: ["超过 6 分钟"] }), 360);
});
test("command line plans match the browser fixture without activating a portal or device", () => {
  const run = (op, rest) => control([op, "--req", req.id, ...rest]);
  assert.equal(control(["list"]).requests.length, 48);
  assert.equal(run("portal", ["--portal", "wise"]).requiresVisibleHandoff, true);
  assert.equal(run("inspect", ["--case", "C42 v2"]).accepted, false);
  assert.equal(run("route", ["--question", "PG-248 请复核"]).blocked, true);
  assert.throws(() => run("inspect", ["--case", "not-found"]));
  assert.equal(run("device", ["--mode", "grid", "--sample", "duplicate"]).results[0].first, 6);
  assert.equal(run("device", ["--mode", "web"]).results[0].status, "待云端证据");
});
test("the local runtime keeps the event receipt on retry and binds each conversation to its own scope", async () => {
  let calls = 0;
  const driver = {
    version: "fixture",
    async run({ workspaceId, sessionId, requestId, onEvent }) {
      calls++;
      for (const [seq, type] of ["agent/inbox/spliced", "turn/start", "assistant/message", "turn/end"].entries())
        onEvent({ workspaceId, sessionId, requestId, seq, type });
      return { workspaceId, sessionId, text: "已收到" };
    },
    async close() {},
  };
  const app = await serve({ driver });
  try {
    const ws = freshSpace(req, memberById("qa")),
      session = ensureSession(ws, req);
    const submit = (payload) =>
      fetch(app.url + "runtime/run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-PaymentGo": "workbench",
          Origin: new URL(app.url).origin,
        },
        body: JSON.stringify(payload),
      });
    const payload = { sessionId: session.id, workspaceId: session.scope, text: "确认", requestId: "req-" + uid() };
    const replies = await Promise.all([submit(payload), submit(payload)]);
    const [a, b] = await Promise.all(replies.map((r) => r.json()));
    assert.deepEqual(a, b);
    assert.equal(a.events.length, 4);
    assert.equal(calls, 1);
    assert.equal((await submit({ ...payload, text: "其他" })).status, 409);
    assert.equal(
      (await submit({ ...payload, workspaceId: "ws-pg-248-qa-main", requestId: "req-" + uid() })).status,
      409,
    );
    assert.equal(calls, 1);
  } finally {
    await app.close();
  }
});
