import { demoIssues, demoRequests } from "./domain.mjs";
import { newBrain } from "./routing.mjs";
import { initPortals, pausePortal } from "./portals.mjs";
import { initBots } from "./bots.mjs";
import { initOps } from "../ui/ops.mjs";
import { allThreads } from "./workspaces.mjs";
import { initMemory } from "../ui/memory.mjs";

// Three sample IDs now describe different requests. Never attach older prototype evidence to them.
export const storageKey = "paymentgo-workbench-hiboard-v1";
export const newState = () => ({
  page: "requests",
  attention: false,
  showService: false,
  picked: "lead",
  memberId: "",
  reqId: "",
  back: "requests",
  collapsed: false,
  mobile: false,
  modal: null,
  focusId: "",
  route: null,
  search: "",
  filters: false,
  service: "",
  business: "",
  version: "",
  boardView: "board",
  reqView: "stage",
  completed: false,
  caseView: "team",
  caseId: "C42 v2",
  caseSearch: "",
  spaceService: "",
  spaceQuery: "",
  channel: "assistant",
});
export const newDb = () => ({
  version: 1,
  reqs: demoRequests(),
  issues: demoIssues(),
  next: 250,
  nextCase: 180,
  profiles: {},
  decisions: {},
  reviews: {},
  published: [],
  proposals: [],
  bots: initBots(),
});
export function profileFor(db, member) {
  return (db.profiles[member.id] ??= {
    id: member.id,
    recent: [],
    spaces: {},
    portals: initPortals(),
    brain: newBrain(),
    memory: initMemory(),
    ops: initOps(),
    binding: null,
    replyTo: null,
    inbox: [],
    agentDraft: "",
    weDraft: "",
    agentScope: "",
    agentRuntime: "main",
  });
}
export function loadDB() {
  const data = localStorage.getItem(storageKey);
  if (!data) return newDb();
  const db = JSON.parse(data);
  if (
    db.version !== 1 ||
    !Array.isArray(db.reqs) ||
    !Array.isArray(db.issues) ||
    new Set(db.reqs.map((r) => r.workspaceId)).size !== db.reqs.length ||
    db.reqs.some((r) => r.workspaceId !== "ws-" + r.id.toLowerCase())
  )
    throw Error("本机工作区记录无效");
  for (const r of db.reqs) {
    if (!r.assets) continue;
    const older = r.assets.items.filter((x) => x.kind === "knowledge" && !x.ref?.startsWith("KB-") && !x.iri);
    if (older.length) {
      r.archivedReferences = [...(r.archivedReferences ?? []), ...older];
      r.assets.items = r.assets.items.filter((x) => !older.includes(x));
      r.assets.rev++;
    }
  }
  for (const item of db.issues)
    if (item.run?.awaiting) {
      item.run.awaiting = false;
      item.run.running = false;
      item.run.stage = "manual";
      item.hint = "上次运行待核对";
      item.status = "todo";
    }
  for (const profile of Object.values(db.profiles)) {
    for (const ws of Object.values(profile.spaces)) {
      for (const tab of ws.tabs) pausePortal(tab);
      for (const t of allThreads(ws))
        if (t.pending) {
          t.pending = null;
          t.failed = "上次执行未收到结束回执。请核对轨迹，避免重复。";
        }
    }
    for (const c of profile.inbox) if (c.status === "处理中") c.status = "尚未确认";
  }
  return db;
}
