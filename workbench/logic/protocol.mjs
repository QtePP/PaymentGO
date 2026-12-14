/** PaymentGo's local A2UI 1.0 catalog. No script, HTML or endpoint is supplied by a surface. */
export const catalogId = "urn:paymentgo:workbench:1";
export const fields = {
  Row: "children",
  Column: "children",
  Box: "children",
  Text: "text",
  Heading: "text level",
  Avatar: "text",
  Code: "text",
  Logo: "",
  Brand: "",
  Icon: "icon size",
  Meter: "value",
  Sparkline: "points",
  Button: "action children disabled pressed title label active expanded",
  Check: "action checked label disabled",
  Field: "action field value placeholder inputType multiline autofocus maxLength rows disabled label",
  Select: "action field value options label disabled",
};
const allowed = new Map(
  Object.entries(fields).map(([k, props]) => [k, new Set(["id", "component", "cls", ...props.split(" ")])]),
);
const boundKeys = new Set(["text", "value", "checked"]);
const banned = new Set(["__proto__", "prototype", "constructor"]);
const idOK = (id) => typeof id === "string" && /^[A-Za-z0-9_.:-]{1,160}$/.test(id) && !banned.has(id);
function assert(ok, message = "无效的界面消息") {
  if (!ok) throw new TypeError(message);
}
function pointer(path) {
  if (path === "/" || path === undefined) return [];
  assert(typeof path === "string" && /^\/(?:[^/~]|~[01]|\/)+$/.test(path), "缺少合法的字段路径");
  return path
    .slice(1)
    .split("/")
    .map((p) => {
      const key = p.replaceAll("~1", "/").replaceAll("~0", "~");
      assert(!banned.has(key) && key.length > 0, "不支持的字段名");
      return key;
    });
}
export function readPath(data, path) {
  return pointer(path).reduce((obj, k) => {
    assert(obj && typeof obj === "object" && Object.hasOwn(obj, k), "数据字段不可用");
    return obj[k];
  }, data);
}
function writePath(data, path, value) {
  const parts = pointer(path);
  if (!parts.length) {
    if (value === null) return {};
    assert(value && typeof value === "object" && !Array.isArray(value));
    return structuredClone(value);
  }
  const root = { ...data };
  let dest = root;
  for (const part of parts.slice(0, -1)) {
    const original = dest[part];
    assert(original === undefined || (original && typeof original === "object" && !Array.isArray(original)));
    dest[part] = { ...original };
    dest = dest[part];
  }
  const last = parts.at(-1);
  if (value === null) delete dest[last];
  else dest[last] = structuredClone(value);
  return root;
}
const message = (kind, payload) => ({ version: "1.0", [kind]: payload });
/** Flatten an authoring tree to a catalog-only message and a separate model. */
export function compile(tree) {
  const components = [],
    values = {};
  function walk(input, id, depth) {
    assert(depth <= 36 && components.length < 5000 && input && typeof input === "object", "布局过深或组件过多");
    const { children, ...props } = input;
    const component = { id, ...props };
    components.push(component);
    for (const k of boundKeys)
      if (Object.hasOwn(props, k)) {
        values[id] ??= {};
        values[id][k] = props[k];
        component[k] = { "@path": "/values/" + id + "/" + k };
      }
    if (children) component.children = children.map((child) => walk(child, "c" + components.length, depth + 1));
    return id;
  }
  walk(tree, "root", 0);
  return { components, dataModel: { values } };
}
export function createMessage(surfaceId, layout) {
  return message("createSurface", { surfaceId, catalogId, ...layout });
}
/** Same-layout refreshes change the data, layout changes replace only the affected component definitions. */
export function changes(surfaceId, before, after) {
  const patch = [];
  const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  if (!same(before.dataModel, after.dataModel)) {
    const latest = after.dataModel.values;
    const previous = before.dataModel.values;
    const ids = [...new Set([...Object.keys(previous), ...Object.keys(latest)])].filter(
      (id) => !same(previous[id], latest[id]),
    );
    if (ids.length > 8) patch.push(message("updateDataModel", { surfaceId, path: "/", value: after.dataModel }));
    else
      for (const id of ids)
        patch.push(message("updateDataModel", { surfaceId, path: "/values/" + id, value: latest[id] ?? null }));
  }
  const edited = after.components.filter((c, i) => !same(c, before.components[i]));
  if (edited.length) patch.push(message("updateComponents", { surfaceId, components: edited }));
  return patch;
}
export const removeMessage = (surfaceId) => message("deleteSurface", { surfaceId });
function checkComponent(c) {
  const props = allowed.get(c.component);
  assert(props && idOK(c.id), "组件未注册或编号缺失");
  for (const k in c) assert(props.has(k), c.component + " 不支持字段 " + k);
  if (c.cls !== undefined) assert(typeof c.cls === "string" && /^[\w -]*$/.test(c.cls));
  if (c.children) assert(Array.isArray(c.children) && c.children.every(idOK));
  if (props.has("action")) {
    const a = c.action?.event;
    assert(
      a &&
        idOK(a.name) &&
        Object.keys(c.action).length === 1 &&
        a.context &&
        typeof a.context === "object" &&
        !Array.isArray(a.context),
      "操作定义不可用",
    );
    assert(
      Object.entries(a.context).every(([k, v]) => idOK(k) && ["string", "number", "boolean"].includes(typeof v)),
      "操作参数类型不受支持",
    );
  }
  if (props.has("field"))
    assert(idOK(c.field) && c.action.event.name === "field" && c.action.event.context.field === c.field);
  if (c.component === "Select")
    assert(
      Array.isArray(c.options) &&
        c.options.every((opt) => typeof opt.value === "string" && typeof opt.label === "string"),
      "选项格式无效",
    );
  if (c.component === "Heading") assert(Number.isInteger(c.level) && c.level >= 1 && c.level <= 5);
  if (c.component === "Icon") assert(idOK(c.icon) && c.size > 0 && c.size <= 120);
  if (c.component === "Sparkline") assert(Array.isArray(c.points) && c.points.every(Number.isFinite));
  for (const key of boundKeys) if (props.has(key)) assert(Object.hasOwn(c, key), "缺少组件字段");
}
function checkTree(snapshot) {
  const used = new Set();
  function visit(id, depth) {
    assert(!used.has(id) && depth <= 36, "布局包含重复或循环引用");
    const c = snapshot.components.get(id);
    assert(c, "组件引用缺失");
    used.add(id);
    for (const key of boundKeys)
      if (Object.hasOwn(c, key)) {
        const v = resolve(c[key], snapshot);
        assert(
          typeof v === (key === "checked" ? "boolean" : c.component === "Meter" ? "number" : "string"),
          "绑定值类型错误",
        );
      }
    for (const child of c.children ?? []) visit(child, depth + 1);
  }
  visit("root", 0);
  snapshot.reachable = used;
}
export function resolve(value, snapshot) {
  if (value && typeof value === "object") {
    assert(typeof value["@path"] === "string" && Object.keys(value).length === 1, "不支持的绑定");
    return readPath(snapshot.dataModel, value["@path"]);
  }
  return value;
}
/** Apply one batch atomically. Stale or cross-surface updates leave the last valid frame intact. */
export function receive(previous, batch) {
  assert(Array.isArray(batch) && batch.length > 0 && batch.length <= 64);
  let next = previous ? { ...previous, components: new Map(previous.components) } : null;
  for (const m of batch) {
    assert(m?.version === "1.0" && Object.keys(m).length === 2);
    const kind = Object.keys(m).find((k) => k !== "version");
    const payload = m[kind];
    assert(idOK(payload?.surfaceId), "界面编号不可用");
    if (kind === "createSurface") {
      assert(!next && payload.catalogId === catalogId, "组件目录或生命周期无效");
      next = {
        surfaceId: payload.surfaceId,
        components: new Map(),
        dataModel: structuredClone(payload.dataModel ?? {}),
      };
    } else assert(next && next.surfaceId === payload.surfaceId, "已切换界面，拒绝过期更新");
    if (kind === "createSurface" || kind === "updateComponents") {
      const ids = new Set();
      assert(Array.isArray(payload.components) && payload.components.length <= 5000);
      for (const c of payload.components) {
        checkComponent(c);
        assert(!ids.has(c.id), "消息内重复的组件编号");
        ids.add(c.id);
        next.components.set(c.id, structuredClone(c));
      }
      assert(next.components.size <= 5000);
    } else if (kind === "updateDataModel") {
      assert(Object.hasOwn(payload, "value"));
      next.dataModel = writePath(next.dataModel, payload.path, payload.value);
    } else if (kind === "deleteSurface") next = null;
    else assert(false, "未支持的消息");
  }
  if (next) checkTree(next);
  return next;
}
export function eventFor(snapshot, sourceComponentId, value) {
  const source = snapshot?.components.get(sourceComponentId);
  assert(snapshot?.reachable.has(sourceComponentId) && source?.action?.event && !source.disabled, "操作已失效");
  const { name, context } = source.action.event;
  const data = { ...context };
  if (name === "field") {
    assert(typeof value === "string" && value.length <= (source.maxLength || 8000));
    if (source.component === "Select") assert(source.options.some((o) => o.value === value));
    data.value = value;
  }
  return message("action", {
    name,
    surfaceId: snapshot.surfaceId,
    sourceComponentId,
    timestamp: new Date().toISOString(),
    context: data,
  });
}
