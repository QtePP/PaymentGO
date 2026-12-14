import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

export const workspaceId = "ws-pg-242";
export const botId = "BOT-01";
export const sample = {
  name: "运营埋点巡检",
  goal: "检查领券事件差异",
  skill: "events",
  req: "PG-242",
  workspaceId,
  when: "每天 09:00",
  where: "server",
  to: "qa",
};
export const draft = (config = sample, revision = 0) => ({
  op: "draft",
  requestId: "draft-" + revision,
  workspaceId,
  botId,
  revision,
  config,
});
export const start = (op, revision = 1) => ({
  op,
  requestId: op + "-" + revision,
  workspaceId,
  botId,
  revision,
});
export const reply = (messageId, answer = "confirm", revision = 1) => ({
  op: "reply",
  workspaceId,
  revision,
  messageId,
  requestId: answer + "-" + messageId,
  answer,
});

/** Spawn a separate Node process for each caller. Their only shared state is the temporary directory. */
export async function sandbox() {
  const root = await mkdtemp(join(tmpdir(), "paymentgo-review-"));
  function as(principal, commands = [], options = []) {
    return new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [fileURLToPath(new URL("./worker.mjs", import.meta.url)), "--state", root, "--as", principal, ...options],
        { stdio: ["pipe", "pipe", "pipe"], timeout: 70000 },
      );
      let stdout = "",
        stderr = "";
      child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
      child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
      child.once("error", reject);
      child.once("close", (code) => {
        if (code !== 0) return reject(Error("worker stopped " + code + " " + stdout + stderr));
        try {
          resolve(
            stdout
              .trim()
              .split("\n")
              .filter(Boolean)
              .map((s) => JSON.parse(s)),
          );
        } catch (error) {
          reject(error);
        }
      });
      child.stdin.end(commands.map((c) => (typeof c === "string" ? c : JSON.stringify(c))).join("\n") + "\n");
    });
  }
  async function call(principal, command, options) {
    const [response] = await as(principal, [command], options);
    if (!response?.ok) throw Error(response?.code || "missing reply");
    return response.result;
  }
  return { root, as, call, dispose: () => rm(root, { recursive: true, maxRetries: 3 }) };
}
