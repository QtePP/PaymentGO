import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRequests, caseBook, importable } from "../logic/domain.mjs";
import { initTree, treeAction, treeView, treeProposal, attachCaseNode } from "../ui/tree.mjs";
import { childrenOf, nodeOf, pathToRoot } from "../logic/tree.mjs";
import { compile, createMessage, receive, eventFor, changes } from "../logic/protocol.mjs";

const init = (reqId = "PG-242") => {
  const req = demoRequests().find((item) => item.id === reqId);
  const tree = initTree(req, "sim-" + reqId);
  let previous, snapshot;
  function render() {
    const layout = compile(treeView(req, tree));
    const messages = previous ? changes("tree", previous, layout) : [createMessage("tree", layout)];
    if (messages.length) snapshot = receive(snapshot, messages);
    previous = layout;
    return snapshot;
  }
  const selected = () => nodeOf(tree, tree.selected);
  function action(name, where = {}, input) {
    const s = render();
    const c = [...s.reachable]
      .map((id) => s.components.get(id))
      .find(
        (c) =>
          c.action?.event.name === name &&
          Object.entries(where).every(([key, v]) => c.action.event.context[key] === v) &&
          (input === undefined || c.field?.endsWith("." + input.key)),
      );
    assert.ok(c, "找不到 " + name + " " + JSON.stringify(where) + " " + JSON.stringify(input));
    return eventFor(s, c.id, input?.value).action;
  }
  function click(name, where = {}) {
    const a = action(name, where);
    return treeAction(req, tree, a.name, a.context);
  }
  function fill(key, value) {
    const a = action("field", {}, { key, value });
    return treeAction(req, tree, "tree.field", a.context);
  }
  function add(question, type = "question") {
    click("tree.add");
    fill("type", type);
    fill("newTitle", question);
    return click("tree.save");
  }
  return { tree, req, render, action, click, fill, add, selected };
};

test("each session owns a distinct snapshot with only one case or draft reference on every node", () => {
  const { tree, req, render, selected } = init();
  const copy = initTree(req, "sim-independent");
  assert.notEqual(copy.key, tree.key);
  assert.deepEqual(
    tree.nodes.map((n) => n.reference.history),
    ["H-871", "H-542", "H-223", "H-736", "H-612", "", "H-406", ""],
  );
  assert.deepEqual(
    tree.nodes.map((n) => n.reference.kind),
    ["case", "case", "case", "case", "case", "draft", "case", "draft"],
  );
  assert.equal(new Set(tree.nodes.map((n) => n.reference.id)).size, 8);
  assert.notEqual(copy.nodes.at(-1).reference.id, selected().reference.id);
  assert.deepEqual(
    pathToRoot(tree, selected()).map((n) => n.id),
    ["A-08", "A-06", "A-05", "A-02", "A-01"],
  );
  assert.deepEqual(JSON.parse(JSON.stringify(tree)), tree);
  assert.ok(JSON.stringify(render().dataModel).includes("采集了几条？"));
});

test("a missing receipt cannot reach the parent or produce a reusable case, and every edge requires review", () => {
  const { tree, req, click, selected } = init();
  click("tree.missing");
  assert.equal(selected().stage, "missing");
  assert.equal(treeProposal(tree, "A-08"), null);
  const parent = nodeOf(tree, "A-06");
  const review = { treeId: tree.key, nodeId: parent.id, childId: "A-08", accept: true };
  click("tree.pick", { nodeId: parent.id });
  assert.match(treeAction(req, tree, "tree.review", review), /回执/);
  assert.equal(parent.receipt, null);
  click("tree.pick", { nodeId: "A-08" });
  click("tree.collect");
  assert.equal(treeProposal(tree, "A-08"), null);
  for (const id of ["A-06", "A-05", "A-02", "A-01"]) {
    assert.equal(tree.selected, id);
    assert.equal(treeProposal(tree, id), null);
    click("tree.review", { accept: true });
  }
  assert.equal(selected().stage, "submitted");
  assert.equal(treeProposal(tree, tree.selected), null);
  click("tree.confirm");
  const newCase = treeProposal(tree, "A-08");
  assert.equal(newCase.baseId, "");
  assert.ok(newCase.history.startsWith("H-"));
  assert.deepEqual(newCase.tools, ["日志检索", "打点序列比对"]);
  const revision = treeProposal(tree, "A-01");
  assert.equal(revision.baseId, "C120 v2");
  assert.notEqual(revision.history, "H-871");
  assert.equal(
    tree.nodes.every((n) => n.stage === "verified"),
    true,
  );
  assert.match(selected().receipt.summary, /2 条成功事件/);
  selected().proposed = true;
  assert.equal(treeProposal(tree, "A-01"), null);
});

test("a returned summary needs fresh evidence, stale callbacks cannot sign it off", () => {
  const { tree, req, action, click, fill, selected } = init();
  click("tree.collect");
  const stale = action("tree.review", { accept: true });
  click("tree.review", { accept: false });
  assert.equal(tree.selected, "A-08");
  assert.equal(selected().receipt, null);
  click("tree.result");
  assert.match(click("tree.save"), /请填写/);
  fill("result", "本轮现场登记 E-02，重复事件 2 条");
  click("tree.save");
  assert.match(treeAction(req, tree, stale.name, stale.context), /回执已变化/);
  assert.equal(treeProposal(tree, "A-08"), null);
  click("tree.review", { accept: true });
  assert.match(nodeOf(tree, "A-06").receipt.summary, /E-02/);
});

test("a method change or new branch re-opens its ancestors, preserving the original case and other receipts", () => {
  const { tree, selected, click, fill, add, render } = init();
  const original = structuredClone(caseBook);
  click("tree.collect");
  for (let i = 0; i < 4; i++) click("tree.review", { accept: true });
  click("tree.confirm");
  const neighbor = structuredClone(nodeOf(tree, "A-03"));
  click("tree.pick", { nodeId: "A-04" });
  click("tree.method");
  fill("method", "按交易号复查流水，异常时单独核对退款。");
  fill("tools", "日志检索、流水核对");
  fill("steps", "查业务号\n查发券流水");
  click("tree.save");
  assert.equal(selected().reference.id, "C42 v2");
  assert.equal(treeProposal(tree, "A-04"), null);
  for (const item of pathToRoot(tree, selected())) assert.equal(item.stage, "open");
  assert.deepEqual(nodeOf(tree, "A-03"), neighbor);
  assert.deepEqual(caseBook, original);
  assert.match(add("排查退款重试只入账一次", "plan"), /C146 v3/);
  assert.equal(selected().kind, "plan");
  assert.equal(selected().reference.id, "C146 v3");
  assert.match(add("全新问题如何采样？"), /草稿/);
  assert.equal(selected().reference.kind, "draft");
  assert.equal(nodeOf(tree, selected().parent).id, "A-09");
  assert.equal(childrenOf(tree, "A-04").length, 1);
  const session = tree.sessionId;
  assert.match(JSON.stringify(render().dataModel), /全新问题/);
  click("tree.fold", { nodeId: "A-09" });
  assert.equal(tree.selected, "A-09");
  const scene = render();
  assert.ok(
    ![...scene.reachable]
      .map((id) => scene.components.get(id))
      .some((c) => c.cls?.includes("et-pick") && c.action?.event.context.nodeId === "A-10"),
  );
  assert.equal(tree.sessionId, session);
});

test("new runs are idempotent and stale workspace or session actions do not mutate the other tree", () => {
  const { req, tree, action, click, selected } = init();
  const other = initTree(req, "sim-server");
  const stale = action("tree.missing");
  const clone = structuredClone(other);
  assert.match(treeAction(req, other, stale.name, stale.context), /会话/);
  assert.match(treeAction({ ...req, workspaceId: "ws-pg-248" }, tree, stale.name, stale.context), /工作区/);
  assert.match(treeAction({ ...req, version: "v3.0" }, tree, stale.name, stale.context), /版本/);
  assert.equal(selected().stage, "open");
  assert.deepEqual(other, clone);
  click("tree.method");
  const field = action("field", {}, { key: "steps", value: "错误工作区的输入" });
  treeAction(req, other, "tree.method", { nodeId: other.selected, treeId: other.key });
  const saved = structuredClone(other.editor);
  treeAction(req, other, "tree.field", field.context);
  assert.deepEqual(other.editor, saved);
  const first = attachCaseNode(tree, "新增任务", caseBook[0], ["日志检索"], "R-01");
  const duplicate = attachCaseNode(tree, "重复到达", null, [], "R-01");
  assert.equal(first, duplicate);
  assert.equal(tree.nodes.length, 9);
  assert.equal(first.reference.id, "C120 v2");
  assert.equal(other.nodes.length, 8);
  const missed = attachCaseNode(tree, "新分支", null, [], "R-02");
  assert.equal(missed.reference.kind, "draft");
  assert.notEqual(missed.reference.id, selected().reference.id);
});

test("non-coupon requirements show their own scope and link back to the owning runtime", () => {
  for (const req of [...demoRequests(), ...importable]) {
    if (req.id === "PG-242") continue;
    const tree = initTree(req, "sim-server-" + req.id);
    tree.runtime = "server";
    const scene = compile(treeView(req, tree));
    receive(null, [createMessage("tree", scene)]);
    assert.ok(JSON.stringify(scene.dataModel).includes(req.title));
    assert.ok(!JSON.stringify(scene.dataModel).includes("实际发了几张券？"));
    const open = scene.components.find((c) => c.action?.event.name === "tab.open");
    assert.deepEqual(open.action.event.context, { id: req.id, kind: "session", key: "server" });
    assert.strictEqual(tree.nodes[0].parent, null);
    assert.ok(tree.nodes.every((n) => n.reference.id));
  }
});

test("withdrawn references cannot be opened and a historical task never implies this run passed", () => {
  const { req, tree, click } = init();
  click("tree.pick", { nodeId: "A-01" });
  const snapshot = receive(null, [createMessage("tree", compile(treeView(req, tree, [])))]);
  const ref = [...snapshot.components.values()].find((c) => c.action?.event.name === "case.view");
  assert.equal(ref.disabled, true);
  assert.throws(() => eventFor(snapshot, ref.id));
  assert.equal(tree.nodes[0].reference.history, "H-871");
  assert.equal(treeProposal(tree, "A-01"), null);
});

test("method selection replaces a single frozen reference without editing shared teams", () => {
  const { tree, click, selected, fill, render } = init();
  const draftId = selected().reference.id;
  click("tree.method");
  fill("caseId", "C86 v1");
  click("tree.save");
  assert.deepEqual(selected().reference, { kind: "case", id: "C86 v1", history: "H-612" });
  assert.deepEqual(selected().plan.steps, caseBook.find((c) => c.id === "C86 v1").steps);
  click("tree.method");
  fill("caseId", "");
  fill("steps", "");
  assert.match(click("tree.save"), /请补全/);
  fill("steps", "记录本次事件与领取编号");
  click("tree.save");
  assert.equal(selected().reference.id, draftId);
  assert.equal(selected().reference.history, "");
  click("tree.log");
  assert.match(JSON.stringify(render().dataModel), /保存方法 C86 v1/);
  assert.equal(new Set(tree.nodes.map((n) => n.threadId)).size, 8);
});

test("large run sets keep each receipt reachable and stay within the component budget", () => {
  const { tree, action, click, render } = init();
  for (let i = 0; i < 165; i++) attachCaseNode(tree, "本轮核验 " + i, null, [], "R-" + i);
  click("tree.pick", { nodeId: "A-01" });
  assert.ok(render().reachable.size < 5000);
  assert.match(JSON.stringify(render().dataModel), /1–8 \/ 166/);
  click("tree.offset", { offset: 8 });
  assert.match(JSON.stringify(render().dataModel), /9–16 \/ 166/);
  click("tree.pick", { nodeId: "A-173" });
  const scene = render();
  assert.ok(scene.reachable.size < 5000);
  assert.match(JSON.stringify(scene.dataModel), /161–166 \/ 166/);
  assert.equal(action("tree.collect").context.nodeId, "A-173");
});
