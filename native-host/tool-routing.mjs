// DSH 0.3.0-rc.1, local Node Host. Reuse the workbench policy, never its demo inventory.
import { randomUUID } from "node:crypto";
import { realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, sep } from "node:path";
import routing from "../web/tool-routing.js";

export const name = "paymentgo-tool-routing";
export const inject = ["tools"];
const source = Object.freeze({ kind: "paymentgo-tool-route", form: "instructions" });
const readActions = new Set(["readStory", "readStatus", "readEvidence"]);

function directory(path) {
  if (typeof path !== "string" || !isAbsolute(path)) return;
  try {
    const target = realpathSync.native(path);
    if (statSync(target).isDirectory()) return target;
  } catch {
    // Missing or inaccessible workspaces do not participate in routing.
  }
}
function scoped(agent, root) {
  const header = agent?.session?.header;
  if (!header || header.agentPreset === "dafish" || header.preset === "dafish") return false;
  const cwd = directory(header.cwd);
  if (!cwd) return false;
  const path = relative(root, cwd);
  return !isAbsolute(path) && path !== ".." && !path.startsWith(".." + sep);
}

function userText(messages, admitted) {
  if (admitted.some((m) => [source.kind, "dsh-tool-route"].includes(m.source?.kind))) return;
  // Only the most recent claimed user request still admitted by the Host.
  const user = (m) => m.role === "user" && m.source?.kind === "user";
  const latest = messages.findLast(user);
  if (!latest?.id) return;
  const current = admitted.find((m) => user(m) && m.id === latest.id);
  if (!current) return;
  const text = current.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  // Some existing plugins publish formatted reminders under the user role.
  if (text.length <= 4096 && !/^(?:【|<system|# |\/\S)/i.test(text)) return text;
}

export function apply(ctx, config = {}) {
  const root = directory(config.root);
  if (!root) {
    ctx.logger?.warn?.("PaymentGo tool-routing inactive: absolute workspace root required");
    return;
  }
  let active = true;
  ctx.effect(() => () => { active = false; });
  // Cordis owns the listener. A hot unload may also occur while next() is pending.
  ctx.on("agent/pre-step", async ({ agent, messages, signal }, next) => {
    const decision = await next();
    if (!active || signal?.aborted || decision.kind !== "enter" || !messages?.length) return decision;
    try {
      if (!scoped(agent, root)) return decision;
      const text = userText(messages, decision.messages);
      if (!text) return decision;
      const tools = ctx.get("tools").getAll(agent).map((t) => t.name);
      const plan = routing.plan(text, { platform: process.platform, tools, harmonyCLI: config.harmonyCLI === true });
      const hint = routing.hint(plan);
      if (typeof hint !== "string" || !hint || !active || signal?.aborted) return decision;
      const context = Object.freeze({
        id: randomUUID(),
        role: "user",
        source,
        content: Object.freeze([Object.freeze({ type: "text", text: hint })]),
      });
      return { ...decision, messages: [...decision.messages, context] };
    } catch {
      // A stale registry or failed hint must not interrupt the user's request.
      return decision;
    }
  });
  ctx.logger?.info?.("PaymentGo tool-routing v1 mounted");
}

// Trusted native code calls this explicitly with its own gate. Do not grant,
// reopen, retry or substitute another tab if the original gate rejects a read.
export async function routeVisibleRead(plan, gate) {
  if (plan?.status !== "ready" || plan.steps?.length !== 1 || !routing.isVisibleReadPlan(plan))
    throw new Error("invalid-visible-read-plan");
  const [step] = plan.steps;
  if (step.id !== "visible-tab" || step.blocked !== false || !readActions.has(step.tool))
    throw new Error("invalid-visible-read-plan");
  return gate.read(step.tool);
}
