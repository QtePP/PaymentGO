import { receive, resolve } from "./protocol.mjs";

/** Nested receipt cards may only link back to a trace in the bound conversation. */
export function turnCard(batch, reqId, runtime, requestId) {
  if (!Array.isArray(batch) || batch.length > 5) throw Error("回执视图不可用");
  const snapshot = receive(null, batch);
  if (!snapshot || snapshot.surfaceId !== "receipt-" + requestId || snapshot.components.size > 12)
    throw Error("回执不匹配");
  const allowedClasses = { Column: "turn-card", Text: "small sub", Button: "btn sm left", Row: "wrap gap6" };
  const read = (id) => {
    const item = snapshot.components.get(id);
    if (!Object.hasOwn(allowedClasses, item.component)) throw Error("回执包含未知内容");
    const safe = { component: item.component, cls: allowedClasses[item.component] };
    if (item.component === "Text") {
      safe.text = resolve(item.text, snapshot).slice(0, 400);
      if (id === "summary") safe.cls = "strong";
    }
    if (item.action) {
      const { name, context } = item.action.event;
      if (name !== "tab.open" || context.id !== reqId || context.key !== runtime || context.kind !== "trace")
        throw Error("回执指向其他工作区");
      safe.action = { event: { name, context: { id: reqId, key: runtime, kind: "trace" } } };
    }
    if (item.children) safe.children = item.children.map(read);
    return safe;
  };
  return read("root");
}
