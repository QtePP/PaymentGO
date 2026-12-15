import { box, btn, check, col, empty, field, ico, row, select, tag, tap, title, txt } from "./dsl.mjs";
import {
  belongs,
  canEdit,
  categories,
  filteredList,
  matchingRows,
  portalList,
  rolloutGroup,
  samplesFor,
  scenario,
} from "../logic/portals.mjs";
export {
  initPortals,
  portalList,
  portalAction,
  initPortalDoc,
  portalTick,
  pausePortal,
} from "../logic/portals.mjs";

export const portalIcons = [
  "git-branch",
  "git-fork",
  "list-checks",
  "scroll-text",
  "database",
  "smartphone",
  "cloud",
  "radio",
  "bot",
  "search",
  "tv-minimal-play",
  "star",
  "plus",
  "download",
  "list",
  "panels-top-left",
  "hand",
  "play",
  "pause",
  "rotate-ccw",
  "check",
  "x",
  "chevron-right",
  "globe",
  "history",
  "circle-dot",
  "shield-check",
  "inbox",
];
function mark(p) {
  return box("pt-mark pt-" + p.tint, ico(p.icon, 17));
}
function search(name, value, placeholder, disabled = false) {
  return row(
    "pt-filter grow gap8",
    ico("search", 16),
    field(name, value, placeholder, { inputType: "search", label: placeholder, maxLength: 120, disabled }),
  );
}

function composer(library) {
  const form = library.form;
  const adding = form.kind === "add";
  const inputs = adding
    ? box(
        "pt-form-row",
        col(
          "gap4",
          txt("门户名称", "small strong"),
          field("portal.name", form.title, "例如，版本发布台", {
            maxLength: 32,
            label: "门户名称",
            autofocus: true,
          }),
        ),
        col(
          "gap4",
          txt("HTTPS 地址", "small strong"),
          field("portal.url", form.url, "https://portal.example/", { maxLength: 240, label: "HTTPS 地址" }),
        ),
        col(
          "gap4",
          txt("搜索别名", "small strong"),
          field("portal.alias", form.aliases, "选填", { maxLength: 60, label: "搜索别名" }),
        ),
      )
    : col(
        "gap12",
        row(
          "wrap",
          txt("演练来源", "small strong"),
          select("portal.source", form.source, ["Chrome", "Edge"], "演练来源"),
        ),
        box(
          "pt-samples",
          samplesFor(form.source).map((s) =>
            col(
              "gap4",
              check(s.title, form.selected.includes(s.id), "portal.pick", { key: s.id }),
              txt(s.url, "small muted"),
            ),
          ),
        ),
      );
  return col(
    "pt-editor gap16",
    row(
      "between",
      title(adding ? "添加门户" : "从浏览器导入", 3),
      btn("", "portal.cancel", {}, "btn quiet sm", "x", { label: "关闭编辑区" }),
    ),
    txt(
      adding
        ? "仅保存演练入口。请填写公开示例地址，不要包含账号、敏感参数或内部资料。"
        : "选择下列公开样例书签。不会访问你电脑上的浏览器或账户信息。",
      "sub",
    ),
    inputs,
    row(
      "pt-form-actions wrap",
      form.error && txt(form.error, "red grow small"),
      btn("取消", "portal.cancel", {}, "btn sm"),
      btn(
        adding ? "保存门户" : "导入样例（" + form.selected.length + "）",
        "portal.save",
        {},
        "btn primary sm",
        adding ? "check" : "download",
        { disabled: !adding && !form.selected.length },
      ),
    ),
  );
}

export function portalLibraryView(library, req, tabs) {
  const opened = tabs.filter(
    (t) => t.kind === "portal" && (!Object.hasOwn(t, "workspaceId") || t.workspaceId === req.workspaceId),
  );
  const portals = filteredList(library);
  return col(
    "pt-library gap16",
    row(
      "pt-bar between wrap",
      title("门户库", 2),
      row(
        "wrap gap8",
        btn("从浏览器导入", "portal.compose", { kind: "import" }, "btn", "download"),
        btn("添加门户", "portal.compose", { kind: "add" }, "btn primary", "plus"),
      ),
    ),
    library.form && composer(library),
    row(
      "gap8",
      search("portal.search", library.query, "搜索门户名称、网址或别名"),
      btn("已打开 " + opened.length, "tab.all", {}, "btn", "list"),
    ),
    row(
      "pt-filters wrap gap4",
      categories.map((category) =>
        btn(
          category,
          "portal.filter",
          { category },
          "pt-filter-tab" + (library.category === category ? " is-active" : ""),
          "",
          { pressed: library.category === category },
        ),
      ),
    ),
    portals.length
      ? box(
          "pt-library-grid",
          portals.map((p) => {
            const star = library.stars.includes(p.id);
            const count = opened.filter((t) => t.key === p.id).length;
            const notice = (star ? "取消收藏" : "收藏") + p.title;
            return row(
              "pt-tile gap0",
              tap(
                "pt-tile-body",
                "tab.open",
                { kind: "portal", id: req.id, key: p.id },
                mark(p),
                col(
                  "grow pt-tile-copy gap0",
                  txt(p.title, "strong ellipsis"),
                  txt(count ? "已打开 " + count + " 页" : p.subtitle, "sub ellipsis"),
                ),
              ),
              btn("", "portal.star", { key: p.id }, "pt-star" + (star ? " is-starred" : ""), "star", {
                label: notice,
                title: notice,
                pressed: star,
              }),
            );
          }),
        )
      : empty("暂未找到门户", "可以尝试其他关键词，或查看全部门户。", btn("查看全部", "portal.reset")),
    row(
      "pt-footer between wrap",
      txt(portals.length + " 个门户", "sub"),
      btn(
        "打开研发联调组",
        "portal.group",
        { keys: rolloutGroup.join(",") },
        "btn quiet pt-group",
        "panels-top-left",
        { title: "打开 WiseDevOps、代码仓、测试用例平台、日志平台与 WiseDBA" },
      ),
    ),
  );
}

const ownership = {
  human: ["手工操作", "plain"],
  running: ["助手操作中", "blue"],
  paused: ["已暂停", "amber"],
  done: ["核对结束", "green"],
};
function controls(doc, ctx, total) {
  const [state, tone] = ownership[doc.mode];
  const ready = doc.mode === "human";
  const running = doc.mode === "running";
  return row(
    "pt-actions wrap gap8",
    tag(state, tone),
    canEdit(doc)
      ? btn(
          ready ? (doc.step > 0 || doc.rev > 0 ? "交还给 Agent" : "让助手操作") : "再次核对",
          "portal.run",
          ctx,
          "btn primary sm",
          ready ? "play" : "rotate-ccw",
        )
      : [
          txt(Math.min(doc.step, total) + " / " + total, "mono small sub"),
          btn(
            running ? "暂停" : "继续",
            running ? "portal.pause" : "portal.resume",
            ctx,
            "btn sm",
            running ? "pause" : "play",
          ),
          btn("立即接管", "portal.take", ctx, "btn primary sm", "hand"),
        ],
  );
}

function route(p, req) {
  if (["外部", "自定义"].includes(p.category)) return p.url;
  return p.url + "/workspace/" + req.id;
}
function goFromHere(p, req) {
  if (p.id === "bots")
    return btn("进入 Bot 平台", "nav", { page: "bots" }, "btn sm quiet pt-group", "chevron-right");
  if (p.id === "wise" || p.id === "code")
    return btn(
      "查看需求产物",
      "tab.open",
      { id: req.id, kind: "artifacts" },
      "btn sm quiet pt-group",
      "chevron-right",
    );
  if (["tests", "device", "events", "cloud"].includes(p.id))
    return btn(
      "查看验收证据",
      "tab.open",
      { id: req.id, kind: "evidence" },
      "btn sm quiet pt-group",
      "chevron-right",
    );
  return btn(
    "回到需求概览",
    "tab.open",
    { id: req.id, kind: "overview" },
    "btn sm quiet pt-group",
    "chevron-right",
  );
}

function activePage(req, p, doc, table, ctx) {
  const busy = !canEdit(doc);
  const results = matchingRows(table.rows, doc.query);
  const selected = table.rows[doc.selected];
  return col(
    "pt-page gap16",
    row(
      "between wrap",
      row("gap12", mark(p), col("gap4", title(p.title, 3), txt(table.heading, "sub small"))),
      txt(req.id + " · " + req.version, "small mono sub"),
    ),
    title(table.subject, 2),
    search("portal.find." + doc.id, doc.query, "在当前页查找编号、内容或状态", busy),
    box(
      "pt-records",
      results.map((r) => tapRow(r, busy, ctx, doc.selected)),
      !results.length && txt("当前筛选下没有匹配记录。", "pt-no-records muted"),
    ),
    selected
      ? col(
          "pt-detail gap8",
          row("between wrap", txt(selected.label, "strong"), tag(selected.status, selected.tone)),
          txt(selected.detail, "sub"),
        )
      : txt(busy ? "正在定位当前页的演练记录。" : "选择一项查看详情，或让助手在此页逐项核对。", "sub"),
    row(
      "pt-note wrap gap8",
      field("portal.note." + doc.id, doc.note, "添加本页备注", {
        cls: "grow",
        label: "本页备注",
        maxLength: 300,
        disabled: busy,
      }),
      btn("保存备注", "portal.write", ctx, "btn sm", "check", { disabled: busy || !doc.note.trim() }),
    ),
    doc.memo && txt("本页记录 · " + doc.memo, "pt-memo"),
    row("between wrap", txt("离线样例，不作为验收凭证。", "muted small"), goFromHere(p, req)),
  );
}

function tapRow(record, busy, ctx, index) {
  const selected = index === record.index;
  const children = [
    txt(record.id, "mono small sub"),
    txt(record.label, "strong"),
    tag(record.status, record.tone),
    ico("chevron-right", 14, "muted"),
  ];
  const cls = "pt-record" + (selected ? " is-selected" : "");
  return busy ? box(cls, ...children) : tap(cls, "portal.select", { ...ctx, index: record.index }, ...children);
}

function trajectory(doc) {
  return col(
    "pt-timeline gap16",
    row("gap8", ico("history", 18, "sub"), title("操作轨迹", 3)),
    doc.history.length
      ? col(
          "gap0",
          doc.history.map(({ text }, i) =>
            row(
              "pt-log start gap8" + (i === doc.history.length - 1 ? " is-last" : ""),
              ico("circle-dot", 14),
              txt(text),
            ),
          ),
        )
      : txt("助手只会读取此页的样例记录。可以随时暂停或接管。", "sub"),
    doc.mode === "paused" && txt("返回当前页后，需要你明确继续。", "small amber"),
    (doc.mode === "human" && doc.rev > 0 && txt(doc.runQuery === doc.query ? "交还给 Agent 后继续上次进度，保留备注。" : "筛选已改变，交还后只核对当前结果，保留备注。", "sub small")) || null,
    txt("切换标签或工作区时自动暂停。", "pt-hint small muted"),
  );
}

/** The visible portal is a separate, inert simulation for each document, never an embedded website. */
export function portalView(library, req, tab) {
  const p = portalList(library).find((item) => item.id === tab?.key);
  if (!p || !belongs(req, tab)) return empty("当前页已失效", "需求、版本或工作区已改变。请从门户库重新打开。");
  const doc = tab.doc;
  const table = scenario(req, doc.key);
  const ctx = { doc: doc.id, rev: doc.rev };
  return col(
    "pt-surface gap16",
    row(
      "pt-browser between wrap gap12",
      row(
        "pt-url grow gap8",
        ico("shield-check", 15, "green"),
        txt(route(p, req), "mono small"),
        txt("演练", "pt-demo small"),
      ),
      controls(doc, ctx, matchingRows(table.rows, doc.query).length + 2),
    ),
    box("pt-split", activePage(req, p, doc, table, ctx), trajectory(doc)),
  );
}
