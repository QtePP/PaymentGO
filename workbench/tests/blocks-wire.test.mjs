import { test } from "node:test";
import assert from "node:assert/strict";
import { messagesFrom, phaseSamples, wireValidator } from "./wire.mjs";
import { demoIssues, demoRequests, stages } from "../logic/domain.mjs";
import { samples, inferBlocks } from "../logic/auto-blocks.mjs";
import { overviewBlocks, workBlocks, evidenceBlocks } from "../logic/scenes.mjs";
import { blockCatalog, labelFor, parsePanel, toLines } from "../logic/panels.mjs";
import { catalogId, compile, createMessage, receive, removeMessage } from "../logic/protocol.mjs";
import { panelView } from "../ui/blocks.mjs";

// Set A2UI_SCHEMAS to the verified local directory to include official wire checks without network access.
const validate = process.env.A2UI_SCHEMAS ? wireValidator(process.env.A2UI_SCHEMAS) : null;

test("each phase exports JSONL and dispatches UI events only on a separate workbench surface", () => {
  const phases = phaseSamples();
  assert.deepEqual(
    phases.map((v) => v.stage),
    Object.keys(stages),
  );
  const lines = phases.map((v) => v.lines).join("\r\n\r\n");
  const exported = messagesFrom("\ufeff" + lines);
  assert.equal(exported.length, phases.length * 3);
  assert.deepEqual(messagesFrom(JSON.stringify(exported)), exported);
  assert.throws(() => messagesFrom(lines + "\n{broken"), /Invalid JSONL at line/);
  for (const { messages } of phases) {
    const [layout, ui] = messages;
    assert.equal(layout.createSurface.catalogId, blockCatalog);
    assert.equal(ui.createSurface.catalogId, catalogId);
    assert.notEqual(layout.createSurface.surfaceId, ui.createSurface.surfaceId);
    assert.equal(messages.find((m) => m.action).action.surfaceId, ui.createSurface.surfaceId);
  }
  validate?.(exported);
  validate?.(phases.flatMap((v) => v.messages));
});

test("all delivery layouts, imported examples and block types round-trip into the 16 component workbench", () => {
  const db = { issues: demoIssues(), reviews: {} };
  const cases = demoRequests().flatMap((req) => {
    const ws = { history: [] };
    return [overviewBlocks(db, req, ws), workBlocks(req, ws), evidenceBlocks(req, db)];
  });
  cases.push(...samples.map((s) => inferBlocks(s.raw)), [
    { type: "chips", items: ["端侧", "云侧"] },
    { type: "code", text: "示例回执" },
    { type: "pairs", items: [{ label: "次数", value: 2 }] },
    { type: "progress", value: 96 },
    { type: "bullets", items: ["复核回执", "等待确认"] },
  ]);
  const seen = new Set();
  function collect(block) {
    seen.add(block.type);
    block.cols?.flat().forEach(collect);
  }
  const messages = [];
  for (const [index, panel] of cases.entries()) {
    const id = "export-" + index,
      ui = "view-" + index;
    const lines = toLines(id, panel);
    const restored = parsePanel(lines);
    restored.blocks.forEach(collect);
    const layout = createMessage(ui, compile(panelView(restored.blocks, {}, { id: "sample" })));
    assert.ok(receive(null, [layout]).reachable.has("root"));
    messages.push(...messagesFrom(lines), layout, removeMessage(id), removeMessage(ui));
  }
  assert.deepEqual([...seen].sort(), Object.keys(labelFor).sort());
  validate?.(messages);
});

test("an authored tree combines rows, columns, headings, text, meters and block bindings", () => {
  const surfaceId = "tree";
  const create = {
    version: "1.0",
    createSurface: {
      surfaceId,
      catalogId: blockCatalog,
      components: [
        { id: "root", component: "Column", children: ["heading", "row", "group", "single"] },
        { id: "heading", component: "Heading", text: { "@path": "/title" } },
        { id: "row", component: "Row", children: ["left", "right"] },
        { id: "left", component: "Text", text: "执行中" },
        { id: "right", component: "Meter", value: { "@path": "/value" }, label: "进度" },
        { id: "group", component: "Blocks", blocks: { "@path": "/blocks" } },
        { id: "single", component: "Block", block: { type: "checklist", items: ["人工复核"] } },
      ],
      dataModel: { title: "测试", value: 30, blocks: [{ type: "progress", value: 90 }] },
    },
  };
  const patch = { version: "1.0", updateDataModel: { surfaceId, path: "/value", value: 50 } };
  const panel = parsePanel([create, patch]);
  assert.equal(panel.blocks[1].cols[1][0].value, 50);
  assert.equal(panel.blocks[2].value, 90);
  assert.equal(panel.blocks[3].type, "checklist");
  validate?.([create, patch]);
});

if (validate)
  test("catalog routing rejects stale updates, invalid bound data and forged actions", () => {
    const { lines, messages } = phaseSamples()[0];
    const panel = messagesFrom(lines);
    const surfaceId = panel[0].createSurface.surfaceId;
    const forged = structuredClone(messages.find((m) => m.action));
    forged.action.surfaceId = surfaceId;
    assert.throws(() => validate([...panel, forged]), /cannot invoke/);
    assert.throws(() => validate([...panel, removeMessage(surfaceId), panel[1]]), /Missing createSurface/);
    assert.throws(() => validate([...panel, panel[0]]), /already exists/);
    const wrong = structuredClone(panel);
    wrong[0].createSurface.catalogId = catalogId;
    assert.throws(() => validate(wrong), /unknown component/);
    const extra = structuredClone(panel);
    extra[1].updateDataModel.value.blocks[0].action = { event: { name: "tab.open", context: {} } };
    assert.throws(() => validate([...extra, panel[1]]), /value\/blocks/);
    const broken = structuredClone(panel);
    broken[2].updateComponents.components[0].blocks = { "@path": "/missing" };
    assert.throws(() => validate(broken), /数据字段不可用/);
  });
