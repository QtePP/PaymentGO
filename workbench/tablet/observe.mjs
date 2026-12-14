/**
 * Project one harmony-device layout, via stdin. A layout can establish page structure,
 * never the referring link, dwell time, reporting success or the identity of the user.
 */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const visibleRect = (node, screen) => {
  const b = node.bounds;
  return (
    Array.isArray(b) &&
    b.length === 4 &&
    b.every(Number.isSafeInteger) &&
    b[0] >= 0 &&
    b[1] >= 0 &&
    b[2] > b[0] &&
    b[3] > b[1] &&
    b[2] <= screen[2] &&
    b[3] <= screen[3]
  );
};
const envelope = (nodes) => {
  if (!nodes.length) return null;
  return [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...nodes.map((n) => n.bounds[i])));
};
function locationCount(nodes, axis) {
  return new Set(nodes.map((n) => Math.round((n.bounds[axis] + n.bounds[axis + 2]) / 2))).size;
}
/** Return an allowlist of aggregate measurements only. Do not emit raw IDs, labels or device identifiers. */
export function observe(frame) {
  const unknown = { screenKind: "UNKNOWN", accepted: false, telemetry: "UNVERIFIED" };
  if (!frame?.ok || frame.op !== "layout") return unknown;
  const { screen, nodes, truncated } = frame.data ?? {};
  if (
    !Array.isArray(screen) ||
    screen.length !== 4 ||
    !screen.every(Number.isSafeInteger) ||
    screen[0] !== 0 ||
    screen[1] !== 0 ||
    screen[2] <= 0 ||
    screen[3] <= 0 ||
    screen[2] > 32768 ||
    screen[3] > 32768 ||
    !Array.isArray(nodes) ||
    nodes.length > 300
  )
    return unknown;
  const valid = nodes.filter((n) => n && typeof n.id === "string" && visibleRect(n, screen));
  const home = valid.filter(
    (n) => n.bundle === "com.ohos.sceneboard" && n.id === "NegativeScreen-Intelligent_Stack_NegativeScreen",
  );
  const market = valid.filter(
    (n) => n.bundle === "com.huawei.hmsapp.intelligent" && n.id === "ServiceMarketPage_Text_title",
  );
  if (home.length + market.length !== 1) return unknown;
  const root = home[0] || market[0];
  if (!root.window) return unknown;
  const items = valid.filter((n) => n.window === root.window && n.bundle === root.bundle);
  const oneRect = (id) => {
    const matched = items.filter((n) => n.id === id);
    return matched.length === 1 ? matched[0].bounds : null;
  };
  const meta = { ...unknown, viewport: screen.slice(2), partial: truncated !== false };
  if (home.length === 1) {
    const shortcuts = items.filter((n) => /^ToolServiceView_GridItem_ToolItem\d+$/.test(n.id));
    const names = items.filter((n) => n.id === "OneService_Text_name");
    const widgets = items.filter((n) => n.id.startsWith("CardsView_CardFrame_com.") && n.type === "Stack");
    return {
      ...meta,
      screenKind: "HIBOARD",
      shortcuts: shortcuts.length,
      serviceZone: oneRect("Intelligent_GridService_ClickMore"),
      header: oneRect("GridServiceView_CusSubHeader_viewTitle"),
      serviceSlots: names.length,
      rows: locationCount(names, 1),
      columns: locationCount(names, 0),
      cardColumns: new Set(widgets.map((n) => n.bounds[0])).size,
    };
  }
  const menu = items.filter((n) => /^ServiceMarketPage_Text_capsuleName_\d+$/.test(n.id));
  const actions = items.filter((n) => n.id === "CapsuleListItemNew_Button" && n.type === "Button");
  return {
    ...meta,
    screenKind: "SERVICE_MARKET",
    banner: oneRect("bannerId"),
    categories: envelope(menu),
    observedActions: actions.length,
    actionColumns: locationCount(actions, 0),
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of process.stdin) {
      bytes += chunk.length;
      if (bytes > 2 * 1024 * 1024) throw Error("oversized");
      chunks.push(chunk);
    }
    const data = observe(
      JSON.parse(
        Buffer.concat(chunks)
          .toString("utf8")
          .replace(/^\uFEFF/, ""),
      ),
    );
    console.log(JSON.stringify(data));
    if (data.screenKind === "UNKNOWN") process.exitCode = 3;
  } catch (error) {
    // Never print a parser message containing a part of the layout.
    console.error("未取得可识别的控件树。请检查授权、当前页面和输入格式。");
    process.exitCode = 2;
  }
}
