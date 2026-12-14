import { uid, timeNow, runtimeName } from "./domain.mjs";
import { initPortalDoc, portalList, pausePortal } from "./portals.mjs";

export const tabInfo = {
  overview: ["需求概览", "panels-top-left"],
  bindings: ["需求工作区", "folder-git-2"],
  issue: ["任务详情", "clipboard-list"],
  artifacts: ["交付物", "files"],
  prototype: ["交互原型", "smartphone"],
  evidence: ["测试验收", "clipboard-check"],
  session: ["对话", "messages-square"],
  tree: ["层级专家树", "network"],
  trace: ["运行轨迹", "route"],
  decision: ["协同决策", "workflow"],
  device: ["真机联调", "smartphone"],
  memory: ["工作记忆", "notebook-pen"],
  library: ["门户库", "layout-grid"],
  settings: ["工作区设置", "folder-cog"],
  playback: ["DSH 实录", "route"],
};
export const surfaceTabKeys = [
  "overview",
  "artifacts",
  "prototype",
  "evidence",
  "session",
  "tree",
  "trace",
  "decision",
  "device",
  "memory",
  "settings",
  "library",
];
export function currentTab(space) {
  return space?.tabs.find((t) => t.id === space.active);
}
export function freshSpace(req, member) {
  const id = req.workspaceId;
  return {
    id,
    reqId: req.id,
    actor: member.id,
    version: req.version,
    tabs: [],
    active: null,
    closed: [],
    title: req.title,
    branch: "feature/" + req.id.toLowerCase(),
    repos: { app: true, api: true, tests: true },
    sessions: {},
    created: timeNow(),
    opened: false,
    history: [],
  };
}
export function ensureSpace(profile, req, member) {
  if (!req || !member || profile.id !== member.id) throw Error("请先选择成员和需求");
  const ws = (profile.spaces[req.workspaceId] ??= freshSpace(req, member));
  if (ws.id !== req.workspaceId || ws.reqId !== req.id || ws.actor !== member.id || ws.version !== req.version)
    throw Error("工作区归属不一致，已停止操作");
  return ws;
}
export function runtimeSpaceId(space, runtime) {
  if (!Object.hasOwn(runtimeName, runtime)) throw Error("未知运行位置");
  return [space.id, space.actor, runtime].join("-");
}
export function ensureSession(ws, req, key = "main") {
  if (req.id !== ws.reqId || req.workspaceId !== ws.id || !Object.hasOwn(runtimeName, key))
    throw Error("请打开目标工作区");
  const session = (ws.sessions[key] ??= {
    id: "session-" + uid(),
    reqId: req.id,
    actor: ws.actor,
    workspaceId: ws.id,
    runtime: key,
    scope: runtimeSpaceId(ws, key),
    messages: [],
    events: [],
    draft: "",
    pending: null,
    model: "",
    lastCase: "",
    tree: null,
    serial: 0,
  });
  if (
    session.scope !== runtimeSpaceId(ws, key) ||
    session.reqId !== req.id ||
    session.workspaceId !== ws.id ||
    session.actor !== ws.actor ||
    session.runtime !== key
  )
    throw Error("会话绑定已失效，无法继续");
  return session;
}
export function recordActivity(ws, text, kind = "timeline") {
  ws.history.unshift({ at: timeNow(), text, kind });
  ws.history.length = Math.min(ws.history.length, 100);
}
export function activateTab(ws, id) {
  const tab = ws.tabs.find((t) => t.id === id);
  if (!tab || tab.workspaceId !== ws.id) throw Error("标签页不在当前工作区");
  if (tab.sessionId) selectSession(ws, { id: ws.reqId, workspaceId: ws.id }, tab.key, tab.sessionId);
  if (id !== ws.active) pausePortal(currentTab(ws));
  ws.active = tab.id;
}
export function addTab(profile, ws, req, kind, key = "", duplicate = false) {
  if (ws.actor !== profile.id || req.workspaceId !== ws.id || ws.reqId !== req.id)
    throw Error("请在所属需求内打开标签");
  let sessionId = "";
  if (["session", "tree", "trace"].includes(kind)) {
    key = key || "main";
    sessionId = ensureSession(ws, req, key).id;
    for (const old of ws.tabs)
      if (!old.sessionId && old.key === key && old.kind === kind) old.sessionId = sessionId;
  }
  if (!duplicate || kind !== "portal") {
    const present = ws.tabs.find(
      (t) => t.kind === kind && t.key === key && (!sessionId || t.sessionId === sessionId),
    );
    if (present) {
      activateTab(ws, present.id);
      return present;
    }
  }
  let info = Object.hasOwn(tabInfo, kind) && tabInfo[kind];
  if (kind === "portal") {
    const portal = portalList(profile.portals).find((p) => p.id === key);
    if (!portal) throw Error("找不到这个门户");
    info = [portal.title, portal.icon];
  }
  if (!info) throw Error("标签类型无效");
  const doc = kind === "portal" ? initPortalDoc(profile.portals, req, key) : null;
  let title = kind === "issue" ? key : info[0] + (key === "server" ? " · 服务器" : "");
  if (kind === "portal") {
    let number = 1;
    while (ws.tabs.some((t) => t.title === title)) title = info[0] + " · " + ++number;
  }
  if (sessionId) {
    let n = 1;
    const base = title;
    while (ws.tabs.some((t) => t.title === title)) title = base + " " + ++n;
  }
  const tab = { id: "tab-" + uid(), workspaceId: ws.id, kind, key, title, icon: info[1], doc, sessionId };
  ws.tabs.push(tab);
  activateTab(ws, tab.id);
  return tab;
}
export function closeTab(ws, id) {
  const i = ws.tabs.findIndex((t) => t.id === id && t.workspaceId === ws.id);
  if (i < 0) return;
  const [tab] = ws.tabs.splice(i, 1);
  pausePortal(tab);
  ws.closed = [{ kind: tab.kind, key: tab.key, title: tab.title, sessionId: tab.sessionId }, ...ws.closed].slice(
    0,
    10,
  );
  if (ws.active === tab.id) {
    const next = ws.tabs[i] || ws.tabs[i - 1];
    if (next) activateTab(ws, next.id);
    else ws.active = null;
  }
}
export function reopenTab(profile, ws, req) {
  const tab = ws.closed.shift();
  if (tab?.sessionId) selectSession(ws, req, tab.key, tab.sessionId);
  if (tab) return addTab(profile, ws, req, tab.kind, tab.key, true);
}
export const workspaceRoots = (ws) => ({
  pc: "D:\\PaymentGo\\Workspaces\\" + ws.actor + "\\" + ws.reqId,
  server: "/srv/paymentgo/workspaces/" + ws.actor + "/" + ws.reqId,
});
export function packEnvelope(member, ws, session, requestId, text) {
  if (
    member.id !== ws.actor ||
    session !== ws.sessions[session.runtime] ||
    session.scope !== runtimeSpaceId(ws, session.runtime) ||
    session.reqId !== ws.reqId
  )
    throw Error("请先核对当前会话");
  return { workspaceId: session.scope, sessionId: session.id, requestId, text };
}
export function isEventFor(session, event) {
  return (
    !!session?.pending &&
    session.scope === event?.workspaceId &&
    session.id === event.sessionId &&
    session.pending.id === event.requestId
  );
}
export function visibleFor(profile, spaceId, tabId, documentId) {
  const space = profile.spaces[spaceId];
  const tab = currentTab(space);
  return (
    space?.actor === profile.id && tab?.workspaceId === spaceId && tab.id === tabId && tab.doc?.id === documentId
  );
}
/** Switch within a workspace without changing which session receives an in-flight callback. */
export function sessionById(ws, key, id) {
  const value = ws.sessions[key]?.id === id ? ws.sessions[key] : ws.archive?.[id];
  if (
    !value ||
    value.id !== id ||
    value.scope !== runtimeSpaceId(ws, key) ||
    value.workspaceId !== ws.id ||
    value.actor !== ws.actor ||
    value.runtime !== key
  )
    return null;
  return value;
}
export function selectSession(ws, req, key, id = "") {
  if (req.id !== ws.reqId || ws.id !== req.workspaceId) throw Error("工作区错误");
  const old = ws.sessions[key];
  if (id && old?.id === id) return old;
  const target = id ? sessionById(ws, key, id) : null;
  if (id && !target) throw Error("原会话不属于当前工作区");
  ws.archive ??= {};
  if (old) ws.archive[old.id] = old;
  if (target) {
    delete ws.archive[id];
    ws.sessions[key] = target;
  } else delete ws.sessions[key];
  return ensureSession(ws, req, key);
}
export const allThreads = (ws) => [...Object.values(ws.sessions), ...Object.values(ws.archive || {})];
