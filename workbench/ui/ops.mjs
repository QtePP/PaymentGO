import { inspectionView } from "./inspection.mjs";
import { node, box, row, col, title, txt, ico, meter, tag, btn, tap, empty, head } from "./dsl.mjs";

// Only synthetic receipts are stored here. A Bot run never supplies QA sign-off.
const TASKS = [
  {
    id: "l1",
    scope: "local",
    reqId: "PG-248",
    bot: "原型助手",
    title: "通勤卡片 · 弱网状态预览",
    seconds: 72,
    done: 2,
    steps: ["读取通勤卡片原型", "生成 4 分钟缓存态", "补齐到期提示", "保存三份预览"],
  },
  {
    id: "l2",
    scope: "local",
    reqId: "PG-239",
    bot: "视觉 Bot",
    title: "退款重试 · 截图采集",
    seconds: 52,
    done: 1,
    steps: ["定位退款重试用例", "收取截图回执", "整理截图与设备日志"],
    failure: "截图回执超时，待重新采集",
  },
  {
    id: "l3",
    scope: "local",
    reqId: "PG-205",
    bot: "分诊 Bot",
    title: "WiseDevOps · 新需求分诊",
    seconds: 24,
    done: 2,
    steps: ["识别跨端主题需求", "归入澄清阶段"],
  },
  {
    id: "l4",
    scope: "local",
    reqId: "PG-229",
    bot: "文档 Bot",
    title: "测试设计 · 53 列模板",
    seconds: 130,
    done: 3,
    steps: ["核对表头", "检查必填项", "生成字段清单"],
  },
  {
    id: "l5",
    scope: "local",
    reqId: "PG-243",
    bot: "原型助手",
    title: "登录保护 · 分级提醒对比",
    seconds: 101,
    done: 2,
    steps: ["读取风险分级规则", "生成三版原型"],
  },
  {
    id: "s1",
    scope: "server",
    reqId: "PG-221",
    bot: "CI Bot",
    title: "发票抬头 · 云侧回归",
    seconds: 200,
    done: 2,
    steps: ["载入 160 条用例", "回收 128 / 160 条结果", "回收剩余 32 条结果", "生成回归报告"],
  },
  {
    id: "s2",
    scope: "server",
    reqId: "PG-245",
    bot: "回执 Bot",
    title: "余额通知去重 · 云侧幂等回执",
    seconds: 48,
    done: 1,
    steps: ["定位云侧构建", "核对幂等回执", "归档重复通知样例"],
  },
  {
    id: "s3",
    scope: "server",
    reqId: "PG-232",
    bot: "设备 Bot",
    title: "鸿蒙真机 · 打点序列比对",
    seconds: 372,
    done: 1,
    steps: ["绑定两台实验室真机", "比较上报顺序", "汇总偏差"],
  },
  {
    id: "s4",
    scope: "server",
    reqId: "PG-234",
    bot: "接口 Bot",
    title: "云龙 APITest · 用例回读",
    seconds: 31,
    done: 2,
    steps: ["锁定 9 个目标用例", "已回读 9 份步骤与断言"],
  },
  {
    id: "s5",
    scope: "server",
    reqId: "PG-241",
    bot: "检查 Bot",
    title: "负一屏 · 卡片跳转检查",
    seconds: 19,
    done: 2,
    steps: ["关联 4 个提交", "生成跳转检查清单"],
  },
  {
    id: "s6",
    scope: "server",
    reqId: "PG-227",
    bot: "CI Bot",
    title: "风控限额 · 规则回归",
    seconds: 0,
    done: 0,
    steps: ["获取待评审规则", "准备回归环境", "生成待跑用例"],
  },
];

const STATUS = {
  running: ["运行中", "blue"],
  failed: ["失败", "red"],
  paused: ["已暂停", "amber"],
  queued: ["排队中", "plain"],
  done: ["已完成", "green"],
};
const CONTROLS = {
  running: ["暂停", "pause", "pause"],
  paused: ["继续", "resume", "play"],
  failed: ["重试", "retry", "rotate-ccw"],
  queued: ["模拟接单", "claim", "play"],
};
const RANGES = [
  ["24h", "近 24 小时"],
  ["7d", "近 7 天"],
  ["30d", "近 30 天"],
];
// Period samples contain requests, failed requests, P95 in ms and thousands of tokens.
const MODELS = [
  {
    id: "deepseek-v3.2",
    trend: [
      [8, 9, 7, 9, 8, 10, 9, 9, 10, 8, 9, 10],
      [7, 8, 6, 8, 9, 7, 8],
      [5, 7, 6, 6, 7, 8],
    ],
    name: "DeepSeek V3.2",
    use: "主力模型",
    stats: [
      [6210, 25, 1100, 4200],
      [41290, 208, 1250, 28740],
      [175380, 934, 1350, 126400],
    ],
  },
  {
    id: "deepseek-r1",
    trend: [
      [5, 6, 6, 7, 6, 5, 7, 8, 7, 6, 7, 7],
      [6, 9, 8, 7, 8, 9, 8],
      [4, 5, 6, 4, 6, 7],
    ],
    name: "DeepSeek R1",
    use: "复杂推理",
    stats: [
      [3120, 28, 2600, 2100],
      [21430, 166, 2380, 16720],
      [87164, 726, 2710, 70600],
    ],
  },
  {
    id: "qwen3-coder",
    trend: [
      [4, 4, 5, 4, 5, 6, 5, 4, 5, 5, 4, 5],
      [4, 3, 5, 5, 4, 4, 5],
      [3, 4, 5, 6, 5, 7],
    ],
    name: "Qwen3 Coder",
    use: "代码生成",
    stats: [
      [1840, 13, 900, 1300],
      [11324, 97, 890, 8200],
      [45180, 403, 1020, 32540],
    ],
  },
  {
    id: "glm-4.6",
    trend: [
      [2, 3, 2, 3, 3, 2, 3, 4, 3, 3, 2, 3],
      [2, 3, 2, 2, 2, 3, 2],
      [2, 2, 3, 4, 4, 3],
    ],
    name: "GLM-4.6",
    use: "通用备选",
    stats: [
      [980, 13, 1300, 610],
      [6901, 60, 1510, 4370],
      [30630, 322, 1470, 20690],
    ],
  },
  {
    id: "kimi-k2",
    trend: [
      [1, 2, 1, 1, 2, 2, 1, 2, 2, 1, 0, 0],
      [2, 2, 3, 3, 2, 2, 1],
      [3, 4, 2, 4, 3, 2],
    ],
    name: "Kimi K2",
    use: "长上下文",
    offline: true,
    stats: [
      [480, 5, 2100, 840],
      [4050, 52, 1930, 6780],
      [18106, 148, 2160, 28900],
    ],
  },
  {
    id: "local-qwen",
    trend: [
      [1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2],
      [1, 1, 2, 1, 1, 2, 1],
      [1, 2, 3, 2, 2, 2],
    ],
    name: "Qwen2.5 14B",
    use: "本机 Bot",
    stats: [
      [210, 0, 400, 90],
      [1380, 3, 490, 680],
      [5120, 12, 530, 2860],
    ],
  },
];

const runtime = (scope) => (scope === "local" ? "本机" : "服务器");
const elapsed = (seconds) =>
  [Math.floor(seconds / 60), seconds % 60].map((v) => String(v).padStart(2, "0")).join(":");
const volume = (k) => (k >= 1000 ? Number((k / 1000).toFixed(2)) + "M" : k + "K");
const success = (calls, failures) => Number(((1 - failures / calls) * 100).toFixed(2)) + "%";
const format = (n) => n.toLocaleString("en-US");

function newRun(t) {
  const status = t.failure ? "failed" : !t.done ? "queued" : t.done === t.steps.length ? "done" : "running";
  const history = t.done ? [runtime(t.scope) + "已接单", ...t.steps.slice(0, t.done)] : ["已加入服务器队列"];
  if (t.failure) history.push(t.failure);
  return {
    id: t.id,
    reqId: t.reqId,
    workspaceId: "ws-" + t.reqId.toLowerCase(),
    model: status === "queued" ? "" : MODELS[0].name,
    done: t.done,
    seconds: t.seconds,
    status,
    attempt: 1,
    revision: 0,
    history,
  };
}

/** Mutable per-member state. Task definitions and model samples stay immutable. */
export function initOps() {
  return {
    tab: "bots",
    scope: "local",
    range: "24h",
    expanded: null,
    defaultModel: MODELS[0].name,
    runs: TASKS.map(newRun),
  };
}

function updateRun(r, t, command, model) {
  if (command === "pause" && r.status === "running") {
    r.status = "paused";
    return "暂停，保留当前进度";
  }
  if (command === "resume" && r.status === "paused") {
    r.status = "running";
    return "继续本次任务";
  }
  if (command === "retry" && r.status === "failed") {
    r.status = "running";
    r.attempt++;
    return "第 " + r.attempt + " 次尝试，从失败步骤继续";
  }
  if (command === "claim" && r.status === "queued") {
    r.status = "running";
    r.model = model;
    return "服务器已接单";
  }
  if (command === "next" && r.status === "running" && r.done < t.steps.length) {
    const step = t.steps[r.done++];
    r.seconds += 12;
    if (r.done === t.steps.length) r.status = "done";
    return step + " · 已收到回执";
  }
}

/** A stale or repeated transition cannot affect a later attempt or another scope. */
export function opsAction(ops, name, context = {}) {
  const { id, scope, revision } = context;
  if (name === "ops.tab" && ["bots", "models", "local"].includes(id)) {
    ops.tab = id;
    return;
  }
  if (name === "ops.scope" && ["local", "server"].includes(id)) {
    ops.scope = id;
    ops.expanded = null;
    return;
  }
  if (name === "ops.range" && RANGES.some(([key]) => key === id)) {
    ops.range = id;
    return;
  }
  if (name === "ops.default" && ops.tab === "models") {
    const model = MODELS.find((m) => m.id === id);
    if (!model || model.offline) return "当前模型不可用";
    if (ops.defaultModel === model.name) return;
    ops.defaultModel = model.name;
    return "默认模型已切换为 " + model.name;
  }
  if (ops.tab !== "bots" || scope !== ops.scope) return;
  const task = TASKS.find((t) => t.id === id && t.scope === scope);
  const run = ops.runs.find((r) => r.id === id);
  if (!task || !run || context.reqId !== task.reqId || context.workspaceId !== run.workspaceId) return;
  if (name === "ops.details") {
    ops.expanded = ops.expanded === id ? null : id;
    return;
  }
  if (!name.startsWith("ops.") || String(run.revision) !== revision) return;
  const message = updateRun(run, task, name.slice(4), ops.defaultModel);
  if (!message) return;
  run.history.push(message);
  if (run.history.length > 100) run.history.shift();
  run.revision++;
  ops.expanded = id;
  return runtime(scope) + "演练 · " + message;
}

function choices(items, active, action, cls = "ops-seg") {
  return row(
    cls,
    items.map(([id, label, icon]) =>
      btn(label, action, { id }, "ops-option" + (active === id ? " is-current" : ""), icon, {
        pressed: active === id,
      }),
    ),
  );
}

function figure(label, value, help, cls = "") {
  return col("ops-figure gap4", txt(label, "small sub"), txt(value, "ops-value " + cls), txt(help, "small muted"));
}

function runDetail(t, r, req, ctx) {
  const key = t.scope === "local" ? "main" : "server";
  const progress = Math.round((100 * r.done) / t.steps.length);
  return box(
    "ops-expanded",
    col(
      "gap8",
      row(
        "between wrap",
        txt("动作轨迹 · 第 " + r.attempt + " 次尝试", "strong"),
        txt(r.done + " / " + t.steps.length + " 步", "mono small sub"),
      ),
      meter(progress, "ops-progress"),
      col(
        "ops-history",
        r.history.map((entry, i) =>
          row(
            "gap8 start",
            txt(String(i + 1).padStart(2, "0"), "mono muted small"),
            txt(entry, i === r.history.length - 1 ? "strong" : "sub"),
          ),
        ),
      ),
      r.status === "running" &&
        row(
          "wrap between",
          txt("下一步 · " + t.steps[r.done], "sub"),
          btn("模拟下一步", "ops.next", ctx, "btn sm", "step-forward"),
        ),
    ),
    col(
      "ops-target gap8",
      txt("关联工作区", "small muted"),
      txt(req.id + " · " + req.title, "strong"),
      txt(req.workspaceId, "mono small sub"),
      r.model && txt("启动模型 · " + r.model, "small sub"),
      row(
        "wrap",
        btn("打开需求", "workspace.open", { id: req.id }, "btn sm", "arrow-up-right"),
        btn("查看会话", "tab.open", { id: req.id, key, kind: "session" }, "btn sm", "messages-square"),
        btn("运行详情", "tab.open", { id: req.id, key, kind: "trace" }, "btn sm quiet", "activity"),
      ),
    ),
  );
}

function taskLine(ops, t, r, req) {
  const open = ops.expanded === t.id;
  const command = CONTROLS[r.status];
  const [label, tone] = STATUS[r.status];
  const ctx = {
    scope: t.scope,
    id: t.id,
    reqId: t.reqId,
    workspaceId: r.workspaceId,
    revision: String(r.revision),
  };
  const detail =
    r.status === "failed"
      ? t.failure
      : r.status === "queued"
        ? "等待接单"
        : r.status === "done"
          ? t.steps.at(-1)
          : t.steps[r.done];
  return box(
    "ops-task" + (open ? " is-open" : ""),
    box(
      "ops-line",
      tap(
        "ops-run-title",
        "ops.details",
        ctx,
        ico(open ? "chevron-up" : "chevron-down", 15, "muted"),
        col("gap4 grow", txt(t.title, "strong"), txt(t.bot + " · " + detail, "small sub")),
      ),
      btn(req.id, "workspace.open", { id: req.id }, "ops-req", "", { title: req.title }),
      row("gap6 ops-status", tag(label, tone), txt(r.done + "/" + t.steps.length, "small muted")),
      txt(r.status === "queued" ? "—" : elapsed(r.seconds), "mono small sub ops-elapsed"),
      command
        ? btn(command[0], "ops." + command[1], ctx, "btn sm ops-control", command[2])
        : btn(open ? "收起" : "轨迹", "ops.details", ctx, "btn sm quiet ops-control"),
    ),
    open && runDetail(t, r, req, ctx),
  );
}

function platformLine(task, req) {
  const [label, tone] = STATUS[task.status];
  return box(
    "ops-task",
    box(
      "ops-line",
      tap(
        "ops-run-title",
        "bot.card",
        { id: task.id },
        ico("bot", 15, "muted"),
        col(
          "gap4 grow",
          txt(task.title, "strong"),
          txt([task.bot, task.meta].filter(Boolean).join(" · "), "small sub"),
        ),
      ),
      btn(req.id, "workspace.open", { id: req.id }, "ops-req", "", { title: req.title }),
      row("gap6 ops-status", tag(label, tone)),
      txt("试跑", "small sub ops-elapsed"),
      btn("查看记录", "bot.card", { id: task.id }, "btn sm ops-control"),
    ),
  );
}

function botsView(ops, reqs, botRuns) {
  const items = TASKS.filter((t) => t.scope === ops.scope)
    .map((t) => [t, ops.runs.find((r) => r.id === t.id), reqs.find((x) => x.id === t.reqId)])
    .filter(([, r, req]) => r && r.reqId === req?.id && r.workspaceId === req.workspaceId);
  const platform = botRuns
    .filter((t) => t.scope === ops.scope && Object.hasOwn(STATUS, t.status))
    .map((t) => [t, reqs.find((x) => x.id === t.req)])
    .filter(([t, req]) => req?.workspaceId && (!t.workspaceId || req.workspaceId === t.workspaceId));
  const count = items.length + platform.length;
  const total = (status) =>
    items.filter(([, r]) => r.status === status).length + platform.filter(([t]) => t.status === status).length;
  const failed = total("failed");
  const paused = total("paused");
  const server = ops.scope === "server";
  return col(
    "gap16",
    row(
      "wrap between",
      choices(
        [
          ["local", "本机 Bot", "monitor"],
          ["server", "服务器 Bot", "server"],
        ],
        ops.scope,
        "ops.scope",
      ),
      txt(server ? "关机后云端任务可继续，本机设备步骤需等待上线。" : "本机任务依赖当前电脑在线。", "small sub"),
    ),
    box(
      "ops-figures",
      figure("运行中", total("running"), server ? "服务器" : "本机"),
      figure("排队中", total("queued"), "等待接单"),
      figure("今日完成", total("done"), "已收到回执"),
      figure(
        "需要留意",
        failed + paused,
        failed + " 项失败 · " + paused + " 项暂停",
        failed ? "red" : paused ? "amber" : "",
      ),
    ),
    box(
      "ops-table",
      row(
        "ops-caption wrap between",
        title(runtime(ops.scope) + "运行", 3),
        txt(count + " 个任务 · 展开查看动作轨迹", "small muted"),
      ),
      platform.map(([t, req]) => platformLine(t, req)),
      items.map(([t, r, req]) => taskLine(ops, t, r, req)),
      !count && empty("暂无对应任务", "切换执行位置或工作区查看。"),
    ),
    row(
      "ops-hint small sub start",
      ico("info", 15),
      txt("演练中可逐步模拟回执。完成运行后，仍需在关联需求中确认验收。"),
    ),
  );
}

function metric(label, value, cls) {
  return row("ops-metric " + cls, txt(label, "ops-label small muted"), txt(value, "mono"));
}

function modelLine(ops, m, period) {
  const [calls, failures, p95, k] = m.stats[period];
  const current = ops.defaultModel === m.name;
  return box(
    "ops-model" + (current ? " is-default" : ""),
    row(
      "ops-name",
      box("ops-mark", ico("cpu", 17)),
      col("gap4 grow", txt(m.name, "strong"), txt(m.use, "small muted")),
      node("Sparkline", { points: m.trend[period], cls: "ops-trend" }),
    ),
    box("ops-state", tag(m.offline ? "维护中" : "可用", m.offline ? "amber" : "green")),
    metric("请求", format(calls), "ops-calls"),
    metric("成功率", success(calls, failures), "ops-success"),
    metric("P95", p95 / 1000 + "s", "ops-p95"),
    metric("Token", volume(k), "ops-usage"),
    box(
      "ops-set",
      current
        ? row("gap4 green small strong", ico("check", 15), txt("当前默认"))
        : btn("设为默认", "ops.default", { id: m.id }, "btn quiet sm", "", {
            disabled: !!m.offline,
            label: "将 " + m.name + " 设为默认",
          }),
    ),
  );
}

function modelsView(ops) {
  const period = RANGES.findIndex(([id]) => id === ops.range);
  const sum = (i) => MODELS.reduce((n, m) => n + m.stats[period][i], 0);
  const calls = sum(0),
    failures = sum(1),
    tokens = sum(3);
  const available = MODELS.filter((m) => !m.offline).length;
  return col(
    "gap16",
    row(
      "wrap between",
      choices(RANGES, ops.range, "ops.range"),
      row("gap6", txt("当前默认", "small sub"), txt(ops.defaultModel, "strong")),
    ),
    box(
      "ops-figures",
      figure("请求量", format(calls), RANGES[period][1]),
      figure("成功率", success(calls, failures), format(failures) + " 次失败"),
      figure("整体 P95", [1.8, 1.91, 2.06][period] + "s", "请求延迟"),
      figure("Token 用量", volume(tokens), format(tokens * 1000) + " tokens"),
    ),
    box(
      "ops-table",
      row(
        "ops-caption between wrap",
        title("Agent2 API", 3),
        txt(available + " / " + MODELS.length + " 个模型可用", "small sub"),
      ),
      box(
        "ops-model ops-model-head small sub",
        ["模型", "状态", "请求量", "成功率", "P95", "Token 用量", "操作"].map((x) => txt(x)),
      ),
      MODELS.map((m) => modelLine(ops, m, period)),
    ),
    row(
      "ops-hint small sub start",
      ico("info", 15),
      txt("切换默认模型仅影响后续演练。已启动的任务保留原来的模型。"),
    ),
  );
}

/** One declarative view for the run queue and the model summary. */
export function opsView(ops, reqs, botRuns = [], supervision) {
  return col(
    "ops-root gap20",
    head(
      "运行中心",
      ops.tab === "local"
        ? "逐轮核对本机自动推进的结果。"
        : ops.tab === "bots"
          ? "查看进度，处理异常任务。"
          : "查看可用模型、请求质量与用量。",
      btn("Bot 平台", "nav", { page: "bots" }, "btn", "bot"),
    ),
    choices(
      [
        ["bots", "Bot 运行", "activity"],
        ["models", "Agent2 API · 模型", "cpu"],
        ...(supervision ? [["local", "本机巡检", "brain-circuit"]] : []),
      ],
      ops.tab,
      "ops.tab",
      "ops-tabs",
    ),
    ops.tab === "local" && supervision
      ? inspectionView(...supervision)
      : ops.tab === "bots"
        ? botsView(ops, reqs, botRuns)
        : modelsView(ops),
  );
}
