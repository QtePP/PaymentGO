import test from "node:test";
import assert from "node:assert/strict";
import { newDb, profileFor } from "../logic/storage.mjs";
import { addIssue, memberById, moveIssue } from "../logic/domain.mjs";
import {
  routeQuestion,
  startBrain,
  stepBrain,
  pauseBrain,
  guideRun,
  resumeBrain,
  checkSilence,
} from "../logic/routing.mjs";
import {
  ensureSpace,
  ensureSession,
  packEnvelope,
  selectSession,
  currentTab,
  addTab,
  sessionById,
} from "../logic/workspaces.mjs";
import { readArtifacts, changeArtifacts, canRelease } from "../logic/baseline.mjs";
import { initEvidence, evidenceAction } from "../ui/evidence.mjs";
import { cloudFixture, evaluateCloud } from "../logic/evidence.mjs";
import { initTree } from "../logic/tree.mjs";
import { turnPresentation } from "../host/presentation.mjs";
import { turnCard } from "../logic/turn-card.mjs";
import { Conflict, reconcile } from "../logic/merge.mjs";
import { connectIssue } from "../logic/conversation.mjs";
function setup(id = "PG-242") {
  const db = newDb(),
    m = memberById("lead"),
    p = profileFor(db, m),
    req = db.reqs.find((r) => r.id === id),
    ws = ensureSpace(p, req, m);
  return { db, m, p, req, ws };
}
test("questions resolve to one workspace, unknown IDs cannot override or join scopes", () => {
  const { db } = setup();
  for (const q of ["PG-113", "PG-239", "SR10239DG"]) assert.equal(routeQuestion(db, q).reqId, "PG-239");
  for (const q of ["PG-113", "SR10239DG", "PG-248 和 PG-108", "PG-999999 帮我建 Bot"])
    assert.equal(routeQuestion(db, q, "PG-242").blocked, true);
  assert.equal(routeQuestion(db, "怎么做").reqId, "");
  assert.equal(routeQuestion(db, "PG-242 怎么做").caseId, "");
  assert.equal(routeQuestion(db, "每天给我发质量日报").bot, true);
  assert.equal(routeQuestion(db, "弱网领券两次请求").caseId, "C120 v2");
});
test("history only provides a method, no fresh result or automatic sign-off", () => {
  const { db, m, p, req } = setup();
  const i = addIssue(db, { reqId: req.id, title: "同一编号有两次调用", actor: m.name, steps: ["核对新的回执"] });
  startBrain(db, i, req, m.id, "C42 v2");
  const tick = () => stepBrain(db, p, i, req, m.id);
  tick();
  p.brain.serverOnline = false;
  tick();
  assert.equal(i.hint, "团队库离线");
  assert.equal(i.run.outputs.length, 0);
  p.brain.serverOnline = true;
  resumeBrain(i, req, m.id);
  tick();
  p.brain.enabledTools = [];
  tick();
  assert.equal(i.hint, "缺少工具");
  assert.throws(() => moveIssue(db, i, "done"));
  p.brain.enabledTools = ["ledger", "logs", "events"];
  const cached = p.brain.cache.find((c) => c.id === "C42 v2");
  const original = structuredClone(cached);
  guideRun(i, req, m.id, i.run.id, "检查当前的打点", "events");
  assert.deepEqual(cached, original);
  for (let n = 0; n < 8; n++) tick();
  assert.equal(i.hint, "存在差异");
  assert.deepEqual(
    i.run.outputs.map((o) => o.tool),
    ["logs", "ledger", "events"],
  );
  assert.equal(i.status, "todo");
  assert.equal(i.checked.length, 0);
  assert.throws(() => guideRun(i, req, m.id, i.run.id, "迟到建议", "logs"));
});
test("silence detection pauses the right run and actor instead of logging success", () => {
  const { db, m, p, req } = setup();
  const i = db.issues.find((i) => i.id === "PG-108");
  startBrain(db, i, req, m.id);
  const now = i.run.lastProgress;
  assert.equal(checkSilence(i, now + 1000), false);
  assert.equal(checkSilence(i, now + 40000), true);
  assert.equal(i.run.running, false);
  assert.equal(i.status, "todo");
  assert.throws(() => resumeBrain(i, req, "other"));
  resumeBrain(i, req, m.id);
  pauseBrain(i);
  assert.throws(() => guideRun(i, req, m.id, i.run.id, "补充", "not-a-tool"));
  assert.equal(stepBrain(db, p, i, req, m.id), false);
});
test("an unknown issue creates just one draft on its original tree, even across a session switch", () => {
  const { db, m, p, req, ws } = setup();
  const old = ensureSession(ws, req, "main");
  old.tree = initTree(req, old.id);
  const i = addIssue(db, { reqId: req.id, title: "全新的场景", actor: m.name, steps: ["核实场景"] });
  startBrain(db, i, req, m.id);
  i.run.sessionId = old.id;
  const next = selectSession(ws, req, "main");
  stepBrain(db, p, i, req, m.id);
  connectIssue(db, ws, req, i);
  connectIssue(db, ws, req, i);
  assert.equal(old.tree.nodes.length, 9);
  assert.equal(old.tree.nodes[8].reference.kind, "draft");
  assert.equal(next.tree, null);
  assert.equal(sessionById(ws, "server", old.id), null);
  assert.equal(ensureSession(ws, req), next);
  assert.throws(() => packEnvelope(m, ws, old, "req-test", "t"));
  assert.equal(selectSession(ws, req, "main", old.id), old);
});
test("two sessions keep independent drafts when switching workspaces and archive slots", () => {
  const { db, p, req, ws } = setup("PG-248");
  const first = ensureSession(ws, req);
  first.draft = "保留";
  const second = selectSession(ws, req, "main");
  assert.notEqual(first.id, second.id);
  addTab(p, ws, req, "session", "main");
  assert.equal(currentTab(ws).kind, "session");
  const wrong = db.reqs.find((r) => r.id === "PG-242");
  assert.throws(() => ensureSpace(p, wrong, memberById("qa")));
  assert.throws(() => selectSession(ws, wrong, "main"));
  assert.equal(selectSession(ws, req, "main", first.id).draft, "保留");
});
test("PRD revisions propagate to all workspaces and reject an out-of-date draft and report", () => {
  const { db, m, req, ws } = setup("PG-248");
  const qa = memberById("qa"),
    other = ensureSpace(profileFor(db, qa), req, qa);
  readArtifacts(req, ws);
  readArtifacts(req, other);
  const old = cloudFixture(req.id, "passed", req);
  const ctx = { reqId: req.id, workspaceId: req.workspaceId, revision: 1 };
  const act = (who, name, c = ctx) => changeArtifacts(db, req, who, "art." + name, c);
  act(ws, "edit");
  act(other, "edit");
  act(other, "field", { field: "art.draft", value: "超过 360 秒隐藏预计时长" });
  act(other, "save");
  assert.equal(readArtifacts(req, ws).revisions.length, 2);
  assert.match(act(ws, "save"), /新修订/);
  assert.equal(evaluateCloud(req.id, old, req).passed, false);
  assert.equal(cloudFixture(req.id, "passed", req).target.check_point_list[0].value, 360);
  const ev = db.reviews[req.id];
  assert.ok(ev.stale);
  assert.equal(canRelease(db, req), false);
  evidenceAction(req, ev, m.name, "evidence.confirm");
  assert.ok(ev.stale);
  for (const name of ["refresh", "review", "confirm"]) evidenceAction(req, ev, qa.name, "evidence." + name);
  assert.ok(canRelease(db, req));
  assert.equal(canRelease(db, { ...req, revision: 3 }), false);
});
test("labels do not limit review while personal confirmations cannot be borrowed", () => {
  const { req } = setup("PG-248");
  const ev = initEvidence(req);
  evidenceAction(req, ev, "许舟", "evidence.review");
  evidenceAction(req, ev, "宋宁", "evidence.confirm");
  assert.equal(ev.confirmed, false);
  evidenceAction(req, ev, "许舟", "evidence.confirm");
  assert.equal(ev.confirmedBy, "许舟");
  evidenceAction(req, ev, "宋宁", "evidence.revoke");
  assert.equal(ev.confirmed, true);
});
test("disjoint member updates merge, concurrent edits of the same record require resolution", () => {
  const base = newDb(),
    owner = profileFor(base, memberById("lead")),
    qa = profileFor(base, memberById("qa"));
  const live = structuredClone(base),
    saved = structuredClone(base);
  live.profiles[owner.id].agentDraft = "PC A";
  saved.profiles[qa.id].agentDraft = "PC B";
  const merged = reconcile(base, live, saved);
  assert.equal(merged.profiles.lead.agentDraft, "PC A");
  assert.equal(merged.profiles.qa.agentDraft, "PC B");
  saved.profiles[owner.id].agentDraft = "C";
  assert.throws(() => reconcile(base, live, saved), Conflict);
});
test("response presentation can only navigate to a trace on the same workspace and runtime", () => {
  const batch = turnPresentation({ workspaceId: "ws-pg-242-qa-main", text: "OK" }, "req-123", [{}], "fixture");
  const card = turnCard(batch, "PG-242", "main", "req-123");
  assert.equal(card.children[0].text, "OK");
  assert.throws(() => turnCard(batch, "PG-248", "main", "req-123"));
  assert.throws(() => turnCard(batch, "PG-242", "server", "req-123"));
  assert.throws(() => turnCard(batch, "PG-242", "main", "req-abc"));
  batch[0].createSurface.components.find((x) => x.action).action.event.name = "issue.apply";
  assert.throws(() => turnCard(batch, "PG-242", "main", "req-123"));
});
