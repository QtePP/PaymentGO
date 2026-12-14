/** Small authoring helpers. Only flat catalog components leave the builder. */
export function node(component, props, ...children) {
  const items = children.flat(Infinity).filter((v) => v !== null && v !== undefined && v !== false && v !== "");
  return {
    component,
    ...props,
    ...(items.length
      ? {
          children: items.map((item) => (typeof item === "string" || typeof item === "number" ? txt(item) : item)),
        }
      : {}),
  };
}
export const box = (cls, ...children) => node("Box", { cls }, ...children);
export const row = (cls, ...children) => node("Row", { cls }, ...children);
export const col = (cls, ...children) => node("Column", { cls }, ...children);
export const txt = (text, cls = "") => node("Text", { text: String(text ?? ""), cls });
export const title = (text, level = 2, cls = "") => node("Heading", { text: String(text ?? ""), level, cls });
export const ico = (icon, size = 16, cls = "") => node("Icon", { icon, size, cls });
export const tag = (text, tone = "plain") => txt(text, "tag " + tone);
export const avatar = (name) => node("Avatar", { text: name });
export const meter = (percent, cls = "") => node("Meter", { value: Math.min(100, Math.max(0, percent)), cls });
export const action = (name, context = {}) => ({ event: { name, context } });
export const tap = (cls, name, ctx, ...children) =>
  node("Button", { cls, action: action(name, ctx) }, ...children);
export const btn = (label, name, ctx = {}, cls = "btn", icon = "", attrs = {}) =>
  node("Button", { cls, action: action(name, ctx), ...attrs }, icon && ico(icon, 16), label && txt(label));
export const field = (field, value, placeholder, opts = {}) =>
  node("Field", { field, value: String(value ?? ""), placeholder, action: action("field", { field }), ...opts });
export const select = (field, value, options, label, opts = {}) =>
  node("Select", {
    field,
    value,
    action: action("field", { field }),
    options: options.map((opt) =>
      Array.isArray(opt) ? { value: opt[0], label: opt[1] } : { value: opt, label: opt },
    ),
    label,
    ...opts,
  });
export const check = (label, checked, name, ctx = {}, cls = "check") =>
  node("Check", { cls, label, checked: Boolean(checked), action: action(name, ctx) });
export const empty = (heading, description, ...buttons) =>
  col("empty", ico("inbox", 30), title(heading, 3), txt(description, "muted"), row("wrap", buttons));
export const head = (heading, description, ...buttons) =>
  row(
    "page-head",
    col("gap4 grow", title(heading, 1), description && txt(description, "muted")),
    row("wrap", buttons),
  );
