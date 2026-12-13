import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { columns } from "../columns.mjs";
import { featureNumber, formatCaseNumber, caseNumber, sheetRows, validateDesign } from "../case-design.mjs";
import { inputs, identify, prdRoute, archivePreview, routing, localPlan } from "../sources.mjs";
import { planData, testPlan } from "../test-plan.mjs";
import { caseRows } from "../cases.mjs";
import { apply, replay, make, next } from "../model.mjs";
import { scenes, fixture } from "../scenes.mjs";
import { contractExample } from "../adapters.mjs";
import { inspectCloud } from "../evidence.mjs";
const scene = (k) => replay(fixture(k));
const advance = (s, k, v) => apply(s, make(s, k, "se", v), 1);
test("53 列顺序与中英文原始标识逐字匹配，未把模板字段当执行记录", () => {
  assert.equal(
    createHash("sha256").update(JSON.stringify(columns)).digest("hex"),
    "37743d88be4568c5a8525a88c2af5100f0973e426a3bd3abe9c36e3efc08fc40",
  );
  const matrix = sheetRows(caseRows(scene("proof")));
  assert.equal(matrix.length, 23);
  assert.equal(matrix[2][0], ".");
  assert.equal(validateDesign(matrix), 17);
  for (const row of matrix.slice(2)) {
    if (row[3] === "true") continue;
    assert.equal(row[7], "false");
    assert.equal(row[27], "SR-DEMO-217");
    for (const i of [34, 35, 38]) assert.equal(row[i], null);
  }
});
test("检测列错位、编号重复、名称过长、断号、错层和不配对的步骤", () => {
  for (const change of [
    (x) => x[0].pop(),
    (x) => (x[1][2] = "feature_number"),
    (x) => (x[5][5] = x[4][5]),
    (x) => (x[4][4] = "字".repeat(31)),
    (x) => (x[4][12] = "2. 断号"),
    (x) => (x[4][11] += "\n2. 下一步"),
    (x) => (x[4][0] = ".."),
    (x) => (x[4][5] = "DEMO217_UI_001"),
    (x) => (x[4][5] = "DEMO217_API_5"),
  ]) {
    const m = sheetRows(caseRows(scene("cases")));
    change(m);
    assert.throws(() => validateDesign(m));
  }
});
test("模块可选，各分支独立编号，重排不会改变持久编号", () => {
  assert.equal(formatCaseNumber("DEMO", "API", 1), "DEMO_API_001");
  assert.equal(formatCaseNumber("DEMO", "API", 1, "SQL"), "DEMO_SQL_API_001");
  assert.equal(formatCaseNumber("DEMO", "SCHD", 1), "DEMO_SCHD_001");
  for (const seq of [0, 1000, -1, 1.5]) assert.throws(() => formatCaseNumber(featureNumber, "API", seq));
  const r = caseRows(scene("proof"));
  const a = sheetRows(r),
    b = sheetRows([...r].reverse());
  assert.deepEqual(
    a
      .slice(2)
      .map((x) => x[5])
      .sort(),
    b
      .slice(2)
      .map((x) => x[5])
      .sort(),
  );
  assert.equal(caseNumber("TC-20"), "DEMO217_API_002");
});
test("17 个用例逐一映射四个分支、Story 和云龙目标", () => {
  for (const id of Object.keys(scenes)) {
    const s = scene(id),
      doc = testPlan(s),
      p = planData(s),
      data = contractExample(s);
    assert.deepEqual(
      p.branches.map((b) => b.count),
      [2, 3, 7, 5],
    );
    const cases = data.anchors.flatMap((a) => a.cases);
    assert.equal(new Set(cases.map((c) => c.caseNo)).size, 17);
    for (const c of cases) assert.equal(doc.split(c.caseNo).length, 2);
    assert.ok(data.anchors.every((a) => a.stories.every((x) => x.path === localPlan)));
    for (const x of data.evidence.targets) {
      const row = cases.find((c) => c.caseNo === x.caseNo);
      assert.equal(row.traceId, x.traceId);
      assert.notEqual(x.number, x.caseNo);
      assert.notEqual(x.tcId, x.caseNo);
    }
  }
});
test("识别五种源，3ms 详情链接优先；不返回输入地址", () => {
  const refs = [
    "DTS1001",
    "AR1001",
    "Wiki",
    "DBOX",
    "https://example.test/wiki/detail?groupId=demo&wikiId=sample",
  ];
  assert.deepEqual(
    refs.map((r) => identify(r).platform),
    inputs,
  );
  assert.equal(identify("SR123AS").kind, "SR");
  assert.equal(identify("RR123").kind, "RR");
  assert.equal(identify("file:///example"), null);
  assert.equal(identify("not-a-link"), null);
  assert.ok(!JSON.stringify(identify(refs[4])).includes("example.test"));
  assert.deepEqual(prdRoute("SR").flags, ["--lang", "zh-CN"]);
  assert.deepEqual(prdRoute("RR", "en-US").flags, ["--type", "RR", "--lang", "en-US"]);
  assert.throws(() => prdRoute("AR"));
});
test("DBOX 查重或缺项不能报归档成功。回读成功不代替平台确认", () => {
  const initial = scene("design"),
    cmd = make(initial, "sdd", "se", "duplicate");
  const dupe = apply(initial, cmd, 1);
  assert.equal(dupe.sdd.steps[4].state, "未执行");
  assert.throws(() => apply(dupe, cmd, 2));
  assert.throws(() => apply(initial, { ...cmd, role: "qa" }, 2));
  const missing = advance(dupe, "sdd", "missing");
  assert.equal(missing.sdd.verified, false);
  const ok = advance(missing, "sdd", "verified");
  assert.equal(ok.sdd.verified, true);
  assert.equal(ok.se, 1);
  assert.deepEqual(next(ok), ["design"]);
  assert.equal(routing(ok).externalWrites, false);
  assert.equal(routing(ok).testDesign.files.length, 3);
  assert.throws(() => archivePreview(1, "bad"));
});
test("空失败数组允许核对，任务未结束、步骤为空和版本来源不符不计入通过", () => {
  const s = scene("proof");
  s.apiTest.caseResults[0].failureCause = [];
  assert.equal(inspectCloud(s).outcomeOK, true);
  for (const change of [
    (x) => (x.apiTest.caseResults[0].failureCause = ["失败"]),
    (x) => (x.apiPush.cases[0].nodes = 0),
    (x) => delete x.apiPush.cases[0].nodes,
    (x) => (x.apiTest.taskStatus = "running"),
    (x) => delete x.apiTest.taskStatus,
    (x) => (x.apiPush.identitySource = "v1"),
    (x) => (x.apiPush.definitionSource = "v4"),
  ]) {
    const x = structuredClone(s);
    change(x);
    assert.equal(inspectCloud(x).outcomeOK, false);
  }
});
