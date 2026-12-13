import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createVisibleTabGate } from "./visible-tab.mjs";
import { record, verify } from "./runtime-lock.mjs";
const bind = {
  businessId: "wallet",
  memberId: "demo",
  sessionId: "S-01",
  windowId: "W-2",
  tabId: "T-4",
  viewId: "V-6",
  documentId: "D-9",
};
function fixture() {
  let page = { ...bind, visible: true, foreground: true },
    generation = 0;
  const host = {
    currentView: () => page,
    blockNow: (_, g) => {
      generation = g;
      return true;
    },
    grantFromUI: (_, g) => {
      generation = g;
      return true;
    },
    dispatchRead: async (job) => {
      job.assertVisible();
      assert.equal(job.generation, generation);
      return "ST-482";
    },
  };
  const gate = createVisibleTabGate(host, bind);
  return { gate, host, page };
}
test("one foreground document, named reads and explicit resume", async () => {
  const { gate } = fixture();
  await assert.rejects(gate.read("readStory"), /not-agent/);
  gate.allowByUser();
  assert.equal(await gate.read("readStory"), "ST-482");
  await assert.rejects(gate.read("write"), /unsupported/);
  gate.pause();
  await assert.rejects(gate.read("readStatus"), /not-agent/);
  gate.allowByUser();
  await gate.read("readEvidence");
  gate.invalidate();
  assert.throws(gate.allowByUser, /closed/);
});
test("manual takeover fences delayed work even when the host replies late", async () => {
  const { gate, host } = fixture();
  const latch = Promise.withResolvers();
  let job;
  host.dispatchRead = async (input) => {
    job = input;
    return latch.promise;
  };
  gate.allowByUser();
  const result = gate.read("readStory");
  gate.takeOver();
  assert(job.signal.aborted);
  assert.throws(job.assertVisible, /changed/);
  assert.throws(gate.allowByUser, /unsettled/);
  latch.resolve("outdated");
  await assert.rejects(result, /changed/);
  assert.equal(gate.status().owner, "human");
  assert.equal(gate.history().at(-1).kind, "discarded");
});
test("window, view, document, business, member or focus changes stop execution", async () => {
  for (const k of [...Object.keys(bind), "foreground", "visible"]) {
    const { gate, page } = fixture();
    gate.allowByUser();
    page[k] = false;
    await assert.rejects(gate.read("readStatus"), /changed/);
    assert.equal(gate.status().owner, "human");
  }
});
test("a failed native stop never reports a successful handoff", () => {
  const { gate, host } = fixture();
  gate.allowByUser();
  host.blockNow = () => false;
  assert.throws(gate.takeOver, /unconfirmed/);
  assert.equal(gate.status().owner, "unconfirmed");
  assert.throws(gate.allowByUser, /rebind/);
});
test("only named staged files, fixed versions and matching digests pass", async () => {
  const root = await mkdtemp(join(tmpdir(), "pg-fixture-"));
  try {
    const artifacts = ["host", "node", "dsh", "profile", "plugin"].map((kind) => ({
      kind,
      name: kind,
      version: "0.1.0",
      path: kind + ".fixture",
    }));
    for (const a of artifacts) await writeFile(join(root, a.path), "synthetic data " + a.name);
    const plan = { arch: "x64", artifacts };
    const lock = await record(root, plan);
    assert.equal(await verify(root, lock), 5);
    await writeFile(join(root, "node.fixture"), "changed");
    await assert.rejects(verify(root, lock), /digest-mismatch/);
    await assert.rejects(record(root, { ...plan, artifacts: artifacts.slice(1) }), /missing-host/);
    await assert.rejects(
      record(root, { ...plan, artifacts: [{ ...artifacts[0], version: "latest" }] }),
      /pin-each/,
    );
    await assert.rejects(
      record(root, { ...plan, artifacts: [{ ...artifacts[0], path: "../outside" }] }),
      /relative/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
