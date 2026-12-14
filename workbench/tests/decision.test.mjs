import test from "node:test";
import assert from "node:assert/strict";
import { demoRequests, importable } from "../logic/domain.mjs";
import { changes, compile, createMessage, eventFor, receive } from "../logic/protocol.mjs";
import { decisionAction, decisionCards, decisionView, initDecision } from "../ui/decision.mjs";

const all = [...demoRequests(), ...importable];
function workflow(id = "PG-242") {
  const req = all.find((r) => r.id === id);
  const d = initDecision(req);
  const current = () => d.cards.find((c) => c.id === d.selected);
  const as = (name, context = {}, actor = "宋宁", scope = req) =>
    decisionAction(scope, d, actor, "decision." + name, { id: d.selected, ...context });
  const inbox = (name, scope = req) => decisionCards(scope, d, name);
  const submit = (choice, note = "") => {
    const to = current().to;
    as("receive", {}, to);
    as("choose", { choice }, to);
    if (note) as("field", { field: "decision.note." + d.selected, value: note }, to);
    return as("submit", { choice }, to);
  };
  return { req, d, current, as, inbox, submit };
}

test("每个工作区按当前需求提供起始界面，不把领券样例混进其他需求", () => {
  for (const req of all) {
    const d = initDecision(req);
    const initial = compile(decisionView(req, d, "宋宁"));
    const snapshot = receive(null, [createMessage(req.id, initial)]);
    assert.equal(JSON.stringify(snapshot.dataModel).includes("弱网领券的重复上报"), req.id === "PG-242");
    decisionAction(req, d, "宋宁", "decision.start");
    const updated = compile(decisionView(req, d, "宋宁"));
    const next = receive(snapshot, changes(req.id, initial, updated));
    assert.ok(next.reachable.size > 20);
    assert.ok(d.cards.length === 1);
    assert.deepEqual(d, JSON.parse(JSON.stringify(d)));
  }
});

test("接收与答复分开，非收件人不能代签，已确认的同张卡片不会再次推进", () => {
  const { as, d, inbox, current } = workflow();
  as("start");
  const id = d.selected;
  assert.equal(inbox("林芮").length, 1);
  assert.equal(inbox("沈越").length, 0);
  assert.match(as("card", { id }, "沈越"), /只发给/);
  assert.match(as("receive", { to: "林芮" }, "沈越"), /由 林芮 处理/);
  assert.match(as("choose", { choice: "strict" }, "林芮"), /先接收/);
  as("receive", {}, "林芮");
  assert.equal(inbox("林芮")[0].status, "待答复");
  as("choose", { choice: "strict" }, "林芮");
  assert.match(as("submit", { choice: "report" }, "林芮"), /先选择/);
  assert.equal(current().answer, "");
  as("submit", { choice: "strict" }, "林芮");
  assert.equal(d.stage, "se");
  assert.equal(inbox("林芮").length, 0);
  assert.equal(inbox("高远").length, 1);
  const accepted = structuredClone(d);
  assert.match(as("submit", { id, choice: "strict" }, "林芮"), /重复/);
  assert.deepEqual(d, accepted);
});

test("测试补证后重新请产品，报表口径转测试，并保留初始卡片的原始信息", () => {
  const { as, d, submit, current } = workflow();
  as("start");
  const original = current().summary;
  submit("proof");
  assert.equal(d.stage, "proof");
  assert.equal(current().to, "沈越");
  submit("proof");
  assert.equal(d.stage, "pm");
  assert.match(current().summary, /B-19/);
  assert.equal(d.cards[0].summary, original);
  submit("report");
  assert.equal(d.stage, "qa");
  assert.equal(d.cards.filter((c) => c.kind === "se").length, 0);
  submit("pass");
  assert.equal(d.stage, "closed");
});

test("端云回执顺序无关，超时重发只替换本侧，测试只收到一份复验卡", () => {
  for (const first of ["李沐", "顾川"]) {
    const { as, d, inbox, submit, current } = workflow();
    as("start");
    submit("strict");
    submit("both");
    assert.equal(inbox("李沐").length, 1);
    assert.equal(inbox("顾川").length, 1);
    as("card", { id: inbox(first)[0].id }, first);
    submit("submit");
    assert.equal(d.stage, "dev");
    assert.equal(inbox("沈越").length, 0);
    const missing = current();
    as("expire");
    assert.equal(inbox(missing.to).length, 0);
    assert.match(as("receive", {}, missing.to), /过期/);
    as("reissue");
    assert.notEqual(current().id, missing.id);
    assert.equal(current().to, missing.to);
    assert.match(as("submit", { id: missing.id, choice: "submit" }, missing.to), /失效/);
    submit("submit");
    assert.equal(inbox("沈越").length, 1);
    assert.match(current().summary, /APP-242-R1/);
    assert.match(current().summary, /SVC-242-R1/);
    submit("pass");
    assert.equal(d.stage, "closed");
  }
});

test("退回需要原因，旧轮次和原版本回执不能抵扣新一轮检查", () => {
  const { as, d, inbox, submit, current, req } = workflow();
  as("start");
  submit("strict");
  submit("client");
  submit("submit");
  const old = d.selected;
  assert.match(submit("return"), /退回原因/);
  assert.equal(d.stage, "qa");
  submit("return", "事件重复");
  assert.equal(d.round, 2);
  assert.match(current().summary, /事件重复/);
  assert.match(as("submit", { id: old, choice: "pass" }, "沈越"), /失效/);
  submit("cloud");
  submit("submit");
  assert.match(current().summary, /SVC-242-R2/);
  assert.doesNotMatch(current().summary, /APP-242-R1/);
  submit("pass");
  assert.equal(d.stage, "closed");
  assert.equal(inbox("沈越").length, 0);
  assert.equal(req.stage, "discover");
  assert.match(as("start"), /尚未结束/);
  as("start", { run: 1 });
  assert.equal(d.run, 2);
  assert.equal(d.round, 1);
});

test("未变更体验的通勤需求直接请测试，选择体验例外才进入产品分支", () => {
  const routine = workflow("PG-248");
  routine.as("start");
  assert.equal(routine.d.stage, "qa");
  assert.equal(routine.inbox("林芮").length, 0);
  const exception = workflow("PG-248");
  exception.as("start", { exception: true });
  assert.equal(exception.d.stage, "pm");
  exception.submit("change");
  assert.equal(exception.d.stage, "se");
});

test("过期、误绑和版本变化不接受原答复，新旧卡片和流水各自保留", () => {
  const { req, d, as, current, inbox } = workflow();
  as("start");
  current().deadline = Date.now() - 1;
  assert.deepEqual(inbox("林芮"), []);
  assert.match(as("receive", {}, "林芮"), /过期/);
  as("reissue");
  const previous = d.selected;
  const other = { ...req, workspaceId: "ws-other" };
  const version = { ...req, version: "v9.0" };
  assert.equal(inbox("林芮", other).length, 0);
  assert.equal(inbox("林芮", version).length, 0);
  assert.match(as("rebase", {}, "宋宁", other), /工作区/);
  assert.match(as("receive", {}, "林芮", version), /版本已变更/);
  as("rebase", {}, "宋宁", version);
  assert.equal(d.stage, "idle");
  as("start", { run: 1 }, "宋宁", version);
  assert.notEqual(d.selected, previous);
  assert.match(as("submit", { id: previous, choice: "strict" }, "林芮", version), /失效/);
  assert.equal(inbox("林芮", version).length, 1);
  assert.equal(d.cards.length, 3);
});

test("单人代入通过 DSL 操作，按人按卡生效，代入不扩展当前成员收件箱", () => {
  const { req, d, inbox } = workflow();
  let before, frame;
  function click(action, choice) {
    const after = compile(decisionView(req, d, "宋宁"));
    const batch = before ? changes("demo", before, after) : [createMessage("demo", after)];
    if (batch.length) frame = receive(frame, batch);
    before = after;
    const btn = after.components.find(
      (node) =>
        node.action?.event.name === "decision." + action &&
        (!choice || node.action.event.context.choice === choice),
    );
    assert.ok(btn, "缺少 " + action);
    const { action: a } = eventFor(frame, btn.id);
    return decisionAction(req, d, "宋宁", a.name, a.context);
  }
  click("start");
  for (const choice of ["strict", "both", "submit", "submit", "pass"]) {
    click("as");
    assert.equal(inbox("宋宁").length, 0);
    click("receive");
    click("choose", choice);
    click("submit");
    assert.equal(d.impersonation, null);
  }
  assert.equal(d.stage, "closed");
  click("history");
  assert.equal(d.historyOpen, true);
});

test("产品确认会将本轮例外与补充说明带给 SE，保留本人和模拟代入记录", () => {
  const { as, current } = workflow("PG-248");
  as("start", { exception: true });
  const pm = current();
  assert.match(pm.summary, /3 分钟/);
  as("as");
  as("receive");
  as("field", { field: "decision.note." + pm.id, value: "限实验室构建" });
  as("choose", { choice: "change" });
  as("submit", { choice: "change" });
  assert.equal(pm.to, "林芮");
  assert.equal(pm.completedBy, "宋宁");
  assert.equal(pm.receivedBy, "宋宁");
  assert.ok(pm.receivedAt <= pm.completedAt);
  assert.match(current().summary, /限实验室构建/);
  assert.match(current().summary, /3 分钟/);
  assert.match(as("field", { field: "decision.note." + pm.id, value: "旧卡" }, "高远"), /先接收/);
  assert.equal(current().note, "");
});
