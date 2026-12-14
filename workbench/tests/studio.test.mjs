import { test } from "node:test";
import assert from "node:assert/strict";
import { newDb, newState, profileFor } from "../logic/storage.mjs";
import { memberById } from "../logic/domain.mjs";
import { ensureSpace, ensureSession, selectSession } from "../logic/workspaces.mjs";
import { studio, progressView, studioAction } from "../ui/studio.mjs";
import { compile, createMessage, receive, changes, eventFor } from "../logic/protocol.mjs";

function fixture() {
  const db = newDb(),
    s = newState(),
    m = memberById("qa"),
    p = profileFor(db, m),
    req = db.reqs.find((r) => r.proto);
  const space = ensureSpace(p, req, m);
  let previous, snapshot;
  function show(view = progressView) {
    const tree = view(db, s, p);
    const layout = compile(tree);
    const messages = previous ? changes("studio", previous, layout) : [createMessage("studio", layout)];
    if (messages.length) snapshot = receive(snapshot, messages);
    previous = layout;
    return {
      text: JSON.stringify(layout.dataModel),
      primary: [...snapshot.reachable]
        .map((id) => snapshot.components.get(id))
        .filter((c) => c.cls === "sf-link")
        .map((c) => eventFor(snapshot, c.id).action.context),
      find: (name, partial = {}) => {
        const c = [...snapshot.reachable]
          .map((id) => snapshot.components.get(id))
          .find(
            (c) =>
              c.action?.event.name === name &&
              Object.entries(partial).every(([k, v]) => c.action.event.context[k] === v),
          );
        assert.ok(c, "missing " + name);
        return eventFor(snapshot, c.id).action.context;
      },
    };
  }
  const filter = (query) => studioAction(s, "studio.field", { field: "studio.threads", value: query });
  return { db, s, m, p, req, space, show, filter };
}
test("studio offers two creation routes, searchable workspaces and independent sample conversation targets", () => {
  const { show, s, req } = fixture();
  const screen = show(studio);
  for (const kind of ["prd", "prototype"]) screen.find("request.new", { kind });
  screen.find("scene.library");
  assert.equal(screen.primary.length, 6);
  assert.ok(screen.primary.every((c) => c.kind === "prototype"));
  studioAction(s, "studio.field", { field: "studio.projects", value: req.id });
  assert.deepEqual(show(studio).primary, [{ id: req.id, kind: "prototype" }]);
  const progress = show();
  assert.equal(progress.primary.length, 6);
  assert.ok(
    progress.primary.every((c) => c.demo === true && c.kind === "session" && c.key === "main" && !c.sessionId),
  );
  assert.match(progress.text, /暂无本次证据/);
});
test("active, server and archived conversations jump directly to separate session IDs without exposing another member", () => {
  const { m, db, p, space, req, show, s, filter } = fixture();
  const previous = ensureSession(space, req);
  previous.draft = "先别发送的草稿";
  const current = selectSession(space, req, "main");
  current.messages.push({ role: "user", text: "当前问题" });
  const server = ensureSession(space, req, "server");
  server.messages.push({ role: "assistant", text: "服务器回执" });
  studioAction(s, "studio.scope", show().find("studio.scope", { value: "own" }));
  const items = show();
  assert.equal(items.primary.length, 3);
  for (const t of [previous, current, server])
    assert.ok(
      items.primary.some(
        (c) => c.sessionId === t.id && c.id === req.id && c.key === t.runtime && c.kind === "session",
      ),
    );
  assert.match(items.text, /本机历史/);
  filter("先别发送");
  assert.equal(show().primary[0].sessionId, previous.id);
  assert.equal(show().primary.length, 1);
  const lead = profileFor(db, memberById("lead"));
  lead.spaces[space.id] = space;
  assert.doesNotMatch(JSON.stringify(progressView(db, s, lead)), /先别发送的草稿/);
  const q = structuredClone(previous);
  q.actor = "lead";
  space.archive[previous.id] = q;
  assert.equal(show().primary.length, 0);
  assert.equal(p.id, m.id);
});
test("delivery stage cannot promote a draft or previous response into new evidence", () => {
  const { space, req, show, filter } = fixture();
  const t = ensureSession(space, req);
  t.draft = "请检查";
  req.stage = "release";
  req.evidenceDone = 5;
  filter(req.id);
  assert.match(show().text, /会话步骤 0\/4/);
  t.draft = "";
  t.messages.push(
    { role: "user", text: "上一轮" },
    { role: "assistant", text: "上一轮回复", requestId: "1" },
    { role: "user", text: "新一轮" },
  );
  t.events.push(...["确定工作区", "案例匹配", "更新会话"].map((name) => ({ name, requestId: "1" })), {
    name: "确定工作区",
    requestId: "2",
  });
  t.pending = { id: "2" };
  const item = show();
  assert.match(item.text, /会话步骤 2\/4/);
  assert.match(item.text, /等待本轮会话回执/);
  assert.match(item.text, /暂无本次证据/);
  t.pending = null;
  t.failed = "本轮回执缺失";
  assert.match(show().text, /回执待核/);
});
test("the latest visible reply blocks shape the preview but do not create any evidence or nested actions", () => {
  const { space, req, show, filter, s } = fixture();
  const t = ensureSession(space, req);
  filter(req.id);
  const reply = {
    role: "assistant",
    text: "摘要",
    blocks: [
      { type: "heading", title: "自动化回归" },
      {
        type: "metrics",
        items: [
          { label: "通过", value: 0 },
          { label: "失败", value: 9 },
        ],
      },
      { type: "table", rows: [["a"], ["b"]] },
      { type: "chart", points: [1, 2, 3, 4] },
      { type: "checklist", items: ["a", "b", "c"] },
      { type: "button", action: { name: "fake.submit" } },
    ],
  };
  t.messages.push({ role: "user", text: "检查回归" }, reply);
  const item = show();
  assert.match(item.text, /自动化回归/);
  assert.match(item.text, /明细 2 行/);
  assert.match(item.text, /核对清单 3 项/);
  assert.match(item.text, /暂无本次证据/);
  assert.equal(item.primary[0].sessionId, t.id);
  assert.throws(() => item.find("fake.submit"));
  t.messages.push({ role: "assistant", blocks: [{ type: "heading", title: "已复测" }] });
  const update = show();
  assert.match(update.text, /已复测/);
  assert.doesNotMatch(update.text, /自动化回归/);
  studioAction(s, "studio.fold", update.find("studio.fold"));
  assert.doesNotMatch(show().text, /已复测/);
});
test("only current linked Issue output is counted, stale runs must be investigated", () => {
  const { space, req, show, filter, db } = fixture();
  const t = ensureSession(space, req);
  const run = {
    id: "R9",
    actor: t.actor,
    sessionId: t.id,
    workspaceId: t.workspaceId,
    revision: 1,
    version: req.version,
    stage: "read",
    running: true,
    method: { tools: ["logs", "events"] },
    outputs: [{ reqId: req.id, tool: "logs", version: req.version, revision: 1 }],
    log: [{ text: "正在检查事件" }],
  };
  const i = { id: "TASK-1", reqId: req.id, run, title: "核验记录", status: "doing" };
  db.issues.push(i);
  filter(i.id);
  const active = show();
  assert.match(active.text, /日志检索/);
  assert.match(active.text, /执行中/);
  assert.equal(active.find("issue.open").id, i.id);
  run.running = false;
  i.status = "todo";
  i.hint = "等待人工确认";
  assert.match(show().text, /等待人工确认/);
  req.revision = 2;
  const stale = show();
  assert.match(stale.text, /口径变更/);
  assert.doesNotMatch(stale.text, /日志检索/);
  run.actor = "lead";
  assert.equal(show().primary.length, 0);
});
test("pagination keeps every archived session accessible and folding does not destroy history", () => {
  const { space, req, show, filter, s } = fixture();
  const active = [];
  for (let k = 0; k < 19; k++) active.push(selectSession(space, req, "server").id);
  filter(req.id);
  const visited = [];
  for (let page = 0; page < 4; page++) {
    const view = show();
    visited.push(...view.primary.map((c) => c.sessionId));
    if (page < 3) studioAction(s, "studio.page", view.find("studio.page", { page: page + 1 }));
  }
  assert.deepEqual(visited.sort(), active.sort());
  assert.equal(Object.keys(space.archive).length, 18);
});

test("studio projections follow selected phone data and stage tools on new requirements", () => {
  const { db, show, req, space, s } = fixture();
  studioAction(s, "studio.field", { field: "studio.projects", value: req.id });
  space.proto = {
    scene: "service",
    variant: "服务列表",
    activeVersion: 2,
    editions: [{ variant: "服务列表" }, { variant: "服务列表" }],
    content: "门票、交通、账户",
    caption: "我的直达入口",
    cta: "点击进入",
  };
  const a = show(studio);
  assert.match(a.text, /本机 v2/);
  assert.match(a.text, /我的直达入口/);
  assert.match(a.text, /门票/);
  req.stage = "build";
  show(studio).find("tab.open", { id: req.id, kind: "artifacts", section: "story" });
  for (const r of db.reqs) {
    studioAction(s, "studio.field", { field: "studio.projects", value: r.id });
    assert.ok(show(studio).primary.some((c) => c.id === r.id && c.kind === "prototype"));
  }
});
