import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readdirSync, readFileSync, appendFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Archive, reserveBytes } from "../memory/store.mjs";
import {
  wmApply,
  wmExamples,
  wmActors,
  wmScope,
  extractMeeting,
  memoryView,
  memoryState,
} from "../memory/core.mjs";
import { clockLabel, recordingController } from "../memory/recording.mjs";
import { createMemoryServer } from "../memory/server.mjs";

const h = Buffer.from("1a45dfa380", "hex");
const tmp = (t) => {
  const dir = mkdtempSync(join(tmpdir(), "pg-memory-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const msg = (s, op, extra = {}) => ({
  requestId: "r" + s.revision + "-" + op,
  revision: s.revision,
  actor: wmActors[op],
  op,
  ...extra,
});
function change(s, route, op, extra) {
  return wmApply(s, route, msg(s, op, extra)).state;
}
test(
  "one open file across midnight and 25 hours of simulated five-second writes",
  { skip: process.env.PG_LONG_RECORDING !== "1" },
  (t) => {
    const dir = tmp(t);
    let now = Date.UTC(2026, 11, 14, 15, 59, 59);
    const db = new Archive(dir, { now: () => now, free: () => 3e9 });
    const rec = db.begin("microphone");
    const a = Buffer.from("abc");
    for (let i = 1; i <= 18000; i++) {
      now += 5000;
      db.tick();
      db.append(rec.id, i, i * 5000, i === 1 ? h : a);
    }
    assert.equal(clockLabel(90000000), "25:00:00");
    const last = db.finish(rec.id, "user");
    assert.equal(last.state, "closed");
    assert.equal(readdirSync(dir).filter((p) => p.endsWith(".webm")).length, 1);
    const row = db.list()[0];
    assert.equal(row.seq, 18000);
    assert.equal(row.elapsed, 90000000);
    assert.equal(row.bytes, statSync(join(dir, rec.name)).size);
    assert.equal(row.integrity, "indexed");
    assert.ok(row.marks.length >= 1500);
    db.close();
  },
);
test("same write is idempotent, missing or conflicting sequences are rejected", (t) => {
  const dir = tmp(t),
    db = new Archive(dir),
    rec = db.begin("microphone");
  assert.throws(() => db.begin("microphone"));
  assert.throws(() => db.append(rec.id, 1, 500, Buffer.from("wrong")));
  db.append(rec.id, 1, 500, h);
  assert.equal(db.append(rec.id, 1, 500, h).replayed, true);
  assert.throws(() => db.append(rec.id, 1, 500, Buffer.from("wrong")));
  assert.throws(() => db.append(rec.id, 3, 800, h));
  db.mark(rec.id, "bookmark");
  assert.throws(() => db.forget(rec.id));
  db.finish(rec.id, "user");
  assert.deepEqual(readFileSync(join(dir, rec.name)), h);
  assert.equal(db.list()[0].marks.at(-1).kind, "bookmark");
  db.forget(rec.id);
  assert.equal(db.list().length, 0);
  db.close();
});
test("empty stop, disk reserve, and interrupted recording stay distinct", (t) => {
  let free = 2e9,
    now = 1;
  const dir = tmp(t),
    db = new Archive(dir, { free: () => free, now: () => now });
  const empty = db.begin("microphone");
  assert.equal(db.finish(empty.id, "user").state, "empty");
  assert.equal(db.list().length, 0);
  const rec = db.begin("microphone");
  db.append(rec.id, 1, 500, h);
  free = reserveBytes;
  assert.throws(() => db.append(rec.id, 2, 900, h));
  assert.equal(db.list()[0].reason, "low-space");
  assert.throws(() => db.begin("microphone"));
  free = 3e9;
  const second = db.begin("microphone");
  db.append(second.id, 1, 1, h);
  now += 46000;
  db.tick();
  assert.equal(db.active, null);
  assert.ok(db.list().some((row) => row.reason === "timeout"));
  db.close();
});
test("restart detects unconfirmed bytes and never appends to the old file", (t) => {
  const dir = tmp(t),
    db = new Archive(dir),
    rec = db.begin("microphone");
  db.append(rec.id, 1, 500, h);
  db.close();
  // crash after writing more bytes but before updating the index
  const { id, name } = rec;
  const edit = new Archive(dir);
  edit.db.prepare("UPDATE recordings SET state='writing' WHERE id=?").run(id);
  edit.close();
  appendFileSync(join(dir, name), "unconfirmed");
  const reopened = new Archive(dir);
  const prior = reopened.list()[0];
  assert.equal(prior.state, "interrupted");
  assert.equal(prior.integrity, "unconfirmed-tail");
  assert.equal(prior.bytes, h.length);
  assert.notEqual(reopened.begin("microphone").name, name);
  reopened.close();
});
test("permission cancellation while awaiting a stream releases late input", async () => {
  let resolve,
    released = 0;
  const controller = recordingController({
    acquire: () =>
      new Promise((ok) => {
        resolve = ok;
      }),
    create: () => assert.fail(),
    request: () => assert.fail(),
  });
  const call = controller.start();
  await controller.stop();
  resolve({ release: () => released++ });
  await call;
  assert.equal(released, 1);
  assert.equal(controller.snapshot().phase, "off");
});
test("proposal, PRD and scoped host acknowledgement are separate facts", () => {
  let s = memoryState();
  const body = msg(s, "proposal", wmExamples.meeting);
  s = wmApply(s, "events", body).state;
  assert.equal(wmApply(s, "events", body).duplicate, true);
  assert.throws(() => wmApply(s, "events", { ...body, thresholdMs: 1000 }));
  assert.throws(() => change(s, "events", "delay", wmExamples.delay));
  assert.throws(() => change(s, "decisions", "confirm", { actor: "qa" }));
  const stale = msg(s, "confirm");
  s = change(s, "decisions", "confirm");
  assert.equal(s.baselineMs, 500);
  assert.throws(() => wmApply(s, "decisions", { ...stale, requestId: "other" }));
  s = change(s, "decisions", "baseline");
  assert.equal(s.baselineMs, 800);
  assert.equal(s.overseasMs, 500);
  s = change(s, "privacy", "enable");
  s = change(s, "events", "delay", wmExamples.delay);
  assert.equal(s.session, "running");
  s = change(s, "decisions", "defer");
  assert.equal(s.session, "pausing");
  const ack = { caseNo: wmScope, step: s.step };
  assert.throws(() => change(s, "sessions", "ack-pause", { ...ack, step: 1 }));
  assert.throws(() => change(s, "sessions", "ack-pause", { ...ack, caseNo: "overseas" }));
  s = change(s, "sessions", "ack-pause", ack);
  assert.equal(s.session, "paused");
  assert.throws(() => change(s, "privacy", "forget"));
  s = change(s, "sessions", "resume", ack);
  s = change(s, "sessions", "ack-resume", { ...ack, step: s.step });
  assert.equal(s.session, "running");
  assert.equal(s.phase, "aligned");
  s = change(s, "privacy", "forget");
  assert.deepEqual(s.timeline, []);
  assert.equal(s.assistant, false);
  assert.ok(!Object.hasOwn(memoryView(s), "receipts"));
});
test("only structured finite fields are accepted; minutes remain local", () => {
  assert.equal(extractMeeting("国内曝光改为 800ms，海外不变"), 800);
  assert.equal(extractMeeting("国内曝光改为 800ms，海外改为 600ms"), null);
  assert.throws(() =>
    change(memoryState(), "events", "proposal", { ...wmExamples.meeting, text: "private notes" }),
  );
  assert.throws(() => change(memoryState(), "events", "proposal", { ...wmExamples.meeting, consent: false }));
});
test("local API persists the WeLink switch, blocks disabled events and never serves audio files", async (t) => {
  const home = tmp(t);
  for (let n = 0; n < 2; n++) {
    const srv = createMemoryServer({ home, html: "<body></body>" });
    const base = await srv.start();
    try {
      const res = await fetch(base);
      const key = (await res.text()).match(/data-local-memory="([^"]+)"/)[1];
      const req = (p, payload, origin = base) =>
        fetch(base + "/v1/" + p, {
          method: payload ? "POST" : "GET",
          headers: { origin, "X-PaymentGo": key, "Content-Type": "application/json" },
          body: payload ? JSON.stringify(payload) : undefined,
        });
      assert.equal((await fetch(base + "/v1/state")).status, 403);
      assert.equal((await req("state", null, "https://example.org")).status, 403);
      const s = await (await req("state")).json();
      assert.equal(s.assistant, n === 1);
      if (!n) assert.equal((await req("events", msg(s, "delay", wmExamples.delay))).status, 403);
      assert.equal((await req("privacy", msg(s, n ? "disable" : "enable"))).status, 200);
      assert.equal((await req("audio/start", { source: "microphone", confirmed: false })).status, 400);
      const rec = await (await req("audio/start", { source: "microphone", confirmed: true })).json();
      assert.equal((await req("audio/" + rec.id)).status, 404);
      await req("audio/" + rec.id + "/stop", { reason: "user" });
    } finally {
      await srv.close();
    }
  }
});
