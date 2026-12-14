/** Optional one-user desktop fixture. No production credentials, third-party requests or remote binding. */
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createInterface } from "node:readline";
import { createDshDriver } from "./host/sdk.mjs";
import { turnPresentation } from "./host/presentation.mjs";
import { members } from "./logic/domain.mjs";

export async function serve({ driver, dist = new URL("./dist/PaymentGo.html", import.meta.url) } = {}) {
  const source = await readFile(dist, "utf8");
  const runtime = driver || (await createDshDriver());
  const index = source.replace('name="pg-host" content="offline"', 'name="pg-host" content="sdk"');
  const seen = new Map();
  const receipts = new Map();
  let origin;
  const server = createServer(async (req, res) => {
    const error = (status, message) => {
      if (!res.headersSent) res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: message }));
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'; connect-src 'self'");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (!origin || "http://" + req.headers.host !== origin) return error(403, "无效来源");
    if (req.url === "/" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(index);
    }
    if (req.url !== "/runtime/run" || req.method !== "POST") return error(404, "无此操作");
    if (
      req.headers.origin !== origin ||
      req.headers["content-type"] !== "application/json" ||
      req.headers["x-paymentgo"] !== "workbench"
    )
      return error(403, "只允许本机工作台调用");
    let input;
    try {
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 65536) return error(413, "请求过长");
        chunks.push(chunk);
      }
      input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return error(400, "需要 JSON 消息");
    }
    const { workspaceId, sessionId, text, requestId } = input ?? {};
    const key =
      typeof workspaceId === "string" && /^ws-pg-([0-9]{3,8})-([a-z]{2,10})-(main|server)$/.exec(workspaceId);
    if (
      !key ||
      !members.some((m) => m.id === key[2]) ||
      typeof sessionId !== "string" ||
      typeof requestId !== "string" ||
      !/^session-[a-f0-9]{32}$/.test(sessionId) ||
      !/^req-[a-f0-9]{32}$/.test(requestId) ||
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 10000
    )
      return error(400, "工作区、会话、请求或消息格式不正确");
    if (seen.has(sessionId) && seen.get(sessionId) !== workspaceId) return error(409, "会话与工作区不符");
    if (!seen.has(sessionId) && seen.size >= 512) return error(429, "演练会话过多，请重启评审进程");
    const digest = createHash("sha256")
      .update(JSON.stringify([sessionId, workspaceId, text]))
      .digest("hex");
    const previous = receipts.get(requestId);
    if (previous && previous.digest !== digest) return error(409, "该请求号已用于其他操作");
    if (!previous && receipts.size >= 4096) return error(429, "本次联调记录已满，请结束后重新启动。");
    seen.set(sessionId, workspaceId);
    const stream = req.headers.accept === "application/x-ndjson";
    if (stream) res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8" });
    const emit = (data) => {
      if (stream && !res.destroyed) res.write(JSON.stringify(data) + "\n");
    };
    try {
      if (!previous) {
        const events = [],
          trajectory = [];
        const reply = runtime
          .run({
            workspaceId,
            sessionId,
            requestId,
            text,
            onEvent: (e) => events.push(e),
            onTrace: (e) => {
              if (e.sessionId !== sessionId || e.workspaceId !== workspaceId || e.requestId !== requestId)
                throw Error("回执归属不一致");
              trajectory.push(e);
              emit({ type: "trace", event: e });
            },
          })
          .then((result) => {
            if (
              result.sessionId !== sessionId ||
              result.workspaceId !== workspaceId ||
              !events.length ||
              trajectory.some(
                (e) => e.workspaceId !== workspaceId || e.sessionId !== sessionId || e.requestId !== requestId,
              ) ||
              events.some(
                (e) => e.workspaceId !== workspaceId || e.sessionId !== sessionId || e.requestId !== requestId,
              ) ||
              events.at(-1).type !== "turn/end"
            )
              throw Error("运行回执未对齐");
            return JSON.stringify({
              ...result,
              requestId,
              events,
              trajectory,
              version: runtime.version,
              surface: turnPresentation(result, requestId, events, runtime.version),
            });
          });
        receipts.set(requestId, { digest, reply });
      }
      const payload = await receipts.get(requestId).reply;
      if (stream) {
        res.end('{"type":"result","value":' + payload + "}\n");
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(payload);
    } catch {
      error(502, "未收到对应会话的完整回执，请核对本机运行时和工作区。");
    }
  });
  await new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", ok);
  });
  origin = "http://127.0.0.1:" + server.address().port;
  let closing = null;
  function close() {
    return (closing ??= (async () => {
      const closed = new Promise((done) => server.close(done));
      server.closeAllConnections();
      await runtime.close();
      await closed;
    })());
  }
  return { url: origin + "/", close };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = await serve();
  const stdio = process.argv.includes("--stdio");
  console.log(stdio ? JSON.stringify({ type: "ready", url: app.url }) : "PaymentGo 本机联调 " + app.url);
  let input;
  const shut = async () => {
    input?.close();
    process.stdin.pause();
    await app.close();
  };
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, shut);
  if (stdio) {
    input = createInterface({ input: process.stdin });
    input.on("line", (line) => {
      if (line === "stop") void shut();
    });
    input.once("close", shut);
  }
}
