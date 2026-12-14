import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { newDb, profileFor } from "../logic/storage.mjs";
import { memberById, caseBook, addIssue } from "../logic/domain.mjs";
import { ensureSpace } from "../logic/workspaces.mjs";
import { resources, bindings, openEditor, commitBinding, assetSnapshot } from "../logic/bindings.mjs";
import { scopeCatalog, usesOntology, replayDecision } from "../logic/knowledge.mjs";
import { findCases, startBrain, stepBrain, routeQuestion } from "../logic/routing.mjs";
import { methodGraph, mappingDraft } from "../logic/rdf.mjs";
import report from "../ontology/results.json" with { type: "json" };
import model from "../ontology/catalog.json" with { type: "json" };
function sample() {
  const db = newDb(),
    member = memberById("lead"),
    p = profileFor(db, member);
  const r = db.reqs.find((r) => r.id === "PG-242");
  const ws = ensureSpace(p, r, member);
  return { db, member, p, r, ws };
}
test("three answerable questions use the matching event and fail separately from human acceptance", () => {
  const bytes = readFileSync(new URL("../fixtures/runtime-replay.json", import.meta.url));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), report.source.sha256);
  assert.equal(model.version, report.version);
  assert.equal(report.checks.length, 6);
  assert.ok(report.checks.every((q) => q.passed));
  const replay = JSON.parse(bytes);
  for (const run of report.runs) {
    const event = replay.records
      .find((r) => r.requestId === run.requestId)
      .trajectory.find((row) => row.seq === run.seq);
    assert.equal(event.callId, run.callId);
    assert.equal(event.type, "tool/result");
    assert.equal(replayDecision(run.counts).code, run.code);
    assert.equal(run.accepted, false);
  }
  assert.equal(report.runs[1].conforms, false);
  assert.ok(report.runs[2].conforms);
  assert.equal(report.runs[2].code, "MULTIPLE_ISSUANCES");
});
test("empty and partial inputs never imply a zero count", () => {
  for (const n of [undefined, null, -1, "", 1.3])
    assert.equal(replayDecision({ requests: 2, issuances: n, successEvents: 2 }).code, "EVIDENCE_REQUIRED");
});
test("a new member revision cannot overwrite an intervening binding and the active scope is respected", () => {
  const { db, r, ws, member } = sample();
  assert.equal(resources(r, "knowledge").filter((k) => k.source === "案例库").length, 1);
  const teamRef = resources(r, "knowledge").find((x) => x.source === "案例库");
  assert.equal(findCases("C42", scopeCatalog(r, caseBook)).length, 1);
  const second = memberById("qa"),
    other = ensureSpace(profileFor(db, second), r, second);
  openEditor(r, other, "knowledge", teamRef.id);
  openEditor(r, ws, "knowledge", teamRef.id);
  commitBinding(r, ws, member.name, "remove");
  assert.throws(() => commitBinding(r, other, second.name));
  assert.equal(usesOntology(r), true);
  assert.equal(scopeCatalog(r, caseBook).length, 0);
  assert.equal(routeQuestion(db, "弱网领券发生两次请求", r.id).caseId, "");
  assert.equal(bindings(r).rev, 2);
});
test("a resource change during automatic work invalidates remaining steps", () => {
  const { db, r, p, member, ws } = sample();
  const i = addIssue(db, {
    reqId: r.id,
    title: "同一编号有两次调用",
    actor: member.name,
    steps: ["按领取编号关联"],
  });
  startBrain(db, i, r, member.id, "C42 v2");
  stepBrain(db, p, i, r, member.id);
  const ref = resources(r, "knowledge")[0];
  openEditor(r, ws, "knowledge", ref.id);
  commitBinding(r, ws, member.name, "remove");
  stepBrain(db, p, i, r, member.id);
  assert.equal(i.run.running, false);
  assert.equal(i.run.outputs.length, 0);
  assert.equal(i.hint, "知识源有变更");
});
test("only local, relative repository metadata is included in the next-turn context", () => {
  const { r, ws, member } = sample();
  openEditor(r, ws, "repo");
  Object.assign(ws.bindEditor.value, { label: "team/checkout", path: "../unscoped" });
  assert.throws(() => commitBinding(r, ws, member.name));
  ws.bindEditor.value.path = "src/main";
  commitBinding(r, ws, member.name);
  openEditor(r, ws, "prototype");
  Object.assign(ws.bindEditor.value, { mode: "link", label: "账单预览", ref: "https://design.example/checkout" });
  commitBinding(r, ws, member.name);
  const refs = JSON.stringify(assetSnapshot(r));
  assert.ok(refs.includes("team/checkout"));
  assert.ok(!refs.includes("design.example"));
});
test("an RDF export requires a complete reviewed method and contains no unrelated conversation", () => {
  const c = caseBook.find((c) => c.id === "C42 v2");
  const d = mappingDraft(c, report);
  assert.throws(() => methodGraph(d, c));
  d.accepted = true;
  assert.match(methodGraph(d, c), /pg:usesTool ex:ledger/);
  assert.doesNotMatch(methodGraph(d, c), /session-|assistant|accepted/);
  d.steps[0].tool = "other";
  assert.throws(() => methodGraph(d, c));
});
