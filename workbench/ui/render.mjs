import { createElement as svg } from "lucide";
import { compile, changes, createMessage, eventFor, receive, resolve, removeMessage } from "../logic/protocol.mjs";

const icons = PG_ICONS;
const el = (tag) => document.createElement(tag);
const set = (element, name, value) => {
  if (value === undefined || value === null || value === "") element.removeAttribute(name);
  else element.setAttribute(name, String(value));
};
function glyph(name, size) {
  if (!Object.hasOwn(icons, name)) {
    console.warn("未登记的图标", name);
    name = "inbox";
  }
  const node = svg(icons[name]);
  set(node, "width", size);
  set(node, "height", size);
  set(node, "stroke-width", 1.8);
  set(node, "aria-hidden", "true");
  return node;
}
function plot(points, cls) {
  if (cls === "trend-graph") {
    const max = Math.max(...points),
      min = Math.min(...points),
      span = max - min || 1;
    const pts = points.map((v, i) => [
      12 + (526 * i) / Math.max(1, points.length - 1),
      max === min ? 60 : 103 - ((v - min) * 84) / span,
    ]);
    const path = pts.map(([x, y], i) => (i === 0 ? "M" : "L") + x + " " + y).join(" ");
    const markers =
      points.length > 20 ? pts.filter((v, i) => i === 0 || i === pts.length - 1 || points[i] === max) : pts;
    return svg([
      "svg",
      { viewBox: "0 0 550 120", "aria-hidden": "true" },
      [
        ...[18, 46, 74, 102].map((y) => [
          "line",
          { x1: 12, y1: y, x2: 538, y2: y, stroke: "#dce4e4", "stroke-dasharray": "4 5" },
        ]),
        ["path", { d: path + " L538 110 L12 110 Z", fill: "#e7f4f8", "fill-opacity": 0.76 }],
        ["path", { d: path, stroke: "#1879a6", fill: "none", "stroke-width": 2.4, "stroke-linejoin": "round" }],
        ...markers.map(([cx, cy]) => [
          "circle",
          { cx, cy, r: 4, stroke: "#ffffff", "stroke-width": 1.5, fill: cy <= 20 ? "#c88422" : "#1a719d" },
        ]),
      ],
    ]);
  }
  const hi = Math.max(...points),
    lo = Math.min(...points),
    range = Math.max(hi - lo, 1);
  const path = points
    .map((n, i) => [2 + (96 * i) / (points.length - 1 || 1), 22 - (20 * (n - lo)) / range].join(","))
    .join(" ");
  return svg([
    "svg",
    { viewBox: "0 0 100 24", width: 100, height: 24, "aria-hidden": "true" },
    [
      [
        "polyline",
        { points: path, stroke: "currentColor", "stroke-width": 2, fill: "none", "stroke-linejoin": "round" },
      ],
    ],
  ]);
}
function create(c) {
  switch (c.component) {
    case "Heading":
      return el("h" + c.level);
    case "Text":
    case "Avatar":
      return el("span");
    case "Icon":
      return glyph(c.icon, c.size);
    case "Sparkline":
      return plot(c.points, c.cls);
    case "Button":
    case "Check":
      return el("button");
    case "Select":
      return el("select");
    case "Field":
      return el(c.multiline ? "textarea" : "input");
    case "Code":
      return el("pre");
    case "Meter":
      return el("progress");
    case "Logo":
    case "Brand": {
      const mark = el("span");
      mark.setAttribute("aria-hidden", "true");
      mark.append(
        svg([
          "svg",
          { viewBox: "0 0 32 32", width: 32, height: 32, fill: "none" },
          [
            ["rect", { width: 32, height: 32, rx: 8, fill: "#1d4db8" }],
            ["path", { d: "M7 25V6h10a7.3 7.3 0 0 1 0 14.6h-5v-4.8h5a2.5 2.5 0 1 0 0-5h-5V25Z", fill: "white" }],
            ["path", { d: "M14 22h9l-3 3h-6z", fill: "#6fe0d5" }],
          ],
        ]),
      );
      return mark;
    }
    default:
      return el("div");
  }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const identity = (c) =>
  [c.component, c.level, c.icon, c.size, c.multiline, c.field, c.cls, JSON.stringify(c.points)].join("/");
function update(d, c, s) {
  set(d, "class", ("ui-" + c.component + " " + (c.cls || "")).trim());
  set(d, "data-node", c.id);
  set(d, "data-action", c.action?.event.name);
  set(d, "title", c.title);
  if (c.action) {
    set(d, "aria-label", c.label || c.placeholder || c.title);
    set(d, "aria-pressed", c.pressed);
    set(d, "aria-expanded", c.expanded);
    d.disabled = !!c.disabled;
  }
  if (d.tagName === "BUTTON") d.type = "button";
  if (c.component === "Check") {
    const checked = resolve(c.checked, s);
    set(d, "role", "checkbox");
    set(d, "aria-checked", checked);
    if (d.dataset.check !== String(checked) || d.lastChild?.textContent !== c.label) {
      d.dataset.check = String(checked);
      const control = el("span");
      control.className = "tick";
      if (checked) control.append(glyph("check", 14));
      const label = el("span");
      label.textContent = c.label;
      d.replaceChildren(control, label);
    }
  }
  if ("text" in c) {
    const text = resolve(c.text, s);
    const shown = c.component === "Avatar" ? Array.from(text)[0] || "?" : text;
    if (d.textContent !== shown) d.textContent = shown;
    if (c.component === "Avatar") {
      set(d, "title", text);
      set(d, "data-tone", (text.codePointAt(0) || 0) % 6);
    }
  }
  if (c.component === "Field" || c.component === "Select") {
    set(d, "data-field", c.field);
    set(d, "data-auto", c.autofocus ? "yes" : undefined);
    if (c.component === "Select") {
      const key = JSON.stringify(c.options);
      if (d.__options !== key) {
        d.__options = key;
        d.replaceChildren(...c.options.map((o) => new Option(o.label, o.value)));
      }
    } else {
      if (c.multiline) d.rows = c.rows || 3;
      else d.type = c.inputType === "search" ? "search" : "text";
      d.autocomplete = "off";
      d.placeholder = c.placeholder || "";
      d.maxLength = c.maxLength || 8000;
    }
    const value = resolve(c.value, s);
    if (d.value !== value && !d.__composing) d.value = value;
  }
  if (c.component === "Meter") {
    const value = resolve(c.value, s);
    d.max = 100;
    d.value = value;
    set(d, "aria-label", "进度 " + Math.round(value) + "%");
  }
}
/** Only catalog components can create DOM. Reuse stable nodes and keep focus on local edits. */
export function renderer(mount, dispatch, report) {
  let layout,
    snapshot,
    route,
    revision = 0,
    lastBatch = [];
  const local = new WeakMap();
  function paint(parent, index, id, s) {
    const c = s.components.get(id);
    let d = parent.children[index];
    if (!d || local.get(d)?.identity !== identity(c)) {
      const next = create(c);
      if (d) d.replaceWith(next);
      else parent.append(next);
      d = next;
    }
    const old = local.get(d);
    if (
      !old ||
      (old.c !== c && !same(old.c, c)) ||
      ["text", "value", "checked"].some(
        (k) => Object.hasOwn(c, k) && resolve(c[k], s) !== resolve(c[k], old.snapshot),
      )
    )
      update(d, c, s);
    local.set(d, { identity: identity(c), c, snapshot: s });
    if (["Button", "Column", "Row", "Box"].includes(c.component)) {
      const ids = c.children || [];
      ids.forEach((child, i) => paint(d, i, child, s));
      while (d.children.length > ids.length) d.lastChild.remove();
    }
  }
  function render(tree, nextRoute) {
    const compiled = compile(tree);
    const reset = nextRoute !== route || !snapshot;
    const batch = reset
      ? [createMessage("pg-" + mount.id + "-" + ++revision, compiled)]
      : changes(snapshot.surfaceId, layout, compiled);
    if (!batch.length) return;
    const next = receive(reset ? null : snapshot, batch);
    if (reset && snapshot) report([removeMessage(snapshot.surfaceId)]);
    if (reset) {
      const canReuseShell =
        mount.id === "root" &&
        tree.cls?.split(" ").includes("shell") &&
        mount.firstElementChild?.classList.contains("shell");
      if (canReuseShell) {
        // Preserve sidebar, control positions, and tab-strip scroll while replacing the active document.
        const content = mount.querySelector(".content");
        content?.replaceChildren();
        if (content) content.scrollTop = 0;
      } else mount.replaceChildren();
    }
    paint(mount, 0, "root", next);
    set(mount, "data-surface", next.surfaceId);
    snapshot = next;
    route = nextRoute;
    layout = compiled;
    lastBatch = batch;
    report(batch);
    if (reset) {
      const focus = mount.querySelector("[data-auto=yes]");
      if (focus) focus.focus({ preventScroll: true });
    }
  }
  function fire(target, value) {
    const source = local.get(target);
    if (!target || !mount.contains(target) || source?.snapshot !== snapshot || !snapshot) return;
    const event = eventFor(snapshot, source.c.id, value);
    report([event]);
    dispatch(event.action.name, event.action.context);
  }
  mount.addEventListener("click", (e) => {
    const button = e.target.closest("button[data-action]");
    if (button && !button.disabled) fire(button);
  });
  mount.addEventListener("compositionstart", (e) => {
    e.target.__composing = true;
  });
  mount.addEventListener("compositionend", (e) => {
    e.target.__composing = false;
    fire(e.target, e.target.value);
  });
  mount.addEventListener("input", (e) => {
    if (e.target.matches("input,textarea") && !e.isComposing && !e.target.__composing)
      fire(e.target, e.target.value);
  });
  mount.addEventListener("change", (e) => {
    if (e.target.tagName === "SELECT") fire(e.target, e.target.value);
  });
  return {
    render,
    clear() {
      if (snapshot) report([removeMessage(snapshot.surfaceId)]);
      snapshot = null;
      layout = null;
      mount.replaceChildren();
    },
    current() {
      return snapshot && { id: snapshot.surfaceId, layout, batch: lastBatch };
    },
  };
}
