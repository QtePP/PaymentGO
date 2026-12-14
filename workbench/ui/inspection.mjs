import { row, col, btn, tag, txt, ico, title, empty } from "./dsl.mjs";
import { sessionById } from "../logic/workspaces.mjs";

function heartbeatText(time) {
  return time ? new Date(time).toLocaleTimeString("zh-CN", { hour12: false }) : "等待首次检查";
}
export function rowsFor(db, p) {
  return db.issues.flatMap((i) =>
    [i.run, ...(i.prior || []).slice().reverse()]
      .filter((r) => r?.actor === p.id)
      .map((run) => {
        const ws = p.spaces[run.workspaceId];
        const t = ws && sessionById(ws, "main", run.sessionId);
        const node = t?.tree?.nodes.find((n) => n.runId === run.id);
        const current = run.id === i.run?.id;
        return {
          item: i,
          run,
          current,
          node,
          received: !!node && run.node === node.id && node.reference !== undefined,
        };
      }),
  );
}
export function auditText(db, p) {
  const rows = rowsFor(db, p);
  return (
    rows
      .flatMap(({ run, item, received, current }) =>
        run.log.map((l, i) =>
          JSON.stringify({
            demo: true,
            workspace: run.workspaceId,
            requirement: item.reqId,
            revision: run.revision,
            issue: item.id,
            run: run.id,
            current,
            sequence: i + 1,
            time: l.at,
            caseId: run.caseId || null,
            treeNode: received ? run.node : null,
            step: l.code || "progress",
            recordId: run.id + "-" + (i + 1),
          }),
        ),
      )
      .join("\n") + "\n"
  );
}
export function inspectionView(db, p, watch) {
  const rows = rowsFor(db, p);
  const pending = rows.filter((r) => r.run.running);
  return col(
    "gap16",
    row(
      "between wrap",
      row(
        "gap8 wrap",
        ico("activity", 17, db.bots.offline ? "amber" : "green"),
        txt(db.bots.offline ? "本机已离线" : "本机巡检", "strong"),
        txt("最近心跳 " + heartbeatText(watch.pulse) + " · " + pending.length + " 条执行中", "sub small"),
      ),
      row(
        "wrap",
        btn("自动推进设置", "brain.settings", {}, "btn sm", "settings-2"),
        btn("导出核对记录", "audit.export", {}, "btn sm", "download", { disabled: !rows.length }),
      ),
    ),
    txt("仅在演练页运行。长时间没有进展会暂停，未收到专家节点回执时会明确标出。", "muted small"),
    !rows.length
      ? empty(
          "还没有本机核验记录",
          "从团队案例建立 Issue，即可跟踪匹配、工具检查和专家节点。",
          btn("选择团队案例", "nav", { page: "cases" }, "btn primary", "book-open"),
        )
      : col(
          "gap12",
          rows.map(({ item: i, run, received, current }) =>
            col(
              "panel",
              row(
                "between wrap",
                row(
                  "wrap gap8",
                  txt(run.id, "mono small sub"),
                  tag(i.reqId),
                  tag(current ? i.hint : "历史轮次", current ? "blue" : "plain"),
                ),
                txt("最后推进 " + heartbeatText(run.lastProgress), "small muted"),
              ),
              title(i.title, 3),
              row(
                "wrap",
                tag(run.caseId || "待匹配"),
                txt((run.source || "检索中") + "  ·  " + run.outputs.length + " 个工具结果", "sub"),
                tag(
                  received ? "节点已接收 · " + run.node : run.awaiting ? "等待会话回执" : "暂无节点回执",
                  received ? "green" : "amber",
                ),
              ),
              run.log.length > 0 && txt(run.log.at(-1).text, "sub"),
              row(
                "wrap",
                btn("查看任务", "issue.open", { id: i.id }, "btn sm", "arrow-up-right"),
                received &&
                  btn(
                    "核对专家节点",
                    "tab.open",
                    { id: i.reqId, kind: "tree", key: "main", sessionId: run.sessionId, nodeId: run.node },
                    "btn sm",
                    "network",
                  ),
                current && run.running && btn("暂停", "brain.pause", { id: i.id }, "btn sm", "pause"),
              ),
            ),
          ),
        ),
  );
}
