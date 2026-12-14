import { col, row, box, txt, ico, title, btn, tap, field, select, tag, check, meter, empty } from "./dsl.mjs";
import {
  locationName as runtime,
  serverBots,
  serverBot,
  weDelivery,
  stageFor,
  peers,
  recipeChain,
  currentTrial,
  fieldsInOrder,
  filteredBots,
  configOf,
  locations,
  promptFor,
  skills,
  statusText,
  stepsFor,
  summary,
  labels,
  offlineReason,
} from "../logic/bots.mjs";
export { initBots, beginBot, botsAction, botCards, botRuns } from "../logic/bots.mjs";

export const botIcons = [
  "file-chart-column",
  "smartphone",
  "radio",
  "git-branch",
  "list-checks",
  "server",
  "monitor",
  "plus",
  "power",
  "check",
  "play",
  "pause",
  "copy",
  "message-square",
  "settings-2",
  "history",
  "send",
  "circle-plus",
  "arrow-right",
  "workflow",
  "rotate-ccw",
  "chevron-down",
  "chevron-right",
  "circle-alert",
  "cloud",
  "shield-check",
  "inbox",
  "x",
  "bell",
  "search",
  "bot",
];

function botMark(c) {
  return box("bp-mark bp-" + (c.skill || "new"), ico(skills[c.skill]?.icon || "bot", 20));
}
function scopeMark(c) {
  return ico(c.where === "local" ? "monitor" : "server", 14);
}
const selectClass = (cls, active) => cls + (active ? " bp-on" : "");
const indicator = (label, color = "green") => row("bp-state " + color, box("bp-dot"), txt(label));
const navOpt = (label, key, selected, action, icon = "", ctx = {}) =>
  btn(label, action, { ...ctx, key }, selectClass("bp-option", selected === key), icon, {
    pressed: selected === key,
  });
const shortStatus = (s, b) => {
  if (!b.live) return indicator("草稿", "sub");
  if (!b.enabled) return indicator("已停用", "muted");
  if (s.offline && b.live.where === "local") return indicator("离线", "amber");
  return indicator("已启用");
};
function top(s) {
  return row(
    "bp-top between wrap",
    row(
      "bp-heading wrap gap16",
      title("Bot 平台", 1),
      row(
        "bp-presence wrap gap12",
        s.offline ? indicator("本机离线", "amber") : indicator("本机在线"),
        indicator("服务器在线"),
        btn(s.offline ? "恢复本机" : "模拟关机", "bot.power", {}, "btn quiet bp-link", "power"),
      ),
    ),
    btn("新建 Bot", "bot.new", {}, "btn primary", "plus"),
  );
}
function sidebar(s) {
  return col(
    "bp-side gap8",
    row(
      "bp-filter wrap gap4",
      ["all", "local", "server"].map((key, i) => {
        const count = s.list.filter((b) => key === "all" || configOf(b).where === key).length;
        return navOpt(["全部", "本机", "服务器"][i] + " " + count, key, s.scope, "bot.scope");
      }),
    ),
    box(
      "bp-items",
      filteredBots(s).map((b) => {
        const c = configOf(b);
        const preview = c.where ? [runtime(c), c.when || "待选触发规则"].join(" · ") : "继续补齐技能";
        return tap(
          selectClass("bp-item", b.id === s.active),
          "bot.select",
          { id: b.id },
          botMark(c),
          col(
            "gap4 grow",
            txt(c.name || "新建 Bot", "bp-row-title ellipsis"),
            row("gap4 sub small", c.where && scopeMark(c), txt(preview, "ellipsis")),
          ),
          b.draft && b.live ? indicator("修订中", "blue") : shortStatus(s, b),
        );
      }),
    ),
  );
}
function chatRow(m, isMe = m.who === "我") {
  return row("bp-speech" + (isMe ? " bp-me" : ""), txt(m.text, "bp-bubble"));
}
function textEntry(fieldName, value, placeholder, ctx, options = {}) {
  return row(
    "bp-entry gap8",
    field(fieldName, value, placeholder, { label: placeholder, cls: "bp-input grow", maxLength: 240 }),
    btn(options.label || "发送", options.action || "bot.send", ctx, "btn primary", "send", {
      disabled: !!options.disabled,
    }),
  );
}
function guide(b, reqs, member) {
  const d = b.draft,
    q = promptFor(b, reqs, member),
    ctx = { id: b.id, rev: d.rev };
  const hasHistory = d.history.length > 2;
  const history = d.showAll ? d.history : d.history.slice(-1);
  return col(
    "gap12",
    hasHistory &&
      btn(
        d.showAll ? "收起前面的对话" : "查看前面的对话",
        "bot.more",
        ctx,
        "btn quiet sm bp-link bp-start",
        d.showAll ? "chevron-down" : "history",
      ),
    col(
      "bp-turns gap8",
      history.map((m) => chatRow(m)),
      chatRow({ text: q.question }),
    ),
    q.stage === "req" &&
      field("bot.search", d.search, "搜索需求编号、服务或标题", {
        inputType: "search",
        maxLength: 60,
        label: "搜索需求工作区",
      }),
    q.choices.length
      ? row(
          "bp-suggestions wrap gap8",
          q.choices.map((text) => btn(text, "bot.answer", { ...ctx, text }, "btn bp-option-text")),
        )
      : q.stage === "req" && txt("没有匹配的工作区，换个关键词试试。", "muted small"),
    d.note && txt(d.note, "amber small"),
    textEntry(
      "bot.input",
      d.input,
      q.stage === "goal"
        ? "描述想交给 Bot 的任务"
        : q.stage === "req"
          ? "输入需求编号，如 PG-248"
          : "输入回答，或选择上面的建议",
      ctx,
    ),
    d.edit && btn("返回草稿", "bot.back", ctx, "btn quiet sm bp-link bp-start", "rotate-ccw"),
  );
}
function draftSummary(c, b) {
  const d = b.draft,
    ctx = { id: b.id, rev: d.rev };
  return col(
    "bp-choices gap8",
    row(
      "between",
      txt("已确认的内容", "sub small"),
      c.name && btn("改名", "bot.edit", { ...ctx, key: "name" }, "btn quiet sm bp-link"),
    ),
    row(
      "wrap gap6",
      fieldsInOrder
        .filter((k) => c[k])
        .map((key) =>
          btn(
            labels[key] + " · " + summary(c, key),
            "bot.edit",
            { ...ctx, key },
            "btn sm bp-compact",
            "chevron-right",
            { title: "调整" + labels[key] },
          ),
        ),
      c.retryLimit &&
        btn(
          "失败重试 · 最多 " + c.retryLimit + " 次",
          "bot.edit",
          { ...ctx, key: "retryLimit" },
          "btn sm bp-compact",
          "chevron-right",
        ),
      (c.extra || []).map((key) =>
        btn(skills[key].skill, "bot.unskill", { ...ctx, key }, "btn sm bp-compact", "x", {
          title: "移除" + skills[key].skill,
        }),
      ),
      c.skill &&
        (c.extra?.length || 0) + 1 < Object.keys(skills).length &&
        btn("补充技能", "bot.edit", { ...ctx, key: "extra" }, "btn sm bp-link", "plus"),
    ),
  );
}
function showTrial(s, b, reqs, member) {
  const d = b.draft,
    c = d.config,
    r = currentTrial(b),
    ctx = { id: b.id, rev: d.rev };
  const active = r && ["waiting", "queued", "device"].includes(r.status);
  const passed = r?.status === "passed";
  const missing = r?.status === "missing" || r?.status === "returned";
  const preview = recipeChain(c)
    .map((rec) => rec.source + " · " + rec.skill)
    .join(" + ");
  return col(
    "gap12",
    d.note && txt(d.note, "sub small"),
    !r &&
      col(
        "bp-test-preview",
        row("wrap between", txt("试跑预览", "strong"), tag("模拟数据", "blue")),
        txt(c.req + " · " + preview + " → WeLink 员工助手 → " + c.to),
        txt("试跑只验证技能和回复链路，确认后才能上线。", "small sub"),
      ),
    !r && check("演练数据源未就绪", !!d.demoFailure, "bot.fail", ctx, "check bp-fail"),
    r && runDetail(s, b, r, member),
    missing &&
      row(
        "wrap gap8",
        btn("补齐技能", "bot.edit", { ...ctx, key: "skill" }, "btn primary", "settings-2"),
        txt("调整后请重新试跑。", "small muted"),
      ),
    passed &&
      row(
        "between wrap",
        txt("已通过试跑，发布后按新规则执行。", "green"),
        btn("上线 v" + r.version, "bot.publish", { ...ctx, run: r.id }, "btn primary", "check"),
      ),
    !active &&
      !passed &&
      !missing &&
      row(
        "wrap gap8",
        btn(r ? "重新试运行" : "试运行", "bot.try", ctx, "btn primary", "play"),
        txt(offlineReason(s, c) || "只在当前页面演练，不发送真实消息。", "small sub"),
      ),
    !r && textEntry("bot.input", d.input, "还想改什么？例如改到工作日 18:00", ctx),
  );
}
function builder(s, b, reqs, member) {
  const d = b.draft,
    c = d.config;
  const running = !!b.live && b.enabled;
  const n = stepsFor(d),
    ready = stageFor(d) === "ready";
  const req = reqs.find((r) => r.id === c.req);
  return col(
    "bp-builder gap16",
    row(
      "between wrap",
      row(
        "gap12 grow",
        botMark(c),
        col(
          "gap4 grow",
          title(c.name || "新建 Bot", 2),
          txt(
            b.id +
              " · v" +
              ((b.live?.version || 0) + 1) +
              " 草稿" +
              (running ? "，现网 v" + b.live.version + " 继续运行" : ""),
            "small sub",
          ),
        ),
      ),
      row(
        "wrap gap6",
        b.live && btn("查看已发布版", "bot.tab", { id: b.id, key: "chat" }, "btn sm"),
        btn("放弃草稿", "bot.cancel", { id: b.id }, "btn sm quiet", "x"),
      ),
    ),
    col(
      "gap6",
      row(
        "between",
        txt(ready ? "验证能力与 WeLink 回复" : "通过对话补齐能力", "strong"),
        txt(n + " / " + fieldsInOrder.length, "small sub"),
      ),
      meter((100 * n) / fieldsInOrder.length, "bp-progress"),
    ),
    ready && req && txt(req.id + " · " + req.title + "　" + locations[c.where] + " · " + c.when, "sub small"),
    ready ? showTrial(s, b, reqs, member) : guide(b, reqs, member),
    n > 0 && draftSummary(c, b),
  );
}
function trace(r, b) {
  return col(
    "bp-trace gap8",
    row(
      "wrap between",
      btn(
        r.showTrace ? "收起运行轨迹" : "查看运行轨迹",
        "bot.trace",
        { id: b.id, run: r.id },
        "btn sm quiet bp-link",
        r.showTrace ? "chevron-down" : "history",
        { expanded: r.showTrace },
      ),
      txt(r.id + " · v" + r.version, "small muted mono"),
    ),
    r.peerId &&
      btn(
        "查看「" + r.peerName + "」的独立回执",
        "bot.card",
        { id: r.peerId },
        "btn sm quiet bp-start bp-link",
        "workflow",
      ),
    r.showTrace &&
      col(
        "bp-log gap8",
        r.trace.map((item) => row("start gap12", txt(item.at, "small muted mono"), txt(item.what, "small sub"))),
      ),
  );
}
function runDetail(s, b, r, member) {
  const c = r.snapshot,
    ctx = { id: b.id, run: r.id, actor: c.to };
  const wait = r.status === "waiting";
  const self = c.to === member;
  const canAnswer = self || (r.replyAs === c.to && r.previewBy === member);
  if (!r.card)
    return col(
      "gap8",
      row(
        "bp-warning start",
        ico("circle-alert"),
        col("gap4", txt(statusText[r.status], "strong"), txt(r.trace.at(-1).what, "small")),
      ),
      trace(r, b),
    );
  return col(
    "bp-run-detail gap4",
    col(
      "bp-welink gap12",
      row(
        "wrap between",
        row(
          "gap8",
          box("bp-weicon", ico("message-square", 16)),
          txt("WeLink 员工助手", "strong"),
          tag("模拟", "plain"),
        ),
        txt("接收人 · " + c.to, "sub small"),
      ),
      col(
        "bp-card-copy gap4",
        txt(c.name + " · " + c.req, "strong"),
        recipeChain(c).map((recipe) => txt(recipe.result)),
        txt(runtime(c) + " · " + c.when + " · " + c.goal, "sub small"),
      ),
      r.exchanges
        .slice(-2)
        .map((m) =>
          col("bp-response gap4", txt(m.who + "　" + m.text, "small strong"), txt(m.response, "small sub")),
        ),
      r.receipt &&
        row(
          "wrap gap6 green small",
          ico("shield-check", 15),
          txt("模拟身份核对 · " + r.respondedBy + " · " + r.receipt),
        ),
      wait &&
        canAnswer &&
        col(
          "gap8",
          !self && txt("正在模拟" + c.to + "的回复", "sub small"),
          row(
            "wrap gap6",
            btn("确认收到", "bot.reply", { ...ctx, answer: "confirm" }, "btn primary sm", "check"),
            btn("请补充明细", "bot.reply", { ...ctx, answer: "detail" }, "btn sm"),
            btn("退回调整", "bot.reply", { ...ctx, answer: "return" }, "btn quiet sm"),
          ),
          textEntry(
            "bot.reply",
            b.reply,
            "向 Bot 追问本次结果",
            { ...ctx, answer: "text" },
            { action: "bot.reply", label: "回复" },
          ),
        ),
      wait &&
        !canAnswer &&
        row(
          "wrap between",
          txt("等待" + c.to + "在卡片上回复。", "sub small"),
          btn("模拟" + c.to + "回复", "bot.as", ctx, "btn primary sm", "message-square"),
        ),
      !wait &&
        row(
          "gap6",
          tag(statusText[r.status], r.status === "passed" ? "green" : "amber"),
          r.status === "queued" && txt("恢复在线后由本机接收。", "small sub"),
        ),
    ),
    trace(r, b),
  );
}
function liveChat(s, b, req, member) {
  const c = b.live;
  const disabled = s.offline && c.where === "local";
  return col(
    "gap12",
    col(
      "bp-turns gap8",
      !b.history.length &&
        chatRow({
          text:
            "我负责" +
            recipeChain(c)
              .map((rec) => rec.skill)
              .join("、") +
            "。可以询问本次结果或运行时间。",
        }),
      b.history.slice(-4).map((m) => chatRow(m)),
    ),
    row(
      "wrap gap8",
      [req.id + " 如何验收？", "几点运行？", "最近一次结果"].map((text) =>
        btn(text, "bot.ask", { id: b.id, text }, "btn bp-option-text", "", { disabled }),
      ),
    ),
    textEntry(
      "bot.chat",
      b.chat,
      disabled ? "本机离线，恢复后可提问" : "询问结果，或说「再加一项埋点巡检」",
      { id: b.id },
      { disabled },
    ),
    b.draft && btn("继续补齐草稿", "bot.tab", { id: b.id, key: "build" }, "btn bp-start", "arrow-right"),
  );
}
function runList(s, b, member) {
  if (!b.runs.length)
    return empty(
      "还没有运行记录",
      "试运行会生成第一条记录和一张 WeLink 演练卡片。",
      btn("试运行", "bot.run", { id: b.id, kind: "test" }, "btn", "play"),
    );
  const r = b.runs.find((r) => r.id === b.selectedRun) || b.runs[0];
  return col(
    "gap12",
    row(
      "wrap between",
      txt((r.kind === "live" ? "上线触发" : "试运行") + " · " + r.created, "sub small"),
      tag(statusText[r.status], r.status === "passed" ? "green" : "blue"),
    ),
    runDetail(s, b, r, member),
    b.runs.length > 1 &&
      col(
        "bp-run-list gap4",
        txt("全部记录", "small muted"),
        b.runs.map((item) =>
          tap(
            selectClass("bp-run-entry", r.id === item.id),
            "bot.card",
            { id: item.id },
            txt(item.id + " · " + item.created, "mono small"),
            txt(statusText[item.status], "small"),
            ico("chevron-right", 14),
          ),
        ),
      ),
  );
}
function pairPanel(s, b) {
  const choices = peers(s, b);
  return col(
    "bp-test-preview gap8",
    txt("跨 Bot 演练 · " + b.live.req, "strong"),
    choices.length
      ? txt("选择同一工作区的另一位助手。两边分别试跑并保留各自的回执。", "sub")
      : txt("当前工作区没有第二个已启用的 Bot。复制部署并完成试跑后可以联动。", "sub"),
    row(
      "gap8 wrap",
      choices.map((peer) =>
        btn(
          peer.live.name + " · " + runtime(peer.live),
          "bot.pairTry",
          { id: b.id, peer: peer.id },
          "btn sm",
          "play",
        ),
      ),
    ),
  );
}
function liveInfo(s, b, reqs, member) {
  const c = b.live,
    ctx = { id: b.id };
  const req = reqs.find((req) => req.id === c.req && req.workspaceId === c.workspaceId);
  const cloud = c.where === "server";
  const localOff = s.offline && !cloud;
  const source = skills[c.skill];
  const summaryText =
    offlineReason(s, c) ||
    (cloud ? "电脑关机时仍可运行，员工助手可继续接收回复。" : "关机时跳过当期触发，开机后恢复接收。");
  return col(
    "bp-detail gap16",
    row(
      "wrap between",
      row(
        "gap12 grow",
        botMark(c),
        col("grow gap4", title(c.name, 2), txt(b.id + "　v" + c.version + " · " + source.source, "sub small")),
      ),
      row(
        "gap12",
        shortStatus(s, b),
        btn(b.draft ? "继续修订" : "配置", "bot.configure", ctx, "btn", "settings-2"),
      ),
    ),
    txt(c.goal, "bp-goal"),
    box(
      "bp-facts",
      [
        ["运行位置", locations[c.where]],
        ["触发规则", c.when],
        ["结果发送至", "WeLink · " + c.to],
      ].map(([what, val]) => col("gap6", txt(what, "sub small"), txt(val, "bp-fact"))),
    ),
    row("bp-runtime", scopeMark(c), txt(summaryText)),
    !req && txt("当前绑定工作区不可用，请通过配置重新选择。", "amber"),
    row(
      "wrap gap8 bp-commands",
      btn("试运行", "bot.run", { ...ctx, kind: "test" }, "btn primary", "play", { disabled: !req || localOff }),
      btn(b.enabled ? "停用 Bot" : "启用 Bot", "bot.toggle", ctx, "btn", b.enabled ? "pause" : "play", {
        disabled: !b.enabled && !req,
      }),
      btn("复制部署", "bot.copy", ctx, "btn quiet bp-link", "copy"),
      req &&
        btn(
          "创建 Issue",
          "issue.new",
          { id: req.id, title: "核查" + c.name + "的运行结果", bot: c.name },
          "btn",
          "circle-plus",
        ),
      b.enabled &&
        btn("模拟触发", "bot.run", { ...ctx, kind: "live" }, "btn quiet bp-link", "bell", { disabled: !req }),
    ),
    b.enabled && req && b.pair && pairPanel(s, b),
    row(
      "between wrap gap8",
      row(
        "gap6",
        navOpt("运行记录", "runs", b.tab, "bot.tab", "history", ctx),
        navOpt("对话", "chat", b.tab, "bot.tab", "message-square", ctx),
      ),
      req &&
        btn(
          "专家树",
          "tab.open",
          { id: req.id, kind: "tree", key: cloud ? "server" : "main" },
          "btn sm quiet bp-link",
          "workflow",
          { title: req.title },
        ),
    ),
    b.tab === "runs" ? runList(s, b, member) : req && liveChat(s, b, req, member),
    req &&
      row(
        "wrap between bp-foot",
        btn(req.id + " 工作区 · " + req.version, "workspace.open", { id: req.id }, "btn sm quiet bp-link", "", {
          title: req.title,
        }),
        row(
          "wrap gap6",
          b.enabled &&
            btn("跨 Bot 演练", "bot.pair", ctx, "btn sm quiet bp-link", "workflow", { expanded: !!b.pair }),
          btn(
            "会话",
            "tab.open",
            { id: req.id, kind: "session", key: cloud ? "server" : "main" },
            "btn sm quiet bp-link",
            "message-square",
          ),
          btn("运行中心", "nav", { page: "ops" }, "btn sm quiet bp-link", "arrow-right"),
        ),
      ),
  );
}
/** Surface for the local and server Bot catalog, authoring dialogue and simulated WeLink cards. */
export function botsView(s, reqs, member = "宋宁") {
  const b = filteredBots(s).find((b) => b.id === s.active);
  let content;
  if (!b)
    content = empty("还没有 Bot", "从一句话描述目标开始。", btn("新建 Bot", "bot.new", {}, "btn primary", "plus"));
  else if (b.draft && b.tab === "build") content = builder(s, b, reqs, member);
  else if (b.live) content = liveInfo(s, b, reqs, member);
  else
    content = col(
      "gap16",
      row(
        "wrap between",
        title("草稿试运行记录", 2),
        btn("返回草稿", "bot.tab", { id: b.id, key: "build" }, "btn", "rotate-ccw"),
      ),
      runList(s, b, member),
    );
  return col("bp-root gap0", top(s), box("bp-columns", sidebar(s), box("bp-main", content)));
}

/** Reuse the same compact dialogue and receipt components on the employee assistant. */
function weControl(node) {
  const event = node.action?.event;
  if (node.field) {
    node.field = node.field.replace(/^bot\./, "bot.we.");
    event.context.field = node.field;
  } else if (event?.name.startsWith("bot.")) {
    event.name = event.name.replace(/^bot\./, "bot.we.");
  }
  node.children?.forEach(weControl);
  return node;
}

function weLive(s, b, member) {
  const r = weDelivery(b),
    c = b.live,
    ctx = { id: b.id };
  const canReply = r?.status === "waiting" && (member === c.to || (r.replyAs === c.to && r.previewBy === member));
  const report = c.skill === "report" || c.extra?.includes("report");
  const example = report ? (c.retryLimit ? "调整失败重试次数" : "以后日报加上失败重试") : "以后改到工作日 17:30";
  return col(
    "gap12",
    row(
      "between wrap gap8",
      txt("v" + c.version + " · " + c.req + " · " + c.when + " → " + c.to, "small sub"),
      btn("模拟触发", "bot.run", ctx, "btn primary sm", "play"),
    ),
    b.wePublished === c.version &&
      txt(
        "服务器已模拟上线 v" + c.version + (c.retryLimit ? "，失败最多重试 " + c.retryLimit + " 次" : "") + "。",
        "green small",
      ),
    r ? runDetail(s, b, r, member) : txt("试着触发一次投递，再告诉它以后要怎么做。", "sub"),
    b.history.slice(-2).map((m) => chatRow(m)),
    row(
      "wrap gap8",
      !b.draft && btn(example, "bot.feedback", { ...ctx, text: example }, "btn bp-option-text", "message-square"),
      btn(b.draft ? "继续修订" : "用对话调整", "bot.configure", ctx, "btn sm quiet bp-link", "settings-2"),
    ),
    !canReply &&
      textEntry("bot.chat", b.chat, "询问本次结果，或提出改进建议", ctx, {
        label: "回复",
        action: "bot.feedback",
      }),
  );
}
function weDraft(s, b, reqs, member) {
  const d = b.draft,
    ready = stageFor(d) === "ready",
    ctx = { id: b.id, rev: d.rev };
  const blocked = d.config.where === "local";
  return col(
    "gap12",
    row(
      "wrap between",
      txt("修订 v" + (b.live.version + 1) + " · 服务器", "strong"),
      btn("查看线上版", "bot.chat", ctx, "btn quiet sm bp-link", "rotate-ccw"),
    ),
    blocked
      ? txt("本机草稿请在 Bot 平台继续。", "sub")
      : ready
        ? showTrial(s, b, reqs, member)
        : guide(b, reqs, member),
    row(
      "wrap gap6",
      !blocked &&
        d.config.skill &&
        (d.config.extra?.length || 0) + 1 < Object.keys(skills).length &&
        btn("补充技能", "bot.edit", { ...ctx, key: "extra" }, "btn sm", "plus"),
      !blocked && btn("接收人 · " + d.config.to, "bot.edit", { ...ctx, key: "to" }, "btn sm"),
      !blocked && btn("调整触发条件", "bot.edit", { ...ctx, key: "when" }, "btn sm"),
      btn("放弃修订", "bot.cancel", ctx, "btn sm quiet", "x"),
    ),
  );
}
/** Available with the PC offline. All sends and identity callbacks are synthetic. */
export function botWeLinkView(s, reqs, member = "宋宁", botId) {
  const b = serverBot(s, botId);
  return col(
    "bp-root bp-remote gap12",
    row(
      "between wrap gap8",
      row(
        "gap8",
        ico("server", 17, "blue"),
        title("服务器 Bot", 3),
        indicator(s.offline ? "本机离线" : "本机在线", s.offline ? "amber" : "green"),
      ),
      btn(s.offline ? "恢复本机" : "模拟关机", "bot.we.power", {}, "btn sm quiet bp-link", "power"),
    ),
    !b
      ? txt("暂无已启用的服务器 Bot。可在 Bot 平台完成试跑后上线。", "sub")
      : col(
          "gap12",
          select(
            "bot.we.choice",
            b.id,
            serverBots(s).map((bot) => [bot.id, bot.live.name + " · " + bot.live.req]),
            "选择服务器 Bot",
          ),
          weControl(b.draft && b.tab === "build" ? weDraft(s, b, reqs, member) : weLive(s, b, member)),
        ),
  );
}
