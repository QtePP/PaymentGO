import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { botId, sandbox } from "./fixture.mjs";

export const workspaceId = "ws-pg-248";
export const reportConfig = {
  name: "质量日报",
  goal: "复核回归结果，单列初跑失败的用例",
  req: "PG-248",
  workspaceId,
  skill: "report",
  when: "每天 09:00",
  where: "server",
  to: "qa",
};

/** Every request starts a fresh OS process. No PC helper, browser or messaging connection is kept alive. */
export async function reportFixture(withDsh = false) {
  const f = await sandbox();
  let serial = 0;
  const next = () => "report-" + ++serial;
  const options = withDsh ? ["--dsh"] : [];
  const command = (who, op, data) => f.call(who, { op, workspaceId, requestId: next(), ...data });
  const owner = (op, revision, extra = {}) => command("lead", op, { botId, revision, ...extra });
  const service = (op, data = {}) => f.call("service", { op, ...data }, op === "work" ? options : []);
  const inbox = (who) => f.call("welink." + who, { op: "inbox", workspaceId });
  const state = () => f.call("lead", { op: "snapshot", workspaceId });
  async function flushTrial() {
    const result = await service("work");
    assert.equal(result.processed.at(-1)?.phase, "completed");
    await service("flush");
    return (await inbox("qa")).at(-1);
  }
  const ask = (text = "以后日报加上失败重试", actor = "qa") => command("welink." + actor, "ask", { botId, text });
  const answer = (who, card, answer, extra = {}) =>
    command("welink." + who, "reply", { messageId: card.id, revision: card.revision, answer, ...extra });
  const trigger = (revision, who = "qa") => command("welink." + who, "trigger", { botId, revision });
  async function launch(config = reportConfig) {
    await owner("draft", 0, { config });
    await owner("trial", 1);
    const initial = await flushTrial();
    await answer("qa", initial, "confirm");
    await owner("publish", 1);
    await service("power", { online: false, requestId: "offline" });
    return initial;
  }
  async function question() {
    await ask();
    await service("flush");
    return (await inbox("qa")).at(-1);
  }
  return { ...f, owner, service, state, inbox, answer, trigger, ask, launch, question, flushTrial };
}

async function revise(withDsh) {
  const f = await reportFixture(withDsh);
  try {
    await f.launch();
    console.log("1. 质量日报 v1 已完成试跑、确认和发布。本机离线，服务器继续运行。");
    const prompt = await f.question();
    assert.deepEqual(prompt.choices, ["1", "2", "3"]);
    console.log("2. 员工助手收到「以后日报加上失败重试」。" + prompt.summary);
    const next = await f.answer("qa", prompt, "2");
    assert.equal(next.liveRevision, 1);
    assert.equal(next.retryLimit, 2);
    const trial = await f.flushTrial();
    assert.equal(trial.revision, 2);
    assert.equal(trial.runId, next.runId);
    assert.equal((await f.state()).bots[0].live.revision, 1);
    console.log("3. 选择最多重试 2 次，v2 试跑完成，v1 仍在线。", trial.id);
    await f.answer("qa", trial, "confirm");
    await f.service("flush");
    const toOwner = (await f.inbox("lead")).at(-1);
    assert.equal(toOwner.kind, "publication");
    assert.equal(toOwner.runId, trial.runId);
    assert.equal((await f.state()).bots[0].live.revision, 1);
    console.log("4. 收件人已确认 v2 的试跑卡。负责人收到独立发布卡，尚未替换 v1。", toOwner.id);
    const published = await f.answer("lead", toOwner, "publish");
    assert.equal(published.revision, 2);
    console.log("5. 负责人在员工助手中明确发布 v2。");
    const run = await f.trigger(2);
    const message = await f.flushTrial();
    const snapshot = await f.state();
    const last = snapshot.runs.at(-1);
    assert.equal(snapshot.pcOnline, false);
    assert.equal(last.kind, "welink");
    assert.equal(last.id, run.runId);
    assert.equal(last.revision, 2);
    assert.equal(last.report.retryLimit, 2);
    const { original, retries } = last.report;
    assert.equal(original.result, 1);
    assert.equal(retries.length, 1);
    assert.equal(retries[0].tcId, original.tcId);
    assert.equal(retries[0].result, 0);
    const payload = JSON.parse(await readFile(join(f.root, "outbox", message.id + ".json"), "utf8"));
    assert.equal(payload.runId, last.id);
    assert.equal(payload.revision, 2);
    assert.equal(message.delivery, "delivered");
    assert.equal(message.ack, "waiting");
    console.log("6. 从员工助手触发新版。", message.summary);
    console.log(
      "   " + original.tcId + " 初跑 " + original.taskId + " 失败，补跑 " + retries[0].taskId + " 达到预期。",
    );
    console.log("7. 模拟送达回执 " + message.id + " · " + message.deliveredAt + "，等待接收人确认，无真实投递。");
    const ack = await f.answer("qa", message, "confirm");
    assert.equal(ack.ack, "confirmed");
    if (withDsh) {
      assert.ok(snapshot.runs.every((r) => r.dsh.events.at(-1).type === "turn/end"));
      console.log("   DSH " + last.dsh.version + " · 3 个独立运行均收到完成事件，使用固定回复。");
    }
    console.log(
      JSON.stringify({
        simulation: true,
        pcOnline: snapshot.pcOnline,
        revision: last.revision,
        taskId: original.taskId,
        retryTaskId: retries[0].taskId,
        receipt: message.id,
        ack: ack.ack,
        externalMessages: 0,
      }),
    );
  } finally {
    await f.dispose();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await revise(process.argv.includes("--dsh"));
}
