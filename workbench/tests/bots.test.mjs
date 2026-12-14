import assert from "node:assert/strict";
import test from "node:test";
import { demoRequests } from "../logic/domain.mjs";
import { compile, createMessage, eventFor, receive } from "../logic/protocol.mjs";
import { currentTrial, fieldsInOrder, filteredBots, stageFor } from "../logic/bots.mjs";
import { initBots, botsAction, botsView, botRuns, botCards, beginBot, botWeLinkView } from "../ui/bots.mjs";

function scene(makeView = botsView, member = "宋宁") {
  const reqs = demoRequests();
  let s = initBots();
  let next = 0;
  const bot = () => s.list.find((b) => b.id === s.active);
  const frame = () => receive(null, [createMessage("bot-" + ++next, compile(makeView(s, reqs, member)))]);
  const inspect = () => JSON.stringify(frame().dataModel);
  const act = (name, ctx = {}) => botsAction(s, "bot." + name, ctx, reqs, member);
  const click = (name, match = {}) => {
    const view = frame();
    const item = [...view.components.values()].find(
      (c) =>
        c.action?.event.name === "bot." + name &&
        !c.disabled &&
        Object.entries(match).every(([k, v]) => c.action.event.context[k] === v),
    );
    assert.ok(item, "Missing action: " + name + " " + JSON.stringify(match));
    const { context } = eventFor(view, item.id).action;
    return act(name, context);
  };
  function type(field, value) {
    const view = frame();
    const input = [...view.components.values()].find((c) => c.field === "bot." + field);
    assert.ok(input, "Missing field: " + field);
    act("field", eventFor(view, input.id, value).action.context);
  }
  function say(text, field = "input") {
    type(field, text);
    return click("send");
  }
  function ready() {
    click("new");
    for (const key of fieldsInOrder) {
      assert.equal(stageFor(bot().draft), key);
      click("answer");
    }
    assert.equal(stageFor(bot().draft), "ready");
  }
  const run = () => bot().runs[0];
  const cards = (to = member) => botCards(s, to);
  return {
    click,
    act,
    inspect,
    reqs,
    bot,
    type,
    say,
    ready,
    run,
    cards,
    handoff: (text, id) => beginBot(s, text, id, reqs, member),
    state: () => s,
    runs: () => botRuns(s),
    restore: () => {
      s = JSON.parse(JSON.stringify(s));
    },
  };
}

test("The 3 local and 2 server examples expose different actions by location and status", () => {
  const a = scene();
  assert.equal(a.state().list.length, 5);
  a.click("scope", { key: "server" });
  assert.equal(filteredBots(a.state()).length, 2);
  a.click("scope", { key: "local" });
  assert.equal(filteredBots(a.state()).length, 3);
  a.click("select", { id: "BOT-04" });
  assert.equal(a.bot().enabled, false);
  assert.match(a.act("run", { kind: "live" }), /停用/);
  a.click("toggle");
  a.click("run", { kind: "live" });
  assert.equal(a.run().status, "waiting");
  a.click("toggle");
  assert.equal(a.bot().enabled, false);
  assert.equal(a.runs()[0].scope, "local");
});

test("Six conversation turns, the user's scoped WeLink receipt and a successful rehearsal gate publishing", () => {
  const a = scene();
  a.ready();
  const c = a.bot().draft.config;
  assert.equal(c.req, "PG-248");
  assert.equal(c.workspaceId, "ws-pg-248");
  assert.equal(c.skill, "report");
  assert.equal(c.where, "server");
  assert.equal(c.to, "宋宁");
  assert.match(a.act("publish"), /先完成试运行/);
  a.click("try");
  assert.equal(a.run().status, "waiting");
  assert.equal(a.cards().length, 1);
  assert.equal(a.cards("沈越").length, 0);
  assert.match(a.act("publish"), /先完成试运行/);
  a.click("reply", { answer: "detail" });
  assert.equal(a.run().status, "waiting");
  assert.match(a.inspect(), /第 7 条用例/);
  a.type("reply", "几点运行？");
  a.click("reply", { answer: "text" });
  assert.match(a.run().exchanges.at(-1).response, /09:00/);
  a.restore();
  a.act("card", { id: a.cards()[0].id });
  assert.equal(a.bot().tab, "build");
  a.click("reply", { answer: "confirm" });
  assert.equal(a.run().respondedBy, "宋宁");
  assert.equal(a.run().receipt, "WL-1-3");
  assert.match(a.click("publish"), /v1/);
  assert.equal(a.bot().live.version, 1);
  assert.equal(a.bot().enabled, true);
  assert.equal(a.bot().draft, null);
  assert.equal(a.runs()[0].status, "done");
  assert.equal(a.runs()[0].workspaceId, c.workspaceId);
});

test("SuperAgent handoff keeps the workspace while accepting typed edits and multiple skills", () => {
  const a = scene();
  a.handoff("帮我新建一个 Bot，巡检领券事件，工作日 17:30 发给赵晴", "PG-242");
  assert.equal(a.bot().draft.config.req, "PG-242");
  assert.equal(stageFor(a.bot().draft), "skill");
  a.say("我要一项不存在的能力");
  assert.match(a.inspect(), /还没有这项技能/);
  a.say("埋点日志平台");
  a.say("服务器");
  assert.match(a.say("工作日 29:87"), /没识别/);
  a.say("工作日 17:30");
  assert.match(a.say("未知用户"), /不在演练成员/);
  a.say("发给赵晴");
  a.say("改名为 领券巡检");
  a.say("再加代码仓");
  a.click("edit", { key: "extra" });
  a.say("APITest");
  assert.deepEqual(a.bot().draft.config.extra, ["code", "report"]);
  a.click("unskill", { key: "report" });
  a.click("try");
  assert.equal(a.run().snapshot.name, "领券巡检");
  assert.deepEqual(a.run().snapshot.extra, ["code"]);
  assert.match(
    a
      .run()
      .trace.map((e) => e.what)
      .join(" "),
    /埋点日志平台.*代码仓/,
  );
  assert.equal(a.cards("赵晴").length, 1);
  assert.equal(a.cards().length, 0);
  assert.match(a.act("reply", { run: a.run().id, actor: "宋宁", answer: "confirm" }), /指定接收人/);
  a.click("as");
  assert.match(a.act("reply", { run: a.run().id, actor: "高远", answer: "confirm" }), /指定接收人/);
  a.click("reply", { answer: "confirm" });
  a.click("publish");
  assert.equal(a.bot().live.to, "赵晴");
  assert.equal(a.run().respondedBy, "赵晴");
  assert.equal(a.bot().live.when, "工作日 17:30");
});

test("Failures and returned cards require a fresh trial. Expired receipts do not reopen an old draft", () => {
  const a = scene();
  a.ready();
  a.click("fail");
  a.click("try");
  assert.equal(a.run().status, "missing");
  assert.equal(a.cards().length, 0);
  assert.match(a.act("publish"), /先完成试运行/);
  a.click("edit", { key: "skill" });
  a.click("answer");
  a.click("try");
  a.click("reply", { answer: "return" });
  assert.equal(a.run().status, "returned");
  const old = a.run().id;
  a.click("edit", { key: "skill" });
  a.say("云龙 APITest");
  a.click("try");
  const next = a.run().id;
  assert.notEqual(old, next);
  a.act("card", { id: old });
  assert.match(a.inspect(), /草稿试运行记录/);
  a.click("tab", { key: "build" });
  assert.equal(a.bot().selectedRun, next);
  a.click("edit", { key: "when" });
  a.say("每天 08:30");
  assert.equal(a.bot().runs.find((r) => r.id === next).status, "expired");
  assert.match(a.act("reply", { run: next, actor: "宋宁", answer: "confirm" }), /不再有效/);
  assert.equal(currentTrial(a.bot()), undefined);
  a.click("try");
  a.click("reply", { answer: "confirm" });
  a.click("publish");
  assert.equal(a.bot().live.when, "每天 08:30");
});

test("Editing a published Bot keeps its live version and invalidates the pending user's approval", () => {
  const a = scene();
  const old = structuredClone(a.bot().live);
  a.click("configure");
  a.say("改到每天 08:30");
  a.click("try");
  a.click("as");
  a.click("reply", { answer: "confirm" });
  const stale = a.run().id;
  a.click("edit", { key: "to" });
  a.say("发给我");
  assert.deepEqual(a.bot().live, old);
  assert.match(a.act("publish"), /先完成试运行/);
  a.click("try");
  a.click("reply", { answer: "confirm" });
  a.act("publish", { run: stale });
  assert.equal(a.bot().live.version, 1);
  a.click("publish");
  assert.equal(a.bot().live.version, 2);
  assert.equal(a.bot().live.to, "宋宁");
  a.click("copy");
  assert.equal(a.bot().enabled, false);
  assert.equal(a.bot().draft.config.to, "");
  assert.equal(a.bot().runs.length, 0);
});

test("Offline server jobs can still receive replies, while USB-dependent jobs must wait", () => {
  const a = scene();
  a.click("power");
  a.click("run", { kind: "live" });
  a.click("as");
  a.click("reply", { answer: "confirm" });
  assert.equal(a.run().status, "passed");
  a.click("select", { id: "BOT-02" });
  a.click("run", { kind: "live" });
  assert.equal(a.run().status, "skipped");
  a.click("configure");
  a.say("迁移到服务器");
  a.click("try");
  assert.equal(a.run().status, "device");
  assert.equal(a.cards("李沐").length, 0);
  a.click("power");
  assert.equal(a.run().status, "waiting");
  assert.equal(a.cards("李沐").length, 1);
  assert.match(
    a
      .run()
      .trace.map((t) => t.what)
      .join(" "),
    /本机恢复在线/,
  );
});

test("A local reply received during shutdown is only processed on recovery", () => {
  const a = scene();
  a.click("select", { id: "BOT-05" });
  a.click("run", { kind: "test" });
  a.click("power");
  a.click("reply", { answer: "confirm" });
  assert.equal(a.run().status, "queued");
  assert.equal(a.run().receipt, undefined);
  a.restore();
  a.click("power");
  assert.equal(a.run().status, "passed");
  assert.equal(a.run().respondedBy, "宋宁");
});

test("A changed workspace prevents dispatch, replying and publication", () => {
  const a = scene();
  a.ready();
  const req = a.reqs.find((r) => r.id === a.bot().draft.config.req);
  const old = req.workspaceId;
  req.workspaceId = "unrelated";
  assert.match(a.click("try"), /已变更/);
  assert.equal(a.runs().length, 0);
  req.workspaceId = old;
  a.click("try");
  req.workspaceId = "unrelated";
  assert.match(a.click("reply", { answer: "confirm" }), /不再有效/);
  req.workspaceId = old;
  a.click("reply", { answer: "confirm" });
  req.workspaceId = "unrelated";
  assert.match(a.click("publish"), /先完成试运行/);
  assert.equal(a.bot().live, null);
});

test("A scoped request can be searched without moving other Bot state or triggering an external action", () => {
  const a = scene();
  a.click("new");
  a.say("跟进需求");
  a.type("search", "PG-247");
  assert.match(a.inspect(), /券后价展示/);
  a.click("answer");
  a.click("answer");
  a.say("本机");
  a.say("按需触发");
  a.say("沈越");
  a.click("try");
  const first = a.run();
  assert.equal(first.snapshot.req, "PG-247");
  a.click("select", { id: "BOT-01" });
  assert.equal(a.bot().runs.length, 0);
  assert.equal(a.act("reply", { id: "BOT-06", run: first.id, answer: "confirm" }), undefined);
  assert.equal(first.status, "waiting");
  a.act("card", { id: first.id });
  assert.equal(a.bot().id, "BOT-06");
  assert.equal(a.bot().draft.config.req, "PG-247");
});

test("A live-chat change adds a capability to a draft and published scope stays fixed until new confirmation", () => {
  const a = scene();
  a.click("scope", { key: "server" });
  a.click("run", { kind: "live" });
  const old = a.run();
  a.click("tab", { key: "chat" });
  a.say("再加一项埋点巡检", "chat");
  assert.equal(a.bot().tab, "build");
  assert.deepEqual(a.bot().draft.config.extra, ["events"]);
  a.say("改到本机");
  assert.equal(a.bot().draft.config.where, "local");
  assert.equal(a.bot().live.where, "server");
  assert.equal(filteredBots(a.state()).length, 2);
  a.click("try");
  a.click("as");
  a.click("reply", { answer: "confirm" });
  a.click("publish");
  assert.equal(old.status, "expired");
  assert.equal(a.state().scope, "all");
  assert.equal(a.bot().live.where, "local");
  assert.equal(
    a.cards("沈越").some((r) => r.id === old.id),
    false,
  );
});

test("Cross-Bot rehearsal links only the same workspace and keeps cloud and device receipts separate", () => {
  const a = scene();
  a.click("pair");
  a.act("pairTry", { id: "BOT-01", peer: "BOT-03" });
  assert.equal(a.runs().length, 0);
  a.click("power");
  a.click("pairTry", { peer: "BOT-02" });
  const current = a.run(),
    peerId = current.peerId;
  assert.equal(current.status, "waiting");
  assert.equal(a.runs().length, 2);
  assert.equal(a.cards("沈越").length, 1);
  assert.equal(a.cards("李沐").length, 0);
  a.click("card", { id: peerId });
  assert.equal(a.run().status, "skipped");
  assert.equal(a.run().peerId, current.id);
  a.click("card", { id: current.id });
  assert.equal(a.run().status, "waiting");
});

test("WeLink runs the remote Bot through a trial, simulated recipient reply and publication with the PC off", () => {
  const w = scene(botWeLinkView);
  w.click("we.power");
  w.click("we.run");
  const first = w.run();
  assert.equal(first.status, "waiting");
  assert.equal(first.snapshot.where, "server");
  w.click("we.feedback", { text: "以后日报加上失败重试" });
  assert.match(w.inspect(), /最多重试几次/);
  w.type("we.input", "10 次");
  assert.match(w.click("we.send"), /1 到 3/);
  assert.equal(w.bot().live.version, 1);
  w.click("we.answer", { text: "最多重试 2 次" });
  assert.equal(w.bot().draft.config.retryLimit, 2);
  w.click("we.try");
  assert.match(w.inspect(), /初跑失败的 1 项/);
  assert.match(w.act("we.publish", { run: w.run().id }), /先完成试运行/);
  w.click("we.as");
  w.click("we.reply", { answer: "detail" });
  assert.equal(w.run().status, "waiting");
  w.click("we.reply", { answer: "confirm" });
  w.restore();
  assert.match(w.click("we.publish"), /v2/);
  assert.equal(w.bot().live.retryLimit, 2);
  assert.equal(w.bot().live.version, 2);
  w.click("we.run");
  assert.equal(w.run().version, 2);
  assert.equal(w.run().snapshot.retryLimit, 2);
  assert.equal(w.cards("沈越")[0].description.includes("重试后"), true);
  assert.equal(w.state().offline, true);
  assert.ok(w.runs().every((run) => run.scope === "server"));
});

test("Typing a change inside a WeLink card creates a draft instead of acknowledging or publishing it", () => {
  const w = scene(botWeLinkView, "沈越");
  w.click("we.power");
  w.click("we.run");
  w.type("we.reply", "以后日报加上失败重试");
  w.click("we.reply", { answer: "text" });
  assert.equal(w.run().status, "waiting");
  assert.equal(w.bot().live.retryLimit, undefined);
  assert.equal(w.bot().draft.edit, "retryLimit");
  w.type("we.input", "最多重试三次");
  w.act("weSend");
  assert.equal(w.bot().draft.config.retryLimit, 3);
  w.click("we.try");
  w.click("we.reply", { answer: "return" });
  assert.equal(w.run().status, "returned");
  assert.match(w.act("we.publish", { run: w.run().id }), /先完成试运行/);
  w.click("we.cancel");
  assert.equal(w.bot().live.version, 1);
  assert.equal(w.bot().draft, null);
});

test("The WeLink chooser filters to enabled remote Bots and preserves the platform selection", () => {
  const w = scene(botWeLinkView);
  const original = w.state().active;
  assert.match(w.act("field", { field: "bot.we.choice", value: "BOT-02" }), /服务器 Bot/);
  w.type("we.choice", "BOT-03");
  w.click("we.power");
  w.click("we.run");
  assert.equal(w.cards("赵晴").length, 1);
  assert.equal(w.runs()[0].req, "PG-242");
  w.type("we.chat", "以后改到工作日 09:45");
  w.act("weSend");
  assert.equal(w.state().list[2].draft.config.when, "工作日 09:45");
  assert.equal(w.state().active, original);
  w.type("we.choice", "BOT-01");
  assert.equal(w.act("we.run", { id: "BOT-03" }), "请选择当前服务器 Bot");
  assert.equal(w.runs().length, 1);
  w.state().list.forEach((b) => {
    if (b.live.where === "server") b.enabled = false;
  });
  assert.match(w.inspect(), /暂无已启用/);
});

test("First-turn retry requests prompt for a bounded retry policy, even after all normal fields are known", () => {
  const a = scene();
  a.handoff("每周五下午 4 点半发质量日报，失败用例重试", "PG-248");
  for (const key of ["skill", "where", "when", "to"]) {
    assert.equal(stageFor(a.bot().draft), key);
    a.click("answer");
  }
  assert.equal(a.bot().draft.config.when, "每周五 16:30");
  assert.equal(stageFor(a.bot().draft), "retryLimit");
  assert.match(a.act("try"), /补齐/);
  assert.match(a.say("重试 10 次"), /1 到 3/);
  a.say("重试两次");
  a.click("try");
  assert.equal(a.run().snapshot.retryLimit, 2);
});

test("A simulated delegate is scoped to the member who selected the preview", () => {
  const a = scene(botWeLinkView);
  a.click("we.run");
  a.click("we.as");
  const current = a.run();
  assert.match(
    botsAction(
      a.state(),
      "bot.we.reply",
      { id: "BOT-01", answer: "confirm", actor: "沈越", run: current.id },
      a.reqs,
      "顾川",
    ),
    /指定接收人/,
  );
  assert.equal(current.status, "waiting");
  a.click("we.reply", { answer: "confirm" });
  assert.equal(current.status, "passed");
});
