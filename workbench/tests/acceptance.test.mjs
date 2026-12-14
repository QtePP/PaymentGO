import { test } from "node:test";
import assert from "node:assert/strict";
import { demoRequests } from "../logic/domain.mjs";
import { bindings } from "../logic/bindings.mjs";
import { initEvidence } from "../ui/evidence.mjs";
import {
  replayMethod,
  acceptanceTrials,
  acceptanceSample,
  inspectSample,
  methodScope,
  confirmMethod,
  canInspect,
} from "../logic/acceptance.mjs";
import initial from "../ontology/acceptance/sample.json" with { type: "json" };

const req = () => demoRequests().find((r) => r.id === "PG-248");
test("the nine trial views read fresh fixtures without overwriting the report or inferring approval", () => {
  const r = req();
  const ev = initEvidence(r);
  const before = structuredClone(ev);
  assert.deepEqual(acceptanceSample(r, ev), initial);
  for (const t of acceptanceTrials) {
    const snapshot = acceptanceSample(r, ev, t.key);
    const status = inspectSample(r, snapshot);
    assert.equal(status.code, t.expected, t.key);
    assert.equal(status.accepted, false);
    assert.deepEqual(ev, before);
  }
  assert.throws(() => acceptanceSample(r, ev, "foreign"));
  assert.equal(inspectSample(r, { ...initial, workspaceId: "ws-pg-233" }).code, "EVIDENCE_REQUIRED");
});
test("the candidate expires on a changed rule, a stale revision, a removed binding, or edited trial results", () => {
  const r = req();
  const test = replayMethod(r);
  assert.equal(test.checks.length, 9);
  assert.ok(test.checks.every((row) => row.matched));
  const member = { name: "测试成员" };
  assert.throws(() => confirmMethod(r, { ...test, checks: test.checks.slice(1) }, member));
  confirmMethod(r, test, member);
  assert.equal(r.methodReview.reviewer, member.name);
  const ev = initEvidence(r);
  r.revision = 2;
  r.acceptance = ["超过 360 秒必须隐藏"];
  assert.notEqual(methodScope(r), r.methodReview.scope);
  assert.throws(() => confirmMethod(r, test, member));
  assert.equal(acceptanceSample(r, ev).cloud, null);
  const revised = initEvidence(r);
  assert.equal(acceptanceSample(r, revised).cloud, null);
  const simulated = acceptanceSample(r, revised, "aligned");
  assert.equal(simulated.expiresAfterSec, 360);
  assert.equal(simulated.cloud.target.check_point_list[0].value, 360);
  assert.equal(revised.stale, true);
  assert.equal(acceptanceSample(r, revised).device, null);
  assert.equal(inspectSample(r, initial).code, "EVIDENCE_REQUIRED");
  const trial = replayMethod(r);
  r.assets = bindings(r);
  r.assets.rev++;
  assert.throws(() => confirmMethod(r, trial, member));
  r.assets.items = r.assets.items.filter((x) => !x.iri);
  assert.equal(canInspect(r), false);
  assert.throws(() => replayMethod(r));
  assert.throws(() => acceptanceSample(r, revised));
});
test("ambiguous PRD cannot infer a test threshold or produce fresh receipts", () => {
  for (const text of ["网络恢复后更新", "超过 360 秒重试，超过 480 秒隐藏"]) {
    const r = { ...req(), revision: 2, acceptance: [text] };
    const sample = acceptanceSample(r, initEvidence(r));
    assert.equal(sample.expiresAfterSec, null);
    assert.equal(inspectSample(r, sample).code, "EVIDENCE_REQUIRED");
    assert.equal(sample.device, null);
    assert.throws(() => replayMethod(r));
  }
});
