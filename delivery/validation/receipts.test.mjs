/** Negative cases run entirely on synthetic records in a temporary database. */
import { Ledger, digest } from "./ledger.mts";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
const route = {
  tenant: "demo",
  business: "cards",
  assistant: "review",
  conversation: "thread",
  sender: "pm",
  action: "review",
  target: "desk-a",
  owner: "se",
};
const other = { ...route, assistant: "qa", target: "desk-b" };
const event = (upstream, r = route) => ({ ...r, upstream, sourceDigest: digest("synthetic", upstream) });
const marker = (command, seq = 1) => ({ seq, kind: "marker", command });
const result = (command, seq = 2, outcome = "ok") => ({
  seq,
  kind: "result",
  command,
  outcome,
  resultRef: digest(command, "record"),
});
function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), "pg-proof-"));
  const db = join(home, "mock.sqlite");
  let ledger = new Ledger(db, [route, other]);
  t.after(() => {
    ledger.close();
    rmSync(home, { recursive: true, force: true });
  });
  return {
    ledger,
    home,
    reopen() {
      ledger.close();
      ledger = new Ledger(db, [route, other]);
      return ledger;
    },
  };
}
test("同一上游事件只受理一次，助手范围隔离", (t) => {
  const { ledger: l } = fixture(t),
    ev = event("m");
  const a = l.receive(ev, 1);
  assert.deepEqual(l.receive(ev, 2), { id: a.id, inserted: false });
  const b = l.receive(event("m", other), 3);
  assert.notEqual(a.id, b.id);
  assert.throws(() => l.receive({ ...ev, sourceDigest: digest("moved") }, 4), /conflict/);
  assert.throws(() => l.receive({ ...ev, sender: "unknown" }, 4), /outside/);
  l.claim(a.id, 5);
  assert.throws(() => l.observe(a.id, other.target, 0, [marker(a.id)], 6), /wrong-target/);
  assert.equal(l.read(b.id).target, other.target);
});
test("接收后重开，噪声和运行心跳都不能单独作为完成依据", (t) => {
  const f = fixture(t),
    l = f.ledger;
  const { id } = l.receive(event("n"), 1),
    permit = l.claim(id, 2);
  l.accepted(permit, 3);
  assert.equal(l.accepted(permit, 4), false);
  const r = f.reopen();
  assert.equal(r.proof(id), null);
  assert.equal(r.claim(id, 5), null);
  const j = r.observe(
    id,
    route.target,
    0,
    [
      { seq: 1, kind: "noise" },
      { seq: 2, command: id, kind: "running" },
    ],
    6,
  );
  assert.equal(j.deliveredAt, null);
  assert.equal(r.observe(id, route.target, 2, [marker(id, 3)], 7).consumedAt, null);
  assert.equal(r.proof(id), null);
  r.observe(id, route.target, 3, [result(id, 4, "failed")], 8);
  assert.equal(r.proof(id).outcome, "failed");
  assert.equal(r.claim(id, 9), null);
});
test("无标记或双标记必须隔离，错误顺序不能推进游标", (t) => {
  const { ledger: l } = fixture(t);
  for (const type of ["missing", "duplicate"]) {
    const { id } = l.receive(event(type), 1);
    l.claim(id, 2);
    assert.throws(() => l.observe(id, route.target, 0, [marker(id, 3)], 3), /gap/);
    assert.equal(l.read(id).cursor, 0);
    const j = l.observe(
      id,
      route.target,
      0,
      type === "missing" ? [result(id, 1)] : [marker(id), marker(id, 2)],
      4,
    );
    assert.equal(j.held, 1);
    assert.equal(l.proof(id), null);
    assert.equal(l.claim(id, 5), null);
  }
});
test("重启后仅在模拟接收方支持命令去重时补发，效果一次", (t) => {
  const f = fixture(t),
    l = f.ledger;
  const { id } = l.receive(event("lost"), 1);
  const effects = new Set();
  effects.add(l.claim(id, 2).id);
  const r = f.reopen();
  assert.equal(r.claim(id, 3), null);
  assert.throws(
    () => r.claim(id, 4, { expectedAttempt: 1, checkedThrough: 0, receiver: "unknown" }),
    /reconcile/,
  );
  const permit = r.claim(id, 5, { expectedAttempt: 1, checkedThrough: 0, receiver: "deduplicates-by-command" });
  effects.add(permit.id);
  assert.equal(effects.size, 1);
  r.observe(id, route.target, 0, [marker(id), result(id)], 6);
  assert.ok(r.proof(id));
});
function fold(rows) {
  const known = new Set(),
    events = new Set(),
    seen = new Set(),
    done = new Set();
  let orphan = 0,
    duplicate = 0,
    unverified = 0;
  for (const row of rows) {
    if (events.has(row.eventId)) {
      duplicate++;
      continue;
    }
    events.add(row.eventId);
    if (row.kind === "received") {
      known.add(row.id);
      continue;
    }
    if (!known.has(row.id)) {
      orphan++;
      continue;
    }
    if (row.kind === "delivered") seen.add(row.id);
    if (row.kind === "consumed") {
      if (seen.has(row.id)) done.add(row.id);
      else unverified++;
    }
  }
  return {
    consumed: done.size,
    pending: known.size - done.size,
    orphan,
    duplicate,
    unverified,
    healthy: !(orphan || duplicate || unverified),
  };
}
function independent(rows) {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE records (eventId TEXT,id TEXT,kind TEXT)");
    const put = db.prepare("INSERT INTO records VALUES(?,?,?)");
    for (const row of rows) put.run(row.eventId, row.id, row.kind);
    const stats = db
      .prepare(
        `WITH ranked AS (
 SELECT rowid AS pos,*,row_number() OVER(PARTITION BY eventId ORDER BY rowid) AS n FROM records),
 uniqueRows AS (SELECT * FROM ranked WHERE n=1),
 accepted AS (SELECT id,min(pos) AS start FROM uniqueRows WHERE kind='received' GROUP BY id),
 evidence AS (SELECT id,min(pos) AS marker FROM uniqueRows JOIN accepted USING(id) WHERE kind='delivered' AND pos>start GROUP BY id),
 completed AS (SELECT DISTINCT id FROM uniqueRows JOIN evidence USING(id) WHERE kind='consumed' AND pos>marker)
 SELECT (SELECT count(*) FROM completed) AS consumed,
 (SELECT count(*) FROM accepted WHERE id NOT IN completed) AS pending,
 (SELECT count(*) FROM uniqueRows LEFT JOIN accepted USING(id) WHERE kind!='received' AND (start IS NULL OR pos<start)) AS orphan,
 (SELECT count(*) FROM ranked WHERE n>1) AS duplicate,
 (SELECT count(*) FROM uniqueRows JOIN accepted USING(id) LEFT JOIN evidence USING(id) WHERE kind='consumed' AND pos>start AND (marker IS NULL OR marker>pos)) AS unverified`,
      )
      .get();
    return { ...stats, healthy: !(stats.orphan || stats.duplicate || stats.unverified) };
  } finally {
    db.close();
  }
}
test("65 份结果、13 条孤立事件，不重复派发且完整性异常", (t) => {
  const { ledger: l, home } = fixture(t);
  for (let i = 0; i < 65; i++) {
    const { id } = l.receive(event("m-" + i), 1);
    l.accepted(l.claim(id, 2), 3);
    l.observe(id, route.target, 0, [marker(id), result(id)], 4);
    assert.ok(l.proof(id));
  }
  assert.throws(() => l.db.exec("DELETE FROM journal"), /append-only/);
  const last = l.exportSegment(home, 0, 512);
  assert.equal(l.exportSegment(home, 0, 512), last);
  const raw = readFileSync(join(home, `audit-1-${last}.jsonl`), "utf8");
  assert.doesNotMatch(raw, /thread|desk-a|synthetic/);
  const rows = raw
    .trim()
    .split("\n")
    .map((r) => JSON.parse(r));
  assert.equal(fold(rows).healthy, true);
  for (let i = 1; i <= 13; i++)
    rows.push({ id: digest("orphan", i), eventId: digest("u", i), kind: "accepted" });
  assert.deepEqual(fold(rows), {
    consumed: 65,
    pending: 0,
    orphan: 13,
    duplicate: 0,
    unverified: 0,
    healthy: false,
  });
  assert.deepEqual(independent(rows), fold(rows));
  rows.push(rows[4]);
  assert.deepEqual(independent(rows), fold(rows));
  assert.equal(fold(rows).duplicate, 1);
  const missing = rows.filter((row) => row.kind !== "delivered");
  assert.deepEqual(independent(missing), fold(missing));
  assert.equal(fold(missing).unverified, 65);
});
