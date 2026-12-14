/** Optional single-memory review fixture on IPv4 loopback. No company services or real identities. */
import { checkFixture, sampleAnalysis, sampleSequence } from "./harmony.mjs";
import { deviceRunner } from "./harmony-runner.mjs";
import { trackCases, trackExamples } from "./harmony-fixtures.mjs";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fixture } from "./scenes.mjs";
import { apply, replay, token } from "./model.mjs";
export function demo(html, scene = "intro", harmony = false, profile = null) {
  if (profile && !harmony) throw Error("指定设备配置时必须显式启用 --harmony。");
  const device = profile ? deviceRunner(profile) : null;
  if (harmony)
    html = html
      .toString()
      .replace(
        "<body>",
        '<body data-engine="harmony"' + (device ? ' data-device-case="' + profile.traceId + '"' : "") + ">",
      );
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
        "X-Frame-Options": "DENY",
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
    const analysis = harmony && path === "/demo/harmony";
    if (req.method !== "POST" || (!analysis && path !== "/demo/commands"))
      return send(404, { error: "没有该演练接口。" });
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
      if (analysis) {
        if (cmd?.op === "sequence") {
          if (
            typeof cmd.key !== "string" ||
            !Object.hasOwn(trackExamples, cmd.key) ||
            trackExamples[cmd.key].traceId !== cmd.traceId ||
            cmd.expected !== token(state, "tracking") ||
            !["forecast", "sample", "swapped", "normal"].includes(cmd.variant) ||
            Object.keys(cmd).some(
              (k) => !["op", "role", "traceId", "expected", "key", "variant", "prediction_id"].includes(k),
            )
          )
            return send(400, { error: "序列请求与当前用例不匹配。" });
          const data = await sampleSequence(cmd.key, cmd.variant, cmd.prediction_id);
          if (cmd.expected !== token(state, "tracking")) throw Error("端包或需求已变化。");
          return send(200, data);
        }
        if (
          !cmd ||
          !trackCases.includes(cmd.traceId) ||
          cmd.expected !== token(state, "tracking") ||
          Object.keys(cmd).some((k) => !["role", "expected", "op", "traceId", "confirmation"].includes(k))
        )
          return send(400, { error: "无效或过期的核验请求。" });
        if (cmd.op === "analysis") {
          const data = await sampleAnalysis(cmd.traceId);
          if (cmd.expected !== token(state, "tracking")) throw Error("端包或需求已变化。");
          return send(200, data);
        }
        if (!device) return send(403, { error: "未启用本机测试设备。" });
        return send(200, await device(cmd, () => state));
      }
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
  const args = process.argv.slice(2);
  const i = args.indexOf("--device-profile");
  if (i >= 0 && (!args[i + 1] || args[i + 1].startsWith("--")))
    throw Error("--device-profile 需要本地配置路径。");
  const profile =
    i < 0 ? null : JSON.parse(readFileSync(args.splice(i, 2)[1], "utf8").replace(/^\uFEFF/, ""));
  const room = demo(
    html,
    args.find((v) => v !== "--harmony"),
    args.includes("--harmony"),
    profile,
  );
  if (profile) console.log("本机真机操作已启用，仅限 " + profile.traceId + "。不要转发本机地址。");
  room.listen(0, "127.0.0.1", () => {
    const url = "http://127.0.0.1:" + room.address().port + "/?room&role=";
    console.log("同一台电脑用多个窗口打开。按 Ctrl+C 退出并清空演练。");
    for (const k of ["pm", "se", "ark", "java", "qa"]) console.log(url + k);
  });
}
