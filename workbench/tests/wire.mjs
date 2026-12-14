/**
 * Validate PaymentGo JSON or JSONL captures against the official A2UI 1.0 schemas.
 * Keep the four upstream files outside this repo. No request leaves this process.
 * node tests/wire.mjs --schemas /absolute/path/to/specification/v1_0/json [--wire file | --sample]
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import Ajv from "ajv/dist/2020.js";
import {
  catalogId,
  fields,
  compile,
  createMessage,
  changes,
  receive,
  eventFor,
  removeMessage,
  readPath,
} from "../logic/protocol.mjs";
import { blockCatalog, blockSurface, labelFor, parsePanel, tones, toLines } from "../logic/panels.mjs";
import { demoIssues, demoRequests, stages } from "../logic/domain.mjs";
import { modelId, overviewBlocks } from "../logic/scenes.mjs";
import { panelView } from "../ui/blocks.mjs";
import { btn, col, txt } from "../ui/dsl.mjs";

const base = "https://a2ui.org/specification/v1_0/";
const workbench = read(new URL("../schema/catalog.json", import.meta.url));
const blocks = read(new URL("../schema/blocks.json", import.meta.url));
const defaultWire = fileURLToPath(new URL("../dist/wire.json", import.meta.url));
const usage = "node tests/wire.mjs --schemas DIR [--wire FILE | --sample]";
const kinds = ["createSurface", "updateComponents", "updateDataModel", "deleteSurface", "action"];

function read(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(path + " — " + error.message, { cause: error });
  }
}

/** Accept a browser capture array, a single message or the panel editor's JSONL export. */
export function messagesFrom(raw) {
  const text = raw.trim();
  try {
    const payload = JSON.parse(text);
    return Array.isArray(payload) ? payload : [payload];
  } catch (error) {
    if (text.startsWith("[")) throw error;
  }
  const messages = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try {
      messages.push(JSON.parse(line));
    } catch (error) {
      throw new Error("Invalid JSONL at line " + (index + 1), { cause: error });
    }
  }
  return messages;
}

// PaymentGo emits ISO timestamps with an explicit timezone. Reject date-only and normalized invalid days.
function timestamp(value) {
  const parts = /^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/i.exec(value);
  return Boolean(
    parts && Number.isFinite(Date.parse(value)) && new Date(parts[1]).toISOString().startsWith(parts[1]),
  );
}

/** Pair each editor export with its independently compiled workbench UI and one real component action. */
export function phaseSamples() {
  const requests = demoRequests();
  const db = { issues: demoIssues(), reviews: {} };
  return Object.keys(stages).map((stage) => {
    const req = requests.find((r) => r.stage === stage);
    const id = modelId(req);
    const panel = overviewBlocks(db, req, { history: [] });
    const lines = toLines(id, panel);
    const wire = messagesFrom(lines);
    assert.deepEqual(wire, blockSurface(id, panel));
    const restored = parsePanel(lines);
    assert.deepEqual(restored.blocks, panel);
    const view = panelView(restored.blocks, {}, { id: req.id, location: "overview", phase: stage });
    const layout = compile(view);
    const frameId = "workbench-" + id;
    const open = createMessage(frameId, layout);
    const state = receive(null, [open]);
    const button = layout.components.find((c) => c.component === "Button" && !c.disabled);
    return {
      stage,
      lines,
      messages: [
        wire[0],
        open,
        ...wire.slice(1),
        eventFor(state, button.id),
        removeMessage(id),
        removeMessage(frameId),
      ],
    };
  });
}

function sample() {
  const id = "sample";
  const before = compile(col("panel", txt("查看需求"), btn("详情", "workspace.open", { id: "PG-243" })));
  const after = compile(col("panel", txt("查看会话"), btn("详情", "tab.open", { id: "PG-243", kind: "session" })));
  const messages = [createMessage(id, before), ...changes(id, before, after)];
  const frame = receive(null, messages);
  const button = after.components.find((c) => c.component === "Button");
  return [
    ...messages,
    eventFor(frame, button.id),
    removeMessage(id),
    ...phaseSamples().flatMap((v) => v.messages),
  ];
}

function compareCatalogs() {
  assert.equal(workbench.catalogId, catalogId);
  assert.equal(blocks.catalogId, blockCatalog);
  assert.deepEqual(
    Object.keys(workbench.components).sort(),
    Object.keys(fields).sort(),
    "Catalog component list differs from the renderer",
  );
  for (const [name, props] of Object.entries(fields)) {
    const keys = ["component", "cls", ...props.split(" ").filter(Boolean)];
    assert.deepEqual(
      Object.keys(workbench.components[name].properties).sort(),
      keys.sort(),
      "Catalog fields differ for " + name,
    );
  }
  const rules = blocks.$defs.BlockValue;
  assert.deepEqual(rules.oneOf.flatMap((rule) => rule.properties.type.enum).sort(), Object.keys(labelFor).sort());
  assert.deepEqual(rules.properties.tone.enum, tones);
}

// Each catalog needs its own Ajv registry because both upstream schemas resolve the same catalog.json URI.
function validators(official, catalog) {
  const ajv = new Ajv({
    allErrors: true,
    strictTypes: false,
    keywords: ["catalogId", "protocolVersion", "components", "returnType"],
    formats: { "date-time": timestamp },
  });
  ajv.addSchema(official.common_types);
  const definition = ajv.compile(official.catalog_definition);
  if (!definition(catalog)) throw new Error(catalog.catalogId + " — " + ajv.errorsText(definition.errors));
  assert.equal(catalog.protocolVersion, "1.0");
  ajv.addSchema(catalog, base + "catalog.json");
  const down = ajv.compile(official.agent_to_renderer);
  const up = ajv.compile(official.renderer_to_agent);

  function schemaRef(name, value, path) {
    const validate = ajv.getSchema(catalog.$id + "#/" + name);
    if (!validate(value)) {
      const errors = validate.errors.slice(0, 4);
      throw new Error(path + " — " + ajv.errorsText(errors));
    }
  }

  function checkWire(message, kind) {
    const body = message[kind];
    const check = kind === "action" ? up : down;
    if (!check(message)) {
      // Limit errors to the actual component type, not every alternative in anyComponent.oneOf.
      if (Array.isArray(body?.components)) {
        for (const [index, item] of body.components.entries()) {
          const where = "/" + kind + "/components/" + index;
          if (!Object.hasOwn(catalog.components, item?.component)) throw new Error(where + " — unknown component");
          schemaRef("components/" + item.component, item, where + " (" + item.component + ")");
        }
      }
      const details = check.errors
        .filter((e) => e.instancePath || e.params.missingProperty === "version")
        .map((e) => (e.instancePath || "/") + " " + e.message + " " + JSON.stringify(e.params));
      throw new Error([...new Set(details)].slice(0, 3).join(" | ") || ajv.errorsText(check.errors));
    }
    if (kind === "action") {
      if (catalog === blocks) throw new Error("Panel exports cannot invoke workbench actions");
      schemaRef("$defs/Context", body.context, "/action/context");
    }
    if (
      Array.isArray(body.components) &&
      body.components.some((c) => c["@catalogId"] !== undefined && c["@catalogId"] !== catalog.catalogId)
    )
      throw new Error("Cross-catalog component override");
    if (catalog === blocks) {
      // Validate exported block lists even when a later update replaces the whole data model.
      if (kind === "createSurface" && body.dataModel?.blocks !== undefined)
        schemaRef("$defs/BlockList", body.dataModel.blocks, "/createSurface/dataModel/blocks");
      if (kind === "updateDataModel") {
        if ((body.path ?? "/") === "/" && body.value?.blocks !== undefined)
          schemaRef("$defs/BlockList", body.value.blocks, "/updateDataModel/value/blocks");
        if (body.path === "/blocks" && body.value !== null)
          schemaRef("$defs/BlockList", body.value, "/updateDataModel/value");
      }
    }
  }

  // The transport schema deliberately leaves dataModel open. Check resolved bindings against the local types.
  function checkPanel(batch) {
    let panel;
    for (let i = 0; i < batch.length; i += 48) panel = parsePanel(batch.slice(i, i + 48), panel);
    for (const [id, c] of panel.components) {
      for (const key of Object.keys(catalog.components[c.component].properties)) {
        const path = c[key]?.["@path"];
        if (path === undefined) continue;
        const resolved = readPath(panel.model, path);
        if (resolved?.["@path"] !== undefined) throw new Error(id + "." + key + " must resolve to a value");
        schemaRef("components/" + c.component + "/properties/" + key, resolved, id + "." + key + " at " + path);
      }
    }
  }
  return { checkWire, checkPanel };
}

/** One validator pair handles independent, possibly interleaved workbench and panel captures. */
export function wireValidator(directory) {
  compareCatalogs();
  const official = {};
  for (const name of ["common_types", "catalog_definition", "agent_to_renderer", "renderer_to_agent"]) {
    const source = read(join(directory, name + ".json"));
    assert.equal(source.$id, base + name + ".json", "Unexpected A2UI schema id for " + name);
    official[name] = source;
  }
  const byCatalog = new Map([workbench, blocks].map((c) => [c.catalogId, validators(official, c)]));
  return (messages, source = "capture") => {
    if (!Array.isArray(messages) || !messages.length) throw new Error(source + " — expected at least one message");
    const live = new Map(),
      counts = {},
      byId = {};
    let index = 0;
    const finish = (frame) => {
      if (frame.pending?.some((m) => m.createSurface?.components || m.updateComponents)) {
        index = frame.last;
        byCatalog.get(blockCatalog).checkPanel(frame.pending);
      }
    };
    try {
      for (const [position, message] of messages.entries()) {
        index = position;
        const names = Object.keys(message ?? {}).filter((k) => k !== "version");
        const kind = names[0];
        if (names.length !== 1 || !kinds.includes(kind))
          throw new Error("Expected one supported message key and version");
        const payload = message[kind],
          id = payload?.surfaceId;
        if (kind === "createSurface") {
          if (live.has(id)) throw new Error("Surface already exists");
          if (!byCatalog.has(payload?.catalogId)) throw new Error("Unsupported catalogId");
          live.set(id, { catalog: payload.catalogId, pending: payload.catalogId === blockCatalog ? [] : null });
        }
        const frame = live.get(id);
        if (!frame) throw new Error("Missing createSurface for " + kind);
        byCatalog.get(frame.catalog).checkWire(message, kind);
        if (kind === "deleteSurface") {
          finish(frame);
          live.delete(id);
        } else if (frame.pending) {
          frame.last = position;
          frame.pending.push(message);
        }
        counts[kind] = (counts[kind] ?? 0) + 1;
        byId[frame.catalog] = (byId[frame.catalog] ?? 0) + 1;
      }
      for (const frame of live.values()) finish(frame);
    } catch (error) {
      throw new Error(source + "[" + index + "] — " + error.message, {
        cause: error,
      });
    }
    return { counts, byId };
  };
}

function main() {
  const { values } = parseArgs({
    options: {
      schemas: { type: "string" },
      wire: { type: "string" },
      sample: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) return console.log(usage);
  if (!values.schemas || (values.wire && values.sample)) throw new Error(usage);
  const validate = wireValidator(values.schemas);
  const file = values.wire ?? (!values.sample && existsSync(defaultWire) ? defaultWire : null);
  const source = file ?? "built-in sample (5 delivery phases, no browser capture checked)";
  const messages = file === null ? sample() : messagesFrom(readFileSync(file === "-" ? 0 : file, "utf8"));
  const { counts, byId } = validate(messages, source);
  console.log("A2UI 1.0 · " + messages.length + " messages", source, counts);
  for (const c of [workbench, blocks])
    console.log(
      c.catalogId +
        " · " +
        Object.keys(c.components).length +
        " components · " +
        (byId[c.catalogId] ?? 0) +
        " messages",
    );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main();
  } catch (error) {
    console.error("Wire validation failed:", error.message);
    process.exitCode = 1;
  }
}
