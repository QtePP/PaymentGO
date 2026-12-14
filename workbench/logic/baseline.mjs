import { initArtifacts, artifactsAction } from "../ui/artifacts.mjs";
import { initEvidence } from "../ui/evidence.mjs";
import { pauseBrain } from "./routing.mjs";
import { allThreads, recordActivity } from "./workspaces.mjs";
import { pausePortal } from "./portals.mjs";
import { timeNow } from "./domain.mjs";

/** Committed deliverables belong to the requirement. Draft text and active panes stay personal. */
export function readArtifacts(req, ws) {
  const art = (ws.art ??= initArtifacts(req));
  const shared = req.baseline;
  if (shared) {
    art.revisions = shared.revisions;
    art.storyDone = shared.storyDone;
    art.checks = shared.checks;
  }
  return art;
}
export function changeArtifacts(db, req, ws, name, context) {
  const art = readArtifacts(req, ws);
  const n = art.revisions.length;
  if (name === "art.save" && art.editing && art.editRevision !== n)
    return "已有新修订，当前草稿已保留。请先复制改动，取消后按最新口径编辑。";
  const wasEditing = art.editing;
  const msg = artifactsAction(req, art, name, context);
  if (!wasEditing && art.editing) art.editRevision = n;
  if (ws.reqId !== req.id || ws.id !== req.workspaceId) return "工作区已切换";
  req.baseline = { revisions: art.revisions, storyDone: art.storyDone, checks: art.checks };
  if (n === art.revisions.length) return msg;
  req.revision = art.revisions.length;
  req.acceptance = [...art.revisions.at(-1)];
  req.evidenceDone = Math.min(1, req.evidenceDone);
  req.signal = "口径已变更 · R" + req.revision + " 待复测";
  if (req.stage === "verify") req.health = "attention";
  if (db.reviews[req.id]) {
    req.previousReviews ??= [];
    req.previousReviews.push({
      revision: n,
      at: timeNow(),
      by: db.reviews[req.id].confirmedBy || "",
      cloud: db.reviews[req.id].cloud,
      device: db.reviews[req.id].device,
    });
  }
  db.reviews[req.id] = initEvidence(req);
  delete db.decisions[req.id];
  for (const i of db.issues.filter((i) => i.reqId === req.id)) {
    pauseBrain(i, "验收口径变化，旧结果不再适用");
    if (i.kind === "evidence" || i.run) {
      i.checked = [];
      i.hint = "口径变更，待复核";
      i.status = "todo";
      if (i.run) i.run.stage = "manual";
    }
  }
  for (const profile of Object.values(db.profiles)) {
    const view = profile.spaces[req.workspaceId];
    if (!view) continue;
    for (const tab of view.tabs) pausePortal(tab);
    for (const session of allThreads(view)) {
      if (session.tree) {
        session.previousTrees ??= [];
        session.previousTrees.push({ revision: n, tree: session.tree });
        session.tree = null;
      }
    }
    recordActivity(view, "PRD 更新至 R" + req.revision + "，原验收记录和在途决策不再适用");
  }
  for (const item of db.proposals)
    if (item.reqId === req.id && item.status === "待复核") item.status = "口径已变更，待重新核对";
  return msg;
}
export function canRelease(db, r) {
  const ev = db.reviews[r.id];
  return Boolean(
    ev?.confirmed &&
    Boolean(ev.confirmedBy) &&
    ev.confirmedBy === ev.reviewer &&
    ev.version === r.version &&
    ev.workspaceId === r.workspaceId &&
    ev.reqId === r.id &&
    (ev.revision ?? 1) === (r.revision ?? 1) &&
    !ev.stale,
  );
}
