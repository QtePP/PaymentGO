import { DatabaseSync } from "node:sqlite";
import { mkdirSync, writeFileSync, readFileSync, linkSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { methods, spaces, startMinute, requireFixture } from "./registry.mjs";

/** Small local exercise fixture. BEGIN IMMEDIATE serializes writers in separate OS processes. */
export function storage(folder) {
  const folderOut = join(folder, "outbox");
  mkdirSync(folderOut, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(folder, "team.sqlite"));
  const initial = {
    minute: startMinute,
    pcOnline: true,
    channelOnline: true,
    enabledTools: Object.keys(methods),
    seq: 0,
    spaces: Object.fromEntries(
      Object.keys(spaces).map((key) => [key, { bots: [], runs: [], messages: [], cases: [], events: [] }]),
    ),
  };
  db.exec(`PRAGMA busy_timeout=10000;
    PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY, snapshot TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS handled(id TEXT PRIMARY KEY, digest TEXT NOT NULL, result TEXT NOT NULL)`);
  db.prepare("INSERT OR IGNORE INTO records VALUES (1,?)").run(JSON.stringify(initial));
  function transaction(work, receipt) {
    db.exec("BEGIN IMMEDIATE");
    try {
      if (receipt) {
        const prior = db.prepare("SELECT * FROM handled WHERE id=?").get(receipt.id);
        if (prior) {
          requireFixture(prior.digest === receipt.digest, "REQUEST_CONFLICT");
          requireFixture(!receipt.card, "DUPLICATE_CALLBACK");
          db.exec("COMMIT");
          return JSON.parse(prior.result);
        }
      }
      const state = JSON.parse(db.prepare("SELECT snapshot FROM records WHERE id=1").get().snapshot);
      const result = work(state);
      requireFixture(result !== undefined && !result?.then, "SYNC_RESULT_REQUIRED");
      if (receipt)
        db.prepare("INSERT INTO handled VALUES (?,?,?)").run(receipt.id, receipt.digest, JSON.stringify(result));
      db.prepare("UPDATE records SET snapshot=? WHERE id=1").run(JSON.stringify(state));
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  function get() {
    return JSON.parse(db.prepare("SELECT snapshot FROM records WHERE id=1").get().snapshot);
  }
  // A completed file represents a simulated delivery, never an actual WeLink acknowledgement.
  function deposit(payload) {
    const temp = join(folderOut, "." + randomUUID() + ".tmp");
    const destination = join(folderOut, payload.id + ".json");
    const content = JSON.stringify(payload, null, 2) + "\n";
    writeFileSync(temp, content, { flag: "wx", mode: 0o600, flush: true });
    try {
      linkSync(temp, destination);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      requireFixture(readFileSync(destination, "utf8") === content, "UNKNOWN_DELIVERY");
    } finally {
      unlinkSync(temp);
    }
  }
  return { transaction, deposit, get, close: () => db.close() };
}
