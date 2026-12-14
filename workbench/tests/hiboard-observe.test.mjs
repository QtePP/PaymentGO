import { test } from "node:test";
import { playbackContext, capturedRequest } from "../ui/replay.mjs";
import assert from "node:assert/strict";
import { observe } from "../tablet/observe.mjs";
import { changes, sampleTimeline } from "../logic/observation.mjs";
import evidence from "../tablet/geometry.json" with { type: "json" };
import { newDb } from "../logic/storage.mjs";
import { rehearsal, distributionBlocks } from "../logic/distribution.mjs";
import { distributionSource, scopeCatalog, usesOntology, replayDecision } from "../logic/knowledge.mjs";
import { hiBoardTopics } from "../logic/hiboard.mjs";
import { routeQuestion, allCases, recipe } from "../logic/routing.mjs";
import { bindings } from "../logic/bindings.mjs";
import { compile, createMessage, receive } from "../logic/protocol.mjs";
import { tabletView } from "../ui/tablet.mjs";
import { distributionPanel } from "../ui/distribution.mjs";

function node(id, x = 0, y = 0, bundle = "com.ohos.sceneboard") {
  return {
    id,
    type: "Text",
    bundle,
    bounds: [x, y, x + 10, y + 10],
    window: "42",
    text: "private-title",
    value: "private-name",
  };
}
const envelope = (nodes) => ({
  op: "layout",
  ok: true,
  data: { screen: [0, 0, 1600, 2560], nodes, truncated: true, device: "private-device" },
});
test("layout projection only counts visible same-window service slots and never serializes texts", () => {
  const arr = [node("NegativeScreen-Intelligent_Stack_NegativeScreen")];
  for (const x of [20, 40, 60, 80]) {
    arr.push(node("OneService_Text_name", x, 50), node("OneService_Text_name", x, 90));
  }
  arr.push(node("OneService_Text_name", 12, 3000), node("OneService_Text_name", 500, 50, "other"));
  arr.push({ ...node("OneService_Text_name", 80, 2), window: "another" });
  const report = observe(envelope(arr));
  assert.equal(report.partial, true);
  assert.equal(report.screenKind, "HIBOARD");
  assert.deepEqual([report.rows, report.columns, report.serviceSlots], [2, 4, 8]);
  assert.doesNotMatch(JSON.stringify(report), /private|OneService|sceneboard|device/i);
  assert.equal(report.telemetry, "UNVERIFIED");
  const market = node("ServiceMarketPage_Text_title", 20, 200, "com.huawei.hmsapp.intelligent");
  assert.equal(observe(envelope([market])).screenKind, "SERVICE_MARKET");
  for (const malformed of [
    envelope([...arr, market]),
    envelope([arr[0], arr[0]]),
    envelope([null]),
    envelope([node("wrong")]),
    null,
    {},
  ]) {
    assert.equal(observe(malformed).screenKind, "UNKNOWN");
    assert.equal(observe(malformed).accepted, false);
  }
});
test("two entrances lead to the same page, and no observation can infer an upstream event", () => {
  const { frames } = evidence;
  assert.equal(frames.length, 6);
  const [top, scroll, more, mini, atomic, back] = frames.map((x) => x.layout);
  assert.deepEqual(top, back);
  assert.equal(top.header[1] - scroll.header[1], 580);
  assert.equal(more.screenKind, atomic.screenKind);
  assert.deepEqual(more.banner, atomic.banner);
  assert.equal(mini.actionColumns, 2);
  assert.equal(mini.partial, true);
  assert.equal(
    frames.every((x) => x.layout.accepted === false && x.layout.telemetry === "UNVERIFIED"),
    true,
  );
  assert.doesNotMatch(JSON.stringify(frames), /com\.|(dev|pg)-[0-9a-f]{8,}|@|file:\/\//i);
});
test("intermediate UI state may disappear between samples; an event is not an acceptance receipt", () => {
  assert.equal(sampleTimeline(1000).observed, false);
  assert.equal(sampleTimeline(500).observed, true);
  assert.equal(sampleTimeline(200).observed, true);
  assert.equal(changes.filter((x) => x.kind === "fallback").length, 1);
  assert.equal(sampleTimeline(200).verifiedBusinessResult, false);
  assert.throws(() => sampleTimeline(0));
});
test("the three synthetic cases are scoped, versioned and independently replayable", () => {
  const db = newDb();
  assert.equal(rehearsal.synthetic, true);
  assert.equal(rehearsal.confirmedPolicy, false);
  assert.equal(rehearsal.iri, distributionSource.iri);
  assert.equal(rehearsal.version, distributionSource.version);
  assert.ok(rehearsal.checks.every((x) => x.passed));
  for (const group of rehearsal.groups) {
    const r = db.reqs.find((r) => r.id === group.reqId);
    const { entry, topic } = hiBoardTopics.find((t) => t.reqId === r.id);
    assert.equal(r.service, "负一屏");
    assert.equal(r.topic, topic);
    assert.equal(entry.id, group.caseId);
    assert.equal(entry.history, group.history);
    assert.equal(recipe(entry).tools.includes("unavailable"), false);
    assert.ok(scopeCatalog(r, allCases(db)).some((x) => x.id === entry.id));
    assert.ok(usesOntology(r, distributionSource));
    assert.equal(routeQuestion(db, topic + "如何核验").reqId, r.id);
    assert.equal(routeQuestion(db, "核验 " + r.id + " " + topic).caseId, entry.id);
    assert.match(JSON.stringify(distributionBlocks(r, "本体怎么核验")), /对照样例/);
    for (const example of group.runs) {
      const frame = compile(distributionPanel(db, { hiGroup: r.id, hiRun: example.id }));
      assert.ok(JSON.stringify(frame.dataModel).includes(example.decision));
      assert.ok(receive(null, [createMessage("hiboard", frame)]).reachable.has("root"));
      assert.equal(example.accepted, false);
    }
    r.assets = bindings(r);
    r.assets.items = r.assets.items.filter((x) => x.kind !== "knowledge");
    assert.deepEqual(distributionBlocks(r, "查看本体"), []);
    assert.equal(routeQuestion(db, "核验 " + r.id + " " + topic).caseId, "");
  }
});
test("each tablet state produces a declarative surface without system actions", () => {
  for (const state of [
    ...evidence.frames.map((_, tabletIndex) => ({ tabletIndex })),
    { tabletCompare: true },
    { tabletCompare: true, tabletPeriod: 200, skipEvent: true },
  ]) {
    const layout = compile(tabletView(state));
    assert.ok(receive(null, [createMessage("tablet", layout)]).reachable.has("root"));
    for (const node of layout.components)
      if (node.action)
        assert.match(
          node.action.event.name,
          /^(?:delivery\.hiboard|tablet\.|onto\.show-distribution|replay\.open)/,
        );
  }
});
test("manual coupon counter follows the SHACL request constraint and SPARQL classifications", () => {
  for (const [requests, issuances, successEvents, expected] of [
    [0, 2, 1, "EVIDENCE_REQUIRED"],
    [1, 0, 0, "EVIDENCE_REQUIRED"],
    [2, 1, 1, "COUNTS_ALIGNED"],
    [1, 2, 2, "MULTIPLE_ISSUANCES"],
  ])
    assert.equal(replayDecision({ requests, issuances, successEvents }).code, expected);
});

test("two real recordings stay in separate workspaces and events reflect the correct binding", () => {
  const forReq = (reqId) => playbackContext({ reqId, id: "ws-" + reqId.toLowerCase() });
  const tablet = forReq("PG-233");
  const coupon = forReq("PG-242");
  assert.equal(capturedRequest(tablet.thread.id), "PG-233");
  assert.equal(capturedRequest(coupon.thread.id), "PG-242");
  assert.notEqual(coupon.thread.id, tablet.thread.id);
  assert.throws(() => forReq("PG-222"));
  for (const view of [coupon, tablet])
    for (const r of view.records) {
      const calls = r.trajectory.filter((x) => x.type === "tool/call");
      assert.equal(calls.length, 2);
      assert.ok(calls.every((x) => x.input.reqId === view.request.id));
      assert.equal(calls[1].tool, view === tablet ? "pg_tablet_layout" : "pg_coupon_check");
      assert.ok(
        r.trajectory.every((x) => x.sessionId === view.thread.id && x.workspaceId === view.thread.scope),
      );
    }
});
