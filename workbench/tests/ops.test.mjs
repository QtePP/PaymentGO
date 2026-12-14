import test from "node:test";
import assert from "node:assert/strict";
import { compile, receive, createMessage, eventFor, changes } from "../logic/protocol.mjs";
import { demoRequests } from "../logic/domain.mjs";
import { initOps, opsView, opsAction } from "../ui/ops.mjs";

const reqs = demoRequests();
function view(state, requests = reqs, botRuns = []) {
  const nodes = [];
  function visit(node) {
    nodes.push(node);
    node.children?.forEach(visit);
  }
  visit(opsView(state, requests, botRuns));
  const controls = nodes.filter((n) => n.action?.event);
  const events = controls.map((n) => n.action.event);
  const cmd = (name, id) => events.find((e) => e.name === "ops." + name && e.context.id === id);
  const click = (name, id) => {
    const event = cmd(name, id);
    assert.ok(event, "missing action " + name + " for " + id);
    return opsAction(state, event.name, event.context);
  };
  return {
    nodes,
    events,
    controls,
    cmd,
    click,
    text: nodes
      .map((n) => n.text)
      .filter(Boolean)
      .join(" "),
  };
}
test("Bot 运行跟随需求和工作区，每个标签跳回原任务所属的会话", () => {
  const state = initOps();
  const workspaces = new Set();
  for (const scope of ["local", "server"]) {
    view(state).click("scope", scope);
    const tasks = view(state).controls.filter((c) => c.cls === "ops-run-title");
    assert.equal(tasks.length, scope === "local" ? 5 : 6);
    for (const task of tasks) {
      view(state).click("details", task.action.event.context.id);
      const { events, text } = view(state);
      const links = events.filter((e) => e.name === "tab.open");
      const id = links[0].context.id;
      const key = scope === "local" ? "main" : "server";
      const workspace = reqs.find((r) => r.id === id);
      assert.ok(text.includes(workspace.title));
      assert.ok(text.includes(workspace.workspaceId));
      assert.deepEqual(
        links.map((e) => e.context),
        [
          { id, key, kind: "session" },
          { id, key, kind: "trace" },
        ],
      );
      assert.ok(events.some((e) => e.name === "workspace.open" && e.context.id === id));
      workspaces.add(workspace.workspaceId);
    }
  }
  assert.equal(workspaces.size, state.runs.length);
  assert.equal(
    view(state, []).events.some((e) => e.name === "tab.open"),
    false,
  );
  assert.match(view(state, [reqs[0]]).text, /暂无对应任务/);
});
test("暂停阻止回执，继续后迟到的回执和重复动作不能推进已变更的任务", () => {
  const state = initOps();
  view(state).click("details", "l1");
  const old = view(state).cmd("next", "l1");
  view(state).click("pause", "l1");
  const run = state.runs[0];
  assert.equal(run.status, "paused");
  assert.equal(view(state).cmd("next", "l1"), undefined);
  opsAction(state, old.name, old.context);
  assert.equal(run.done, 2);
  view(state).click("resume", "l1");
  opsAction(state, old.name, old.context);
  assert.equal(run.done, 2);
  const current = view(state).cmd("next", "l1");
  view(state).click("scope", "server");
  opsAction(state, current.name, current.context);
  assert.equal(run.done, 2);
  view(state).click("scope", "local");
  view(state).click("details", "l1");
  view(state).click("next", "l1");
  opsAction(state, current.name, current.context);
  assert.equal(run.done, 3);
  view(state).click("next", "l1");
  assert.equal(run.status, "done");
  assert.equal(view(state).cmd("next", "l1"), undefined);
  assert.match(view(state).text, /暂停，保留当前进度.*继续本次任务.*保存三份预览/);
});
test("重试从失败步骤开始并保留上次失败，服务器排队任务可手动模拟接单", () => {
  const state = initOps();
  const failed = state.runs.find((t) => t.id === "l2");
  view(state).click("retry", "l2");
  assert.equal(failed.status, "running");
  assert.equal(failed.attempt, 2);
  assert.equal(failed.done, 1);
  assert.match(view(state).text, /截图回执超时.*第 2 次尝试/);
  view(state).click("scope", "server");
  view(state).click("claim", "s6");
  assert.match(view(state).text, /服务器已接单/);
  view(state).click("next", "s6");
  assert.equal(state.runs.find((t) => t.id === "s6").done, 1);
});
test("各周期请求量、失败率及 Token 来自六行数据，切换模型不会改写已有任务", () => {
  const state = initOps();
  const runs = structuredClone(state.runs);
  view(state).click("tab", "models");
  for (const id of ["24h", "7d", "30d"]) {
    view(state).click("range", id);
    const { nodes, text } = view(state);
    const metrics = (cls) =>
      nodes.filter((n) => n.cls === "ops-metric ops-" + cls).map((n) => n.children.at(-1).text);
    const calls = metrics("calls").map((v) => Number(v.replaceAll(",", "")));
    assert.equal(calls.length, 6);
    const total = calls.reduce((a, b) => a + b, 0);
    assert.ok(text.includes(total.toLocaleString("en-US")));
    const failures = Number(text.match(/([\d,]+) 次失败/)[1].replaceAll(",", ""));
    assert.ok(text.includes(Number(((1 - failures / total) * 100).toFixed(2)) + "%"));
    const k = metrics("usage")
      .map((s) => parseFloat(s) * (s.endsWith("M") ? 1000 : 1))
      .reduce((a, b) => a + b);
    assert.ok(text.includes(Number((k / 1000).toFixed(2)) + "M"));
    assert.equal(metrics("p95").length, 6);
  }
  view(state).click("default", "kimi-k2");
  assert.equal(state.defaultModel, "DeepSeek V3.2");
  view(state).click("default", "qwen3-coder");
  assert.equal(state.defaultModel, "Qwen3 Coder");
  assert.equal(view(state).cmd("default", "qwen3-coder"), undefined);
  assert.deepEqual(state.runs, runs);
  view(state).click("tab", "bots");
  view(state).click("scope", "server");
  view(state).click("claim", "s6");
  assert.equal(state.runs.find((r) => r.id === "s6").model, "Qwen3 Coder");
  assert.equal(state.runs.find((r) => r.id === "s1").model, "DeepSeek V3.2");
});
test("DSL 增量消息同步任务和模型选择，维护中的模型按钮拒绝派发", () => {
  const state = initOps();
  let layout = compile(opsView(state, reqs));
  let snapshot = receive(null, [createMessage("ops-test", layout)]);
  function step(name, id) {
    const source = layout.components.find(
      (n) => n.action?.event.name === "ops." + name && n.action.event.context.id === id,
    );
    const event = eventFor(snapshot, source.id).action;
    opsAction(state, event.name, event.context);
    const next = compile(opsView(state, reqs));
    snapshot = receive(snapshot, changes("ops-test", layout, next));
    layout = next;
    assert.equal(snapshot.reachable.size, layout.components.length);
  }
  step("details", "l1");
  step("pause", "l1");
  step("resume", "l1");
  step("next", "l1");
  step("scope", "server");
  step("claim", "s6");
  step("tab", "models");
  step("range", "7d");
  step("default", "deepseek-r1");
  assert.throws(() => step("default", "kimi-k2"));
  assert.equal(state.defaultModel, "DeepSeek R1");
});
test("Bot 平台试跑只出现在对应范围内，原始记录归 Bot 平台管理", () => {
  const state = initOps();
  const task = {
    id: "trial-01",
    title: "模拟试跑",
    bot: "审阅 Bot",
    req: "PG-248",
    scope: "server",
    status: "done",
    meta: "演练结束",
  };
  const runs = [task, { ...task, id: "trial-02", req: "not-bound" }];
  const local = view(state, reqs, runs);
  assert.ok(local.events.some((e) => e.name === "nav" && e.context.page === "bots"));
  assert.ok(!local.text.includes("模拟试跑"));
  local.click("scope", "server");
  const server = view(state, reqs, runs);
  assert.ok(server.text.includes("模拟试跑"));
  assert.ok(server.events.some((e) => e.name === "bot.card" && e.context.id === task.id));
  assert.ok(!server.events.some((e) => e.context.id === "trial-02"));
  assert.ok(!view(state, [], runs).text.includes("模拟试跑"));
});
test("已记录的运行不会重绑到另一个工作区", () => {
  const state = initOps();
  const oldView = view(state);
  const task = state.runs[0];
  const otherWorkspace = { ...reqs.find((r) => r.id === task.reqId), workspaceId: "ws-unrelated" };
  assert.equal(view(state, [otherWorkspace]).cmd("pause", task.id), undefined);
  const pause = oldView.cmd("pause", task.id);
  opsAction(state, pause.name, { ...pause.context, workspaceId: otherWorkspace.workspaceId });
  assert.equal(task.status, "running");
});
