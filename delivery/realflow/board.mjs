/** PaymentGo read model. Adapters provide normalized facts, never raw portal responses. */
export const flowStages = {
  requirement: ["需求", ["proposal"]],
  design: ["方案", ["design", "api", "spec"]],
  development: ["开发", ["ark", "java"]],
  test: ["测试", ["appTest", "apiTest", "report"]],
  baseline: ["基线", ["baseline"]],
};
export const flowKinds = {
  proposal: "PRD / 提案",
  design: "SE 方案",
  api: "API 定义",
  spec: "规格说明",
  ark: "ArkTS Story",
  java: "Java Story",
  appTest: "端侧材料",
  apiTest: "APITest 报告",
  report: "测试报告",
  baseline: "平台基线",
};
export const flowStates = {
  blocked: "受阻",
  review: "待评审",
  working: "进行中",
  pending: "待开始",
  unknown: "未核实",
  ready: "已就绪",
};
export const flowTypes = { ark: "ArkTS", java: "Java", shared: "公共组件" };
const flowMissing = [
  "unconfigured",
  "unauthenticated",
  "stale",
  "blocked",
  "expired",
  "unavailable",
  "invalid",
];
const flowId = (x) => typeof x === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(x);
const flowText = (x) =>
  typeof x === "string" && x.trim().length && x.length <= 160 && !/[\u0000-\u001f]/.test(x);
const flowKeys = (item, keys) =>
  item &&
  typeof item === "object" &&
  !Array.isArray(item) &&
  Object.keys(item).length === keys.length &&
  keys.every((k) => Object.hasOwn(item, k));
const flowUnique = (rows, key) => Array.isArray(rows) && new Set(rows.map(key)).size === rows.length;
const flowEnum = (group, x) => typeof x === "string" && Object.hasOwn(group, x);
const flowTime = (t) =>
  typeof t === "string" &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(t) &&
  Number.isFinite(Date.parse(t)) &&
  new Date(t).toISOString() === t.replace(/(:\d\d)Z$/, "$1.000Z");

/** One acquisition, one authorized scope. Never return a partial or stale board on validation failure. */
export function companyBoard(packet, now = Date.now()) {
  const invalid = { state: "invalid" };
  if (flowMissing.includes(packet?.state)) return { state: packet.state };
  if (
    !flowKeys(packet, [
      "state",
      "mode",
      "source",
      "fetchedAt",
      "expiresAt",
      "scope",
      "todoCount",
      "services",
      "items",
    ]) ||
    packet.mode !== "company" ||
    packet.source !== "wisedevops" ||
    packet.state !== "ok" ||
    !["todo", "department"].includes(packet.scope) ||
    (packet.scope === "todo"
      ? !Number.isSafeInteger(packet.todoCount) || packet.todoCount < 0
      : packet.todoCount !== null) ||
    !flowTime(packet.fetchedAt) ||
    !flowTime(packet.expiresAt) ||
    Date.parse(packet.fetchedAt) > now ||
    Date.parse(packet.expiresAt) <= Date.parse(packet.fetchedAt)
  )
    return invalid;
  if (Date.parse(packet.expiresAt) <= now) return { state: "expired" };
  const { services, items } = packet;
  if (!flowUnique(services, (s) => s?.id) || !flowUnique(items, (r) => r?.id)) return invalid;
  const deadline = Date.parse(packet.expiresAt);
  const fresh = (item) => deadline <= Date.parse(item.fetchedAt) + 5 * 60_000;
  if (!fresh(packet)) return invalid;
  const validSource = (item) =>
    item.source === "wisedevops" &&
    flowTime(item.fetchedAt) &&
    Date.parse(item.fetchedAt) <= Date.parse(packet.fetchedAt) &&
    fresh(item);
  const serviceIds = new Set();
  for (const service of services) {
    if (
      !flowKeys(service, ["id", "name", "area", "type", "source", "fetchedAt"]) ||
      !flowId(service.id) ||
      !flowText(service.name) ||
      !flowText(service.area) ||
      !flowEnum(flowTypes, service.type) ||
      !validSource(service)
    )
      return invalid;
    serviceIds.add(service.id);
  }
  for (const item of items) {
    const receipt = item && Object.hasOwn(item, "receiptRef");
    if (
      !flowKeys(item, [
        "id",
        "title",
        "serviceIds",
        "stage",
        "artifacts",
        "source",
        "fetchedAt",
        ...(receipt ? ["receiptRef"] : []),
      ]) ||
      (receipt && !flowId(item.receiptRef)) ||
      !flowId(item.id) ||
      !/^(SR|AR)[A-Z0-9]/.test(item.id) ||
      !flowText(item.title) ||
      !(item.stage === null || flowEnum(flowStages, item.stage)) ||
      !validSource(item) ||
      !flowUnique(item.serviceIds, (id) => id) ||
      item.serviceIds.some((id) => !serviceIds.has(id)) ||
      !Array.isArray(item.artifacts)
    )
      return invalid;
    const seen = new Set();
    for (const doc of item.artifacts) {
      if (
        !flowKeys(doc, ["kind", "ref", "status", "updatedAt", "source", "fetchedAt"]) ||
        !flowEnum(flowKinds, doc.kind) ||
        !flowEnum(flowStates, doc.status) ||
        !flowText(doc.ref) ||
        !flowTime(doc.updatedAt) ||
        !validSource(doc) ||
        Date.parse(doc.updatedAt) > Date.parse(doc.fetchedAt)
      )
        return invalid;
      const key = doc.kind + "/" + doc.ref;
      if (seen.has(key)) return invalid;
      seen.add(key);
    }
  }
  return structuredClone(packet);
}

/** Derive both views from the same set of tickets. A cross-service ticket is counted once. */
export function flowIndex(board) {
  const byService = new Map(board.services.map((service) => [service.id, { ...service, requirements: [] }]));
  for (const item of board.items) {
    for (const id of item.serviceIds) byService.get(id).requirements.push(item);
  }
  return byService;
}
