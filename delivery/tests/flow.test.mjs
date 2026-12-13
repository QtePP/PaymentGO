import test from "node:test";
import assert from "node:assert/strict";
import {
  apply,
  make,
  needs,
  replay,
  next,
  status,
  initial,
  failures,
  scopeOK,
  topic,
  focus,
  items,
} from "../model.mjs";
import { fixture, scenes } from "../scenes.mjs";
import { pack, testsFor } from "../export.mjs";
import { contractExample } from "../adapters.mjs";
const get = (k) => replay(fixture(k));
const doIt = (s, k, v, n) => apply(s, make(s, k, needs[k], v, n), Date.now());
test("每个演练场景均可独立回放并导出", () => {
  for (const k in scenes) {
    const s = get(k);
    assert.equal(contractExample(s).evidence.sampleAccepted, false);
    assert.equal(new Set(items.flatMap((a) => testsFor(s, a)).map((c) => c.id)).size, 17);
    for (const file of Object.values(pack(s))) assert.doesNotMatch(file, /undefined|NaN|ST-217/);
    const t = contractExample(s);
    assert.equal(t.externalWrites, false);
    assert.equal(t.anchors.flatMap((a) => a.stories).length, 6);
    assert.match(topic(focus, "ark"), /story-arkts-cache.md/);
  }
});
test("卡片同意不改变权威快照，未对齐时不能确认设计", () => {
  const s = get("sync");
  assert.equal(s.version, 1);
  assert.equal(contractExample(s).evidence.sampleAccepted, false);
  const a = doIt(s, "sync", "unchanged");
  assert.deepEqual(next(a), ["sync"]);
  assert.equal(a.minutes, 5);
  assert.throws(() => doIt(a, "design"), /前置/);
  const b = doIt(a, "sync", "updated");
  assert.equal(b.version, 2);
  assert.equal(b.minutes, 3);
  assert.equal(b.report, null);
  assert.equal(b.history[0].apiPush.id, "READ-01");
  assert.deepEqual(testsFor(a, items[2]), testsFor(b, items[2]));
});
test("重复回调、错误角色和过期决定不改变结果", () => {
  const old = initial(),
    cmd = make(old, "resolve", "pm", "accept", "采纳方案");
  const s = apply(old, cmd, 1);
  assert.throws(() => apply(old, { ...cmd, role: "qa" }, 1), /角色/);
  assert.throws(() => apply(s, cmd, 2), /更新/);
  const kept = doIt(old, "resolve", "keep", "保持原状");
  assert.equal(status(kept), "端侧判据待确认");
  const fresh = doIt(kept, "raise", 6, "再次评估");
  assert.throws(() => apply(fresh, cmd, 2), /更新/);
  assert.throws(() => doIt(kept, "raise", 5, "重复时限"));
});
test("独立分支同时提交，先到的可以先测", () => {
  const p = get("parallel");
  const a = make(p, "ark", "ark", "normal"),
    j = make(p, "java", "java", "normal");
  for (const [first, other, lane] of [
    [a, j, "appTest"],
    [j, a, "apiPush"],
  ]) {
    const s = apply(p, first, 1),
      passed = doIt(s, lane, "normal");
    assert.equal(scopeOK(passed, "java"), false);
    const pair = apply(passed, other, 2);
    assert.deepEqual(pair[lane], passed[lane]);
    assert.throws(() => apply(pair, first, 3));
  }
});
test("端云各自修复时保留对侧材料，修正云侧构建需重新核对两段", () => {
  for (const [id, side, keep] of [
    ["edge", "ark", "apiTest"],
    ["old", "java", "appTest"],
  ]) {
    const s = get(id);
    assert.deepEqual(failures(s), [side]);
    const a = doIt(s, side, "normal");
    assert.deepEqual(a[keep], s[keep]);
    if (side === "ark") assert.equal(scopeOK(a, "java"), true);
    else {
      assert.equal(a.apiPush, null);
      assert.equal(a.apiTest, null);
      assert.deepEqual(next(a), ["apiPush"]);
    }
  }
});
test("变更使旧构建、回读、任务和端侧材料失效", () => {
  const base = get("closed");
  let a = doIt(base, "raise", 7, "测试新时限");
  a = doIt(a, "resolve", "accept", "采用新的时限");
  a = doIt(a, "sync", "updated");
  assert.equal(a.version, 3);
  assert.equal(a.apiTest, null);
  assert.equal(a.apiPush, null);
  assert.ok(Object.values(a.materials).every((v) => v === null));
  assert.equal(a.history.at(-1).apiTest.taskId, base.apiTest.taskId);
  assert.equal(scopeOK(a, "java"), false);
});
test("所有时限均按到期即隐藏验证，含首尾值", () => {
  for (let m = 1; m <= 10; m++) {
    const start = doIt(initial(), "resolve", "keep", "确认保留");
    if (m === 5) continue;
    let s = doIt(start, "raise", m, "调整时限");
    for (const [k, v] of [
      ["resolve", "accept"],
      ["sync", "updated"],
      ["design"],
      ["ark", "normal"],
      ["appTest"],
      ["java", "normal"],
      ["apiPush", "normal"],
      ["apiTest", "normal"],
    ])
      s = doIt(s, k, v, "确认调整");
    assert.equal(scopeOK(s, "java"), true);
    assert.deepEqual(
      s.appTest.cases.slice(0, 3).map((c) => c.got),
      ["显示估时", "隐藏估时", "隐藏估时"],
    );
    assert.equal(s.apiTest.caseResults[0].actual, m * 60 + " 秒");
  }
});
