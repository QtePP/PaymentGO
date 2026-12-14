import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { workspaceId, botId, draft, start, reply, sandbox } from "./fixture.mjs";

const demo = await sandbox();
const runtime = process.argv.includes("--dsh") ? ["--dsh"] : [];
const { call, as } = demo;
const service = (cmd, options) => call("service", cmd, options);
const owner = (cmd) => call("lead", cmd);
const qa = (cmd) => call("welink.qa", cmd);
const show = () => owner({ op: "snapshot", workspaceId });
try {
  await owner(draft());
  await owner(start("trial"));
  await service({ op: "work" }, runtime);
  const first = (await show()).runs[0];
  assert.equal(first.phase, "completed");
  assert.equal((await qa({ op: "inbox", workspaceId })).length, 0);
  console.log("1. 试跑已完成，员工助手还未收到卡片。");
  if (runtime.length) console.log("   DSH", first.dsh.version, first.dsh.events.map((e) => e.type).join(" → "));
  const { delivered } = await service({ op: "flush" });
  await qa(reply(delivered[0]));
  const published = await owner(start("publish"));
  assert.equal(published.enabled, true);
  console.log("2. 测试成员确认后，运营埋点巡检 v1 模拟上线。");
  await service({ op: "power", online: false, requestId: "pc-off" });
  await service({ op: "channel", online: false, requestId: "link-off" });
  const ticks = await as("service", [], ["--ticks", "5", "--batch", "morning", ...runtime]);
  assert.equal(ticks.at(-1).result.held.length, 1);
  console.log("3. 本机已离线。独立进程到 09:00 完成计划任务，渠道不可用，消息已暂存。");
  await service({ op: "channel", online: true, requestId: "link-on" });
  const recovered = await service({ op: "flush" });
  const messageId = recovered.delivered[0];
  const message = JSON.parse(await readFile(join(demo.root, "outbox", messageId + ".json"), "utf8"));
  assert.equal(message.to, "qa");
  console.log("4. 重启补发，模拟 WeLink 卡片", messageId, message.summary);
  await qa({ op: "ask", workspaceId, requestId: "question", botId, text: "最新结果是什么？" });
  await service({ op: "flush" });
  console.log("5. 员工助手收到 Bot 回复", (await qa({ op: "inbox", workspaceId })).at(-1).summary);
  await qa(reply(messageId));
  const { id } = await call("qa", {
    op: "case.propose",
    workspaceId,
    requestId: "propose",
    runId: message.runId,
    caseId: "C120",
    base: 0,
    title: "弱网领券重试",
    condition: "同一领取编号出现两次请求",
    tools: ["ledger", "events"],
  });
  await owner({ op: "case.approve", workspaceId, requestId: "approve", id });
  const method = await call("qa", { op: "case.pull", workspaceId, id });
  console.log("6. 负责人复核后，团队库提供", method.id, method.steps.join("，"));
  await service({ op: "power", online: true, requestId: "pc-on" });
  const result = await call("qa", {
    op: "case.apply",
    workspaceId,
    id,
    issueId: "PG-108",
    requestId: "apply",
  });
  assert.equal(result.status, "review");
  console.log("7. 本机恢复，PG-108 重新核对本次证据，等待人工复核。");
  const saved = await show();
  console.log(
    JSON.stringify({
      runs: saved.runs.length,
      events: saved.events.length,
      files: (await readdir(join(demo.root, "outbox"))).length,
      simulation: true,
      externalMessages: 0,
    }),
  );
} finally {
  await demo.dispose();
}
