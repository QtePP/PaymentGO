import test from "node:test";
import assert from "node:assert/strict";
import { trackCases, trackExamples, gesturePlan } from "../harmony-fixtures.mjs";
import { trackChecks } from "../harmony-records.mjs";
import { trackingDetails, trackingSnapshot, trackingSummary } from "../tracking.mjs";
import { checkFixture, previewPlan, localReview } from "../harmony.mjs";
import { fixture } from "../scenes.mjs";
import { apply, replay, make, scopeOK } from "../model.mjs";
import { caseNumber } from "../case-design.mjs";
import { pack } from "../export.mjs";
const get = (k) => replay(fixture(k));
const record = (s, k) => apply(s, make(s, "tracking", "qa", k), Date.now());
test("服务槽位能揭示总数相等时的漏报、重报和同事件不同模块", () => {
  const { data: d, rows } = trackingDetails("equal");
  assert.deepEqual(
    [d.verdict, d.expected, d.logical_reports, d.matched, d.match_percent],
    ["FAIL", 8, 8, 7, 87.5],
  );
  assert.equal(rows.find((x) => x.object === "svc_4").status, "漏报");
  assert.deepEqual(rows.find((x) => x.object === "svc_2").reports, [4, 6]);
  assert.deepEqual(
    new Set(rows.filter((x) => x.event === "S003").map((x) => x.module)),
    new Set(["showcase", "grid"]),
  );
  assert.equal(d.skipped_by_threshold, 1);
});
test("物理批次展开后实例可追溯，匹配率不能覆盖多报和重复", () => {
  const { data: d, rows } = trackingDetails("batch");
  assert.deepEqual([d.physical_reports, d.logical_reports, d.matched, d.verdict], [4, 8, 8, "PASS"]);
  const grid = rows.filter((x) => x.module === "grid" && x.event === "S003");
  assert.equal(grid.length, 5);
  assert.equal(new Set(grid.map((g) => g.reports[0])).size, 1);
  for (const k of ["extra", "repeated"]) {
    const t = trackingDetails(k);
    assert.equal(t.data.match_percent, 100);
    assert.equal(t.data.verdict, "FAIL");
  }
});
test("曝光未证实、HiLog 或缺少 H5 云端证据均保留待核对", () => {
  for (const k of ["exposure", "hilog", "h5"]) {
    const t = trackingDetails(k);
    assert.equal(t.data.verdict, "UNVERIFIED");
    assert.equal(t.data.match_percent, null);
    assert.equal(t.data.missing, 0);
    assert.ok(t.rows.some((x) => x.state === "pending"));
  }
  assert.equal(trackChecks.h5.evidence.H5, "CLOUD_REQUIRED");
  assert.deepEqual(trackChecks.param.issues[0].fields, ["requestId"]);
  assert.equal(trackChecks.param.missing, 0);
});
test("打点场景和用例编号绑定，普通样例不能给端侧自动化签收", () => {
  const s = get("tracking");
  for (const k of Object.keys(trackExamples)) {
    const rec = trackingSnapshot(s, k);
    assert.equal(rec.caseNo, caseNumber(rec.traceId));
    assert.equal(rec.simulation, true);
    assert.equal(rec.deviceContacted, false);
    assert.equal(rec.automationAccepted, false);
  }
  assert.deepEqual([trackChecks.refresh.expected, trackChecks.reenter.expected], [1, 2]);
  const held = record(s, "batch");
  assert.equal(scopeOK(held, "ark"), false);
  assert.equal(scopeOK(held, "java"), scopeOK(s, "java"));
  assert.equal(trackingSummary(held).automationAccepted, false);
  assert.equal(JSON.parse(pack(held)["05-关联数据.json"]).changedScope.accepted, false);
  assert.match(pack(held)["08-端侧打点核验.md"], /DEMO217_ASYNC_008/);
});
test("错误角色、旧请求及重复登记均被拒绝，端包变化保留旧记录", () => {
  const s = get("edge"),
    cmd = make(s, "tracking", "qa", "equal");
  assert.throws(() => apply(s, { ...cmd, role: "pm" }, 1));
  const a = apply(s, cmd, 1);
  assert.throws(() => apply(a, cmd, 1));
  assert.throws(() => record(a, "equal"));
  assert.throws(() => record(a, "bogus"));
  const b = apply(a, make(a, "ark", "ark", "normal"), 2);
  assert.equal(b.tracking.length, 0);
  assert.equal(b.history.at(-1).tracking.length, 1);
  assert.throws(() => apply(b, cmd, 3));
});
test("动作模板不带执行开关，点击后等待目标控件", async () => {
  for (const id of trackCases) {
    const p = gesturePlan(id);
    assert.equal(p.execute, undefined);
    assert.ok(
      p.steps.every((x, i) => x.execute === undefined && (x.op !== "tap" || p.steps[i + 1].op === "wait_for")),
    );
  }
  assert.throws(() => gesturePlan("TC-20"));
  await assert.rejects(localReview("TC-41", { traceId: "TC-42" }), /身份/);
});
test(
  "用已安装的 Harmony Device 独立重算并预演，检查外部来源不能抬高证据等级",
  { skip: process.env.PAYMENTGO_TEST_HARMONY !== "1" },
  async () => {
    for (const key of Object.keys(trackExamples)) assert.deepEqual(await checkFixture(key), trackChecks[key]);
    for (const id of trackCases) assert.equal((await previewPlan(id)).deviceContacted, false);
    const traceId = "TC-41",
      input = structuredClone(trackExamples.batch.input);
    input.sources.OPERATION = "ha_verified";
    const r = await localReview(traceId, {
      traceId,
      caseNo: caseNumber(traceId),
      runRef: "demo",
      arkBuild: "ARK-2.1",
      revision: 2,
      ruleRef: "demo",
      input,
    });
    assert.equal(r.data.verdict, "UNVERIFIED");
    assert.equal(r.sourceRecheckRequired, true);
  },
);
