import { test } from "node:test";
import assert from "node:assert/strict";

import { demoRequests, importable } from "../logic/domain.mjs";
import { compile, createMessage, receive, eventFor } from "../logic/protocol.mjs";
import { initArtifacts, artifactsAction, artifactsView } from "../ui/artifacts.mjs";

function fixture(id = "PG-248") {
  return demoRequests().find((r) => r.id === id);
}

function snapshot(req, art) {
  return receive(null, [createMessage("deliverables", compile(artifactsView(req, art)))]);
}

function dispatch(req, art, name, key, value) {
  const surface = snapshot(req, art);
  const item = [...surface.components.values()].find(
    (c) => c.action?.event.name === name && (name === "field" || c.action.event.context.key === key),
  );
  assert.ok(item, `Missing action ${name} / ${key}`);
  const event = eventFor(surface, item.id, value).action;
  return artifactsAction(req, art, event.name === "field" ? "art.field" : event.name, event.context);
}

test("each requirement and import candidate renders four independent catalog views", () => {
  for (const req of [...demoRequests(), ...importable]) {
    const art = initArtifacts(req);
    for (const section of ["prd", "se", "story", "plan"]) {
      art.section = section;
      const surface = snapshot(req, art);
      assert.ok(JSON.stringify(surface.dataModel).includes(req.title));
      for (const c of surface.components.values()) {
        const event = c.action?.event;
        if (event?.name === "tab.open") assert.equal(event.context.id, req.id);
        if (event?.name.startsWith("art.")) {
          assert.equal(event.context.reqId, req.id);
          assert.equal(event.context.workspaceId, req.workspaceId);
        }
      }
    }
  }
});

test("revising PRD preserves upstream and previous revisions but reopens story and test design checks", () => {
  const req = fixture(),
    art = initArtifacts(req),
    original = structuredClone(req);
  dispatch(req, art, "art.section", "story");
  dispatch(req, art, "art.story", "client-1");
  dispatch(req, art, "art.story", "server-2");
  assert.deepEqual(art.storyDone, ["client-1", "server-2"]);
  dispatch(req, art, "art.section", "plan");
  dispatch(req, art, "art.review", "MGMT");
  assert.deepEqual(art.checks, ["MGMT"]);
  dispatch(req, art, "art.section", "prd");
  dispatch(req, art, "art.edit", "edit");
  dispatch(req, art, "field", null, "  \n  ");
  assert.match(dispatch(req, art, "art.save", "save"), /至少/);
  assert.equal(art.revisions.length, 1);
  dispatch(req, art, "field", null, "  新初始时间 \n\n旧值过期就隐藏  ");
  assert.match(dispatch(req, art, "art.save", "save"), /R2/);
  assert.deepEqual(art.revisions, [req.acceptance, ["新初始时间", "旧值过期就隐藏"]]);
  assert.deepEqual(art.checks, []);
  assert.deepEqual(art.storyDone, []);
  const stale = { reqId: req.id, workspaceId: req.workspaceId, revision: 1, key: "client-1" };
  assert.match(artifactsAction(req, art, "art.story", stale), /重新打开/);
  assert.deepEqual(art.storyDone, []);
  assert.deepEqual(req, original);
  dispatch(req, art, "art.section", "se");
  assert.match(JSON.stringify(artifactsView(req, art)), /旧值过期就隐藏/);
  dispatch(req, art, "art.section", "prd");
  dispatch(req, art, "art.history", 0);
  assert.deepEqual(art.revisions[1], ["新初始时间", "旧值过期就隐藏"]);
  dispatch(req, art, "art.save", "save");
  assert.deepEqual(art.revisions[2], req.acceptance);
  dispatch(req, art, "art.edit", "edit");
  assert.match(dispatch(req, art, "art.save", "save"), /尚未修改/);
  dispatch(req, art, "art.cancel", "cancel");
  assert.equal(art.editing, false);
  assert.equal(art.revisions.length, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(art)), art);
});

test("the plan, spreadsheet excerpt and mind map use one case key per selected branch", () => {
  for (const [id, specific] of [
    ["PG-248", "599、600、601"],
    ["PG-239", "退款号"],
    ["PG-247", "多券明细"],
    ["PG-242", "发券流水"],
    ["PG-243", "同一请求"],
  ]) {
    const req = fixture(id),
      art = initArtifacts(req);
    dispatch(req, art, "art.section", "plan");
    for (const key of ["MGMT", "SCHD", "ASYNC", "API"]) {
      dispatch(req, art, "art.branch", key);
      dispatch(req, art, "art.review", key);
      for (const doc of ["outline", "sheet", "mind"]) {
        dispatch(req, art, "art.document", doc);
        const model = JSON.stringify(snapshot(req, art).dataModel);
        assert.ok(model.includes(`${id}_${key}_001`));
        if (doc === "mind") assert.ok(model.includes(specific));
      }
    }
    assert.deepEqual(art.checks, ["MGMT", "SCHD", "ASYNC", "API"]);
    dispatch(req, art, "art.review", "API");
    assert.deepEqual(art.checks, ["MGMT", "SCHD", "ASYNC"]);
    assert.equal(art.confirmed, undefined);
  }
});

test("a stale workspace, requirement, revision or delivered record cannot be edited", () => {
  const req = fixture(),
    art = initArtifacts(req);
  const source = { reqId: req.id, workspaceId: req.workspaceId, key: "edit" };
  for (const stale of [fixture("PG-247"), { ...req, version: "v4" }, { ...req, workspaceId: "ws-x" }]) {
    assert.match(artifactsAction(stale, art, "art.edit", source), /切换需求/);
    assert.match(artifactsView(stale, art).text, /不匹配/);
  }
  assert.match(artifactsAction(req, art, "art.edit", { ...source, workspaceId: "ws-other" }), /切换需求/);
  const release = { ...req, stage: "release" };
  for (const name of ["art.edit", "art.story", "art.review", "art.save"]) {
    assert.match(artifactsAction(release, art, name, source), /仅供查看/);
  }
  assert.deepEqual(art, initArtifacts(req));
});
