/** PaymentGo local API for an isolated test PC. No cloud connectors. */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import { Archive, maxWrite, ArchiveError } from "./store.mjs";
import { memoryState, memoryView, wmApply, wmOps } from "./core.mjs";

async function body(req, binary = false) {
  const format = binary ? "application/octet-stream" : "application/json";
  if (req.headers["content-type"]?.split(";")[0] !== format) throw new ArchiveError(415, "请求格式不符。");
  const pieces = [];
  let size = 0;
  for await (const bytes of req) {
    size += bytes.length;
    if (size > (binary ? maxWrite : 4096)) throw new ArchiveError(413, "请求过大。");
    pieces.push(bytes);
  }
  const merged = Buffer.concat(pieces);
  if (binary) return merged;
  try {
    return JSON.parse(merged.toString("utf8"));
  } catch (error) {
    throw new ArchiveError(400, "请提交有效的 JSON。");
  }
}
export function createMemoryServer({ html, home, port = 0, now, free, readWiseDevOps }) {
  let archive, state, base, timer;
  const key = randomUUID();
  const server = createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify(data));
    };
    try {
      if (req.headers.host !== base.host || (req.headers.origin && req.headers.origin !== base.origin))
        return send(403, { error: "仅接受本机工作台。" });
      const path = req.url,
        method = req.method;
      if (path === "/" && method === "GET") {
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Permissions-Policy": "camera=(), microphone=(self), display-capture=(self), geolocation=()",
          "Content-Security-Policy": "frame-ancestors 'none'",
          "Referrer-Policy": "no-referrer",
        });
        res.end(html.replace("<body>", `<body data-local-memory="${key}">`));
        return;
      }
      if (req.headers["x-paymentgo"] !== key) return send(403, { error: "请从 PaymentGo 窗口打开。" });
      if (method === "GET" && path === "/v1/wisedevops/board") {
        // The standalone Memory package has no enterprise reader or realflow dependencies.
        if (!readWiseDevOps) return send(200, { state: "unconfigured" });
        const { readBoard } = await import("../realflow/read.mjs");
        return send(200, await readBoard(readWiseDevOps, { now }));
      }
      if (method === "GET" && path === "/v1/state") return send(200, memoryView(state));
      if (method === "GET" && path === "/v1/audio")
        return send(200, { recordings: archive.list(false), freeBytes: archive.free() });
      const indexRoute = /^\/v1\/audio\/([0-9a-f-]{36})\/index$/.exec(path);
      if (method === "GET" && indexRoute) return send(200, { marks: archive.index(indexRoute[1]) });
      if (method !== "POST") return send(404, { error: "未找到该接口。" });
      if (path === "/v1/audio/start") {
        const p = await body(req);
        if (!p || p.confirmed !== true || Object.keys(p).length !== 2)
          throw new ArchiveError(400, "请在录音界面确认授权。");
        return send(201, archive.begin(p.source));
      }
      const route = /^\/v1\/audio\/([0-9a-f-]{36})\/(append|stop|marks|delete)$/.exec(path);
      if (route) {
        const [, id, action] = route,
          p = await body(req, action === "append");
        if (action === "append")
          return send(
            200,
            archive.append(id, Number(req.headers["x-sequence"]), Number(req.headers["x-elapsed-ms"]), p),
          );
        const field = { stop: "reason", marks: "kind", delete: "confirmId" }[action];
        if (!p || Object.keys(p).length !== 1 || !Object.hasOwn(p, field))
          throw new ArchiveError(400, "请求字段不符。");
        if (action === "stop") return send(200, archive.finish(id, p.reason));
        if (action === "marks") return send(200, archive.mark(id, p.kind));
        if (p.confirmId !== id) throw new ArchiveError(409, "请核对所选文件。");
        return send(200, archive.forget(id));
      }
      const keyName = path.startsWith("/v1/") ? path.slice(4) : "";
      if (!Object.hasOwn(wmOps, keyName)) return send(404, { error: "未找到该接口。" });
      const command = await body(req);
      const result = wmApply(state, keyName, command, now?.() ?? Date.now());
      if (!result.duplicate) {
        archive.db.prepare("INSERT OR REPLACE INTO workspace VALUES (1,?)").run(JSON.stringify(result.state));
        state = result.state;
      }
      return send(200, { duplicate: result.duplicate, state: memoryView(state) });
    } catch (error) {
      if (!res.headersSent)
        send(error.status || 500, {
          error: error.status ? error.message : "本地处理未完成，请检查存储空间并核对状态。",
        });
    }
  });
  server.requestTimeout = 30000;
  const start = () =>
    new Promise((ok, fail) => {
      server.once("error", fail);
      server.listen(port, "127.0.0.1", () => {
        try {
          base = new URL("http://127.0.0.1:" + server.address().port + "/");
          archive = new Archive(home, { now, free });
          const saved = archive.db.prepare("SELECT body FROM workspace WHERE id=1").get();
          state = saved ? JSON.parse(saved.body) : memoryState(true);
          timer = setInterval(() => archive.tick(), 5000);
          ok(base.origin);
        } catch (error) {
          server.close();
          archive?.close();
          fail(error);
        }
      });
    });
  const close = () =>
    new Promise((ok) => {
      clearInterval(timer);
      server.close(() => {
        archive?.close();
        ok();
      });
      server.closeAllConnections();
    });
  return { start, close };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = readFileSync(
    new URL(
      process.argv.includes("--desktop")
        ? "./index.html"
        : process.argv.includes("--workbench")
          ? "../dist/PaymentGo-终端云服务.html"
          : "../dist/PaymentGo-工作记忆.html",
      import.meta.url,
    ),
    "utf8",
  );
  const home = join(process.env.LOCALAPPDATA || join(homedir(), ".local", "share"), "PaymentGo", "Memory");
  const app = createMemoryServer({ html, home, port: 48639 });
  try {
    const origin = await app.start();
    console.log(origin);
    let exiting = false;
    const finish = () => {
      if (!exiting) {
        exiting = true;
        void app.close().then(() => process.exit(0));
      }
    };
    for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, finish);
    if (process.argv.includes("--desktop")) {
      process.stdin.resume();
      process.stdin.once("end", finish);
    }
  } catch (error) {
    console.error("Cannot open PaymentGo Memory. Check port 48639 and storage permissions.");
    process.exitCode = 1;
  }
}
