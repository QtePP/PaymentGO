import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { contractFixture } from "./realflow-fixture.mjs";
import { companyBoard, flowIndex } from "../realflow/board.mjs";
import { workSelection } from "../realflow/selection.mjs";
import { flowSample } from "../realflow/sample.mjs";
import { readBoard, wiseContextEvent } from "../realflow/read.mjs";
import { createMemoryServer } from "../memory/server.mjs";

const t0 = Date.parse("2026-12-14T06:01:02Z");
const fixture = () => contractFixture(t0);
test("both services point to the same distinct ticket and changes do not alter reader data", () => {
  const packet = fixture(),
    board = companyBoard(packet, t0),
    index = flowIndex(board);
  assert.equal(board.items.length, 1);
  assert.equal(index.get("cloud").requirements[0], index.get("edge").requirements[0]);
  packet.items[0].title = "later";
  assert.equal(board.items[0].title, "联调验证");
  assert.equal(flowIndex(flowSample()).size, 7);
  assert.deepEqual(companyBoard(flowSample(), t0), { state: "invalid" });
});
test("todo-only facts cannot fill in a missing stage, service or baseline", () => {
  const packet = fixture();
  Object.assign(packet, { scope: "todo", todoCount: 5, services: [] });
  Object.assign(packet.items[0], { stage: null, artifacts: [], serviceIds: [] });
  assert.deepEqual(companyBoard(packet, t0), packet);
  packet.items = [];
  packet.todoCount = 0;
  assert.deepEqual(companyBoard(packet, t0), packet);
});
test("mixed sources, unverified fields and contradictory identities invalidate the whole packet", () => {
  for (const mutate of [
    (p) => (p.mode = "sample"),
    (p) => (p.extra = "not allowed"),
    (p) => (p.services[0].type = "invalid"),
    (p) => (p.source = "sample"),
    (p) => (p.items[0].source = "sample"),
    (p) => (p.services[0].source = "sample"),
    (p) => (p.items[0].artifacts[0].source = "sample"),
    (p) => delete p.items[0].fetchedAt,
    (p) => (p.items[0].artifacts[0].status = "passed"),
    (p) => (p.items[0].stage = ["test"]),
    (p) => (p.items[0].artifacts[0].updatedAt = p.expiresAt),
    (p) => (p.services[0].name = ""),
    (p) => p.services.push(p.services[0]),
    (p) => p.items.push(p.items[0]),
    (p) => p.items[0].artifacts.push(p.items[0].artifacts[0]),
    (p) => (p.items[0].receiptRef = ""),
    (p) => p.items[0].serviceIds.push("missing"),
    (p) => p.items[0].serviceIds.push("cloud"),
    (p) => (p.items[0].serviceIds = null),
    (p) => (p.items[0].id = "RR123"),
    (p) => (p.items[0].fetchedAt = "2026-02-31T00:00:00Z"),
    (p) => (p.fetchedAt = p.expiresAt),
    (p) => (p.expiresAt = new Date(t0 + 300001).toISOString()),
    (p) => (p.todoCount = -1),
    (p) => (p.items[0].artifacts[0].fetchedAt = new Date(t0 - 300000).toISOString()),
  ]) {
    const packet = fixture();
    mutate(packet);
    assert.deepEqual(companyBoard(packet, t0), { state: "invalid" }, String(mutate));
  }
  assert.deepEqual(companyBoard(fixture(), t0 + 60_000), { state: "expired" });
});
test("no stale response or provider exception carries last-known rows to the UI", async () => {
  for (const state of ["unauthenticated", "stale", "blocked", "unavailable", "expired", "invalid"]) {
    assert.deepEqual(await readBoard(() => ({ ...fixture(), state })), { state });
  }
  assert.deepEqual(await readBoard(), { state: "unconfigured" });
  assert.deepEqual(
    await readBoard(() => {
      throw Error("private details");
    }),
    { state: "unavailable" },
  );
  let interrupted = false;
  const result = await readBoard(
    ({ signal }) => new Promise(() => signal.addEventListener("abort", () => (interrupted = true))),
    { timeoutMs: 10 },
  );
  assert.deepEqual(result, { state: "unavailable" });
  assert.equal(interrupted, true);
});
test("work memory maps only approved matching platform evidence for review", () => {
  const packet = fixture();
  const project = (kind, ref, overrides = {}) => {
    const event = { eventId: "ev1", ticket: "SR123", kind, ref, fetchedAt: packet.fetchedAt };
    return wiseContextEvent(packet, event, { ...event, confirmed: true, ...overrides }, t0);
  };
  assert.equal(project("stage", "test").effect, "review-only");
  assert.equal(project("stage", "test", { confirmed: false }), null);
  assert.equal(project("stage", "test", { ticket: "AR55" }), null);
  assert.equal(project("stage", "development"), null);
  assert.equal(project("receipt", "D1"), null);
  packet.items[0].receiptRef = "rcpt1";
  assert.equal(project("receipt", "rcpt1").source, "wisedevops");
  assert.equal(project("baseline", "B1"), null);
  packet.items[0].artifacts[1].status = "ready";
  assert.equal(project("baseline", "B1").ref, "B1");
  packet.mode = "sample";
  assert.equal(project("stage", "test"), null);
});
test("only the protected GET route reaches the host reader and the old memory API stays separate", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "flow-test-"));
  let reads = 0;
  const app = createMemoryServer({
    html: "<body></body>",
    home,
    readWiseDevOps: () => {
      reads++;
      return fixture();
    },
    now: () => t0,
  });
  const base = await app.start();
  t.after(async () => {
    await app.close();
    rmSync(home, { recursive: true, force: true });
  });
  const url = base + "/v1/wisedevops/board";
  const html = await (await fetch(base)).text();
  const headers = { "X-PaymentGo": html.match(/data-local-memory="([^"]+)"/)[1] };
  assert.equal((await fetch(url)).status, 403);
  assert.equal(
    (await fetch(url, { headers: { ...headers, Origin: "https://example.invalid" } })).status,
    403,
  );
  assert.equal((await fetch(url, { headers, method: "POST" })).status, 404);
  assert.equal((await fetch(url + "?scope=department", { headers })).status, 404);
  assert.equal(reads, 0);
  const response = await fetch(url, { headers });
  assert.deepEqual(await response.json(), fixture());
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(reads, 1);
  assert.equal((await (await fetch(base + "/v1/state", { headers })).json()).mode, "demo");
});
test("service switches keep shared requirements, remember each service and handle unassigned tickets", () => {
  const current = workSelection(flowSample(), { serviceId: "commute", requirementId: "SR-DEMO-217" });
  assert.deepEqual(
    current.choices.map((r) => r.id),
    ["SR-DEMO-217", "AR-DEMO-304", "SR-DEMO-226"],
  );
  assert.equal(current.selectRequirement("SR-DEMO-226"), true);
  current.selectService("feed");
  assert.equal(current.item.id, "SR-DEMO-226");
  current.selectRequirement("AR-DEMO-304");
  current.selectService("commute");
  assert.equal(current.item.id, "SR-DEMO-226");
  current.selectService("feed");
  assert.equal(current.item.id, "AR-DEMO-304");
  current.selectRequirement("SR-DEMO-252");
  assert.equal(current.service.id, "wallet");
  current.selectRequirement("SR-DEMO-261");
  assert.equal(current.service, undefined);
  assert.equal(current.item.id, "SR-DEMO-261");
  const before = current.ids;
  assert.equal(current.selectRequirement("unknown"), false);
  assert.equal(current.selectService("missing"), false);
  assert.deepEqual(current.ids, before);
});
test("a service without any requirement never inherits another service's ticket", () => {
  const packet = fixture();
  packet.items[0].serviceIds = ["cloud"];
  const current = workSelection(packet);
  current.selectService("edge");
  assert.equal(current.item, undefined);
  assert.equal(current.choices.length, 0);
  current.selectService("cloud");
  assert.equal(current.item.id, "SR123");
});
