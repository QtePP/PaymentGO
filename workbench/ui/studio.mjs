import { replayBanner } from "./replay.mjs";
import { box, btn, col, empty, ico, meter, node, row, tap, title, txt } from "./dsl.mjs";
import { searchBox } from "./board.mjs";
import { stages, runtimeName } from "../logic/domain.mjs";
import { phoneData, phoneProfile } from "../logic/phone-catalog.mjs";
import { toolSet } from "../logic/routing.mjs";
import { allThreads, sessionById } from "../logic/workspaces.mjs";

const assistants = [
  {
    kind: "prd",
    icon: "file-text",
    name: "产品需求助手",
    topic: "产品",
    lead: "描述用户遇到的问题，生成目标、范围和验收口径。",
    hints: ["编辑 PRD 草稿", "保留修订版本", "衔接端云设计"],
  },
  {
    kind: "prototype",
    icon: "layers",
    name: "原型助手",
    topic: "原型",
    lead: "生成能操作的手机原型，直接切换方案和页面状态。",
    hints: ["实时调整预览", "对话修改文案", "保存或恢复版本"],
  },
];
const badges = {
  负一屏: "commute",
  支付结果: "payment",
  风控: "risk",
  钱包: "wallet",
  服务分发: "service",
  公共: "public",
  测试平台: "quality",
};
const stepTools = {
  discover: ["prototype", "编辑原型", "smartphone"],
  design: ["artifacts", "SE 方案", "files", "se"],
  build: ["artifacts", "端云 Story", "git-branch", "story"],
  verify: ["evidence", "核对证据", "clipboard-check"],
  release: ["trace", "交付回看", "history"],
};
const scopes = { all: "全部", own: "我的记录", attention: "需跟进" };
const pageSize = 6;
const truncate = (str, n = 50) => {
  const text = String(str || "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > n ? text.slice(0, n - 1) + "…" : text;
};

function assistant(meta) {
  return tap(
    "sf-assist sf-" + meta.kind,
    "request.new",
    { kind: meta.kind },
    box("sf-icon", ico(meta.icon, 20)),
    txt("新建需求 · " + meta.topic, "sf-kicker"),
    txt(meta.name, "sf-name"),
    txt(meta.lead, "sf-lead"),
    row(
      "sf-points wrap",
      meta.hints.map((point) => txt(point)),
    ),
    row("sf-go", txt("开始"), ico("arrow-right", 14)),
  );
}

function origin(req, p) {
  const space = p?.spaces?.[req.workspaceId];
  if (
    !space ||
    space.actor !== p.id ||
    space.reqId !== req.id ||
    space.id !== req.workspaceId ||
    space.version !== req.version
  )
    return {};
  return {
    space,
    threads: allThreads(space).filter(
      (t) => Object.hasOwn(runtimeName, t.runtime) && sessionById(space, t.runtime, t.id) === t,
    ),
  };
}

const normalize = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();
const hit = (query, values) => !query || values.some((value) => normalize(value).includes(query));
const attention = (tone) => ["warning", "attention", "draft"].includes(tone);
const openThread = (r, t) => ({
  id: r.id,
  kind: "session",
  key: t?.runtime || "main",
  ...(t ? { sessionId: t.id } : r.proto?.messages?.length ? { demo: true } : {}),
});
const classify = (r, s) => !s.business || s.business === r.business;
const recentRank = (p, r) => {
  const i = p?.recent?.indexOf(r.workspaceId) ?? -1;
  return i < 0 ? Number.MAX_SAFE_INTEGER : i;
};

function activity(db, r, t) {
  if (!t) return [];
  return db.issues
    .filter(
      (i) =>
        i.reqId === r.id &&
        i.run?.sessionId === t.id &&
        i.run.actor === t.actor &&
        i.run.workspaceId === r.workspaceId,
    )
    .map((i) => {
      const run = i.run;
      const stale = run.revision !== (r.revision || 1) || run.version !== r.version;
      const outputs = stale
        ? []
        : run.outputs.filter((o) => o.reqId === r.id && o.revision === run.revision && o.version === run.version);
      return {
        i,
        run,
        outputs,
        stale,
        blocked: stale || i.status === "waiting" || (!run.running && i.status !== "done"),
      };
    })
    .sort(
      (a, b) =>
        Number(b.run.running) - Number(a.run.running) ||
        Number(b.blocked) - Number(a.blocked) ||
        b.run.lastProgress - a.run.lastProgress,
    );
}

// A request's development stage is metadata, never evidence of progress in a conversation.
function projection(db, r, space, t) {
  const history = t?.messages || r.proto?.messages || [];
  const events = t?.events || [];
  const runs = activity(db, r, t);
  const demo = !t || (!!t.demo && !events.length && !t.draft && !t.pending && !t.failed && !runs.length);
  const question = history.findLast((m) => m.role === "user");
  const last = history.at(-1);
  const latest = t?.pending?.id || events.at(-1)?.requestId;
  const currentEvents = latest ? events.filter((e) => e.requestId === latest) : events;
  const names = new Set(currentEvents.map((e) => e.name));
  const active =
    runs.find((item) => item.i.status !== "done") || (runs[0] && latest === runs[0].run.id ? runs[0] : null);
  const tree = t?.tree;
  const nodes =
    tree?.sessionId === t?.id &&
    tree?.workspaceId === r.workspaceId &&
    tree?.reqId === r.id &&
    tree?.version === r.version
      ? tree.nodes
      : [];
  const checked = nodes.filter((n) => n.receipt?.evidenceId && n.stage === "verified" && n.runId);
  const missing = nodes.filter((n) => n.stage === "missing");
  const recentCase = t?.lastCase || active?.run.caseId;
  const archive = t && space.sessions[t.runtime]?.id !== t.id;
  const source = demo ? "示例" : runtimeName[t.runtime] + (archive ? "历史" : "");
  const issueCount = runs.filter((x) => x.i.status !== "done").length;
  const reply =
    last?.role === "assistant" &&
    !t?.pending &&
    !t?.failed &&
    (!latest || last.requestId === latest || names.has("员工助手演练回复") || names.has("更新会话"));
  const ready = active && active.run.stage === "review" && !active.stale;
  const status = [
    [t?.failed, "回执待核", "warning", "先核对本次运行轨迹，避免重复发送"],
    [t?.pending, "处理中", "active", "等待本轮会话回执"],
    [active?.stale, "口径变更", "warning", "按当前修订重新核验"],
    [active?.run.running, "执行中", "active", active?.run.awaiting ? "等待任务接单" : "等待本次工具回执"],
    [
      missing.length,
      "缺少回执",
      "warning",
      "补齐 " +
        missing
          .map((n) => n.id)
          .slice(0, 2)
          .join("、") +
        " 的证据",
    ],
    [
      active?.blocked,
      active?.i.hint || "待复核",
      "attention",
      ready ? "在任务中复核本轮结果" : "检查依赖并继续当前任务",
    ],
    [t?.draft, "有草稿", "draft", "继续编辑并发送"],
    [active && active.i.status === "done", "任务完成", "ok", "查看本次任务记录"],
    [
      demo && r.health === "attention",
      r.next?.label || "待确认",
      "attention",
      r.stage === "verify" ? "请测试成员复核当前版本" : r.next?.title || "核对方案",
    ],
    [last?.hint && !last.used, "待应用", "attention", "在对话中检查建议，再应用到原型"],
    [last?.used, "已应用", "ok", "预览改动并保存版本"],
    [reply, "已回复", "ok", last?.next?.label || (recentCase ? "查看案例，按本次证据复核" : "查看回复或继续追问")],
    [true, "待输入", "draft", "向助手发送第一条消息"],
  ].find(([active]) => active);
  const current =
    t?.failed ||
    (active?.stale ? "本轮任务的需求版本已过期" : null) ||
    (active && active.i.status !== "done" ? active.i.id + " · " + active.i.title : null) ||
    t?.draft ||
    last?.text ||
    currentEvents.at(-1)?.name ||
    "这条会话尚未收到输入";
  const questionText = question !== last ? truncate(question?.text, 40) : "";
  const evidence = [];
  for (const item of runs) {
    if (item.outputs.length)
      evidence.push(item.i.id + " · " + item.outputs.map((o) => toolSet[o.tool]).join("、"));
  }
  if (checked.length) evidence.push(checked.length + " 个已复核节点");
  const haveEvidence = evidence.length > 0;
  const channel = !last
    ? "当前"
    : last.via === "welink"
      ? "WeLink"
      : last.role === "user"
        ? "成员输入"
        : "助手回复";
  const summary = active?.run.log.at(-1)?.text || currentEvents.at(-1)?.name;
  const details = [
    [t, "messages-square", t?.id.slice(-8)],
    [recentCase, "book-open", recentCase],
    [events.length, "activity", events.length + " 条事件"],
    [issueCount, "clipboard-list", issueCount + " 条活跃 Issue"],
    [t?.pending && t?.draft, "pencil", "另有草稿"],
  ].filter(([show]) => show);
  let steps;
  if (active) {
    const { run, outputs, stale, i } = active;
    steps = [
      ["接单", !run.awaiting && !stale && !!run.log.length],
      ["案例", !stale && !!run.caseId],
      ["工具", !stale && !!run.method?.tools?.length],
      ["回执", !stale && outputs.length > 0 && outputs.length === run.method?.tools?.length],
      ["复核", !stale && i.status === "done"],
    ];
  } else if (demo) {
    const transcript = history.slice(-4);
    steps = transcript.map((m, idx) => [
      m.role === "user" ? (idx ? "追问" : "提问") : idx > 1 ? "调整" : "回复",
      true,
    ]);
    if (r.health === "attention") steps.push(["确认", false]);
    else if (!reply) steps.push(["回复", false]);
  } else {
    steps = [
      ["输入", !!question],
      ["定位", names.has("确定工作区")],
      ["检索", names.has("案例匹配")],
      ["回复", reply],
    ];
    if (last?.hint) steps.push(["应用", last.used === true]);
  }
  const facts = [
    [
      t?.draft && !t.failed && !active ? "未发送" : active ? "关联任务" : t?.failed ? "异常" : channel,
      truncate(current),
      status[2],
    ],
    ["下一步", status[3]],
    ["已收证据", haveEvidence ? truncate(evidence.join(" · ")) : "暂无本次证据"],
    [
      active || events.length ? "最新事件" : demo ? "相关方案" : "运行轨迹",
      truncate(summary || (demo ? r.proto?.variants?.join(" · ") || "暂无方案" : "暂无本次记录")),
    ],
  ];
  const blocks = history.findLast(
    (m) => m.role === "assistant" && Array.isArray(m.blocks) && m.blocks.length,
  )?.blocks;
  return {
    r,
    t,
    steps,
    source,
    status,
    details,
    facts,
    demo,
    questionText,
    history,
    active,
    blocks,
    priority: attention(status[2]),
  };
}

// Summaries stay passive so the entire card has exactly one navigation target.
function replySurface(blocks) {
  if (!blocks) return null;
  const heading = blocks.find((b) => b?.type === "heading" && typeof b.title === "string");
  const metrics = blocks
    .find((b) => b?.type === "metrics" && Array.isArray(b.items))
    ?.items.filter((m) => m && typeof m.label === "string" && ["number", "string"].includes(typeof m.value))
    .slice(0, 3);
  const series = blocks
    .find(
      (b) =>
        b?.type === "chart" && Array.isArray(b.points) && b.points.length > 1 && b.points.every(Number.isFinite),
    )
    ?.points.slice(-32);
  const table = blocks.find((b) => b?.type === "table" && Array.isArray(b.rows));
  const checklist = blocks.find((b) => b?.type === "checklist" && Array.isArray(b.items));
  if (!heading && !metrics?.length && !series && !table && !checklist) return null;
  return col(
    "sf-output gap6",
    heading && txt(truncate(heading.title, 38), "sf-output-heading"),
    metrics?.length || series
      ? row(
          "sf-metrics wrap",
          metrics?.map((m) =>
            col("sf-metric gap0", txt(truncate(m.label, 14), "sf-key"), txt(truncate(m.value, 18), "sf-figure")),
          ),
          series && node("Sparkline", { points: series, cls: "sf-spark" }),
        )
      : null,
    (table || checklist) &&
      row(
        "sf-report wrap",
        table && row("gap4", ico("list", 13), txt("明细 " + table.rows.length + " 行")),
        checklist && row("gap4", ico("list-checks", 13), txt("核对清单 " + checklist.items.length + " 项")),
      ),
  );
}
function conversation(c, compact) {
  const { r, t, steps, source, status, details, facts, questionText, history, active } = c;
  const done = steps.filter(([, ok]) => ok).length;
  const current = steps.findIndex(([, ok]) => !ok);
  const nav = openThread(r, t);
  const text = t && !c.demo ? "继续对话" : "查看详细对话";
  const note = active ? "任务步骤" : c.demo ? "样例步骤" : "会话步骤";
  return col(
    "sf-card sf-" + (badges[r.service] || "generic"),
    tap(
      "sf-link",
      "tab.open",
      nav,
      row(
        "sf-top wrap",
        txt(r.id, "sf-id"),
        txt(r.service, "sf-theme"),
        txt(r.version, "sf-version"),
        txt(source + " · " + history.length + " 条消息", "sf-source"),
        txt(status[1], "sf-state sf-" + status[2]),
      ),
      txt(r.title, "sf-title"),
      questionText && txt(questionText, "sf-question"),
      row(
        "sf-steps sf-steps-" + steps.length,
        steps.map(([label, ok], i) =>
          row(
            "sf-step " + (ok ? "past" : i === current ? "now" : "later"),
            box("sf-step-mark", ok && ico("check", 10)),
            txt(label),
          ),
        ),
      ),
      row(
        "sf-progress",
        meter((done * 100) / steps.length, "sf-meter"),
        txt(note + " " + done + "/" + steps.length),
      ),
      !compact && replySurface(c.blocks),
      compact
        ? row("sf-minimal", txt("下一步", "sf-key"), txt(status[3]))
        : box(
            "sf-facts",
            facts.map(([label, value, tone]) =>
              col("sf-fact " + (tone ? "sf-" + tone : ""), txt(label, "sf-key"), txt(value)),
            ),
          ),
      !compact &&
        details.length > 0 &&
        row(
          "sf-detail wrap",
          details.map(([, icon, text]) => row("gap4", ico(icon, 13), txt(text))),
        ),
    ),
    row(
      "sf-actions wrap",
      active && btn(active.i.id, "issue.open", { id: active.i.id }, "sf-action", "clipboard-list"),
      t && btn("运行轨迹", "tab.open", { ...nav, kind: "trace" }, "sf-action", "activity"),
      btn("需求", "workspace.open", { id: r.id, home: true }, "sf-action", "folder"),
      btn(text, "tab.open", nav, "sf-action sf-open", "messages-square"),
    ),
  );
}

function gallery(s, list, key, label, scopes, render, selected) {
  const state = s[key] || {};
  const scope = state.scope || "all",
    compact = !!state.compact;
  const filtered = list.filter(
    (c) =>
      scope === "all" ||
      (scope === "own" && (c.own ?? !c.demo)) ||
      (scope === "sample" && c.demo) ||
      (scope === "attention" && c.priority),
  );
  const pages = Math.ceil(filtered.length / pageSize),
    page = Math.max(0, Math.min(state.page || 0, pages - 1));
  const shown = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const first = shown[0]?.r || list[0]?.r || selected;
  return [
    row(
      "sf-board-head between wrap",
      row("gap8", title(label, 2), txt(filtered.length, "sf-count")),
      first && btn("DSL 封装库", "scene.library", { id: first.id }, "sf-action sf-library", "braces"),
    ),
    row(
      "sf-controls wrap",
      row(
        "sf-scopes",
        Object.entries(scopes).map(([value, name]) =>
          btn(name, "studio.scope", { key, value }, "sf-scope", "", { pressed: value === scope }),
        ),
      ),
      searchBox(
        key === "progress" ? "studio.threads" : "studio.projects",
        state.query || "",
        key === "progress" ? "搜索需求、对话或案例编号" : "搜索需求、单号或方案",
      ),
      btn(
        compact ? "展开详情" : "收起详情",
        "studio.fold",
        { key },
        "sf-action",
        compact ? "chevrons-down" : "chevrons-up",
        { expanded: !compact },
      ),
    ),
    shown.length
      ? box(
          "sf-feed",
          shown.map((c) => render(c, compact)),
        )
      : empty(
          "没有匹配的记录",
          scope === "own" ? "在需求中编辑原型或发起对话后，记录将显示在这里。" : "请切换分组或调整筛选条件。",
          btn("查看全部", "studio.clear", { key }),
        ),
    pages > 1 &&
      row(
        "sf-pager",
        btn("上一页", "studio.page", { key, page: page - 1 }, "btn sm", "", { disabled: page === 0 }),
        txt(page + 1 + " / " + pages, "small sub"),
        btn("下一页", "studio.page", { key, page: page + 1 }, "btn sm", "", { disabled: page + 1 === pages }),
      ),
  ];
}

/** Each visible record links to its own session, including background runs and archived conversations. */
export function progressView(db, s, p) {
  const query = normalize(s.progress?.query);
  const cards = db.reqs
    .filter((r) => classify(r, s))
    .flatMap((r) => {
      const { space, threads = [] } = origin(r, p);
      const sessions = threads.length ? threads : r.proto?.messages?.length ? [null] : [];
      return sessions
        .map((t) => projection(db, r, space, t))
        .filter((c) =>
          hit(query, [
            r.id,
            r.rr,
            r.title,
            r.service,
            c.t?.id,
            c.t?.draft,
            c.t?.lastCase,
            c.active?.i.id,
            c.active?.i.title,
            ...c.history.map((m) => m.text),
          ]),
        );
    });
  cards.sort(
    (a, b) =>
      Number(a.demo) - Number(b.demo) ||
      Number(b.priority) - Number(a.priority) ||
      recentRank(p, a.r) - recentRank(p, b.r),
  );
  return col(
    "sf-studio sf-progress-view",
    col("sf-heading", title("对话进度", 1), txt("点开卡片，回到原会话。运行步骤与验收证据分别记录。", "sf-lead")),
    !query &&
      (!s.progress?.scope || s.progress.scope === "all") &&
      (!s.business || s.business === "支付业务") &&
      replayBanner(),
    gallery(s, cards, "progress", "对话进度看板", { ...scopes, sample: "示例" }, conversation, db.reqs[0]),
  );
}

function project({ r, plan, t, demo }, compact) {
  const [kind, label, icon, section] = stepTools[r.stage] || stepTools.discover;
  const edit = { id: r.id, kind: "prototype" };
  const versions = plan?.editions?.length || 1;
  const spec = phoneProfile(r, plan);
  const variants = spec.variants;
  const data = phoneData(r, plan || {}, spec);
  const numbers = spec.numeric ? data.items?.map(Number).filter(Number.isFinite) : null;
  const subject = plan?.caption || spec.name;
  return col(
    "sf-card sf-" + (badges[r.service] || "generic"),
    tap(
      "sf-link",
      "tab.open",
      edit,
      row(
        "sf-top wrap",
        txt(r.id, "sf-id"),
        txt(r.service, "sf-theme"),
        txt(stages[r.stage], "sf-version"),
        txt(
          plan ? "本机 v" + plan.activeVersion + " · " + versions + " 版" : demo ? "示例" : "待起草",
          "sf-source",
        ),
      ),
      txt(r.title, "sf-title"),
      !compact && txt(truncate(r.summary, 84), "sf-lead"),
      !compact &&
        row(
          "sf-preview-strip wrap",
          row("gap6", ico(spec.icon || "smartphone", 15), txt(subject, "strong")),
          numbers?.length > 1
            ? node("Sparkline", { points: numbers, cls: "sf-spark" })
            : data.items
              ? txt(truncate(data.items.slice(0, 3).join(" · "), 38), "sf-preview-content")
              : txt(truncate(data.value || plan?.cta || spec.primary, 32), "sf-preview-content"),
        ),
      variants.length
        ? row(
            "sf-variants wrap",
            variants.slice(0, 4).map((v) => txt(v, "sf-variant " + (plan?.variant === v ? "picked" : ""))),
          )
        : txt("打开后可起草首版原型", "sf-lead"),
      !compact && plan?.cta && txt("主按钮 · " + plan.cta, "sf-question"),
    ),
    row(
      "sf-actions wrap",
      kind !== "prototype" &&
        btn(label, "tab.open", { id: r.id, kind, ...(section ? { section } : {}) }, "sf-action", icon),
      btn(
        t ? "继续对话" : r.proto?.messages?.length ? "查看对话" : "开始对话",
        "tab.open",
        openThread(r, t),
        "sf-action",
        "messages-square",
      ),
      btn("编辑原型", "tab.open", edit, "sf-action sf-open", "smartphone"),
    ),
  );
}

export function studio(db, s, p) {
  const query = normalize(s.studio?.query);
  const items = db.reqs
    .filter((r) => classify(r, s))
    .flatMap((r) => {
      const { space, threads = [] } = origin(r, p);
      const plan = space?.proto;
      const t = threads[0];
      if (!query && !plan && !r.proto && r.updated !== "刚刚" && !space?.art?.editing) return [];
      if (
        !hit(query, [
          r.title,
          r.id,
          r.rr,
          r.service,
          plan?.variant,
          plan?.caption,
          plan?.cta,
          phoneProfile(r, plan).name,
          ...phoneProfile(r, plan).variants,
        ])
      )
        return [];
      return [
        {
          r,
          plan,
          t,
          demo: !plan && !!r.proto,
          own: !!(plan || space?.art?.editing),
          priority: r.health !== "ok",
        },
      ];
    });
  items.sort(
    (a, b) =>
      Number(b.plan != null) - Number(a.plan != null) ||
      Number(b.priority) - Number(a.priority) ||
      recentRank(p, a.r) - recentRank(p, b.r),
  );
  return col(
    "sf-studio",
    col("sf-heading", title("原型工坊", 1), txt("从一句需求起草，或接着上次的方案继续调整。", "sf-lead")),
    box("sf-assist-grid", assistants.map(assistant)),
    gallery(
      s,
      items,
      "studio",
      "原型与版本",
      { all: "全部", own: "本机记录", attention: "需跟进" },
      project,
      db.reqs[0],
    ),
    btn("查看对话进度", "nav", { page: "progress" }, "sf-action sf-library", "arrow-right"),
  );
}
export function studioAction(s, name, context = {}) {
  const key =
    name === "studio.field"
      ? context.field === "studio.threads"
        ? "progress"
        : context.field === "studio.projects"
          ? "studio"
          : ""
      : context.key;
  if (!["studio", "progress"].includes(key)) return;
  const view = (s[key] ??= {});
  if (name === "studio.field") {
    view.query = context.value;
    view.page = 0;
  }
  if (name === "studio.scope" && ["all", "own", "attention", "sample"].includes(context.value)) {
    view.scope = context.value;
    view.page = 0;
  } else if (name === "studio.fold") view.compact = !view.compact;
  else if (name === "studio.page" && Number.isSafeInteger(context.page) && context.page >= 0)
    view.page = context.page;
  else if (name === "studio.clear") {
    s[key] = {};
    s.business = "";
  }
}
