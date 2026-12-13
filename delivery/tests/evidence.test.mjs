import assert from "node:assert/strict";
import test from "node:test";
import { inspectCloud, evidenceSummary, assessCloud } from "../evidence.mjs";
import { replay, make, apply, next, status, scopeOK } from "../model.mjs";
import { fixture } from "../scenes.mjs";
import { pack } from "../export.mjs";
const get = (id) => replay(fixture(id));
const command = (s, k, v) => apply(s, make(s, k, "qa", v), Date.now());
const anyCase = (s) => s.apiTest.caseResults[0];
const first = (s) => s.apiPush.cases[0];
test("内容校验与执行各自需要证据，不能互相代替", () => {
  const content = get("pushed"),
    task = get("unbound");
  assert.equal(inspectCloud(content).contentOK, true);
  assert.equal(inspectCloud(content).passed, 0);
  assert.deepEqual(next(content), ["apiTest"]);
  assert.equal(anyCase(task).result, 0);
  assert.equal(inspectCloud(task).passed, 0);
  assert.equal(inspectCloud(task).pushed, 0);
  assert.deepEqual(next(task), ["apiPush"]);
  const repaired = command(task, "apiPush", "normal");
  assert.equal(repaired.apiTest, null);
  assert.equal(scopeOK(repaired, "java"), false);
  assert.equal(scopeOK(command(repaired, "apiTest", "normal"), "java"), true);
});
test("只有 tcId 和 number 共同匹配时确认推送", () => {
  for (const key of ["tcId", "number"])
    for (const val of [undefined, null, "", " ", "YL-reference", false]) {
      const s = get("proof");
      first(s)[key] = val;
      const c = inspectCloud(s);
      assert.equal(c.pushed, 2);
      assert.equal(c.rows[0].pushed, false);
      assert.equal(c.contentOK, false);
      assert.equal(c.outcomeOK, false);
    }
});
test("目标、回读、任务三方比对覆盖步骤、断言字段及类型", () => {
  for (const getRecord of [first, (s) => anyCase(s).executed]) {
    for (const change of [
      (x) => delete x.aw_instance,
      (x) => (x.aw_instance = []),
      (x) => (x.aw_instance[0].cardId = "ref"),
      (x) => (x.check_point_list = []),
      (x) => x.check_point_list.push({ ...x.check_point_list[0] }),
      (x) => delete x.check_point_list[0].value,
      (x) => (x.check_point_list[0].value = "180"),
      (x) => (x.check_point_list[0].property = "wrong"),
      (x) => (x.check_point_list[0].comparison = "gte"),
    ]) {
      const s = get("proof");
      change(getRecord(s));
      const c = inspectCloud(s);
      assert.equal(c.pushed, 3);
      assert.equal(c.contentOK, getRecord !== first);
      assert.equal(c.outcomeOK, false);
    }
  }
});
test("只认可数值 0 或字符串 0，并要求显式空 failureCause", () => {
  for (const val of [0, "0", false, true, null, "", [], undefined, "00", " 0", 1, "success", "PASS"]) {
    const s = get("proof");
    anyCase(s).result = val;
    assert.equal(inspectCloud(s).outcomeOK, val === 0 || val === "0");
  }
  for (const cause of ["", null, "超时", " ", false, 0, undefined]) {
    const s = get("proof");
    anyCase(s).failureCause = cause;
    assert.equal(inspectCloud(s).outcomeOK, cause === "" || cause === null);
  }
  const s = get("proof");
  delete anyCase(s).failureCause;
  assert.equal(inspectCloud(s).outcomeOK, false);
  assert.equal(inspectCloud(get("cause")).failed, true);
});
test("空任务、缺失日志、错配批次、过期构建、错号及缺失或多余用例均不能通过", () => {
  for (const change of [
    (s) => delete s.apiTest.taskId,
    (s) => (s.apiTest.taskId = " "),
    (s) => delete anyCase(s).logs,
    (s) => (anyCase(s).logs = [" "]),
    (s) => (anyCase(s).logs = []),
    (s) => (s.apiTest.readbackRef = "another"),
    (s) => (s.apiPush.buildRef = "old"),
    (s) => (s.apiTest.buildRef = "old"),
    (s) => s.apiPush.revision--,
    (s) => s.apiTest.revision--,
    (s) => (anyCase(s).number = "REF-02"),
    (s) => delete anyCase(s).tcId,
    (s) => s.apiTest.caseResults.pop(),
    (s) => s.apiTest.caseResults.push({ ...anyCase(s) }),
    (s) => s.apiPush.cases.push({ ...first(s) }),
    (s) => (s.apiTest.caseResults = null),
    (s) => s.apiPush.cases.splice(1, 1, null),
    (s) => s.apiTest.caseResults.push({ caseNo: "unrelated" }),
  ]) {
    const s = get("proof");
    change(s);
    assert.equal(scopeOK(s, "java"), false);
  }
});
test("克隆参考用例、复制参考步骤、替换断言，即便各项 result 为 0 也必须复验", () => {
  for (const scene of ["clone", "copied", "changed"]) {
    const s = get(scene);
    const c = inspectCloud(s);
    assert.equal(c.contentOK, true);
    assert.equal(c.outcomeOK, false);
    assert.equal(c.passed, 2);
    assert.equal(anyCase(s).result, 0);
    const a = command(s, "apiTest", "normal");
    assert.equal(scopeOK(a, "java"), true);
    assert.equal(a.history.at(-1).apiTest.taskId, s.apiTest.taskId);
  }
});
test("重复提交及旧回调不能覆盖新结果，端侧预演不会使云侧回读作废", () => {
  const s = get("joint");
  const read = make(s, "apiPush", "qa", "normal");
  const other = command(s, "appTest");
  const a = apply(other, read, 2);
  assert.throws(() => apply(a, read, 3));
  const cmd = make(a, "apiTest", "qa", "clone");
  const stale = apply(a, cmd, 3);
  assert.throws(() => apply(stale, cmd, 4));
  assert.equal(inspectCloud(stale).outcomeOK, false);
});
test("端侧三个槽位任意组合均只供登记，不能自动签收", () => {
  for (let mask = 0; mask < 8; mask++) {
    const s = command(get("proof"), "materials", mask);
    assert.equal(inspectCloud(s).outcomeOK, true);
    assert.equal(scopeOK(s, "ark"), false);
    assert.equal(Object.values(s.materials).filter(Boolean).length, mask.toString(2).split("1").length - 1);
    assert.equal(status(s), "端侧判据待确认");
    assert.equal(evidenceSummary(s).app.status, "判据待确认");
    assert.throws(() => apply(s, { kind: "sign", role: "qa" }, 1));
    assert.equal(JSON.parse(pack(s)["05-关联数据.json"]).changedScope.accepted, false);
    assert.ok(s.appTest.cases.every((t) => !Object.hasOwn(t, "pass")));
  }
});
test("两份 Markdown 报告只为各自证据下结论", () => {
  const files = pack(get("clone"));
  assert.match(files["06-云龙推送与内容.md"], /内容一致/);
  assert.doesNotMatch(files["06-云龙推送与内容.md"], /taskId/);
  assert.match(files["07-云龙执行结果.md"], /执行用例身份不符/);
  assert.match(files["07-云龙执行结果.md"], /YL-REF-01/);
  assert.match(files["04-验收记录.md"], /端侧自动化 · 判据待确认/);
});
test("PC 可独立核对导出的两段证据，空目标和重复目标拒绝判定", () => {
  const r = evidenceSummary(get("proof"));
  assert.equal(assessCloud(JSON.parse(JSON.stringify(r))).outcomeOK, true);
  assert.throws(() => assessCloud({ ...r, targets: [] }), /目标用例/);
  assert.throws(() => assessCloud({ ...r, targets: [...r.targets, r.targets[0]] }), /目标用例/);
  assert.equal(assessCloud(evidenceSummary(get("clone"))).outcomeOK, false);
  delete r.targets[0].check_point_list[0].value;
  assert.throws(() => assessCloud(r), /目标用例/);
});
