import { panelView } from "./blocks.mjs";
import { samples } from "../logic/auto-blocks.mjs";
import { turnCard } from "../logic/turn-card.mjs";
import {
  node,
  col,
  row,
  box,
  tap,
  txt,
  title,
  btn,
  ico,
  field,
  select,
  check,
  tag,
  head,
  empty,
} from "./dsl.mjs";
import { reqOptions } from "./board.mjs";
import { allCases } from "../logic/routing.mjs";
import { runtimeName } from "../logic/domain.mjs";
import { botCards } from "./bots.mjs";
import { decisionCards } from "./decision.mjs";

function sampleBar(where) {
  return row(
    "wrap gap4 sample-bar",
    row("gap4", ico("layers", 14, "blue"), txt("试生成", "sub small")),
    samples.map((x, index) => btn(x.name, "sample.insert", { index, where }, "btn sm quiet")),
  );
}
const samplePrompts = [
  "弱网领券后发了两次请求，实际发了几张券？",
  "核对 PG-248 的通勤缓存过期规则",
  "每天 9 点汇总回归结果，用 WeLink 发给我",
];
export function chatComposer(which, text, pending = false) {
  return col(
    "composer gap8",
    field(which, text, "说说你要完成的事…", { multiline: true, rows: 3, maxLength: 8000, label: "输入消息" }),
    row(
      "between wrap",
      txt(pending ? "处理中，可离开本页" : "Enter 发送，Shift + Enter 换行", "muted small"),
      btn("发送", which + ".send", {}, "btn primary", "send", { disabled: pending }),
    ),
  );
}
function messageCard(msg, req, runtime, sessionId) {
  const local = msg.role === "user";
  return col(
    "chat-line " + (local ? "mine" : "theirs"),
    row(
      "gap6",
      ico(local ? "user-round" : "sparkles", 15),
      txt(msg.name || "SuperAgent", "strong small"),
      txt(msg.via === "welink" ? "WeLink 员工助手" : "", "blue small"),
      txt(msg.time, "muted small"),
    ),
    txt(msg.text, "bubble"),
    msg.source &&
      btn(
        msg.expanded ? "收起原始输入" : "查看原始输入",
        "thread.source",
        { id: msg.id },
        "btn quiet sm",
        "braces",
      ),
    msg.source && msg.expanded && node("Code", { text: msg.source, cls: "ab-code" }),
    msg.blocks?.length > 0 &&
      col(
        "chat-surface gap8",
        panelView(msg.blocks, msg.interaction || {}, {
          location: "message",
          message: msg.id,
          session: sessionId,
          id: req.id,
          key: runtime,
        }),
        row(
          "wrap gap8",
          btn("查看或调整布局", "message.layout", { id: msg.id }, "btn quiet sm link", "braces"),
          msg.tools > 0 &&
            btn(
              "本轮 " + msg.tools + " 次工具调用",
              "message.trace",
              { requestId: msg.requestId },
              "btn sm quiet link",
              "route",
            ),
        ),
      ),
    !local &&
      msg.references?.items?.length > 0 &&
      col(
        "citation-strip gap8",
        row(
          "wrap gap6",
          btn(
            "本轮资料 · B" + msg.references.revision,
            "thread.source",
            { id: msg.id },
            "btn quiet sm link",
            "library",
            { expanded: !!msg.expanded },
          ),
          txt(msg.references.items.length + " 条绑定", "small muted"),
          btn(
            "需求工作区",
            "tab.open",
            { id: req.id, kind: "bindings" },
            "btn quiet link sm",
            "folder-git-2",
          ),
        ),
        msg.expanded &&
          msg.references.items.map((ref) =>
            row(
              "wrap gap8",
              txt(ref.name, "strong small"),
              txt(ref.branch || ref.version, "mono small sub"),
              txt(ref.path || ref.source, "muted small"),
            ),
          ),
        msg.hits?.length > 0 &&
          msg.hits.map((hit) =>
            col(
              "quote gap4",
              txt(hit.label + " · " + hit.version + " · 本地摘录", "blue small"),
              txt(hit.quote, "small sub"),
            ),
          ),
      ),
    msg.decisionBasis &&
      btn(
        "查看 OWL 业务依据",
        "knowledge.view",
        { ref: msg.ontologyRef || "OWL-DELIVERY", reqId: req.id },
        "btn sm quiet link",
        "network",
      ),
    msg.caseId &&
      row(
        "wrap gap6",
        btn("查看案例 " + msg.caseId, "case.view", { id: msg.caseId }, "btn sm", "book-open"),
        btn("从案例创建 Issue", "issue.new", { id: req.id, caseId: msg.caseId }, "btn sm", "plus"),
      ),
    msg.next &&
      btn(
        msg.next.label,
        "tab.open",
        { id: req.id, kind: msg.next.kind, key: msg.next.key || "", section: msg.next.section || "" },
        "btn sm",
        "arrow-up-right",
      ),
    msg.hint &&
      btn(
        msg.used ? "已应用到原型" : "应用到当前原型",
        "agent.apply",
        { id: msg.id, runtime },
        "btn sm",
        "sparkles",
        { disabled: !!msg.used },
      ),
    msg.issue && btn("查看 " + msg.issue, "issue.open", { id: msg.issue }, "btn sm", "arrow-up-right"),
    msg.surface
      ? turnCard(msg.surface, req.id, runtime, msg.requestId)
      : msg.sdk && txt(msg.sdk, "small muted"),
  );
}
export function sessionView(req, ws, thread, sdk, activeIssues = []) {
  const key = thread.runtime;
  const args = { id: req.id, key };
  return col(
    "chat-page",
    head(
      thread.messages.find((m) => m.role === "user")?.text.slice(0, 34) || "会话",
      req.id + " · " + runtimeName[key] + " · " + req.title,
      btn("切换会话", "thread.pick", {}, "btn", "history"),
      btn("层级专家树", "tab.open", { ...args, kind: "tree" }, "btn", "network"),
      btn("运行轨迹", "tab.open", { ...args, kind: "trace" }, "btn", "route"),
    ),
    col(
      "chat-main gap16",
      row(
        "session-info wrap",
        ico("message-circle", 15),
        txt("DSH 会话", "strong"),
        txt(thread.id, "mono small muted"),
        tag(sdk ? "隔离运行时 · 样例工具" : thread.demo ? "对话样例" : "离线演练", "blue"),
      ),
      activeIssues.map((i) =>
        row(
          "hint wrap",
          ico("activity"),
          txt(i.id + " · " + i.title, "grow"),
          btn("补充指导", "brain.guide", { id: i.id }, "btn sm", "message-square"),
          btn("查看进度", "issue.open", { id: i.id }, "btn sm"),
        ),
      ),
      thread.messages.length > (thread.visible || 12) &&
        btn("载入更早消息", "thread.more", {}, "btn quiet sm", "history"),
      !thread.messages.length
        ? col(
            "chat-line theirs",
            row("blue", ico("sparkles"), txt("SuperAgent", "strong")),
            txt("已进入「" + req.title + "」。可以询问验收口径、匹配案例或调整原型。", "bubble"),
            row(
              "wrap",
              btn("怎么核验？", "prompt.use", { key: "thread", text: "这个需求有哪些验收口径？" }, "btn sm"),
              btn("修改按钮文案", "prompt.use", { key: "thread", text: "把按钮文案改为 重新加载" }, "btn sm"),
            ),
          )
        : thread.messages.slice(-(thread.visible || 12)).map((m) => messageCard(m, req, key, thread.id)),
      thread.pending && row("hint", ico("loader", 16), txt(thread.pending.summary || "正在等待运行回执…")),
      thread.failed && row("hint warn", ico("circle-alert"), txt(thread.failed)),
      sampleBar("thread"),
      chatComposer("thread", thread.draft, !!thread.pending),
    ),
  );
}
export function routePreview(db, route) {
  if (!route) return null;
  return col(
    "panel gap16",
    row("gap8", ico("signpost", 18, "blue"), title("确认工作区", 3)),
    txt(route.reason, "sub"),
    txt(route.query, "quote"),
    select(
      "routeTarget",
      route.target || "",
      [["", "请选择需求"], ...reqOptions(db.reqs)],
      "选择要处理的工作区",
    ),
    route.caseId &&
      txt(
        "匹配到 " + route.caseId + " · " + (allCases(db).find((x) => x.id === route.caseId)?.title || ""),
        "small sub",
      ),
    row(
      "end",
      btn("取消", "route.cancel"),
      btn("在选中工作区继续", "route.confirm", {}, "btn primary", "arrow-right", { disabled: !route.target }),
    ),
  );
}
export function agentPage(db, p, s) {
  const active = !!p.binding;
  const recent = p.recent
    .map((id) => p.spaces[id])
    .filter(Boolean)
    .flatMap((ws) => Object.values(ws.sessions).filter((t) => t.messages.length))
    .slice(0, 5);
  return col(
    "agent-page",
    row(
      "end wrap",
      btn(
        active ? "WeLink · " + p.binding.name : "绑定 WeLink 助手",
        "welink.bind",
        {},
        "btn quiet",
        "messages-square",
      ),
      btn("消息演练", "nav", { page: "welink" }, "btn", "inbox"),
    ),
    col(
      "agent-start gap20",
      row("center", ico("sparkles", 28, "blue"), title("SuperAgent", 1)),
      txt("从一个问题开始，也可以直接告诉我需求编号。", "sub"),
      col(
        "agent-box gap0",
        row(
          "agent-scope wrap",
          ico("folder", 16, "muted"),
          select("agentScope", p.agentScope, [["", "自动匹配工作区"], ...reqOptions(db.reqs)], "选择工作区"),
          select(
            "agentRuntime",
            p.agentRuntime,
            [
              ["main", "本机"],
              ["server", "服务器"],
            ],
            "运行位置",
          ),
        ),
        chatComposer("assistant", p.agentDraft),
      ),
      sampleBar("assistant"),
      s.route
        ? routePreview(db, s.route)
        : col(
            "prompts gap4",
            samplePrompts.map((text) =>
              tap(
                "suggest",
                "prompt.use",
                { key: "assistant", text },
                ico("corner-down-right", 15),
                txt(text),
              ),
            ),
          ),
      recent.length > 0 &&
        col(
          "recent-chats top-line",
          txt("继续最近对话", "strong sub"),
          recent.map((t) =>
            tap(
              "route-row",
              "tab.open",
              { id: t.reqId, key: t.runtime, kind: "session", sessionId: t.id },
              ico("messages-square", 16),
              txt(t.reqId, "mono small sub"),
              txt(
                t.messages.findLast((m) => m.role === "user")?.text || t.messages.at(-1).text,
                "grow ellipsis",
              ),
              txt(runtimeName[t.runtime], "small muted"),
              ico("arrow-up-right", 15),
            ),
          ),
        ),
    ),
  );
}
export function bindView(db, p, member, d) {
  return col(
    "gap16",
    txt("当前演练成员 · " + member.name + " / " + member.role, "sub"),
    col(
      "gap6",
      txt("员工助手", "strong"),
      select(
        "form.assistant",
        d.assistant,
        ["交付协作助手", "负一屏研发助手", "支付质量助手"],
        "WeLink 员工助手",
      ),
    ),
    col(
      "gap6",
      txt("接收范围", "strong"),
      select("form.scope", d.scope, [["", "按消息匹配我的工作区"], ...reqOptions(db.reqs)], "绑定范围"),
    ),
    row(
      "hint start",
      ico("shield-check", 18),
      txt("只处理发给此助手的内容。绑定后可以在两端继续同一条任务，演练不会向公司发送消息。"),
    ),
    check("确认使用 " + member.name + " 的演练身份接收回复和决策卡片", d.accepted, "bind.consent"),
    row(
      "wrap end",
      p.binding && btn("解除绑定", "bind.remove", {}, "btn danger", "unlink"),
      btn("取消", "modal.close"),
      btn(p.binding ? "更新绑定" : "确认绑定", "bind.apply", {}, "btn primary", "link-2", {
        disabled: !d.accepted,
      }),
    ),
  );
}
export function cardsFor(db, member) {
  const bot = botCards(db.bots, member.name).map((card) => ({
    ...card,
    from: "Bot",
    name: "bot.card",
    context: { id: card.id },
  }));
  const decision = db.reqs.flatMap((r) =>
    db.decisions[r.id]
      ? decisionCards(r, db.decisions[r.id], member.name).map((c) => ({
          ...c,
          from: "协同决策",
          name: "welink.decision",
          context: { id: r.id, card: c.id },
        }))
      : [],
  );
  return [...decision, ...bot];
}
export function welinkPage(db, p, s, member) {
  const cards = cardsFor(db, member);
  const binding = p.binding;
  const req = db.reqs.find((r) => r.id === binding?.scope);
  return col(
    "gap20",
    head(
      "WeLink 员工助手",
      member.name + " · 模拟收件箱",
      btn(binding ? "管理绑定" : "绑定 WeLink 助手", "welink.bind", {}, "btn", "link-2"),
    ),
    box(
      "we-columns",
      !binding
        ? empty(
            "关联一个员工助手",
            "在模拟 WeLink 和电脑之间继续同一段工作。",
            btn("绑定助手", "welink.bind", {}, "btn primary", "messages-square"),
          )
        : col(
            "panel gap16",
            row("wrap", ico("messages-square", 19, "blue"), title(binding.name, 3), tag("已绑定", "green")),
            txt((req ? req.title : "按消息自动匹配工作区") + " · 仅限发给助手的消息", "small sub"),
            p.inbox.length === 0 && txt("试着从手机发来一个问题，查看它在电脑里的处理过程。", "sub"),
            p.inbox
              .slice(-6)
              .map((c) =>
                col(
                  "we-record gap8",
                  row(
                    "between",
                    txt(c.reqId + " · " + c.time, "mono small muted"),
                    tag(c.status, c.status === "已回复" ? "green" : "plain"),
                  ),
                  txt(c.question, "strong"),
                  c.answer && txt(c.answer, "sub"),
                  row(
                    "wrap",
                    btn(
                      "打开同一会话",
                      "tab.open",
                      { id: c.reqId, kind: "session", key: c.runtime, sessionId: c.sessionId },
                      "btn sm",
                      "arrow-up-right",
                    ),
                    c.caseId &&
                      btn(
                        "按此方法创建 Issue",
                        "issue.new",
                        { id: c.reqId, caseId: c.caseId },
                        "btn sm",
                        "plus",
                      ),
                    c.status === "已回复" &&
                      btn("继续追问", "welink.continue", { id: c.id }, "btn quiet sm", "reply"),
                  ),
                ),
              ),
            s.route && routePreview(db, s.route),
            p.replyTo &&
              row(
                "between",
                txt("回复 " + p.replyTo.reqId, "small blue"),
                btn("取消", "welink.end", {}, "btn quiet sm"),
              ),
            !p.replyTo &&
              btn(
                "试用弱网领券问题",
                "prompt.use",
                { key: "we", text: "PG-242 弱网领券后发了两次请求，帮我匹配一下案例。" },
                "btn sm left",
                "sparkles",
              ),
            chatComposer("we", p.weDraft),
          ),
      col(
        "panel gap16",
        row("between", title("互动卡片", 3), tag(cards.length)),
        cards.length
          ? cards.map((c) =>
              tap(
                "we-card",
                c.name,
                c.context,
                row("between", tag(c.from, "blue"), txt(c.status, "small muted")),
                txt(c.title, "strong"),
                txt(c.description, "small sub"),
                row("blue", txt("查看并回复"), ico("arrow-right", 15)),
              ),
            )
          : col(
              "gap12",
              txt("还没有分配给你的卡片。可以从协同决策或 Bot 试跑开始。", "sub"),
              btn("演练领券评审", "tab.open", { id: "PG-242", kind: "decision" }, "btn"),
              btn("进入 Bot 平台", "nav", { page: "bots" }, "btn"),
            ),
      ),
    ),
  );
}
