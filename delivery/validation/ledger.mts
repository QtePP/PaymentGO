/** Offline receipt model. This module owns a new SQLite file, never a DSH session store. */
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { linkSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

export type Action = "check" | "review";
export interface EventEnvelope {
  tenant: string;
  business: string;
  assistant: string;
  conversation: string;
  sender: string;
  upstream: string;
  sourceDigest: string;
  action: Action;
}
export interface Route {
  tenant: string;
  business: string;
  assistant: string;
  conversation: string;
  sender: string;
  action: Action;
  target: string;
  owner: string;
}
export interface Job {
  id: string;
  target: string;
  owner: string;
  action: Action;
  attempt: number;
  cursor: number;
  sourceRef: string;
  receivedAt: number;
  acceptedAt: number | null;
  deliveredAt: number | null;
  runningSince: number | null;
  consumedAt: number | null;
  resultRef: string | null;
  outcome: "ok" | "failed" | null;
  markerRef: string | null;
  held: number;
}
export type Probe =
  | { seq: number; kind: "noise" }
  | { seq: number; kind: "running" | "marker"; command: string }
  | { seq: number; kind: "result"; command: string; resultRef: string; outcome: "ok" | "failed" };
export interface Permit {
  id: string;
  target: string;
  attempt: number;
  action: Action;
}
export const digest = (...parts: (string | number)[]) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex");
export const isRef = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{64}$/.test(x);
const valid = (x: unknown) => typeof x === "string" && /^[A-Za-z0-9._-]{1,96}$/.test(x);
const time = (t: number) => {
  if (!Number.isSafeInteger(t) || t <= 0) throw Error("bad-clock");
  return t;
};
const check = (a: unknown) => a === "check" || a === "review";
const scope = (r: EventEnvelope | Route) =>
  digest(r.tenant, r.business, r.assistant, r.conversation, r.sender, r.action);
const refOf = (e: EventEnvelope) => digest("upstream", e.tenant, e.assistant, e.conversation, e.upstream);
const projections = `
 CREATE TABLE IF NOT EXISTS jobs (
 id TEXT PRIMARY KEY, sourceRef TEXT UNIQUE NOT NULL, fingerprint TEXT NOT NULL, policy TEXT NOT NULL,
 target TEXT NOT NULL, owner TEXT NOT NULL, action TEXT NOT NULL,
 receivedAt INTEGER NOT NULL, acceptedAt INTEGER, deliveredAt INTEGER, runningSince INTEGER,
 consumedAt INTEGER, outcome TEXT, resultRef TEXT, markerRef TEXT, held INTEGER DEFAULT 0 NOT NULL,
 cursor INTEGER NOT NULL DEFAULT 0,attempt INTEGER NOT NULL DEFAULT 0,
 CHECK(consumedAt IS NULL OR (deliveredAt IS NOT NULL AND resultRef IS NOT NULL AND outcome IN ('ok','failed')))
 ) STRICT;
 CREATE INDEX IF NOT EXISTS pending_jobs ON jobs(receivedAt,id) WHERE consumedAt IS NULL;
 CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY REFERENCES jobs(id),eligible INTEGER NOT NULL DEFAULT 1) STRICT;
 CREATE TABLE IF NOT EXISTS attempts(id TEXT NOT NULL REFERENCES jobs(id),n INTEGER NOT NULL,started INTEGER NOT NULL,accepted INTEGER,PRIMARY KEY(id,n)) STRICT;
 CREATE TABLE IF NOT EXISTS journal (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, eventId TEXT UNIQUE NOT NULL, line TEXT NOT NULL
 ) STRICT;
 CREATE TRIGGER IF NOT EXISTS journal_immutable BEFORE UPDATE ON journal BEGIN SELECT RAISE(ABORT,'append-only');END;
 CREATE TRIGGER IF NOT EXISTS journal_permanent BEFORE DELETE ON journal BEGIN SELECT RAISE(ABORT,'append-only');END;
 CREATE TABLE IF NOT EXISTS evidence (
 ref TEXT PRIMARY KEY,id TEXT NOT NULL REFERENCES jobs(id),kind TEXT NOT NULL,position INTEGER NOT NULL,
 outcome TEXT, resultRef TEXT, observed INTEGER NOT NULL
 ) STRICT;
 CREATE VIEW IF NOT EXISTS inFlight AS
 SELECT id,sourceRef,target,owner,action,receivedAt,acceptedAt,deliveredAt,runningSince,consumedAt,outcome,resultRef,markerRef,held,cursor,attempt FROM jobs;
`;

export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = fn();
    db.exec("COMMIT");
    return value;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** Deterministic routing and a transactional outbox. Callers only pass authorized metadata. */
export class Ledger {
  readonly db: DatabaseSync;
  readonly #routes = new Map<string, Route>();
  constructor(file: string, routes: Route[]) {
    for (const r of routes) {
      if (
        ![r.tenant, r.business, r.assistant, r.conversation, r.sender, r.target, r.owner].every(valid) ||
        !check(r.action)
      )
        throw Error("bad-route");
      const key = scope(r);
      if (this.#routes.has(key)) throw Error("ambiguous-route");
      this.#routes.set(key, Object.freeze({ ...r }));
    }
    this.db = new DatabaseSync(file);
    try {
      this.db.exec("PRAGMA busy_timeout=2500; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;");
      const version = this.db.prepare("PRAGMA user_version").get()?.user_version;
      if (version !== 0 && version !== 1) throw Error("unknown-ledger-version");
      if (
        version === 0 &&
        this.db.prepare("SELECT 1 FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' LIMIT 1").get()
      )
        throw Error("nonempty-unowned-database");
      if (version === 1 && !this.db.prepare("SELECT 1 FROM sqlite_master WHERE name='inFlight'").get())
        throw Error("wrong-database");
      if (this.db.prepare("PRAGMA journal_mode=WAL").get()?.journal_mode !== "wal") throw Error("wal-required");
      transaction(this.db, () => this.db.exec(projections + "PRAGMA user_version=1;"));
    } catch (err) {
      this.db.close();
      throw err;
    }
  }
  close() {
    this.db.close();
  }
  #append(id: string, kind: string, ts: number, ref: string, n: number, outcome?: string) {
    const eventId = digest("fact", id, kind, n, ref);
    const line = { id, eventId, kind, at: ts, attempt: n, ref, ...(outcome ? { outcome } : {}) };
    this.db.prepare("INSERT INTO journal(eventId,line) VALUES(?,?)").run(eventId, JSON.stringify(line));
  }
  receive(e: EventEnvelope, at: number) {
    const r = this.#routes.get(scope(e));
    if (!r || !valid(e.upstream) || !isRef(e.sourceDigest)) throw Error("outside-approved-route");
    const sourceRef = refOf(e),
      id = digest("paymentgo-v1", sourceRef),
      fingerprint = digest(scope(e), e.sourceDigest);
    return transaction(this.db, () => {
      const old = this.db.prepare("SELECT fingerprint FROM jobs WHERE sourceRef=?").get(sourceRef);
      if (old) {
        if (old.fingerprint !== fingerprint) throw Error("upstream-content-conflict");
        return { id, inserted: false };
      }
      this.db
        .prepare(
          "INSERT INTO jobs(id,sourceRef,fingerprint,policy,target,owner,action,receivedAt) VALUES(?,?,?,?,?,?,?,?)",
        )
        .run(id, sourceRef, fingerprint, scope(e), r.target, r.owner, r.action, time(at));
      this.db.prepare("INSERT INTO outbox(id) VALUES(?)").run(id);
      this.#append(id, "received", at, sourceRef, 0);
      return { id, inserted: true };
    });
  }
  read(id: string): Job {
    const row = this.db.prepare("SELECT * FROM inFlight WHERE id=?").get(id);
    if (!row) throw Error("unknown-message");
    return row as Job & Record<string, string | number | null>;
  }
  /** Persist a permit before enqueueing. A second attempt requires an idempotent receiver and prior reconciliation. */
  claim(
    id: string,
    at: number,
    repair?: { expectedAttempt: number; receiver: "deduplicates-by-command"; checkedThrough: number },
  ): Permit | null {
    return transaction(this.db, () => {
      const j = this.read(id);
      if (j.held || j.consumedAt !== null || j.deliveredAt !== null) return null;
      const key = this.db.prepare("SELECT policy FROM jobs WHERE id=?").get(id)!.policy;
      if (
        typeof key !== "string" ||
        this.#routes.get(key)?.target !== j.target ||
        this.#routes.get(key)?.owner !== j.owner
      )
        throw Error("route-changed");
      if (j.attempt > 0) {
        if (!repair) return null;
        if (
          repair.expectedAttempt !== j.attempt ||
          repair.receiver !== "deduplicates-by-command" ||
          repair.checkedThrough !== j.cursor
        )
          throw Error("reconcile-before-retry");
      }
      if (j.attempt >= 3) throw Error("manual-review-required");
      const attempt = j.attempt + 1;
      this.db.prepare("UPDATE jobs SET attempt=? WHERE id=?").run(attempt, id);
      this.db.prepare("UPDATE outbox SET eligible=0 WHERE id=?").run(id);
      this.db.prepare("INSERT INTO attempts(id,n,started) VALUES(?,?,?)").run(id, attempt, time(at));
      this.#append(id, "attempt", at, digest("attempt", id, attempt), attempt);
      return { id, target: j.target, action: j.action, attempt };
    });
  }
  accepted(p: Permit, at: number) {
    return transaction(this.db, () => {
      const j = this.read(p.id);
      if (
        j.target !== p.target ||
        j.action !== p.action ||
        !Number.isSafeInteger(p.attempt) ||
        p.attempt < 1 ||
        p.attempt > j.attempt
      )
        throw Error("wrong-attempt");
      const changed = this.db
        .prepare("UPDATE attempts SET accepted=? WHERE id=? AND n=? AND accepted IS NULL")
        .run(time(at), p.id, p.attempt).changes;
      if (!changed) return false;
      this.db.prepare("UPDATE jobs SET acceptedAt=coalesce(acceptedAt,?) WHERE id=?").run(at, p.id);
      this.#append(p.id, "accepted", at, digest("queue", p.id, p.attempt), p.attempt);
      return true;
    });
  }
  /** Consume a bounded, contiguous page supplied by the bound target projection. Never reads session files. */
  observe(id: string, target: string, after: number, rows: Probe[], at: number) {
    if (rows.length > 128 || Buffer.byteLength(JSON.stringify(rows)) > 65536)
      throw Error("page-budget-exceeded");
    return transaction(this.db, () => {
      const job = this.read(id);
      if (job.target !== target || job.attempt === 0 || job.cursor !== after || job.held)
        throw Error("wrong-target-or-cursor");
      time(at);
      for (const row of rows) {
        if (!row || row.seq !== job.cursor + 1 || !Number.isSafeInteger(row.seq)) throw Error("cursor-gap");
        if (!["noise", "running", "marker", "result"].includes(row.kind)) throw Error("unsupported-projection");
        job.cursor = row.seq;
        if (row.kind === "noise" || row.command !== id) continue;
        const ref = digest("evidence", target, row.seq, id, row.kind);
        if (row.kind === "running" && job.runningSince === null) {
          this.db.prepare("UPDATE jobs SET runningSince=? WHERE id=?").run(at, id);
          this.#append(id, "running", at, ref, job.attempt);
          job.runningSince = at;
        } else if (row.kind === "marker") {
          if (job.markerRef) {
            job.held = 1;
            this.#append(id, "anomaly", at, ref, job.attempt);
            break;
          }
          this.db
            .prepare("INSERT INTO evidence(ref,id,kind,position,observed) VALUES(?,?,?,?,?)")
            .run(ref, id, "marker", row.seq, at);
          this.db.prepare("UPDATE jobs SET deliveredAt=?,markerRef=? WHERE id=?").run(at, ref, id);
          this.#append(id, "delivered", at, ref, job.attempt);
          job.markerRef = ref;
          job.deliveredAt = at;
        } else if (row.kind === "result") {
          if (
            !job.markerRef ||
            !isRef(row.resultRef) ||
            !["ok", "failed"].includes(row.outcome) ||
            job.consumedAt !== null
          ) {
            job.held = 1;
            this.#append(id, "anomaly", at, ref, job.attempt);
            break;
          }
          this.db
            .prepare("INSERT INTO evidence VALUES(?,?,?,?,?,?,?)")
            .run(ref, id, "result", row.seq, row.outcome, row.resultRef, at);
          this.db
            .prepare("UPDATE jobs SET consumedAt=?,outcome=?,resultRef=? WHERE id=?")
            .run(at, row.outcome, ref, id);
          this.#append(id, "consumed", at, ref, job.attempt, row.outcome);
          job.consumedAt = at;
        }
      }
      this.db.prepare("UPDATE jobs SET cursor=?,held=? WHERE id=?").run(job.cursor, job.held, id);
      return this.read(id);
    });
  }
  proof(id: string) {
    const j = this.read(id);
    if (j.held || !j.markerRef || !j.resultRef || !j.consumedAt) return null;
    const records = this.db
      .prepare(
        "SELECT ref,kind,position,outcome,resultRef,observed FROM evidence WHERE id=? AND ref IN (?,?) ORDER BY position",
      )
      .all(id, j.markerRef, j.resultRef);
    if (
      records.length !== 2 ||
      records[0].kind !== "marker" ||
      records[1].kind !== "result" ||
      !isRef(records[1].resultRef) ||
      records[1].outcome !== j.outcome
    )
      return null;
    return { id, outcome: j.outcome, records };
  }
  page(after = 0, limit = 128) {
    if (!Number.isSafeInteger(after) || after < 0 || !Number.isInteger(limit) || limit < 1 || limit > 512)
      throw Error("invalid-page");
    return this.db
      .prepare("SELECT seq,line FROM journal WHERE seq>? ORDER BY seq LIMIT ?")
      .all(after, limit)
      .map((r) => ({ seq: Number(r.seq), line: String(r.line) }));
  }
  /** Immutable JSONL segments. A caller advances its cursor only after a successful publish. */
  exportSegment(dir: string, after = 0, limit = 128) {
    const page = this.page(after, limit);
    if (!page.length) return after;
    const end = page[page.length - 1].seq;
    const target = join(dir, "audit-" + page[0].seq + "-" + end + ".jsonl");
    const tmp = join(dir, ".stage-" + randomUUID());
    const bytes = page.map((r) => r.line + "\n").join("");
    writeFileSync(tmp, bytes, { flag: "wx", mode: 0o600, flush: true });
    try {
      try {
        linkSync(tmp, target);
      } catch (error) {
        if (
          !(error instanceof Error && "code" in error && error.code === "EEXIST") ||
          readFileSync(target, "utf8") !== bytes
        )
          throw error;
      }
      return end;
    } finally {
      unlinkSync(tmp);
    }
  }
}
