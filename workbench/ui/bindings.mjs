import { knowledgeOptions } from "../logic/knowledge.mjs";
import { row, col, box, txt, ico, title, btn, field, select, tag, tap } from "./dsl.mjs";
import { inlinePrototype, initPrototype } from "./prototype.mjs";
import { panelView } from "./blocks.mjs";
import {
  sources,
  channels,
  resourceKinds,
  bindings,
  resources,
  suggestions,
  commitBinding,
  openEditor,
} from "../logic/bindings.mjs";
import { samples } from "../logic/auto-blocks.mjs";

const icons = { knowledge: "book-open", repo: "git-branch", prototype: "panels-top-left" };
const labels = { knowledge: "绑定知识库", repo: "绑定代码库", prototype: "绑定原型" };
const modes = { native: "交互原型", blocks: "A2UI 原型", link: "链接引用" };
function line(text, control) {
  return col("gap4", txt(text, "sub small"), control);
}
function description(item) {
  if (item.kind === "repo")
    return item.channel + " · " + item.branch + (item.path ? "  /  " + item.path : "");
  return (item.source || modes[item.mode]) + " · " + item.version + (item.ref ? "  /  " + item.ref : "");
}
function bindForm(req, ws) {
  const ed = ws.bindEditor;
  const item = ed.value,
    kind = item.kind;
  if (ed.remove)
    return col(
      "bind-editor gap12",
      title("解除「" + item.label + "」的绑定？", 3),
      txt("仅撤销本需求的引用。已有会话记录和原始资料均会保留。", "sub"),
      row("end", btn("取消", "bind.close"), btn("解除绑定", "bind.detach", {}, "btn danger", "unlink")),
    );
  if (kind === "knowledge") {
    const used = resources(req, "knowledge").filter((r) => r.id !== item.id);
    return col(
      "bind-editor gap16",
      row(
        "between",
        title(item.id ? "更换知识源" : "绑定知识库", 3),
        btn("取消", "bind.close", {}, "btn quiet sm"),
      ),
      txt("案例库提供已验证的方法。本体定义概念、关系和证据要求。可分别绑定。", "small sub"),
      sources.map((source) =>
        col(
          "gap8",
          txt(source, "small strong sub"),
          knowledgeOptions
            .filter((v) => v.source === source)
            .map((entry) => {
              const on = entry.ref === item.ref;
              const blocked = used.some((r) => r.ref === entry.ref);
              return tap(
                "knowledge-pick " + (on ? "chosen" : blocked ? "bound" : ""),
                "bind.source",
                { ref: entry.ref },
                ico(on ? "circle-check" : entry.iri ? "network" : "book-open", 18, on ? "blue" : "muted"),
                col(
                  "grow gap4",
                  row(
                    "wrap gap6",
                    txt(entry.label, "strong"),
                    tag(entry.version),
                    blocked && tag("已绑定", "green"),
                  ),
                  txt(entry.summary, "small sub"),
                ),
              );
            }),
        ),
      ),
      ed.error && txt(ed.error, "small red"),
      row(
        "end",
        btn("保存绑定", "bind.commit", {}, "btn primary", "check", {
          disabled: used.some((r) => r.ref === item.ref),
        }),
      ),
    );
  }
  const native = resources(req, "prototype").find((x) => x.mode === "native" && x.id !== item.id);
  const opts = Object.entries(modes).filter(([k]) => !native || k !== "native");
  const control = (key, placeholder, maxLength = 100, opts = {}) =>
    field("bind." + key, item[key] || "", placeholder, { maxLength, ...opts });
  return col(
    "bind-editor gap12",
    row(
      "between",
      title((item.id ? "编辑" : "绑定") + resourceKinds[kind], 3),
      btn("取消", "bind.close", {}, "btn quiet sm"),
    ),
    kind !== "prototype" &&
      !item.id &&
      col(
        "gap6",
        txt("推荐资源 · 点选可填入下方表单", "muted small"),
        row(
          "wrap gap6",
          suggestions(req, kind).map((r, n) =>
            btn(r.label, "bind.suggest", { n }, "btn sm", icons[kind], {
              disabled: resources(req, kind).some((x) => x.label === r.label && x.branch === r.branch),
            }),
          ),
        ),
      ),
    kind === "prototype" && line("原型来源", select("bind.mode", item.mode, opts, "原型来源")),
    line(
      kind === "repo" ? "代码仓名称" : "名称",
      control("label", kind === "repo" ? "例如 payment/checkout-service" : "填写易识别的名称", 80, {
        label: kind === "repo" ? "代码仓名称" : "名称",
      }),
    ),
    kind === "repo"
      ? [
          box(
            "bind-grid",
            line("用途", select("bind.channel", item.channel, channels, "代码用途")),
            line("分支或标签", control("branch", "例如 feature/checkout", 100)),
          ),
          line("仓内目录 · 可选", control("path", "例如 entry/src/main/ets", 180)),
          txt("演练按仓库、分支和目录确定读取范围，不会拉取或改写代码。", "small muted"),
        ]
      : [
          line("引用版本", control("version", "例如 v1.2", 24)),
          item.mode === "link" && line("原型链接", control("ref", "https://design.example/preview", 240)),
          item.mode === "blocks" &&
            col(
              "gap6",
              row(
                "between",
                txt("数据或界面消息", "small sub"),
                btn("填入选择方案样例", "bind.sample", {}, "btn quiet sm link"),
              ),
              control("content", "粘贴 A2UI JSONL、业务 JSON、CSV 或 Markdown", 16000, {
                multiline: true,
                rows: 6,
              }),
            ),
          item.mode === "native" &&
            txt("绑定当前需求的交互原型。编辑与版本历史保存在这条需求内。", "sub small"),
        ],
    ed.error && txt(ed.error, "red small"),
    row("end", btn("保存绑定", "bind.commit", {}, "btn primary", "check")),
  );
}
function resourceGroup(req, ws, kind) {
  const entries = resources(req, kind);
  return col(
    "bind-group gap8",
    row(
      "between wrap",
      row("gap8", ico(icons[kind], 16, "blue"), title(resourceKinds[kind], 3), tag(entries.length)),
      btn(labels[kind], "bind.add", { kind }, "btn quiet sm link", "plus"),
    ),
    entries.length
      ? entries.map((item) =>
          col(
            "bound-item gap6",
            row(
              "wrap gap8",
              col("grow gap4", txt(item.label, "strong"), txt(description(item), "small muted")),
              kind === "knowledge" &&
                btn(
                  item.iri ? "查看本体" : "查看案例",
                  "knowledge.view",
                  { ref: item.ref, reqId: req.id },
                  "btn sm",
                ),
              kind === "prototype" && btn("预览", "bind.preview", { asset: item.id }, "btn sm"),
              btn("编辑", "bind.edit", { asset: item.id }, "btn quiet sm"),
              btn("", "bind.ask-remove", { asset: item.id }, "icon-btn", "unlink", {
                label: "解除绑定 " + item.label,
                title: "解除绑定",
              }),
            ),
            item.summary && txt(item.summary, "bind-summary sub small"),
          ),
        )
      : txt("当前未绑定" + resourceKinds[kind], "small muted"),
  );
}
export function workspaceBindings(req, ws) {
  const state = bindings(req);
  return col(
    "binding-surface gap12",
    row(
      "between wrap",
      col("gap4", title("需求工作区", 2), txt("只关联当前需求。新对话按已保存的引用版本检索。", "sub small")),
      tag(req.id + " · B" + state.rev, "blue"),
    ),
    ws.bindEditor
      ? bindForm(req, ws)
      : [
          resourceGroup(req, ws, "knowledge"),
          resourceGroup(req, ws, "repo"),
          resourceGroup(req, ws, "prototype"),
          row(
            "between wrap",
            txt("资源与权限均为离线演练", "small muted"),
            btn("在对话中核对绑定", "bind.ask", {}, "btn sm", "messages-square"),
          ),
          state.history.length > 0 &&
            col(
              "gap6",
              txt("最近变更", "small muted"),
              state.history
                .slice(0, 4)
                .map((x) => txt("B" + x.rev + " · " + x.note + " · " + x.member + " · " + x.at, "small sub")),
            ),
        ],
  );
}
/** No placeholder is emitted for requirements without a bound design. */
export function attachedDesign(req, ws, detail) {
  const items = resources(req, "prototype");
  if (!items.length) return null;
  const active = items.find((d) => d.id === ws.selectedDesign) || items[0];
  const live = active.mode === "native";
  const edition = live && ws.proto ? "v" + ws.proto.activeVersion : active.version;
  const ctx = { id: req.id, asset: active.id };
  let preview = null;
  if (detail.expanded) {
    if (live) preview = inlinePrototype(req, (ws.proto ??= initPrototype(req)));
    else if (active.mode === "blocks")
      preview = panelView(active.blocks, ws.assetStates?.[active.id] || {}, { ...ctx, location: "asset" });
    else
      preview = col(
        "soft-block",
        txt(active.ref, "mono small"),
        txt("链接只作引用记录，演练页不会访问外部站点。", "muted small"),
      );
  }
  return col(
    "attached-prototype gap12",
    row(
      "between wrap gap8",
      row(
        "gap8 grow",
        ico("panels-top-left", 17, "blue"),
        col("grow gap0", txt("已绑定原型 · " + edition, "small muted"), txt(active.label, "strong")),
      ),
      btn(
        detail.expanded ? "收起预览" : active.mode === "link" ? "查看引用" : "展开预览",
        "bind.expand",
        ctx,
        "btn sm",
        detail.expanded ? "chevron-up" : "chevron-down",
        { expanded: !!detail.expanded },
      ),
    ),
    detail.expanded &&
      items.length > 1 &&
      select(
        "bind.active",
        active.id,
        items.map((r) => [r.id, r.label]),
        "切换已绑定原型",
      ),
    preview,
  );
}
export function bindingAction(req, ws, member, name, c) {
  const item = resources(req).find((r) => r.id === c.asset);
  if (name === "bind.add") {
    openEditor(req, ws, c.kind);
    const v = ws.bindEditor.value;
    if (c.kind === "prototype") {
      const existing = resources(req, "prototype").some((x) => x.mode === "native");
      v.mode = existing ? "blocks" : "native";
      v.label = req.title.slice(0, 48) + (existing ? " · 备选方案" : " · 交互原型");
    }
    return;
  }
  if (name === "bind.edit" || name === "bind.ask-remove") {
    if (!item) throw Error("绑定已更新");
    openEditor(req, ws, item.kind, item.id);
    ws.bindEditor.remove = name === "bind.ask-remove";
    return;
  }
  if (name === "bind.close") {
    ws.bindEditor = null;
    return;
  }
  if (name === "bind.field" && c.field === "bind.active") {
    if (resources(req, "prototype").some((x) => x.id === c.value)) ws.selectedDesign = c.value;
    return;
  }
  const ed = ws.bindEditor;
  if (!ed) throw Error("请先选择资源");
  if (name === "bind.source") {
    const selected = knowledgeOptions.find((r) => r.ref === c.ref);
    if (selected && !resources(req, "knowledge").some((r) => r.ref === c.ref && r.id !== ed.value.id)) {
      ed.value = { ...selected, ...(ed.value.id && { id: ed.value.id }) };
      ed.error = "";
    }
    return;
  }
  if (name === "bind.field") {
    const key = c.field.slice(5);
    if (
      ![
        "label",
        "source",
        "ref",
        "version",
        "summary",
        "channel",
        "branch",
        "path",
        "mode",
        "content",
      ].includes(key)
    )
      throw Error("未知绑定属性");
    ed.value[key] = c.value;
    ed.error = "";
  } else if (name === "bind.suggest") {
    const option = suggestions(req, ed.value.kind)[c.n];
    if (option) ed.value = { ...option };
    ed.error = "";
  } else if (name === "bind.sample") ed.value.content = samples[2].raw;
  else if (["bind.commit", "bind.detach"].includes(name)) {
    const id = ed.value.id;
    try {
      const notice = commitBinding(req, ws, member, name === "bind.detach" ? "remove" : "save");
      if (id && ws.assetStates) delete ws.assetStates[id];
      return notice;
    } catch (error) {
      ed.error = error.message;
    }
  }
}
