import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { openTeam } from "./coordinator.mjs";
import { workspaceId, botId, draft, sample, start, reply, sandbox } from "./fixture.mjs";

const inbox = { op: "inbox", workspaceId };
const snapshot = { op: "snapshot", workspaceId };
const work = { op: "work" },
  flush = { op: "flush" };
const down = { op: "power", online: false, requestId: "pc-off" };
const up = { ...down, online: true, requestId: "pc-on" };
const five = { op: "advance", minutes: 5, requestId: "advance" };
const ticks = ["--ticks", "5", "--batch", "first"];
const results = (rows) =>
  rows.map((row) => {
    assert.equal(row.ok, true, JSON.stringify(row));
    return row.result;
  });
const codes = (rows) =>
  rows.map((row) => {
    assert.equal(row.ok, false, JSON.stringify(row));
    return row.code;
  });
async function fixture(t) {
  const f = await sandbox();
  t.after(f.dispose);
  const command = (...args) => f.call("service", ...args);
  const info = () => f.call("lead", snapshot);
  const queue = async (config = sample) => {
    const [, trial] = results(await f.as("lead", [draft(config), start("trial")]));
    return trial;
  };
  const send = async (config = sample, extras = []) => {
    await queue(config);
    const [, delivery] = results(await f.as("service", [work, flush], extras));
    assert.equal(delivery.delivered.length, 1);
    return delivery.delivered[0];
  };
  const publish = async (config, extras) => {
    const id = await send(config, extras);
    assert.equal((await f.call("welink.qa", reply(id))).ack, "confirmed");
    assert.equal((await f.call("lead", start("publish"))).enabled, true);
  };
  return { ...f, command, info, queue, send, publish };
}

test("试跑、员工助手送达、人工回复、上线逐步留痕", async (t) => {
  const f = await fixture(t);
  await f.queue();
  assert.deepEqual(
    (await f.info()).runs.map((r) => r.phase),
    ["queued"],
  );
  await assert.rejects(f.call("lead", start("publish")), /TRIAL_ACK_REQUIRED/);
  assert.equal((await f.command(work)).processed.length, 1);
  const { runs, messages } = await f.info();
  assert.equal(runs[0].phase, "completed");
  assert.equal(messages[0].delivery, "queued");
  assert.equal(messages[0].ack, "waiting");
  const id = messages[0].id;
  assert.deepEqual(await f.call("welink.qa", inbox), []);
  await assert.rejects(f.call("welink.qa", reply(id)), /NOT_DELIVERED/);
  assert.deepEqual((await f.command(flush)).delivered, [id]);
  assert.equal((await f.call("welink.qa", reply(id, "detail"))).ack, "waiting");
  await assert.rejects(f.call("lead", start("publish")), /TRIAL_ACK_REQUIRED/);
  await f.command(flush);
  assert.match((await f.call("welink.qa", inbox))[1].summary, /成功事件/);
  await f.call("welink.qa", reply(id));
  await f.call("lead", start("publish"));
  const state = await f.info();
  assert.equal(state.bots[0].enabled, true);
  assert.equal(state.messages[0].by, "qa");
  assert.ok(
    state.events.findIndex((e) => e.kind === "card.confirmed") <
      state.events.findIndex((e) => e.kind === "bot.published"),
  );
});
test("PC 退出后，独立进程按时执行，恢复渠道只补发一次并可问答", async (t) => {
  const f = await fixture(t);
  await f.publish();
  results(await f.as("service", [down, { op: "channel", online: false, requestId: "off" }]));
  const cycle = results(await f.as("service", [], ticks));
  assert.equal(cycle[4].at, "2026-12-15T09:00+08:00");
  assert.equal(cycle[4].processed.length, 1);
  assert.equal(cycle[4].held.length, 1);
  const retry = results(await f.as("service", [], ticks));
  assert.equal(retry.flatMap((tick) => tick.processed).length, 0);
  assert.equal((await f.command({ op: "status" })).at, cycle[4].at);
  await f.command({ op: "channel", online: true, requestId: "on" });
  const deliveries = await Promise.all([f.command(flush), f.command(flush)]);
  const sent = deliveries.flatMap((receipt) => receipt.delivered);
  assert.deepEqual(sent, cycle[4].held);
  const state = await f.info();
  assert.equal(state.runs.length, 2);
  assert.equal(state.pcOnline, false);
  assert.equal(state.runs[1].kind, "scheduled");
  const path = join(f.root, "outbox");
  assert.equal((await readdir(path)).length, 2);
  const payload = JSON.parse(await readFile(join(path, sent[0] + ".json"), "utf8"));
  assert.equal(payload.simulation, true);
  assert.equal(payload.to, "qa");
  const ask = { op: "ask", workspaceId, requestId: "when", botId, text: "几点执行" };
  await f.call("welink.qa", ask);
  await f.command(flush);
  assert.equal((await f.call("welink.qa", inbox)).at(-1).summary, "每天 09:00");
  assert.equal((await f.call("welink.qa", reply(sent[0]))).ack, "confirmed");
});
test("仅模拟受信通道的指定人员能确认未过期的当前版本", async (t) => {
  const f = await fixture(t);
  const id = await f.send();
  const event = reply(id);
  assert.deepEqual(codes(await f.as("qa", [event, { op: "advance", minutes: 1, requestId: "unsolicited" }])), [
    "WRONG_CHANNEL",
    "WRONG_CHANNEL",
  ]);
  await assert.rejects(f.call("welink.ops", event), /WRONG_RECIPIENT/);
  await assert.rejects(f.call("welink.pm", event), /OUT_OF_SCOPE/);
  assert.deepEqual(
    codes(
      await f.as("welink.qa", [
        { ...event, actor: "lead" },
        { ...event, workspaceId: "ws-pg-248" },
        { ...event, revision: 2 },
        { ...event, answer: "auto" },
        { ...event, messageId: "M-000" },
      ]),
    ),
    ["INVALID_INPUT", "NOT_IN_SCOPE", "STALE_VERSION", "INVALID_CHOICE", "NOT_IN_SCOPE"],
  );
  await f.command({ ...five, minutes: 15 });
  await assert.rejects(f.call("welink.qa", event), /EXPIRED/);
  const card = (await f.call("welink.qa", inbox))[0];
  assert.equal(card.ack, "expired");
  await assert.rejects(f.call("lead", start("publish")), /TRIAL_ACK_REQUIRED/);
});
test("并发重投去重、成员读写隔离、被退回的版本无法发布", async (t) => {
  const f = await fixture(t);
  const config = draft();
  results(await f.as("lead", [config, { ...Object.fromEntries(Object.entries(config).reverse()) }]));
  await assert.rejects(f.call("lead", { ...config, config: { ...sample, name: "新标题" } }), /REQUEST_CONFLICT/);
  const run = start("trial");
  const copies = await Promise.all([f.call("lead", run), f.call("lead", run)]);
  assert.deepEqual(copies[0], copies[1]);
  const workers = await Promise.all([f.command(work), f.command(work)]);
  assert.equal(workers.flatMap((reply) => reply.processed).length, 1);
  const id = (await f.command(flush)).delivered[0];
  const event = reply(id, "return");
  const double = (await Promise.all([f.as("welink.qa", [event]), f.as("welink.qa", [event])])).flat();
  assert.equal(double.filter((r) => r.ok).length, 1);
  assert.equal(double.find((r) => !r.ok).code, "DUPLICATE_CALLBACK");
  await assert.rejects(f.call("welink.qa", reply(id)), /ALREADY_ANSWERED/);
  await assert.rejects(f.call("lead", start("publish")), /TRIAL_ACK_REQUIRED/);
  assert.equal((await f.call("qa", snapshot)).runs.length, 0);
  assert.equal((await f.call("welink.ops", inbox)).length, 0);
  await assert.rejects(f.call("qa", run), /NOT_IN_SCOPE/);
  await assert.rejects(f.call("lead", { ...config, requestId: "bad", workspaceId: "ws-pg-248" }), /BAD_BINDING/);
  assert.equal((await f.info()).runs.length, 1);
});
test("草稿替换使试跑卡片失效，已上线的旧版继续按原配置运行", async (t) => {
  const f = await fixture(t);
  await f.publish();
  results(await f.as("lead", [draft({ ...sample, when: "每天 12:00" }, 1), start("trial", 2)]));
  await f.command(work);
  const id = (await f.command(flush)).delivered[0];
  await f.call("lead", draft({ ...sample, when: "每天 14:00" }, 2));
  await assert.rejects(f.call("welink.qa", reply(id, "confirm", 2)), /STALE_VERSION/);
  await assert.rejects(f.call("lead", start("publish", 3)), /TRIAL_ACK_REQUIRED/);
  results(await f.as("service", [], ticks));
  const state = await f.info();
  assert.equal(state.bots[0].draft.revision, 3);
  assert.equal(state.runs.at(-1).revision, 1);
  await f.call("lead", start("disable"));
  await assert.rejects(f.call("lead", start("run")), /NOT_ACTIVE/);
});
test("服务器缺本机 USB 时保留任务，恢复后才生成回执", async (t) => {
  const f = await fixture(t);
  await f.publish({ ...sample, skill: "device" });
  results(await f.as("service", [down, five, work, flush]));
  const pending = await f.info();
  assert.equal(pending.runs.at(-1).block.reason, "WAITING_USB");
  assert.equal(pending.messages.length, 1);
  await f.call("welink.qa", { op: "ask", workspaceId, botId, requestId: "check", text: "本次进展如何？" });
  await f.command(flush);
  assert.match((await f.call("welink.qa", inbox)).at(-1).summary, /等待本机 USB/);
  const [, , dispatch] = results(await f.as("service", [up, work, flush]));
  assert.equal(dispatch.delivered.length, 1);
  assert.equal((await f.info()).runs.at(-1).phase, "completed");
});
test("本机 Bot 的离线回复延后处理，离线期间错过的本机任务不补跑", async (t) => {
  const f = await fixture(t);
  const id = await f.send({ ...sample, where: "local" });
  await f.command(down);
  assert.equal((await f.call("welink.qa", reply(id))).ack, "held");
  await assert.rejects(f.call("lead", start("publish")), /TRIAL_ACK_REQUIRED/);
  await f.command(up);
  await f.call("lead", start("publish"));
  results(
    await f.as("service", [{ ...down, requestId: "second" }, five, { ...up, requestId: "third" }, work, flush]),
  );
  const state = await f.info();
  assert.equal(state.runs.at(-1).phase, "skipped");
  assert.equal(state.messages.length, 1);
});
test("团队复核只发布已用工具和方法，新 Issue 缺工具时停下，具备工具后重新核对", async (t) => {
  const f = await fixture(t);
  await f.publish();
  results(await f.as("service", [], ticks));
  const m = (await f.call("welink.qa", inbox)).at(-1);
  const proposal = {
    op: "case.propose",
    caseId: "C120",
    base: 0,
    requestId: "propose",
    runId: m.runId,
    workspaceId,
    title: "弱网领取",
    condition: "同一编号出现两次领取请求",
    tools: ["ledger", "events"],
  };
  await assert.rejects(f.call("qa", proposal), /NO_RECEIPT/);
  await f.call("welink.qa", reply(m.id));
  assert.deepEqual(
    codes(
      await f.as("qa", [
        { ...proposal, execute: "not-allowed" },
        { ...proposal, tools: ["unknown"] },
        { ...proposal, tools: ["api"] },
      ]),
    ),
    ["INVALID_INPUT", "UNVERIFIED_TOOLS", "UNVERIFIED_TOOLS"],
  );
  const { id } = await f.call("qa", proposal);
  const pull = { op: "case.pull", id, workspaceId };
  const search = { op: "case.search", query: "弱网", workspaceId };
  assert.deepEqual(await f.call("ops", search), []);
  const approve = { op: "case.approve", id, requestId: "approve", workspaceId };
  await assert.rejects(f.call("qa", approve), /INDEPENDENT_REVIEW_REQUIRED/);
  await assert.rejects(f.call("ops", pull), /REVIEW_REQUIRED/);
  await f.call("lead", approve);
  const method = await f.call("ops", pull);
  assert.deepEqual(Object.keys(method).sort(), ["condition", "history", "id", "steps", "title", "tools"]);
  assert.deepEqual(method.tools, proposal.tools);
  assert.match(method.history, /^H-/);
  assert.deepEqual(await f.call("ops", search), [method]);
  assert.deepEqual(await f.call("lead", { ...search, workspaceId: "ws-pg-248" }), []);
  await assert.rejects(f.call("lead", { ...pull, workspaceId: "ws-pg-248" }), /NOT_IN_SCOPE/);
  const apply = { op: "case.apply", workspaceId, id, issueId: "PG-108", requestId: "apply" };
  await assert.rejects(f.call("ops", { ...apply, issueId: "PG-114" }), /ISSUE_OUT_OF_SCOPE/);
  await f.command({ op: "tool", tool: "ledger", enabled: false, requestId: "missing" });
  assert.equal((await f.call("ops", apply)).reason, "MISSING_TOOLS");
  await f.command({ op: "tool", tool: "ledger", enabled: true, requestId: "enabled" });
  const reviewed = await f.call("ops", { ...apply, requestId: "fresh" });
  assert.equal(reviewed.status, "review");
  assert.equal(reviewed.observations.length, 2);
  assert.ok(reviewed.observations.every((o) => o.ref !== m.runId));
  await assert.rejects(f.call("qa", { ...proposal, requestId: "old" }), /STALE_VERSION/);
  const update = await f.call("qa", { ...proposal, requestId: "new", base: 1 });
  assert.equal(update.id, "C120 v2");
  assert.deepEqual(await f.call("ops", pull), method);
});
test("已落盘的同一模拟消息不会被覆写，内容不一致阻断补发", async (t) => {
  const f = await fixture(t);
  await f.queue();
  await f.command(work);
  const message = (await f.info()).messages[0];
  const file = join(f.root, "outbox", message.id + ".json");
  await writeFile(file, "pending");
  await assert.rejects(f.command(flush), /UNKNOWN_DELIVERY/);
  assert.equal(await readFile(file, "utf8"), "pending");
  assert.equal((await f.info()).messages[0].delivery, "queued");
});
test("DSH 丢失完成回执时停止重试，不生成成功消息或降级运行", async (t) => {
  const f = await fixture(t);
  await f.queue();
  const driver = {
    version: "test",
    run() {
      throw Error("interrupted");
    },
  };
  const process = openTeam(f.root, "service", driver);
  try {
    const result = await process.request(work);
    assert.equal(result.processed[0].phase, "unknown");
    assert.deepEqual((await process.request(work)).processed, []);
    assert.equal((await f.info()).messages.length, 0);
    await assert.rejects(f.command(work), /RUNTIME_MISMATCH/);
  } finally {
    process.close();
  }
});
test("输入格式与操作约束拒绝错误指令，后续仍可处理", async (t) => {
  const f = await fixture(t);
  assert.deepEqual(
    codes(
      await f.as("lead", [
        "{",
        null,
        " ".repeat(8193),
        draft({ ...sample, skill: "other" }),
        draft({ ...sample, to: "client" }),
        draft({ ...sample, workspaceId: "ws-pg-248" }),
        draft({ ...sample, when: "凌晨" }),
      ]),
    ),
    [
      "BAD_JSON",
      "UNKNOWN_OPERATION",
      "RECORD_TOO_LARGE",
      "MISSING_SKILL",
      "RECIPIENT_OUT_OF_SCOPE",
      "BAD_BINDING",
      "INVALID_INPUT",
    ],
  );
  assert.equal((await f.info()).bots.length, 0);
});
test(
  "独立 SDK 试跑和定时均收到真实 DSH 事件，服务器重启后保持工作区绑定",
  { skip: !process.env.PAYMENTGO_DSH_SDK },
  async (t) => {
    const f = await fixture(t);
    await f.publish(sample, ["--dsh"]);
    await f.command(down);
    results(await f.as("service", [], [...ticks, "--dsh"]));
    const state = await f.info();
    assert.equal(state.runs.length, 2);
    assert.equal(new Set(state.runs.map((r) => r.dsh.sessionId)).size, 2);
    for (const run of state.runs) {
      assert.equal(run.phase, "completed");
      assert.deepEqual(
        run.dsh.events.map((e) => e.type),
        ["agent/inbox/spliced", "turn/start", "assistant/message", "turn/end"],
      );
      assert.ok(run.dsh.sessionId.includes(workspaceId));
      assert.equal(run.config.workspaceId, workspaceId);
    }
    assert.equal(state.messages.length, 2);
  },
);
test("事件型 Bot 只消费订阅的异常信号，同一事件重放不创建新任务", async (t) => {
  const f = await fixture(t);
  await f.publish({ ...sample, when: "仅异常时" });
  assert.deepEqual((await f.command(five)).queued, []);
  const signal = { op: "signal", botId, workspaceId, revision: 1, requestId: "event01" };
  await assert.rejects(f.command({ ...signal, revision: 2 }), /NOT_SUBSCRIBED/);
  await assert.rejects(f.call("qa", signal), /WRONG_CHANNEL/);
  const trigger = await f.command(signal);
  assert.deepEqual(await f.command(signal), trigger);
  assert.equal((await f.command(work)).processed.length, 1);
  assert.equal((await f.info()).runs.at(-1).kind, "signal");
});

test("替换草稿后迟到的运行回执不触发消息", async (t) => {
  const f = await fixture(t);
  await f.queue();
  const arrived = Promise.withResolvers();
  const wait = Promise.withResolvers();
  const driver = {
    version: "test",
    run({ sessionId }) {
      arrived.resolve(sessionId);
      return wait.promise;
    },
  };
  const p = openTeam(f.root, "service", driver);
  try {
    const current = p.request(work);
    const sessionId = await arrived.promise;
    await f.call("lead", draft({ ...sample, skill: "code" }, 1));
    wait.resolve({ sessionId, workspaceId, text: "ok" });
    assert.equal((await current).processed[0].phase, "obsolete");
    assert.deepEqual((await f.command(flush)).delivered, []);
  } finally {
    p.close();
  }
});

test("相同 Bot 编号分别绑定两个工作区，两边均可独立操作", async (t) => {
  const f = await fixture(t);
  await f.publish();
  const other = "ws-pg-248";
  const config = { ...sample, req: "PG-248", workspaceId: other, to: "client", skill: "device" };
  results(
    await f.as("lead", [
      { ...draft(config), workspaceId: other },
      { ...start("trial"), workspaceId: other },
    ]),
  );
  results(await f.as("service", [work, flush]));
  const inbox2 = await f.call("welink.client", { op: "inbox", workspaceId: other });
  assert.equal(inbox2.length, 1);
  assert.equal((await f.call("welink.qa", inbox)).length, 1);
  await assert.rejects(f.call("welink.qa", reply(inbox2[0].id)), /NOT_IN_SCOPE/);
  assert.equal((await f.info()).bots[0].enabled, true);
  assert.equal((await f.call("lead", { ...snapshot, workspaceId: other })).bots[0].enabled, false);
});

test("另一工作区返回的运行回执不能给当前任务记成功", async (t) => {
  const f = await fixture(t);
  await f.queue();
  const driver = {
    version: "test",
    run: async ({ sessionId }) => ({ sessionId, workspaceId: "ws-pg-248", text: "ok" }),
  };
  const worker = openTeam(f.root, "service", driver);
  try {
    const result = await worker.request(work);
    assert.equal(result.processed[0].phase, "unknown");
    assert.deepEqual((await f.command(flush)).delivered, []);
  } finally {
    worker.close();
  }
});

test("通道已落盘、状态事务未完成时，重启复核原文件后收敛为一次投递", async (t) => {
  const f = await fixture(t);
  await f.publish();
  const commands = [start("run"), { ...start("run"), requestId: "second" }];
  results(await f.as("lead", commands));
  await f.command(work);
  const pending = (await f.info()).messages.filter((m) => m.delivery === "queued");
  const files = pending.map((m) => join(f.root, "outbox", m.id + ".json"));
  await writeFile(files[1], "interrupted");
  await assert.rejects(f.command(flush), /UNKNOWN_DELIVERY/);
  const preserved = await readFile(files[0], "utf8");
  assert.equal((await f.info()).messages.filter((m) => m.delivery === "queued").length, 2);
  const { rename } = await import("node:fs/promises");
  await rename(files[1], join(f.root, "conflicting-message.json"));
  const sent = await f.command(flush);
  assert.deepEqual(
    sent.delivered,
    pending.map((m) => m.id),
  );
  assert.equal(await readFile(files[0], "utf8"), preserved);
  assert.equal((await readdir(join(f.root, "outbox"))).length, 3);
});

test("WeLink 只允许指定员工修改已发布服务器日报的重试次数，指令不能改动其它权限", async (t) => {
  const { reportFixture, reportConfig } = await import("./revise-demo.mjs");
  const f = await reportFixture();
  t.after(f.dispose);
  await f.launch();
  await assert.rejects(f.ask("以后日报加上失败重试", "pm"), /WRONG_RECIPIENT/);
  await f.ask("以后日报加上失败重试并更改收件人");
  await f.ask("能给日报加上失败重试吗？");
  assert.equal((await f.state()).bots[0].draft, null);
  const prompt = await f.question();
  assert.equal(prompt.kind, "retry");
  assert.deepEqual(prompt.choices, ["1", "2", "3"]);
  await assert.rejects(f.ask(), /CHANGE_IN_PROGRESS/);
  await assert.rejects(f.answer("pm", prompt, "1"), /WRONG_RECIPIENT/);
  await assert.rejects(f.answer("qa", prompt, "2", { actor: "lead" }), /INVALID_INPUT/);
  for (const invalid of ["0", "10", "2 次并修改数据源", "publish", "confirm", true, []]) {
    await assert.rejects(f.answer("qa", prompt, invalid), /INVALID_CHOICE/);
  }
  const policy = await f.answer("qa", prompt, "3");
  assert.equal(policy.retryLimit, 3);
  await assert.rejects(f.answer("qa", prompt, "2"), /ALREADY_ANSWERED/);
  const bot = (await f.state()).bots[0];
  assert.deepEqual(bot.draft, { ...reportConfig, revision: 2, retryLimit: 3 });
  assert.deepEqual(bot.live, { ...reportConfig, revision: 1 });
  await assert.rejects(f.trigger(2), /NOT_ACTIVE/);
  await assert.rejects(f.trigger(1, "pm"), /WRONG_RECIPIENT/);
});

test("PC 离线时 v1 不停服，v2 必须重新试跑、指定收件人回复和负责人明确上线", async (t) => {
  const { reportFixture } = await import("./revise-demo.mjs");
  const f = await reportFixture();
  t.after(f.dispose);
  const old = await f.launch();
  const choice = await f.question();
  const newRun = await f.answer("qa", choice, "2");
  await assert.rejects(f.owner("publish", 2), /TRIAL_ACK_REQUIRED/);
  const trial = await f.flushTrial();
  assert.equal(trial.runId, newRun.runId);
  assert.equal(trial.revision, 2);
  assert.equal(trial.ack, "waiting");
  await assert.rejects(f.answer("qa", old, "confirm"), /ALREADY_ANSWERED/);
  await assert.rejects(f.answer("qa", trial, "confirm", { revision: 1 }), /STALE_VERSION/);
  await f.answer("qa", trial, "detail");
  await f.trigger(1);
  const live = await f.flushTrial();
  assert.equal(live.revision, 1);
  await f.answer("qa", live, "confirm");
  await assert.rejects(f.owner("publish", 2), /TRIAL_ACK_REQUIRED/);
  assert.equal((await f.inbox("lead")).length, 0);
  await f.answer("qa", trial, "confirm");
  await f.service("flush");
  const approval = (await f.inbox("lead")).at(-1);
  assert.equal(approval.kind, "publication");
  assert.equal(approval.runId, trial.runId);
  assert.equal((await f.state()).bots[0].live.revision, 1);
  await assert.rejects(f.answer("qa", approval, "publish"), /WRONG_RECIPIENT/);
  await assert.rejects(f.answer("lead", approval, "confirm"), /INVALID_CHOICE/);
  await assert.rejects(f.owner("publish", 2), /PUBLISH_CARD_REQUIRED/);
  const liveVersion = await f.answer("lead", approval, "publish");
  assert.equal(liveVersion.revision, 2);
  await assert.rejects(f.answer("lead", approval, "publish"), /ALREADY_ANSWERED/);
  await assert.rejects(f.trigger(1), /NOT_ACTIVE/);
  const newJob = await f.trigger(2);
  const message = await f.flushTrial();
  const state = await f.state();
  assert.equal(state.pcOnline, false);
  assert.equal(state.bots[0].draft, null);
  assert.equal(message.runId, newJob.runId);
  assert.equal(message.delivery, "delivered");
  assert.equal(message.ack, "waiting");
  const before = state.runs.find((r) => r.id === live.runId).report;
  assert.deepEqual(before.retries, []);
  const after = state.runs.at(-1).report;
  assert.equal(after.initialPassed, 11);
  assert.equal(after.retryLimit, 2);
  assert.equal(after.retries.length, 1);
  assert.equal(after.original.result, 1);
  assert.equal(after.retries[0].result, 0);
  assert.equal(after.original.tcId, after.retries[0].tcId);
  assert.notEqual(after.original.taskId, after.retries[0].taskId);
  assert.deepEqual(
    state.events.filter((e) => e.ref === newJob.runId && e.kind.startsWith("report.")).map((e) => e.kind),
    ["report.initial-failure", "report.retry-1"],
  );
  await f.answer("qa", message, "confirm");
  assert.equal((await f.state()).messages.at(-1).ack, "confirmed");
});

test("试跑退回、审批取消或过期都不能切换在线版本", async (t) => {
  const { reportFixture } = await import("./revise-demo.mjs");
  const f = await reportFixture();
  t.after(f.dispose);
  await f.launch();
  await f.answer("qa", await f.question(), "1");
  await f.answer("qa", await f.flushTrial(), "return");
  assert.equal((await f.state()).bots[0].draft, null);
  await f.answer("qa", await f.question(), "2");
  await f.answer("qa", await f.flushTrial(), "confirm");
  await f.service("flush");
  const first = (await f.inbox("lead")).at(-1);
  assert.equal((await f.answer("lead", first, "cancel")).liveRevision, 1);
  await f.answer("qa", await f.question(), "3");
  await f.answer("qa", await f.flushTrial(), "confirm");
  await f.service("flush");
  const second = (await f.inbox("lead")).at(-1);
  assert.notEqual(second.revision, first.revision);
  await assert.rejects(f.answer("lead", first, "publish"), /ALREADY_ANSWERED/);
  await f.service("advance", { minutes: 15, requestId: "pass-time" });
  await assert.rejects(f.answer("lead", second, "publish"), /EXPIRED/);
  assert.equal((await f.state()).bots[0].live.revision, 1);
});

test("本机 Bot 和非日报 Bot 都不提供服务器日报修订能力", async (t) => {
  const { reportFixture, reportConfig } = await import("./revise-demo.mjs");
  for (const config of [
    { ...reportConfig, where: "local" },
    { ...reportConfig, skill: "events" },
  ]) {
    const f = await reportFixture();
    t.after(f.dispose);
    await f.launch(config);
    await assert.rejects(f.ask(), /REMOTE_REPORT_ONLY/);
    assert.equal((await f.state()).bots[0].draft, null);
  }
});
