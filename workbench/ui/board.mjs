import {
  row,
  col,
  box,
  txt,
  title,
  ico,
  tag,
  avatar,
  btn,
  tap,
  field,
  select,
  empty,
  head,
  node,
  action,
} from "./dsl.mjs";
import { services, taskColumns, stages, importable } from "../logic/domain.mjs";
import { canRelease } from "../logic/baseline.mjs";

export function segmented(views, active, action) {
  return row(
    "segments",
    views.map(([key, label, icon]) =>
      btn(label, action, { key }, "segment" + (key === active ? " selected" : ""), icon, {
        pressed: key === active,
      }),
    ),
  );
}
export const searchBox = (name, value, label) =>
  row(
    "searchbox",
    ico("search", 16),
    field(name, value, label, { inputType: "search", label, maxLength: 100 }),
  );
export const reqOptions = (reqs) => reqs.map((r) => [r.id, r.id + " · " + r.title]);
export function matchingReqs(db, s) {
  const query = s.search.toLowerCase().trim();
  const matches = (...terms) => terms.join(" ").toLowerCase().includes(query);
  return db.reqs.filter(
    (r) =>
      (!s.business || r.business === s.business) &&
      (!s.service || r.service === s.service) &&
      (!s.version || r.version.split(".")[0] === s.version) &&
      (!query ||
        matches(r.title, r.id, r.rr, r.owner, r.service, r.business) ||
        db.issues.some((i) => i.reqId === r.id && matches(i.id, i.title, i.actor))),
  );
}
export function activeTasks(db, s) {
  const items = new Set(matchingReqs(db, s).map((r) => r.id));
  const query = s.search.trim().toLowerCase();
  return db.issues.filter((i) => {
    if (!items.has(i.reqId)) return false;
    if (!query) return true;
    const r = db.reqs.find((r) => r.id === i.reqId);
    return [i.id, i.title, i.actor, r.id, r.rr, r.title, r.owner, r.business, r.service]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
}
function filters(s) {
  return row(
    "filters wrap",
    searchBox("search", s.search, "搜索单号、标题或负责人"),
    select("service", s.service, [["", "全部服务"], ...services], "选择服务"),
    select(
      "version",
      s.version,
      [
        ["", "全部版本"],
        ["v3", "v3.x 规划"],
        ["v2", "v2.x 新版"],
        ["v1", "v1.x 在途"],
        ["v0", "v0.x 试验"],
      ],
      "选择版本",
    ),
    btn("重置", "filter.clear", {}, "btn quiet sm", "rotate-ccw"),
  );
}
const statusIcons = { todo: "inbox", doing: "circle-play", waiting: "clock-3", done: "circle-check" };
const cta = (i) =>
  i.kind === "evidence"
    ? "查看证据"
    : i.kind === "schedule"
      ? "查看安排"
      : i.hint === "请选案例"
        ? "匹配案例"
        : i.run?.stage === "review"
          ? "复核结果"
          : "查看任务";
function issueCard(i, index) {
  const featured = i.status === "todo" && index === 0;
  return box(
    "issue-card" + (featured ? " featured" : ""),
    tap(
      "issue-body",
      "issue.open",
      { id: i.id },
      row("between small sub", txt(i.id, "mono"), txt(i.hint)),
      txt(i.title, "card-title"),
    ),
    row(
      "between card-bottom",
      row("gap6 sub", ico(i.icon, 15), txt(i.actor)),
      i.status === "todo" &&
        tap("cta gap4", "issue.direct", { id: i.id }, txt(cta(i)), ico("arrow-right", 14)),
    ),
  );
}
function column(key, list) {
  return col(
    "board-lane " + key,
    row(
      "lane-title gap8",
      ico(statusIcons[key], 16),
      txt(taskColumns[key], "strong"),
      txt(list.length, "muted"),
    ),
    col(
      "lane-list",
      list.length
        ? list.map(issueCard)
        : txt(key === "todo" ? "暂时没有待办" : "暂无任务", "lane-empty muted"),
    ),
  );
}
function issueList(db, rows) {
  return col(
    "plain-list gap0",
    rows.map((i) =>
      tap(
        "issue-line",
        "issue.open",
        { id: i.id },
        txt(i.id, "mono sub"),
        txt(i.title, "strong"),
        txt(taskColumns[i.status], "status-" + i.status),
        txt(i.actor, "muted"),
        txt(db.reqs.find((r) => r.id === i.reqId)?.service, "muted"),
        ico("chevron-right", 15),
      ),
    ),
  );
}
function focused(db, rows, s) {
  const i = rows.find((x) => x.id === s.focusId) || rows.find((x) => x.status !== "done");
  if (!i) return empty("这一批任务已处理完", "可切换到列表回看记录。");
  const status = i.status;
  const req = db.reqs.find((r) => r.id === i.reqId);
  return col(
    "focus-page gap20",
    row(
      "between wrap",
      tag(taskColumns[status], status === "todo" ? "blue" : "plain"),
      txt(i.id + "  ·  " + req.id + "  ·  " + req.version, "mono muted"),
    ),
    title(i.title, 1),
    txt(req.summary, "readable sub"),
    col(
      "check-read",
      i.steps.map((v, n) =>
        row(
          "gap8",
          ico(
            i.checked.includes(n) ? "circle-check" : "circle",
            17,
            i.checked.includes(n) ? "green" : "muted",
          ),
          txt(v),
        ),
      ),
    ),
    row(
      "wrap",
      btn(cta(i), "issue.open", { id: i.id }, "btn primary", "arrow-right"),
      btn("下一项", "focus.next", { id: i.id }, "btn", "skip-forward"),
    ),
    txt(req.title + " · " + i.actor, "muted small"),
  );
}
export function board(db, s, todos = false) {
  const all = activeTasks(db, s);
  const rows = todos ? all.filter((i) => i.status === "todo") : all;
  const by = (key) => rows.filter((i) => i.status === key);
  const done = by("done");
  const filtered = s.search || s.service || s.version;
  const bar = row(
    "board-actions between wrap",
    todos
      ? row("gap8", title("我的待办", 2), tag(rows.length))
      : segmented(
          [
            ["board", "看板", "columns-3"],
            ["focus", "专注", "focus"],
            ["list", "列表", "list"],
          ],
          s.boardView,
          "board.view",
        ),
    row(
      "wrap gap8",
      btn(s.filters || filtered ? "筛选中" : "筛选", "filter.toggle", {}, "btn quiet", "list-filter", {
        pressed: !!s.filters,
      }),
      todos && btn("Issue 看板", "nav", { page: "board" }, "btn", "columns-3"),
      btn("创建 Issue", "issue.new", {}, "btn primary", "plus"),
    ),
  );
  const body = !rows.length
    ? empty(
        todos ? "暂无待处理任务" : "这个范围内还没有任务",
        "可以换一个服务、重置筛选或创建 Issue。",
        btn("查看全部", "filter.clear"),
      )
    : todos
      ? col(
          "todo-items",
          rows.map((i, index) => issueCard(i, index)),
        )
      : s.boardView === "focus"
        ? focused(db, rows, s)
        : s.boardView === "list"
          ? issueList(db, rows)
          : [
              box(
                "board-grid",
                ["todo", "doing", "waiting"].map((k) => column(k, by(k))),
              ),
              tap(
                "completed-toggle",
                "board.completed",
                {},
                ico(s.completed ? "chevron-down" : "chevron-right", 15),
                txt("已完成"),
                txt(done.length),
              ),
              s.completed && (done.length ? issueList(db, done) : txt("暂无已完成任务", "sub")),
            ];
  return col("board-page", bar, (s.filters || filtered) && filters(s), body);
}

// A priority band is a projection of the same filtered requirements as the lanes.
const phase = {
  discover: ["澄清 · 原型", "把问题说清", "澄清"],
  design: ["方案", "定分工与口径", "方案"],
  build: ["实现", "端云并行", "实现"],
  verify: ["验证", "用证据收口", "验证"],
  release: ["交付", "上线与回看", "交付"],
};
const groups = [
  ["v3", "规划", "下一版本的澄清与预研"],
  ["v2", "新版", "正在打磨的能力"],
  ["v1", "在途", "当前主版本交付"],
  ["v0", "试验", "小范围原型与验证"],
];
const labels = {
  支付结果: ["支付", "payment"],
  负一屏: ["负一屏", "feed"],
  钱包: ["钱包", "wallet"],
  风控: ["风控", "risk"],
  服务分发: ["服务", "service"],
  公共: ["公共", "public"],
  测试平台: ["专项", "qa"],
};
const versionBands = (reqs) => {
  const majors = [...new Set(reqs.map((r) => r.version.split(".")[0]))];
  const extras = majors.filter((v) => !groups.some(([k]) => k === v)).map((v) => [v, "", ""]);
  return [...groups, ...extras].sort(([a], [b]) => Number(b.slice(1)) - Number(a.slice(1)));
};
function requestSummary(db, r, p) {
  const approved = r.stage === "verify" && canRelease(db, r);
  const done = approved || r.stage === "release";
  const priority = done ? "ok" : r.health;
  const current = p?.spaces?.[r.workspaceId];
  const active =
    current &&
    Object.values(current.sessions || {}).some(
      (t) => t.pending && t.actor === p.id && t.workspaceId === r.workspaceId,
    );
  const evidence = approved ? 5 : Math.max(0, Math.min(5, r.evidenceDone || 0));
  const service = r.topic
    ? [r.topic, "feed"]
    : r.service === "负一屏" && r.title.includes("通勤")
      ? ["通勤", "feed"]
      : labels[r.service] || [r.service || r.business, "other"];
  const changed = Boolean(db.reviews[r.id]?.stale);
  const signal = approved
    ? "测试已确认 · 待交付"
    : changed
      ? "口径变更 · 需重新复测"
      : priority === "attention" && r.stage === "verify" && r.next?.label === "待你验收"
        ? "待验收 · " + r.acceptance.length + " 条口径"
        : active && priority === "ok"
          ? "会话执行中"
          : r.signal || r.resolvedText;
  return {
    r,
    service,
    priority,
    evidence,
    signal,
    focusLabel: changed ? "待复测" : r.next?.label || "待你处理",
    focusTask: changed ? signal : r.next?.title || signal,
  };
}

function focusBand(items, focused) {
  const attention = items.filter((m) => m.priority === "attention");
  const blocked = items.filter((m) => m.priority === "blocked").length;
  const count = attention.length,
    normal = items.length - count - blocked;
  const first = attention.slice(0, 3);
  return box(
    "dl-band",
    col(
      "dl-count",
      txt(count, "dl-count-number"),
      txt("件需要你决定", "dl-count-title"),
      txt(blocked + " 条外部等待 · " + normal + " 条无需介入", "dl-count-hint"),
    ),
    first.length
      ? box(
          "dl-hotlist",
          first.map(({ r, focusLabel, focusTask }) =>
            tap(
              "dl-hot",
              "delivery.detail",
              { id: r.id },
              row(
                "between dl-hot-info",
                txt(r.id, "dl-id"),
                row("dl-cta", txt(focusLabel), ico("arrow-right", 12)),
              ),
              txt(r.title, "dl-hot-title"),
              txt(focusTask + " · " + r.owner + " 等你", "dl-hot-owner"),
            ),
          ),
        )
      : row(
          "dl-none",
          ico("circle-check", 18, "green"),
          txt(items.length ? "当前没有需要你介入的事项。" : "这个范围内没有匹配的需求。"),
        ),
    !focused &&
      count > first.length &&
      btn("查看全部 " + count + " 项", "delivery.focus", {}, "dl-more", "list-filter"),
  );
}
function demandCard({ r, service, priority, evidence, signal }, versionMode) {
  const newSource = r.source === "新建";
  return node(
    "Button",
    {
      cls: "req-card dl-card health-" + priority,
      action: action("delivery.detail", { id: r.id }),
      title: [r.id, r.title, r.service, signal, "证据 " + evidence + "/5"].join(" · "),
      label: [r.id, r.title, r.version, r.owner, signal, "证据 " + evidence + "/5"].join("，"),
    },
    row(
      "dl-top",
      txt(r.id, "dl-id"),
      txt(r.source, newSource ? "dl-origin authored" : "dl-origin"),
      txt(r.updated, "dl-time"),
    ),
    txt(r.title, "dl-card-title"),
    row(
      "dl-meta",
      txt(r.version, "dl-ver"),
      versionMode && row("dl-stage dl-" + r.stage, box("dl-dot"), txt(phase[r.stage][2])),
      txt(service[0], "dl-kind dl-" + service[1]),
      row("dl-owner", avatar(r.owner), txt(r.owner)),
    ),
    row(
      "dl-bottom",
      box("dl-status-dot"),
      txt(signal, "dl-signal"),
      row(
        "dl-pips",
        Array.from({ length: 5 }, (_, i) => box("dl-pip" + (i < evidence ? " filled" : ""))),
      ),
    ),
  );
}
function demandLanes(items, versions, bands, attention) {
  const rows = versions ? bands : Object.keys(stages).map((k) => [k, ...phase[k]]);
  const lanes = rows
    .map(([k, label, hint]) => {
      const members = items.filter((m) => (versions ? m.r.version.split(".")[0] === k : k === m.r.stage));
      if (!members.length && (attention || versions)) return null;
      const name = versions ? k + ".x" + (label ? " · " + label : "") : label;
      return col(
        "demand-column" + (versions ? "" : " dl-" + k),
        row(
          "dl-lane-top",
          !versions && box("dl-dot"),
          txt(name, "dl-lane-name"),
          hint && txt(hint, "dl-lane-hint"),
          txt(members.length, "dl-count-chip"),
        ),
        members.length
          ? box(
              "dl-cards",
              members.map((m) => demandCard(m, versions)),
            )
          : txt("暂无需求", "dl-lane-empty"),
      );
    })
    .filter(Boolean);
  return box("demand-grid dl-lanes" + (versions ? " versions" : " dl-cols-" + lanes.length), lanes);
}

/** The controls and the cards use scoped actions so the right-hand view can preserve the board scroll position. */
export function requestsPage(db, s, p) {
  const full = matchingReqs(db, s).map((r) => requestSummary(db, r, p));
  const priority = full.filter((m) => m.priority === "attention");
  const items = s.attention ? priority : full;
  const bands = versionBands(db.reqs);
  const changed = Boolean(s.search || s.service || s.version || s.business || s.attention);
  const visible = items.length,
    total = db.reqs.length;
  return col(
    "req-page dl-overview",
    head(
      "交付概览",
      "所有需求，一条交付链路。先看需要你介入的。",
      btn(
        s.service === "负一屏" ? "全部需求" : "负一屏",
        "delivery.hiboard",
        { enable: s.service !== "负一屏" },
        "btn quiet link",
        "tablet",
        { title: "在统一看板查看负一屏分发需求" },
      ),
      btn("导入需求", "import.new", {}, "btn primary", "download", { title: "从 WiseDevOps 导入需求" }),
      btn("新建需求", "request.new", {}, "btn", "plus"),
    ),
    s.service === "负一屏" && !s.attention && !priority.length && full.length
      ? row(
          "wrap hb-lane-intro",
          col(
            "grow gap4",
            title("负一屏 · 游戏、元服务与内容分发", 2),
            txt("按需求查看阶段、卡位和到达证据。", "small sub"),
          ),
          btn("平板实测路径", "onto.scope", { key: "tablet" }, "btn", "tablet"),
          btn("核对分发规则", "onto.scope", { key: "distribution" }, "btn", "network"),
        )
      : focusBand(full, s.attention),
    row(
      "dl-controls",
      row(
        "searchbox dl-search",
        ico("search", 15),
        field("search", s.search, "搜索需求、编号或负责人…", {
          inputType: "search",
          label: "搜索需求、编号或负责人",
          maxLength: 100,
        }),
        !s.search && txt("/", "dl-key"),
        btn("", "delivery.service", {}, "dl-service-filter", "list-filter", {
          expanded: Boolean(s.showService || s.service),
          label: "按服务筛选",
          title: "按服务筛选",
        }),
      ),
      segmented(
        [
          ["stage", "按阶段", ""],
          ["version", "按版本", ""],
        ],
        s.reqView,
        "req.view",
      ),
      select(
        "delivery.business",
        s.business || "",
        [["", "全部业务"], "支付业务", "钱包", "风控", "服务分发", "公共"],
        "按业务筛选",
      ),
      (s.showService || s.service) &&
        select("service", s.service, [["", "全部服务"], ...services], "按服务筛选"),
      select(
        "version",
        s.version,
        [["", "全部版本"], ...bands.map(([k, t]) => [k, k + ".x" + (t ? " " + t : "")])],
        "按版本筛选",
      ),
      node(
        "Button",
        {
          cls: "dl-focus-toggle",
          pressed: Boolean(s.attention),
          action: action("delivery.focus"),
          label: "只看需我处理的 " + priority.length + " 项",
        },
        box("dl-switch"),
        txt("只看需我处理"),
        txt(priority.length, "dl-count-chip"),
      ),
      changed && btn("重置", "filter.clear", {}, "dl-clear"),
      row(
        "dl-tally",
        btn("A2UI 看板", "debug", {}, "dl-inspector", "layers", { title: "查看当前看板布局与数据" }),
        txt(visible + " / " + total, "dl-total"),
      ),
    ),
    s.service === "负一屏" && priority.length
      ? row(
          "wrap hb-lane-intro",
          txt("负一屏", "strong"),
          txt("游戏 · 元服务 · 内容分发", "grow small sub"),
          btn("平板实测路径", "onto.scope", { key: "tablet" }, "btn sm", "tablet"),
          btn("核对分发规则", "onto.scope", { key: "distribution" }, "btn sm", "network"),
        )
      : null,
    visible
      ? demandLanes(items, s.reqView === "version", bands, s.attention)
      : empty("没有匹配的需求", "换个单号或清空筛选。", btn("全部需求", "filter.clear")),
  );
}
export function requestForm(db, d) {
  if (d.type === "import")
    return col(
      "gap16",
      txt("演练目录中的需求会分别创建工作区。已导入的单号不会重复创建。", "muted"),
      col(
        "choices gap0",
        importable.map((r) => {
          const exists = db.reqs.some((x) => x.id === r.id);
          return btn(
            [exists ? "已导入" : "", r.rr, r.title, r.version].filter(Boolean).join("  ·  "),
            "import.toggle",
            { id: r.id },
            "choice " + (d.selected.includes(r.id) ? "on" : ""),
            exists || d.selected.includes(r.id) ? "square-check" : "square",
            { disabled: exists, pressed: exists || d.selected.includes(r.id) },
          );
        }),
      ),
      row(
        "end",
        btn("取消", "modal.close"),
        btn("导入 " + d.selected.length + " 条", "import.apply", {}, "btn primary", "download", {
          disabled: !d.selected.length,
        }),
      ),
    );
  return col(
    "gap16",
    segmented(
      [
        ["prd", "产品需求助手", "file-text"],
        ["prototype", "原型助手", "smartphone"],
      ],
      d.kind,
      "request.kind",
    ),
    col(
      "gap6",
      txt("需求标题", "strong"),
      field("form.title", d.title, "例如，负一屏停车卡片增加到期提醒", { autofocus: true, maxLength: 72 }),
    ),
    row(
      "wrap",
      col("gap6 grow", txt("服务"), select("form.service", d.service, services, "需求所属服务")),
      col(
        "gap6 grow",
        txt("目标版本"),
        select("form.version", d.version, ["v0.1", "v1.0", "v1.5", "v2.0", "v3.0"], "目标版本"),
      ),
    ),
    col(
      "gap6",
      txt("使用场景", "strong"),
      field("form.summary", d.summary, "用户现在遇到了什么问题？想怎么改善？", {
        multiline: true,
        rows: 3,
        maxLength: 600,
      }),
    ),
    d.preview
      ? col(
          "soft-block",
          title(d.kind === "prd" ? "产品需求初稿" : "首版原型范围", 3),
          txt(d.preview.summary),
          d.preview.acceptance.map((line, i) => txt(i + 1 + ". " + line, "sub")),
        )
      : null,
    row(
      "end wrap",
      btn("取消", "modal.close"),
      btn(
        d.preview ? "创建并进入工作区" : "生成草稿",
        d.preview ? "request.apply" : "request.preview",
        {},
        "btn primary",
        "sparkles",
      ),
    ),
  );
}
