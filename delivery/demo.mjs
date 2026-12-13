/** Optional single-memory review fixture on IPv4 loopback. No company services or real identities. */
import { checkFixture } from "./harmony.mjs";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fixture } from "./scenes.mjs";
import { apply, replay } from "./model.mjs";
export function demo(html, scene = "intro", harmony = false) {
  if (harmony) html = html.toString().replace("<body>", '<body data-engine="harmony">');
  const rows = fixture(scene),
    watchers = new Set();
  let state = replay(rows);
  const publish = (res) => res.write("data: " + JSON.stringify(rows) + "\n\n");
  const server = createServer(async (req, res) => {
    const send = (code, data, type = "application/json") => {
      res.writeHead(code, {
        "Content-Type": type + "; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(type === "application/json" ? JSON.stringify(data) : data);
    };
    const host = "127.0.0.1:" + server.address().port;
    if (req.headers.host !== host) return send(403, { error: "仅限回环地址的本机演练。" });
    const path = req.url.split("?")[0];
    if (req.method === "GET" && path === "/") return send(200, html, "text/html");
    if (req.method === "GET" && path === "/demo/events") {
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store" });
      watchers.add(res);
      publish(res);
      res.once("close", () => watchers.delete(res));
      return;
    }
    if (req.method !== "POST" || path !== "/demo/commands") return send(404, { error: "没有该演练接口。" });
    if (req.headers.origin !== "http://" + host || req.headers["content-type"] !== "application/json")
      return send(403, { error: "请使用本机的演练页面。" });
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) return send(413, { error: "样例过长。" });
      }
      const cmd = JSON.parse(body);
      if (
        !cmd ||
        !["role", "expected", "kind"].every((k) => typeof cmd[k] === "string") ||
        Object.keys(cmd).some((k) => !["kind", "role", "expected", "value", "note"].includes(k)) ||
        (cmd.value !== undefined && !["string", "number"].includes(typeof cmd.value)) ||
        (cmd.note !== undefined && typeof cmd.note !== "string")
      )
        return send(400, { error: "只接受演练字段。" });
      if (harmony && cmd.kind === "tracking") {
        apply(state, cmd, Date.now());
        await checkFixture(cmd.value);
      }
      const at = Date.now();
      state = apply(state, cmd, at);
      rows.push({ at, cmd });
      send(200, { rows });
      for (const viewer of watchers) publish(viewer);
    } catch (err) {
      send(409, { error: err instanceof SyntaxError ? "请检查命令格式。" : err.message });
    }
  });
  return server;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = readFileSync(new URL("./dist/PaymentGo-负一屏.html", import.meta.url));
  const room = demo(
    html,
    process.argv.slice(2).find((v) => v !== "--harmony"),
    process.argv.includes("--harmony"),
  );
  room.listen(0, "127.0.0.1", () => {
    const url = "http://127.0.0.1:" + room.address().port + "/?room&role=";
    console.log("同一台电脑用多个窗口打开。按 Ctrl+C 退出并清空演练。");
    for (const k of ["pm", "se", "ark", "java", "qa"]) console.log(url + k);
  });
}
