import { readPath } from "./protocol.mjs";
export const blockCatalog = "urn:paymentgo:blocks:1";
export const tones = ["plain", "blue", "green", "amber", "red", "purple", "teal", "slate"];
export const labelFor = {
  heading: "标题",
  metrics: "指标组",
  chart: "趋势",
  table: "对照表",
  checklist: "复核清单",
  choice: "方案选择",
  steps: "步骤",
  bullets: "要点",
  pairs: "字段",
  note: "提示",
  split: "分栏",
  chips: "标签",
  hero: "业务摘要",
  tool: "阶段工具",
  people: "分工",
  versions: "版本",
  progress: "进度",
  code: "原文",
};
const aliases = {
  kpiGrid: "metrics",
  dataTable: "table",
  keyValueGrid: "pairs",
  toolChain: "steps",
  candidateList: "choice",
  sectionTitle: "heading",
  rawLine: "code",
  detailPanel: "bullets",
};
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const permitted = (k) => typeof k === "string" && !["constructor", "prototype", "__proto__"].includes(k);
const simple = (v, n = 600) =>
  String(typeof v === "object" && v !== null ? JSON.stringify(v) : (v ?? "")).slice(0, n);
function need(ok, msg) {
  if (!ok) throw new Error(msg);
}
function list(rows, n = 24) {
  need(Array.isArray(rows) && rows.length <= n, "请检查列表内容，最多 " + n + " 项");
  return rows;
}
const words = (rows, n = 24) => list(rows, n).map((item) => simple(item));
function recordOf(item) {
  if (!isObject(item)) return { label: simple(item), value: "", sub: "" };
  return {
    label: simple(item.label ?? item.name ?? item.title ?? item.id),
    value: simple(item.value ?? item.status ?? item.score),
    sub: simple(item.sub ?? item.detail ?? item.body ?? item.note ?? item.tool),
  };
}
const asNumber = (n) => Number.isFinite(n) && Math.abs(n) <= 1e14;
function cleanBlock(input, depth, budget) {
  need(isObject(input) && typeof input.type === "string", "每个区块都需要 type");
  need(depth <= 3 && ++budget.blocks <= 32, "分栏过深或区块数量超过上限");
  const type = Object.hasOwn(aliases, input.type) ? aliases[input.type] : input.type;
  const { title, body, text, tone } = input;
  const b = { type, title: simple(title, 128), tone: tones.includes(tone) ? tone : "plain" };
  switch (type) {
    case "split":
      b.cols = list(input.cols, 3).map((part) => list(part, 12).map((v) => cleanBlock(v, depth + 1, budget)));
      need(b.cols.length > 0, "分栏不能为空");
      break;
    case "metrics":
    case "steps":
    case "pairs":
    case "people":
    case "versions":
    case "tool":
    case "choice":
      b.items = list(input.items, 24).map(recordOf);
      if (body) b.body = simple(body);
      if (type === "tool") b.target = simple(input.target, 50);
      if (
        type === "choice" &&
        Number.isInteger(input.selected) &&
        input.selected >= 0 &&
        input.selected < b.items.length
      )
        b.selected = input.selected;
      break;
    case "table":
      b.columns = words(input.columns, 10);
      b.rows = list(input.rows, 24).map((r) => words(r, 10));
      need(b.columns.length && b.rows.every((r) => r.length === b.columns.length), "表格每行应与列名一一对应");
      budget.cells += b.rows.length * b.columns.length;
      need(budget.cells <= 400, "表格内容较多，请拆分为不同卡片");
      break;
    case "chart":
      b.points = list(input.points, 60).slice();
      need(b.points.length >= 2 && b.points.every(asNumber), "趋势图至少需要两个有效数字");
      if (input.labels) b.labels = words(input.labels, 60);
      break;
    case "checklist":
    case "bullets":
    case "chips":
      b.items = words(input.items ?? input.bullets ?? []);
      if (type === "checklist")
        b.checked = list(input.checked || []).filter((i) => Number.isInteger(i) && i >= 0 && i < b.items.length);
      break;
    case "progress":
      need(asNumber(input.value) && input.value >= 0 && input.value <= 100, "进度范围为 0 到 100");
      b.value = input.value;
      break;
    case "hero":
      b.badge = simple(input.badge, 60);
      b.value = simple(input.value, 50);
      b.caption = simple(input.caption, 60);
      b.tags = words(input.tags || [], 7);
      b.body = simple(body);
      break;
    case "heading":
    case "note":
    case "code":
      b.text = simple(text ?? body ?? input.value, 1600);
      break;
    default:
      return { type: "code", title: "待适配区块 · " + simple(type, 36), text: simple(input, 900), tone: "plain" };
  }
  return b;
}
export function cleanBlocks(blocks) {
  const budget = { blocks: 0, cells: 0 };
  const rows = list(blocks, 16);
  need(rows.length, "至少添加一个区块");
  return rows.map((b) => cleanBlock(b, 0, budget));
}
/** A data-driven surface uses a local catalog; state and messages are scoped by the caller, not by a model. */
export function blockSurface(surfaceId, blocks) {
  return [
    { version: "1.0", createSurface: { surfaceId, catalogId: blockCatalog } },
    { version: "1.0", updateDataModel: { surfaceId, path: "/", value: { blocks: cleanBlocks(blocks) } } },
    {
      version: "1.0",
      updateComponents: {
        surfaceId,
        components: [{ id: "root", component: "Blocks", blocks: { "@path": "/blocks" } }],
      },
    },
  ];
}
export function toLines(surfaceId, blocks) {
  return blockSurface(surfaceId, blocks)
    .map((row) => JSON.stringify(row))
    .join("\n");
}
function put(model, path, v) {
  if (!path || path === "/") return structuredClone(v);
  need(
    typeof path === "string" && path.length <= 180 && /^\/[\w-]+(?:\/[\w-]+)*$/.test(path),
    "仅支持现有字段的绝对路径",
  );
  const parts = path.slice(1).split("/");
  need(parts.every(permitted), "字段路径不合法");
  let out = model;
  for (const key of parts.slice(0, -1)) {
    need(out && typeof out === "object" && Object.hasOwn(out, key), "更新目标不存在");
    out = out[key];
  }
  const k = parts.at(-1);
  need(
    out &&
      typeof out === "object" &&
      (!Array.isArray(out) || (/^(0|[1-9]\d*)$/.test(k) && Number(k) <= out.length)),
    "数组下标无效",
  );
  if (v === null) {
    if (Array.isArray(out)) out.splice(Number(k), 1);
    else delete out[k];
  } else out[k] = structuredClone(v);
  return model;
}
function readJSON(source) {
  const raw = source
    .trim()
    .replace(/^```(?:jsonl|json|a2ui)?\s*/i, "")
    .replace(/\s*```$/, "");
  need(raw.length > 0 && raw.length <= 48000, "请提供不超过 48,000 字符的 JSON 或 JSONL");
  try {
    return JSON.parse(raw);
  } catch {
    return raw
      .split(/\r?\n/)
      .filter((v) => v.trim())
      .map((line, n) => {
        try {
          return JSON.parse(line);
        } catch {
          throw new Error("第 " + (n + 1) + " 行不是完整的 JSON");
        }
      });
  }
}
function fromTree(components, data) {
  const seen = new Set();
  function read(id, depth) {
    need(depth < 8 && !seen.has(id), "布局含有循环或重复引用");
    seen.add(id);
    const c = components.get(id);
    need(c, "找不到组件 " + simple(id, 36));
    const value = (v) =>
      isObject(v) && typeof (v["@path"] ?? v.path) === "string" ? readPath(data, v["@path"] ?? v.path) : v;
    if (c.component === "Blocks") return list(value(c.blocks), 16);
    if (c.component === "Column" || c.component === "Row") {
      const kids = list(c.children, 16).map((k) => read(k, depth + 1));
      return c.component === "Column" ? kids.flat() : [{ type: "split", cols: kids }];
    }
    if (c.component === "Text") return [{ type: "note", text: value(c.text) }];
    if (c.component === "Heading") return [{ type: "heading", title: value(c.text) }];
    if (c.component === "Meter") return [{ type: "progress", title: value(c.label), value: value(c.value) }];
    if (c.component === "Block") return [value(c.block)];
    return [{ type: "code", title: "未注册组件 · " + simple(c.component, 40), text: simple(c, 800) }];
  }
  return cleanBlocks(read("root", 0));
}
/** Accept an authored layout, or the next batch for exactly the previous surface. No arbitrary actions. */
export function parsePanel(source, prior) {
  const payload = typeof source === "string" ? readJSON(source) : source;
  if (isObject(payload) && payload.blocks) return { blocks: cleanBlocks(payload.blocks) };
  const batch = Array.isArray(payload) ? payload : [payload];
  if (batch.every((x) => isObject(x) && x.type)) return { blocks: cleanBlocks(batch) };
  need(batch.length > 0 && batch.length <= 48, "消息数量不合适");
  let id = prior?.id,
    model = structuredClone(prior?.model || {}),
    components = new Map(prior?.components || []);
  for (const msg of batch) {
    need(isObject(msg) && (!msg.version || msg.version === "1.0"), "请使用 A2UI 1.0 消息");
    const names = Object.keys(msg).filter((k) => k !== "version");
    need(names.length === 1, "每行应只有一个消息类型");
    const name = names[0],
      body = msg[name];
    need(
      isObject(body) && typeof body.surfaceId === "string" && /^[a-zA-Z0-9_:.\-]{1,120}$/.test(body.surfaceId),
      "请提供有效的 surfaceId",
    );
    if (name === "createSurface") {
      need(!id, "已有界面，请先删除或开启新卡片");
      id = body.surfaceId;
      model = structuredClone(body.dataModel || {});
      if (body.catalogId)
        need(
          [
            blockCatalog,
            "urn:paymentgo:workbench:1",
            "https://paymentgo.example/a2ui/0.9/desk_catalog.json",
          ].includes(body.catalogId),
          "不能加载外部组件目录",
        );
    } else need(id && body.surfaceId === id, "更新只能发给当前会话的同一张卡片");
    if (name === "deleteSurface") {
      id = null;
      model = {};
      components.clear();
      continue;
    }
    if (name === "updateDataModel") {
      need(Object.hasOwn(body, "value"), "缺少更新值");
      model = put(model, body.path, body.value);
    } else if (name === "updateComponents" || name === "createSurface") {
      const keys = new Set();
      for (const c of list(body.components || [], 80)) {
        need(
          c && typeof c.id === "string" && permitted(c.id) && !keys.has(c.id) && typeof c.component === "string",
          "组件 ID 不可用或重复",
        );
        keys.add(c.id);
        components.set(c.id, c);
      }
    } else throw new Error("不支持的消息类型");
  }
  if (!id) return { deleted: true, blocks: [] };
  need(components.size <= 80 && JSON.stringify(model).length <= 60000, "当前卡片内容过长");
  return { id, model, components: [...components], blocks: fromTree(components, model) };
}
export function isPanelText(query) {
  return /^(?:```(?:a2ui|jsonl?|csv)\s|\{[^]*\}|\[[^]*\]|\|.+?\|\s*\n|[-*]\s*\[[ xX]\]|[^\n,]+(?:,|\t)[^\n]+\n)/.test(
    query.trim(),
  );
}
