/** Single-file Opus archive for the interactive, local Windows client. */
import { DatabaseSync } from "node:sqlite";
import { randomUUID, createHash } from "node:crypto";
import {
  mkdirSync,
  openSync,
  closeSync,
  writeSync,
  fsyncSync,
  statSync,
  statfsSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
export const maxWrite = 4 * 1024 * 1024;
export const reserveBytes = 1024 * 1024 * 1024;
export class ArchiveError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const reject = (status, text) => {
  throw new ArchiveError(status, text);
};
function bytesAt(path) {
  try {
    return statSync(path).size;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
/** Index metadata is committed only after a complete append and fsync. No raw audio in SQLite. */
export class Archive {
  constructor(home, { now = Date.now, free } = {}) {
    this.home = home;
    this.now = now;
    this.active = null;
    mkdirSync(home, { recursive: true, mode: 0o700 });
    this.free =
      free ||
      (() => {
        const { bsize, bavail } = statfsSync(this.home);
        return bsize * bavail;
      });
    this.db = new DatabaseSync(join(home, "memory.sqlite"));
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS recordings (
 id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, source TEXT NOT NULL,
 started INTEGER NOT NULL, updated INTEGER NOT NULL,state TEXT NOT NULL,reason TEXT NOT NULL,
 bytes INTEGER NOT NULL DEFAULT 0, seq INTEGER NOT NULL DEFAULT 0, lastHash TEXT, elapsed INTEGER DEFAULT 0
 ) STRICT;
 CREATE TABLE IF NOT EXISTS marks(
 recordId TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE, elapsed INTEGER NOT NULL,
 offsetBytes INTEGER NOT NULL, kind TEXT NOT NULL
 ) STRICT;
 CREATE INDEX IF NOT EXISTS marks_record_time ON marks(recordId,elapsed);
 CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY,body TEXT NOT NULL) STRICT;
 UPDATE recordings SET state='interrupted',reason='process-exit' WHERE state='writing';
 `);
  }
  index(id) {
    return this.db
      .prepare("SELECT elapsed,offsetBytes,kind FROM marks WHERE recordId=? ORDER BY rowid")
      .all(id);
  }
  list(full = true) {
    return this.db
      .prepare(
        "SELECT id,name,source,started,updated,state,reason,bytes,seq,elapsed FROM recordings ORDER BY started DESC",
      )
      .all()
      .map((r) => {
        const size = bytesAt(join(this.home, r.name));
        const marks = full
          ? this.index(r.id)
          : this.db
              .prepare(
                "SELECT elapsed,offsetBytes,kind FROM marks WHERE recordId=? AND kind!='checkpoint' ORDER BY rowid",
              )
              .all(r.id);
        return {
          ...r,
          marks,
          size,
          integrity:
            size === null
              ? "missing"
              : size < r.bytes
                ? "short"
                : size > r.bytes
                  ? "unconfirmed-tail"
                  : "indexed",
        };
      });
  }
  begin(source) {
    if (this.active) reject(409, "已有窗口在录音。");
    if (!["microphone", "microphone+tab"].includes(source)) reject(400, "未识别声源。");
    if (this.free() <= reserveBytes) reject(507, "可用空间低于预留值，未开始。");
    const id = randomUUID(),
      started = this.now(),
      name = "PG-" + new Date(started).toISOString().replace(/[:.]/g, "-") + "-" + id.slice(0, 8) + ".webm";
    const file = join(this.home, name),
      fd = openSync(file, "wx", 0o600);
    try {
      this.db
        .prepare(
          "INSERT INTO recordings(id,name,source,started,updated,state,reason) VALUES(?,?,?,?,?,'writing','')",
        )
        .run(id, name, source, started, started);
    } catch (error) {
      closeSync(fd);
      unlinkSync(file);
      throw error;
    }
    this.active = { fd, id, name, started, updated: started, bytes: 0, seq: 0, elapsed: 0, lastHash: null };
    return { id, name, started };
  }
  current(id) {
    if (!this.active || this.active.id !== id) reject(409, "录音已结束或当前标识不符。");
    return this.active;
  }
  append(id, seq, elapsed, bytes) {
    const a = this.current(id);
    if (
      !Number.isSafeInteger(seq) ||
      seq < 1 ||
      !Number.isSafeInteger(elapsed) ||
      elapsed < 0 ||
      !Buffer.isBuffer(bytes) ||
      !bytes.length ||
      bytes.length > maxWrite
    )
      reject(400, "音频序号、时间或长度无效。");
    const hash = createHash("sha256").update(bytes).digest("hex");
    if (seq === a.seq && elapsed === a.elapsed && hash === a.lastHash)
      return { bytes: a.bytes, seq, replayed: true };
    if (seq !== a.seq + 1 || elapsed < a.elapsed) reject(409, "音频顺序不连续，未追加。");
    if (seq === 1 && bytes.readUIntBE(0, Math.min(4, bytes.length)) !== 0x1a45dfa3)
      reject(400, "缺少 WebM 文件头。");
    if (this.free() - bytes.length < reserveBytes) {
      this.finish(id, "low-space");
      reject(507, "可用空间不足，已停止。");
    }
    const now = this.now(),
      total = a.bytes + bytes.length;
    try {
      let offset = 0;
      while (offset < bytes.length) {
        const n = writeSync(a.fd, bytes, offset, bytes.length - offset, a.bytes + offset);
        if (!n) throw Error("short write");
        offset += n;
      }
      fsyncSync(a.fd);
      this.db.exec("BEGIN IMMEDIATE");
      try {
        this.db
          .prepare("UPDATE recordings SET bytes=?,seq=?,updated=?,lastHash=?,elapsed=? WHERE id=?")
          .run(total, seq, now, hash, elapsed, id);
        if (
          seq === 1 ||
          Math.floor(elapsed / 60000) !== Math.floor(a.elapsed / 60000) ||
          now - a.updated > 20000
        )
          this.db
            .prepare("INSERT INTO marks VALUES(?,?,?,?)")
            .run(id, elapsed, total, now - a.updated > 20000 ? "possible-gap" : "checkpoint");
        this.db.exec("COMMIT");
      } catch (error) {
        this.db.exec("ROLLBACK");
        throw error;
      }
      Object.assign(a, { bytes: total, seq, elapsed, updated: now, lastHash: hash });
      return { bytes: total, seq, replayed: false };
    } catch (error) {
      this.finish(id, "write-error");
      reject(507, "写入或索引失败，已停止。请检查最后确认的字节数。");
    }
  }
  mark(id, kind) {
    const a = this.current(id);
    if (!["muted", "unmuted", "bookmark", "possible-gap"].includes(kind)) reject(400, "未知的时间标记。");
    const elapsed = Math.max(this.now() - a.started, a.elapsed);
    this.db.prepare("INSERT INTO marks VALUES(?,?,?,?)").run(id, elapsed, a.bytes, kind);
    return { elapsed, kind };
  }
  finish(id, reason) {
    const a = this.current(id);
    if (
      !["user", "exit", "source-ended", "low-space", "timeout", "write-error", "encoder-error"].includes(reason)
    )
      reject(400, "未识别停止原因。");
    this.active = null;
    closeSync(a.fd);
    const state = reason === "user" ? (a.bytes > 0 ? "closed" : "empty") : "interrupted";
    this.db
      .prepare("UPDATE recordings SET state=?,reason=?,updated=? WHERE id=?")
      .run(state, reason, this.now(), id);
    if (!a.bytes && bytesAt(join(this.home, a.name)) === 0) {
      unlinkSync(join(this.home, a.name));
      this.db.prepare("DELETE FROM recordings WHERE id=?").run(id);
    }
    return { id, state, bytes: a.bytes, reason };
  }
  tick() {
    if (this.active && this.now() - this.active.updated > 45000) this.finish(this.active.id, "timeout");
  }
  forget(id) {
    if (this.active?.id === id) reject(409, "请先结束当前录音。");
    const r = this.db.prepare("SELECT name FROM recordings WHERE id=?").get(id);
    if (!r) reject(404, "没有这条记录。");
    const file = join(this.home, r.name);
    if (bytesAt(file) !== null) unlinkSync(file);
    this.db.prepare("DELETE FROM recordings WHERE id=?").run(id);
    return { deleted: true };
  }
  close() {
    if (this.active) this.finish(this.active.id, "exit");
    this.db.close();
  }
}
