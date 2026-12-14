import { cacheLimit, durationLabel } from "../logic/limits.mjs";
import { members, stages, uid } from "../logic/domain.mjs";
import { box, row, col, txt, title, ico, tag, tap, btn, field } from "./dsl.mjs";

export const decisionIcons = [
  "workflow",
  "circle-dot",
  "check",
  "clock-3",
  "messages-square",
  "rotate-ccw",
  "circle-check",
  "chevron-right",
  "inbox",
  "history",
  "user-round",
  "send",
  "circle-alert",
  "refresh-cw",
];
const names = Object.fromEntries(members.map((m) => [m.id, m.name]));
const labels = { pm: "产品", se: "SE", client: "端侧开发", cloud: "云侧开发", proof: "测试补证", qa: "测试" };
const subjects = {
  pm: "确认验收口径",
  se: "确定修复范围",
  client: "提交 ArkTS 构建",
  cloud: "提交 Java 服务回执",
  proof: "补充测试依据",
  qa: "复验与反馈",
};
const ttl = 15 * 60 * 1000;
const clock = (ts) =>
  new Date(ts).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
const assigned = (k) => names[k === "proof" ? "qa" : k];
const sameWorkspace = (r, d) => r.id === d.reqId && r.workspaceId === d.workspaceId;
const bound = (r, d) => sameWorkspace(r, d) && r.version === d.version;
const active = (d, c) => c.run === d.run && c.round === d.round && !c.answer && !c.replaced;
const late = (c) => c.expired || Date.now() >= c.deadline;
const pending = (d) => d.cards.filter((c) => active(d, c));
const actor = (d, c, member) =>
  member === c.to || (d.impersonation?.card === c.id && d.impersonation.member === member);
const heading = (r) =>
  r.id === "PG-242"
    ? "弱网领券的重复上报，需要阻断验收吗？"
    : r.id === "PG-248"
      ? "弱网缓存策略符合通勤卡片的验收口径吗？"
      : r.title;
const contextLine = (r) =>
  r.id === "PG-242"
    ? "支付 BU · " + r.business + " / PG-108 · ST-482"
    : r.business + " / " + r.id + " · " + r.version;

/** Per-revision rehearsal. Simulated delegation never grants access to another member's inbox. */
export function initDecision(req) {
  return {
    reqId: req.id,
    workspaceId: req.workspaceId,
    version: req.version,
    stage: "idle",
    run: 0,
    round: 0,
    cards: [],
    selected: "",
    impersonation: null,
    criterion: "",
    report: false,
    historyOpen: false,
    events: [],
  };
}
export function decisionCards(req, d, memberName) {
  if (!d || !bound(req, d)) return [];
  return pending(d)
    .filter((c) => c.to === memberName && !late(c))
    .map((c) => ({
      id: c.id,
      title: subjects[c.kind] + " · " + req.id,
      description: heading(req) + " · 第 " + d.round + " 轮",
      status: c.received ? "待答复" : "待接收",
    }));
}
function log(d, who, message) {
  d.events.push({ time: Date.now(), who, message, run: d.run, round: d.round });
}
function issue(req, d, kind) {
  const card = {
    id: uid(),
    run: d.run,
    round: d.round,
    kind,
    to: assigned(kind),
    deadline: Date.now() + ttl,
    received: false,
    choice: "",
    note: "",
    answer: "",
  };
  card.summary = snapshot(req, d, card);
  d.cards.push(card);
  log(d, "员工助手", subjects[kind] + " · 模拟送达 " + card.to);
  return card;
}
function select(d, c) {
  d.selected = c.id;
  d.impersonation = null;
}
function dispatch(req, d, stage, kinds = [stage]) {
  d.stage = stage;
  const next = kinds.map((k) => issue(req, d, k));
  select(d, next[0]);
}
function choices(req, d, c) {
  switch (c.kind) {
    case "pm":
      if (req.id === "PG-242")
        return [
          ["strict", "按单次上报验收", "由 SE 划定修复范围。"],
          ["report", "按去重后的报表验收", "请测试核对汇总结果。原始异常仍保留。"],
          ...(!d.report ? [["proof", "先请测试补证", "补齐汇总回执后重新请产品确认。"]] : []),
        ];
      return [
        ["change", "同意调整体验", "请 SE 评估改动范围。"],
        ["keep", "维持当前口径", "请测试按原方案复验。"],
        ...(!d.report ? [["proof", "先请测试补证", "补证后重新确认。"]] : []),
      ];
    case "se":
      return [
        ["both", "端云并行", "两份独立回执到齐后再请测试复验。"],
        ["client", "仅端侧", "由鸿蒙开发提交构建。"],
        ["cloud", "仅云侧", "由 Java 开发提交部署记录。"],
      ];
    case "client":
      return [["submit", "提交构建回执", `ArkTS · APP-${d.reqId.slice(3)}-R${d.round} · ${d.version}`]];
    case "cloud":
      return [["submit", "提交部署回执", `Java · SVC-${d.reqId.slice(3)}-R${d.round} · ${d.version}`]];
    case "proof":
      return [
        [
          "proof",
          "提交补证",
          req.id === "PG-242" ? "模拟汇总回执 B-19，去重后计入 1 条。" : "附上本轮复测记录，请产品复核体验。",
        ],
      ];
    case "qa":
      return [
        ["pass", "本轮复验通过", "仅回传协同结论，正式验收需另行核对。"],
        ["return", "退回 SE", "保留本轮记录，重新确定修复范围。"],
      ];
    default:
      return [];
  }
}
function next(req, d, c) {
  if (c.kind === "pm") {
    if (c.answer === "proof") return dispatch(req, d, "proof");
    d.criterion = c.answer;
    return dispatch(req, d, ["keep", "report"].includes(c.answer) ? "qa" : "se");
  }
  if (c.kind === "proof") {
    d.report = true;
    return dispatch(req, d, "pm");
  }
  if (c.kind === "se") return dispatch(req, d, "dev", c.answer === "both" ? ["client", "cloud"] : [c.answer]);
  if (c.kind === "client" || c.kind === "cloud") {
    const other = pending(d)[0];
    if (other) return select(d, other);
    return dispatch(req, d, "qa");
  }
  if (c.answer === "return") {
    d.round++;
    return dispatch(req, d, "se");
  }
  d.stage = "closed";
  log(d, "PaymentGo", "本轮复验结论已回传，未更改需求验收或发布状态。");
}

/** Accept each card once, independently for parallel owners. All role-switch actions are local mock actions. */
export function decisionAction(req, d, memberName, name, context = {}) {
  if (!sameWorkspace(req, d)) return "当前工作区和卡片不匹配";
  if (!members.some((m) => m.name === memberName)) return "请选择演练成员";
  if (!bound(req, d)) {
    if (name !== "decision.rebase") return "需求版本已变更，请按新版本重新发起";
    d.version = req.version;
    for (const c of pending(d)) c.replaced = true;
    d.impersonation = null;
    d.stage = "idle";
    log(d, memberName, "切换到 " + req.version + "，旧待办作废。");
    return "请为当前版本发起决策";
  }
  if (name === "decision.history") {
    d.historyOpen = !d.historyOpen;
    return;
  }
  if (name === "decision.start") {
    if ((context.run ?? 0) !== d.run || !["idle", "closed"].includes(d.stage)) return "本次决策尚未结束";
    const target =
      req.id === "PG-242" || context.exception
        ? "pm"
        : req.stage === "verify" || req.stage === "release"
          ? "qa"
          : "se";
    d.run++;
    d.round = 1;
    d.report = false;
    d.criterion = "";
    d.historyOpen = false;
    log(d, memberName, `发起 ${req.version} ${target === "pm" ? "产品口径确认" : subjects[target]}`);
    dispatch(req, d, target);
    return "已生成 " + labels[target] + " 的演练待办";
  }
  const c = d.cards.find((c) => c.id === (name === "decision.field" ? d.selected : context.id));
  if (!c) return "待办不存在或已撤回";
  if (name === "decision.pick") {
    if (c.run !== d.run || d.stage === "idle") return "该卡片属于上次演练";
    select(d, c);
    return;
  }
  if (!active(d, c)) return "该卡片已处理或已失效，不会重复推进";
  if (name === "decision.card") {
    if (c.to !== memberName) return "待办只发给 " + c.to;
    select(d, c);
    if (late(c)) return "卡片已过期，请重新投递";
    return;
  }
  if (c.id !== d.selected) return "请先打开对应卡片";
  if (late(c)) {
    if (name !== "decision.reissue") return "卡片已过期，答复未受理";
    c.replaced = true;
    log(d, memberName, "原卡片已作废，向 " + c.to + " 重新投递");
    select(d, issue(req, d, c.kind));
    return "已生成新演练卡片，仍由 " + c.to + " 处理";
  }
  if (name === "decision.expire") {
    c.expired = true;
    d.impersonation = null;
    log(d, "员工助手", c.to + " 的待办超时，暂停等待重新投递。");
    return "已模拟超时，不会自动同意";
  }
  if (name === "decision.as") {
    d.impersonation = { member: memberName, card: c.id };
    return "已代入 " + c.to + "，只在当前模拟卡片中有效";
  }
  if (name === "decision.exit") {
    d.impersonation = null;
    return;
  }
  if (!actor(d, c, memberName)) return "该卡片由 " + c.to + " 处理";
  if (name === "decision.receive") {
    if (c.received) return "该卡片已接收";
    c.received = true;
    c.receivedAt = Date.now();
    c.receivedBy = memberName;
    log(d, c.to, (memberName === c.to ? "" : memberName + " 代入 · ") + "接收「" + subjects[c.kind] + "」");
    return "已接收，答复后才会继续";
  }
  if (!c.received) return "请先接收卡片";
  if (name === "decision.field") {
    if (context.field !== "decision.note." + c.id || typeof context.value !== "string")
      return "请在当前卡片填写补充说明";
    c.note = context.value.slice(0, 200);
    return;
  }
  const option = choices(req, d, c).find(([key]) => key === context.choice);
  if (!option) return "请选择当前待办的有效答复";
  if (name === "decision.choose") {
    c.choice = context.choice;
    return;
  }
  if (name !== "decision.submit" || c.choice !== context.choice) return "请先选择并核对答复";
  if (c.choice === "return" && !c.note.trim()) return "请补充退回原因，便于 SE 重新判断";
  c.answer = c.choice;
  c.completedAt = Date.now();
  c.completedBy = memberName;
  c.label = option[1];
  c.detail = option[2];
  c.note = c.note.trim();
  d.impersonation = null;
  log(
    d,
    c.to,
    (memberName === c.to ? "" : memberName + " 代入 · ") +
      option[1] +
      " · " +
      option[2] +
      (c.note ? " · " + c.note : ""),
  );
  next(req, d, c);
  return d.stage === "closed" ? "已回传本轮复验记录" : "答复已记录";
}
function startView(req, d) {
  const coupon = req.id === "PG-242";
  const verify = ["verify", "release"].includes(req.stage);
  const signals = coupon
    ? [
        ["成功页", "1 次"],
        ["发券流水", "1 笔"],
        ["成功事件", "2 条"],
      ]
    : [
        ["需求版本", req.version],
        ["当前阶段", stages[req.stage]],
        ["验收条件", req.acceptance.length + " 条"],
      ];
  return box(
    "dc-layout dc-entry",
    col(
      "panel dc-intro",
      row("small strong blue gap8", ico("workflow", 17), txt(contextLine(req))),
      title(heading(req), 2, "dc-hero"),
      txt(
        coupon ? "等产品确定口径，再按影响范围找 SE 和开发。端云回执齐备后，只请测试做最终复验。" : req.summary,
        "sub",
      ),
      box(
        "dc-metrics",
        signals.map(([label, value], i) =>
          col("gap4", txt(label, "small sub"), txt(value, coupon && i === 2 ? "dc-value amber" : "dc-value")),
        ),
      ),
      row(
        "wrap",
        btn(
          coupon ? "用样例发起决策" : verify ? "请测试复验" : "请 SE 确定范围",
          "decision.start",
          { run: d.run },
          "btn primary",
        ),
        !coupon &&
          btn("体验变化或例外，请产品确认", "decision.start", { exception: true, run: d.run }, "btn quiet sm"),
      ),
      txt("全程模拟，不会向员工或群组发送消息。", "small muted"),
    ),
    col(
      "panel dc-guide",
      title("什么时候提醒同事", 4),
      [
        ["产品", "只有体验变化或验收口径不明确时"],
        ["SE", "需要判断技术方案或修复范围时"],
        ["端侧和云侧开发", "并行接单，分别提交证据"],
        ["测试", "依赖到齐后复验，失败可退回"],
      ].map(([role, note]) =>
        row(
          "start dc-guide-row",
          ico("circle-dot", 16, "blue"),
          col("gap4", txt(role, "strong"), txt(note, "small sub")),
        ),
      ),
    ),
  );
}
function snapshot(req, d, c) {
  if (c.kind === "qa") {
    const proof = d.cards
      .filter((x) => x.run === c.run && x.round === c.round && x.answer === "submit")
      .map((x) => x.detail)
      .join("、");
    if (proof)
      return (
        "本轮修复回执来自 " +
        proof +
        "。" +
        (req.id === "PG-242"
          ? "复测样例为一次展示、一笔发券、一条成功事件，请与原始记录分别核对。"
          : "请按当前版本的验收条件复测。")
      );
    if (req.id === "PG-242" && d.criterion === "report")
      return "模拟汇总回执 B-19 计入 1 条，原始成功事件 2 条。请核对按领取号去重后的结果。";
    return req.acceptance.join("。");
  }
  if (c.kind === "client" || c.kind === "cloud") {
    const plan = d.cards.findLast((x) => x.run === c.run && x.round === c.round && x.kind === "se" && x.answer);
    return (
      (plan ? "SE 选择「" + plan.label + "」。" + (plan.note || "") : "") +
      " 请提交 " +
      req.version +
      " 对应的" +
      (c.kind === "client" ? "端侧构建号。" : "服务部署版本。")
    );
  }
  if (c.kind === "se" && c.round > 1) {
    const previous = d.cards.findLast((x) => x.run === c.run && x.round === c.round - 1 && x.answer === "return");
    return "测试退回意见 · " + previous?.note;
  }
  if (req.id === "PG-248" && c.kind === "pm") {
    return (
      "体验例外演练。是否将弱网时效提示从 4 分钟提前至 3 分钟？当前过期设置为" +
      durationLabel(cacheLimit(req)) +
      "。" +
      (d.report ? "已附测试的两组提示对照记录。" : "")
    );
  }
  if (c.kind === "se" && d.criterion) {
    const pm = d.cards.findLast((x) => x.run === c.run && x.kind === "pm" && x.answer === d.criterion);
    if (pm) return "产品选择「" + pm.label + "」。" + (pm.note ? pm.note + "。" : "") + pm.summary;
  }
  if (req.id === "PG-242")
    return (
      "成功页 1 次，发券流水 1 笔，原始成功事件 2 条。" +
      (d.report ? "补证回执 B-19 确认汇总计入 1 条。" : "汇总表是否去重仍待确认。")
    );
  return req.summary;
}
function cardView(req, d, c, member) {
  const id = c.id;
  const delegate = actor(d, c, member);
  const preview = delegate && member !== c.to;
  const expire = late(c);
  const live = active(d, c);
  const sendable = delegate && live && !expire && c.received;
  const stale = c.replaced || expire;
  const command = (label, action, cls, icon, attrs) => btn(label, "decision." + action, { id }, cls, icon, attrs);
  return col(
    "panel dc-card gap16",
    row(
      "between wrap",
      row("gap8 strong", ico("messages-square", 17, "blue"), "WeLink 员工助手"),
      tag("模拟卡片", "blue"),
    ),
    col(
      "gap6",
      row(
        "wrap small sub gap6",
        txt("收件人"),
        txt(c.to + " · " + labels[c.kind], "strong"),
        txt("第 " + c.round + " 轮"),
      ),
      title(subjects[c.kind], 2),
      txt(c.summary, "sub"),
    ),
    c.answer
      ? col(
          "dc-note",
          txt(c.to + " 已确认「" + c.label + "」", "strong green"),
          txt(c.detail, "sub"),
          c.completedAt &&
            txt(
              clock(c.completedAt) + " · " + (c.completedBy === c.to ? "本人演练" : c.completedBy + " 代入演练"),
              "small muted",
            ),
          c.note && txt(c.note, "sub"),
          command("模拟重复答复", "submit", "btn quiet sm", "rotate-ccw"),
        )
      : stale
        ? row(
            "wrap",
            txt(c.replaced ? "已重新投递，原卡作废" : "超时未处理，仍需本人答复", "small amber grow"),
            live && command("重新投递", "reissue", "btn", "refresh-cw"),
          )
        : col(
            "gap12",
            row(
              "small sub wrap gap6",
              ico("clock-3", 14),
              txt("截止 " + clock(c.deadline)),
              txt("·"),
              txt(c.received ? "已接收，等待答复" : "已送达，等待接收"),
            ),
            preview &&
              row(
                "wrap between dc-note",
                txt("正在代入 " + c.to + " 演练", "small blue"),
                command("退出代入", "exit", "btn quiet sm"),
              ),
            !delegate && command("切换到" + c.to + "演练", "as", "btn primary", "user-round"),
            delegate && !c.received && command("接收卡片", "receive", "btn primary", "inbox"),
            sendable &&
              col(
                "gap8",
                choices(req, d, c).map(([choice, label, detail]) =>
                  tap(
                    "dc-option" + (choice === c.choice ? " dc-on" : ""),
                    "decision.choose",
                    { id, choice },
                    ico(
                      choice === c.choice ? "circle-check" : "circle-dot",
                      16,
                      choice === c.choice ? "blue" : "muted",
                    ),
                    col("gap4 grow", txt(label, "strong"), txt(detail, "small sub")),
                  ),
                ),
                field(
                  "decision.note." + id,
                  c.note,
                  c.choice === "return" ? "补充退回原因（必填）" : "补充说明（可选）",
                  { label: "答复说明", maxLength: 200 },
                ),
                btn(
                  c.choice === "return" ? "确认退回" : "确认答复",
                  "decision.submit",
                  { id, choice: c.choice },
                  "btn primary",
                  "send",
                  { disabled: !c.choice || (c.choice === "return" && !c.note.trim()) },
                ),
              ),
            row(
              "between wrap gap4",
              txt("仅接收卡片不会推进。", "small muted"),
              command("模拟超时", "expire", "btn quiet sm"),
            ),
          ),
  );
}
function flowView(req, d, member) {
  const open = pending(d);
  const selected = d.cards.find((c) => c.id === d.selected);
  const status = d.stage === "closed" ? "已回传复验结论" : "等待" + open.map((c) => labels[c.kind]).join("、");
  return col(
    "gap16",
    row(
      "between wrap",
      col("grow gap6", txt(contextLine(req), "strong small blue"), title(heading(req), 2)),
      d.stage === "closed"
        ? btn(
            "重新演练",
            "decision.start",
            { run: d.run, exception: d.cards.some((c) => c.run === d.run && c.kind === "pm") },
            "btn",
            "rotate-ccw",
          )
        : tag(status, open.some(late) ? "amber" : "blue"),
    ),
    box(
      "dc-layout",
      col(
        "gap12",
        d.stage === "closed" &&
          row(
            "dc-note wrap",
            ico("circle-check", 18, "green"),
            col(
              "gap4 grow",
              txt(status, "strong green"),
              txt("协同记录已保存，需求验收仍需另行核对。", "small sub"),
            ),
            btn("查看证据", "tab.open", { id: req.id, kind: "evidence" }, "btn sm", "chevron-right"),
          ),
        col(
          "panel dc-list",
          row(
            "between wrap",
            title("协作记录", 3),
            txt("第 " + d.round + " 轮 · 待答复 " + open.length, "small muted"),
          ),
          d.cards
            .filter((c) => c.run === d.run)
            .filter((c, i, list) => active(d, c) || i >= list.length - 100)
            .map((c) => {
              const done = !!c.answer;
              const state = done
                ? c.label
                : c.replaced
                  ? "已作废"
                  : late(c)
                    ? "已超时"
                    : c.received
                      ? "待答复"
                      : "待接收";
              return tap(
                "dc-ticket" + (c.id === selected.id ? " dc-on" : ""),
                "decision.pick",
                { id: c.id },
                ico(done ? "circle-check" : late(c) ? "circle-alert" : "clock-3", 17, done ? "green" : "sub"),
                col(
                  "gap4 grow",
                  txt(subjects[c.kind], "strong"),
                  txt("第 " + c.round + " 轮 · " + c.to + " · " + labels[c.kind], "small sub"),
                ),
                txt(state, "dc-state small"),
              );
            }),
        ),
        btn(
          d.historyOpen ? "收起操作记录" : "查看操作记录",
          "decision.history",
          {},
          "btn quiet sm dc-history-toggle",
          "history",
          { expanded: d.historyOpen },
        ),
        d.historyOpen &&
          col(
            "dc-log",
            d.events.length > 100 && txt("显示最近 100 条操作", "muted small"),
            d.events
              .slice(-100)
              .reverse()
              .map((e) =>
                row(
                  "start gap12",
                  txt(clock(e.time), "small mono muted"),
                  col(
                    "grow gap4",
                    txt(e.who + " · 演练 " + e.run + " · 第 " + e.round + " 轮", "small strong"),
                    txt(e.message, "small sub"),
                  ),
                ),
              ),
          ),
      ),
      cardView(req, d, selected, member),
    ),
  );
}
/** The entry stays quiet until one decision is needed. No card invokes a remote connector. */
export function decisionView(req, d, memberName) {
  if (!sameWorkspace(req, d)) return txt("当前工作区与决策不匹配。", "amber");
  if (!bound(req, d))
    return col(
      "panel",
      title("需求已更新至 " + req.version, 2),
      txt("旧版卡片的答复不能用于本次决策。"),
      row("wrap", btn("切换到新版本", "decision.rebase", {}, "btn primary", "refresh-cw")),
    );
  return box("dc-root", d.stage === "idle" ? startView(req, d) : flowView(req, d, memberName));
}
