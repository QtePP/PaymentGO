import { row, col, box, title, txt, btn, ico, avatar, tag, field } from "./dsl.mjs";
import {
  metadata,
  overviewBlocks,
  workBlocks,
  evidenceBlocks,
  currentScene,
  phase,
  modelId,
  parseInput,
} from "../logic/scenes.mjs";
import { cleanBlocks, toLines, labelFor } from "../logic/panels.mjs";
import { samples } from "../logic/auto-blocks.mjs";
import { panelView } from "./blocks.mjs";
import { attachedDesign, workspaceBindings } from "./bindings.mjs";
import { canRelease } from "../logic/baseline.mjs";

import { traceView } from "./traces.mjs";
const phaseTools = {
  discover: "需求澄清",
  design: "测试方案",
  build: "端云 Story",
  verify: "核验清单",
  release: "交付回看",
};
const destination = {
  discover: "prototype",
  design: "artifacts",
  build: "artifacts",
  verify: "evidence",
  release: "trace",
};
const sampleByStage = { discover: "原型", design: "SE", build: "开发", verify: "测试", release: "交付" };
const bind = (r, more = {}) => ({ id: r.id, ...more });
const open = (req, name, kind, icon, style = "btn sm", extra = {}) =>
  btn(name, "tab.open", { id: req.id, kind, ...extra }, style, icon);

function lead(req, ws, d) {
  const { name } = metadata(req, ws);
  const tags = [req.id, req.business, req.source];
  const thread = ws.sessions.main;
  const stage = Object.keys(phase).indexOf(req.stage);
  return col(
    "sheet-top gap12",
    row(
      "between start gap8",
      col(
        "grow gap12",
        row(
          "sheet-meta wrap gap8",
          txt(tags[0], "mono strong"),
          txt(tags[1], "muted"),
          tag(tags[2]),
          tag(name + "模板"),
          btn(
            thread?.lastCase ? "案例 " + thread.lastCase : "匹配依据",
            "delivery.tab",
            { key: "trace" },
            "sheet-few",
            "git-branch",
          ),
        ),
        title(req.title, 1),
      ),
      row(
        "gap6",
        open(req, "对话", "session", "messages-square", "btn sm", { demo: true }),
        btn("", "workspace.open", bind(req, { home: false }), "icon-btn", "expand", {
          label: "进入工作区",
          title: "展开为需求标签",
        }),
        btn("", "modal.close", {}, "icon-btn", "x", { label: "关闭需求详情" }),
      ),
    ),
    row(
      "between small sub",
      row("sheet-person gap6", tag(req.version), avatar(req.owner), txt(req.owner + " · " + req.service)),
      txt(req.updated + "更新", "small muted"),
    ),
    box(
      "sheet-stages",
      Object.entries(phase).map(([k, label], index) =>
        col(
          "sheet-phase " + (index === stage ? "current" : index < stage ? "past" : ""),
          box("sheet-dot"),
          txt(label),
        ),
      ),
    ),
  );
}

function focus(req, ws, db) {
  const ready = canRelease(db, req);
  if (req.health === "ok" || ready || req.stage === "release") return null;
  const wait = req.health === "blocked",
    verify = req.stage === "verify",
    next = req.next;
  const profile = metadata(req, ws).spec;
  const plan = profile.variants[profile.index];
  const target = wait ? "查看协作回执" : verify ? "查看验收证据" : "采用「" + plan + "」";
  return col(
    "sheet-focus gap8",
    row(
      "gap6 amber",
      ico(wait ? "clock-3" : "triangle-alert", 14),
      txt(wait ? "等待协作" : next?.label || "待你处理", "strong small"),
    ),
    title(next?.title || req.signal, 3),
    txt(
      db.reviews[req.id]?.stale
        ? "验收口径已更新，旧凭证失效，请先按新修订复测。"
        : verify
          ? "需按本版验收口径核对端云回执，再由本轮复核人签收。"
          : next?.desc || req.summary,
      "sub",
    ),
    row(
      "wrap gap6",
      wait || verify
        ? open(req, target, wait ? "decision" : "evidence", "", "btn sm deep")
        : btn(target, "delivery.accept", { id: req.id, choice: plan }, "btn sm deep"),
      open(req, "和 " + sampleByStage[req.stage] + " 助手对话", "session", "", "btn sm quiet", { demo: true }),
    ),
  );
}

function workPane(req, ws, scene) {
  if (req.stage === "discover")
    return col(
      "gap12",
      txt(req.summary, "sub"),
      panelView(workBlocks(req, ws), scene.work, { id: req.id, location: "work", phase: "澄清" }),
      open(req, "编辑 PRD", "artifacts", "pencil", "btn primary", { section: "prd" }),
    );
  const blocks = workBlocks(req, ws);
  const n = blocks.findIndex((b) => b.type === "checklist");
  const count =
    n < 0 ? 0 : blocks[n].items.filter((_, i) => scene.work[n]?.done?.[i] ?? blocks[n].checked.includes(i)).length;
  const all = n < 0 ? 0 : blocks[n].items.length;
  return col(
    "gap12",
    n >= 0 &&
      panelView(
        [
          {
            type: "progress",
            title: "检查点覆盖 · " + count + " / " + all,
            value: Math.round((count * 100) / (all || 1)),
          },
        ],
        {},
        { id: req.id },
      ),
    panelView(blocks, scene.work, { id: req.id, location: "work", phase: phase[req.stage] }),
    row(
      "wrap",
      open(req, "查看测试设计", "artifacts", "list-checks", "btn primary", { section: "plan" }),
      open(req, "打开" + phaseTools[req.stage], destination[req.stage], "arrow-up-right", "btn", {
        section: req.stage === "design" ? "se" : "story",
      }),
    ),
  );
}
export function editorView(req, ws, db, scene) {
  const source = scene.editor ?? toLines(modelId(req), overviewBlocks(db, req, ws));
  const preview = scene.previewBlocks;
  return col(
    "sheet-editor gap12",
    row(
      "between wrap",
      title("A2UI · 生成式布局", 3),
      tag(scene.custom ? "仅此需求已自定义" : "随数据生成", "blue"),
    ),
    txt("粘贴 JSON、CSV、Markdown 或 A2UI 消息。先预览，再决定是否替换本阶段概览。", "small sub"),
    row(
      "wrap gap6",
      samples.map((st, index) => btn(st.name, "scene.sample", { index }, "btn sm")),
    ),
    field("scene.editor", source, "粘贴数据或 A2UI 消息", {
      label: "界面消息或业务数据",
      multiline: true,
      rows: 8,
      maxLength: 48000,
      cls: "editor-text",
    }),
    row(
      "wrap gap6",
      btn("生成预览", "scene.preview", {}, "btn primary sm", "sparkles"),
      btn("应用到概览", "scene.apply", {}, "btn sm", "check"),
      btn("恢复默认", "scene.reset", {}, "btn quiet sm", "rotate-ccw"),
      btn("导出 JSONL", "scene.export", {}, "btn quiet sm", "download"),
    ),
    scene.error && row("hint warn", ico("circle-alert"), txt(scene.error)),
    preview &&
      col(
        "gap12",
        row(
          "between wrap",
          title("交互预览", 3),
          btn("查看生成的 DSL", "scene.source", {}, "btn sm quiet link", "braces"),
        ),
        preview.map((item, n) =>
          row(
            "between ab-reorder",
            txt(labelFor[item.type] || item.type, "small sub"),
            txt(item.title || item.text || "区块 " + (n + 1), "grow small ellipsis"),
            btn("", "scene.move", { n, delta: -1 }, "icon-btn", "arrow-up", {
              label: "上移第 " + (n + 1) + " 块",
              disabled: n === 0,
            }),
            btn("", "scene.move", { n, delta: 1 }, "icon-btn", "arrow-down", {
              label: "下移第 " + (n + 1) + " 块",
              disabled: n === preview.length - 1,
            }),
            btn("", "scene.remove", { n }, "icon-btn", "x", {
              label: "移除第 " + (n + 1) + " 块",
              disabled: preview.length === 1,
            }),
          ),
        ),
        panelView(preview, scene.preview, { id: req.id, location: "preview", phase: phase[req.stage] }, true),
      ),
  );
}
export function editScene(req, ws, db, d, name, c) {
  const scene = currentScene(ws, req);
  const code = () => toLines(modelId(req), scene.previewBlocks);
  scene.error = "";
  if (name === "scene.field") {
    scene.editor = c.value;
    scene.previewBlocks = null;
    return;
  }
  if (name === "scene.reset") {
    delete ws.scenes[req.stage + "-" + (req.revision || 1)];
    d.pane = "overview";
    return "已恢复当前阶段的默认布局";
  }
  try {
    if (name === "scene.sample") {
      scene.editor = samples[c.index].raw;
      name = "scene.preview";
    }
    if (name === "scene.preview" || name === "scene.apply") {
      scene.previewBlocks = parseInput(scene.editor ?? toLines(modelId(req), overviewBlocks(db, req, ws))).blocks;
      scene.preview = {};
      if (name === "scene.apply") {
        scene.custom = cleanBlocks(scene.previewBlocks);
        scene.interaction = {};
        d.pane = "overview";
        return "仅更新了 " + req.id + " 的本阶段概览";
      }
    } else if (name === "scene.move" || name === "scene.remove") {
      const arr = scene.previewBlocks;
      if (!arr[c.n] || arr.length < 2) return;
      const [selected] = arr.splice(c.n, 1);
      if (name === "scene.move") arr.splice(c.n + c.delta, 0, selected);
      scene.preview = {};
      scene.editor = code();
    } else if (name === "scene.source") scene.editor = code();
  } catch (err) {
    scene.error = "无法应用，原布局已保留。" + err.message;
    scene.previewBlocks = null;
  }
}
export function detailView(db, req, ws, d) {
  const scene = currentScene(ws, req);
  const count = canRelease(db, req) ? 5 : req.evidenceDone;
  const tabs = [
    ["overview", "概览"],
    ["bindings", "需求工作区"],
    ["work", phaseTools[req.stage]],
    ["evidence", "证据 " + count + "/5"],
    ["trace", "对话轨迹"],
    ["dsl", "A2UI DSL"],
  ];
  const scope = { id: req.id, location: "interaction", phase: phase[req.stage] };
  const panes = {
    overview: () =>
      col(
        "gap12",
        scene.custom &&
          row(
            "between",
            tag("本阶段自定义视图", "blue"),
            btn("调整布局", "delivery.tab", { key: "dsl" }, "btn quiet sm", "braces"),
          ),
        attachedDesign(req, ws, d),
        panelView(overviewBlocks(db, req, ws), scene.interaction, scope),
        row(
          "wrap top-line",
          open(req, "在标签页打开", "overview", "folder-open"),
          open(req, "查看交付物", "artifacts", "files"),
          open(req, "门户库", "library", "layout-grid"),
        ),
      ),
    bindings: () => workspaceBindings(req, ws),
    work: () => workPane(req, ws, scene),
    evidence: () =>
      col(
        "gap12",
        panelView(evidenceBlocks(req, db), (scene.evidence ??= {}), { ...scope, location: "evidence" }),
        row(
          "wrap",
          open(req, "核对端云证据", "evidence", "clipboard-check", "btn primary"),
          open(req, "真机联调", "device", "smartphone"),
        ),
      ),
    trace: () =>
      ws.sessions.main
        ? traceView(db, req, ws, ws.sessions.main)
        : col("gap12", txt("请打开对话，随后可复核运行轨迹。"), open(req, "对话", "session", "messages-square")),
    dsl: () => editorView(req, ws, db, scene),
  };
  return col(
    "sheet gap16",
    lead(req, ws, d),
    focus(req, ws, db),
    row(
      "sheet-nav",
      tabs.map(([key, label]) =>
        btn(label, "delivery.tab", { key }, "sheet-link " + (d.pane === key ? "on" : ""), "", {
          pressed: d.pane === key,
        }),
      ),
    ),
    panes[d.pane](),
  );
}
