import tablet from "../fixtures/tablet-replay.json" with { type: "json" };
import coupon from "../fixtures/runtime-replay.json" with { type: "json" };
import { demoRequests } from "../logic/domain.mjs";
import { col, row, title, txt, btn, tap, tag, ico } from "./dsl.mjs";
import { traceView, traceAction } from "./traces.mjs";

const when = (at) => new Date(at).toLocaleTimeString("zh-CN", { hour12: false });
function createReplay(reqId, snapshot, name, labels) {
  const request = demoRequests().find((r) => r.id === reqId);
  const { records } = snapshot;
  if (snapshot.workspaceId !== request.workspaceId + "-lead-main" || records.length !== labels.length)
    throw Error("实录与工作区不符。");
  const projections = records.flatMap((r) => r.trajectory);
  const events = records.flatMap((r) =>
    r.events.map((e) => ({
      requestId: r.requestId,
      name: "DSH · " + e.type,
      note: "seq " + e.seq,
      at: when(r.trajectory.find((row) => row.seq === e.seq)?.at || r.trajectory[0].at),
    })),
  );
  const messages = records.flatMap((r) => [
    { role: "user", text: r.text, requestId: r.requestId },
    { role: "assistant", text: r.answer, requestId: r.requestId },
  ]);

  return { request, snapshot, name, labels, records, projections, events, messages };
}
const captures = [
  createReplay("PG-242", coupon, "弱网领券排查", ["同一领取的两次请求", "工具取证失败", "不同流水的反例"]),
  createReplay("PG-233", tablet, "负一屏布局复核", ["从六个时刻核对两条访问路径", "模拟本轮快照不可用"]),
];
export const capturedRequest = (id) => captures.find((c) => c.snapshot.sessionId === id)?.request.id;
export function replayBanner() {
  const { records, projections } = captures[0];
  return row(
    "replay-banner wrap",
    row(
      "gap12 grow",
      boxIcon("route"),
      col(
        "gap4",
        txt("弱网领券 · DSH 运行实录", "strong"),
        txt(
          records.length +
            " 轮对话 · " +
            projections.filter((e) => e.type === "tool/call").length +
            " 次工具调用 · 含失败现场",
          "small sub",
        ),
      ),
    ),
    btn("查看对话", "replay.open", { mode: "session" }, "btn sm", "messages-square"),
    btn("查看运行轨迹", "replay.open", { mode: "trace" }, "btn sm primary", "activity"),
  );
}
const boxIcon = (icon) => row("replay-icon", ico(icon, 19));
export function playbackContext(ws) {
  const record = captures.find((x) => x.request.id === ws.reqId && x.request.workspaceId === ws.id);
  if (!record) throw Error("没有此工作区的实录");
  const { snapshot, request, events, messages, records, projections } = record;
  const state = (ws.recording ??= { mode: "trace", trace: { focus: records[0].requestId } });
  const thread = {
    id: snapshot.sessionId,
    workspaceId: request.workspaceId,
    scope: snapshot.workspaceId,
    reqId: request.id,
    actor: "lead",
    runtime: "main",
    events,
    messages,
    trajectory: projections,
    model: "本地脚本模型",
    lastCase: "",
    trace: state.trace,
    replay: { version: snapshot.version, recordedAt: snapshot.recordedAt },
  };
  const space = {
    id: request.workspaceId,
    reqId: request.id,
    version: request.version,
    actor: "lead",
    sessions: { main: thread },
    history: [],
  };
  return { ...record, space, thread, state };
}
export function playbackAction(db, ws, name, ctx) {
  const { space, thread, state, request, records } = playbackContext(ws);
  if (name === "replay.open") {
    state.mode = ctx.mode === "session" ? "session" : "trace";
    if (records.some((rec) => rec.requestId === ctx.requestId)) state.trace = { focus: ctx.requestId };
    return;
  }
  const result = traceAction(db, request, space, thread, name, ctx);
  state.trace = thread.trace;
  return result;
}
export function playbackView(db, ws) {
  const { space, thread, state, request, snapshot, name, labels, records } = playbackContext(ws);
  const isTablet = snapshot === tablet;
  return col(
    "gap16",
    row(
      "replay-toolbar wrap",
      tag("录制回放", "amber"),
      txt(
        "DSH " + snapshot.version + (isTablet ? " · 工具读取随包平板快照" : " · 工具读取本地样例数据"),
        "small sub grow",
      ),
      isTablet && btn("平板观察", "onto.scope", { key: "tablet" }, "btn quiet link sm", "tablet"),
      btn("实录对话", "replay.open", { mode: "session" }, "btn sm", "messages-square", {
        pressed: state.mode === "session",
      }),
      btn("调用与回执", "replay.open", { mode: "trace" }, "btn sm", "route", {
        pressed: state.mode === "trace",
      }),
    ),
    state.mode === "trace"
      ? traceView(db, request, space, thread)
      : col(
          "chat-main gap20",
          title(name + " · " + records.length + " 轮运行", 1),
          txt(
            isTablet
              ? "隔离 DSH 读取了随包的平板结构，只核对页面变化。未在对话中连接平板。"
              : "这是隔离 DSH 进程的实际工具记录。对话脚本与业务输入均为演练。",
            "small sub",
          ),
          txt(snapshot.sessionId, "mono small muted"),
          records.map((r, n) => {
            const results = r.trajectory.filter((e) => e.type === "tool/result");
            return col(
              "panel gap12",
              row(
                "between",
                title(n + 1 + " · " + labels[n], 3),
                txt(when(r.trajectory[0].at), "mono small muted"),
              ),
              txt(r.text, "quote"),
              results.map((e) =>
                tap(
                  "replay-call",
                  "replay.open",
                  { mode: "trace", requestId: r.requestId },
                  ico(e.ok ? "circle-check" : "circle-alert", 16, e.ok ? "green" : "red"),
                  txt(e.tool, "mono"),
                  txt(e.summary, "grow small sub"),
                  txt(e.durationMs + " ms", "mono small"),
                  ico("chevron-right", 14),
                ),
              ),
              txt(r.answer, "sub"),
              btn(
                "查看本轮轨迹",
                "replay.open",
                { mode: "trace", requestId: r.requestId },
                "btn quiet left link",
                "route",
              ),
            );
          }),
        ),
  );
}
