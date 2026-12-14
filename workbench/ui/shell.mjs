import { row, col, box, txt, title, ico, tag, btn, avatar, tap, node, check, head } from "./dsl.mjs";
import { members, memberById, stages, shortName, taskColumns, runtimeName } from "../logic/domain.mjs";
import { tabInfo, currentTab, workspaceRoots } from "../logic/workspaces.mjs";

import { portalList } from "./portals.mjs";

export const pages = {
  agent: ["SuperAgent", "sparkles"],
  board: ["Issue 看板", "columns-3"],
  progress: ["对话进度", "messages-square"],
  requests: ["交付概览", "columns-3"],
  todos: ["我的待办", "circle-user-round"],
  studio: ["原型工坊", "panels-top-left"],
  bots: ["Bot 平台", "bot"],
  ops: ["运行中心", "activity"],
  cases: ["团队知识库", "book-open"],
  welink: ["WeLink 助手", "messages-square"],
};
export const iconBtn = (icon, label, name, ctx = {}, cls = "") =>
  btn("", name, ctx, "icon-btn " + cls, icon, { title: label, label });
export function login(s) {
  const m = memberById(s.picked);
  return col(
    "login",
    row(
      "between login-nav",
      row("brand", node("Logo", {}), txt("PaymentGo")),
      row("demo", ico("flask-conical", 14), txt("离线演练")),
    ),
    col(
      "login-center",
      box(
        "login-box",
        col(
          "login-people gap16",
          row("gap8 blue", ico("users", 17), txt("团队空间", "strong")),
          title("支付 BU", 1),
          txt("选择一位演练成员，进入自己的工作区。", "sub"),
          col(
            "login-list gap4",
            members.map((n) =>
              tap(
                "login-person " + (m === n ? "selected" : ""),
                "login.select",
                { id: n.id },
                avatar(n.name),
                col("grow gap0", txt(n.name, "strong"), txt(n.job, "small muted")),
                tag(n.role),
                ico(m === n ? "circle-check" : "circle", 16, m === n ? "blue" : "muted"),
              ),
            ),
          ),
        ),
        col(
          "login-main center gap16",
          box("pass-icon", ico("fingerprint", 40)),
          title("登录 PaymentGo", 1),
          txt(m.name + "　·　" + m.role, "sub"),
          btn("模拟通行密钥登录", "login.enter", {}, "btn primary big", "key-round"),
          txt("仅演示登录，不调用 Windows Hello 或公司门户。", "sub small"),
        ),
      ),
      row("center muted small", ico("shield-check", 15), txt("成员标签不限制工作内容，演练无需企业凭据。")),
    ),
  );
}
function leftRail(db, p, s, member, req) {
  const nav = (key) =>
    tap(
      "nav-line " + (s.page === key ? "active" : ""),
      "nav",
      { page: key },
      ico(pages[key][1], 17),
      txt(pages[key][0], "grow"),
      key === "todos" && txt(db.issues.filter((i) => i.status === "todo").length, "nav-badge"),
    );
  return col(
    "rail gap0",
    row("brand", node("Logo", {}), col("gap0", txt("PaymentGo"), txt("交付工作台", "brand-sub"))),
    col(
      "rail-scroll gap4",
      txt("每天看", "rail-label"),
      ["requests", "agent", "progress", "todos"].map(nav),
      txt("按需进入", "rail-label"),
      tap(
        "nav-line portal-door " +
          (req && currentTab(p.spaces[req.workspaceId])?.kind === "library" ? "active" : ""),
        "portal.home",
        {},
        ico("layout-grid", 17),
        txt("门户库", "grow"),
      ),
      ["studio", "bots", "ops", "cases"].map(nav),
    ),
    col(
      "rail-footer gap4",
      tap(
        "nav-line " + (s.page === "welink" ? "active" : ""),
        "nav",
        { page: "welink" },
        ico("messages-square", 16),
        txt("WeLink 助手"),
        p.binding && box("connected-dot"),
      ),
      tap("nav-line", "guide", {}, ico("circle-help", 16), txt("使用指引", "grow"), txt("演练", "sidebar-trial")),
      tap("nav-line", "more", {}, ico("ellipsis", 17), txt("更多工具")),
      tap(
        "my-profile",
        "members",
        {},
        avatar(member.name),
        col("gap0 grow", txt(member.name, "strong"), txt(p.labels ?? member.role, "sub small ellipsis")),
        ico("chevrons-up-down", 15),
      ),
    ),
  );
}
export function layout(db, p, s, member, req, ws, view, sdk) {
  const tab = currentTab(ws);
  return box(
    "shell " + (s.collapsed ? "collapsed " : "") + (s.mobile ? "mobile-open " : ""),
    leftRail(db, p, s, member, req),
    col(
      "desktop gap0" +
        (["requests", "progress", "studio"].includes(s.page) && !p.memory.audio && !p.memory.welink
          ? " paper-home"
          : ""),
      row(
        "topbar gap12",
        iconBtn("panel-left", "切换侧栏", "rail"),
        tap("crumb", "business", {}, txt(s.business || "支付 BU"), ico("chevron-down", 13)),
        ico("chevron-right", 13, "muted separator"),
        req
          ? tap(
              "crumb current",
              "delivery.detail",
              { id: req.id },
              txt(req.service + "  /  " + req.id, "mono small"),
              txt(shortName(req), "ellipsis"),
              ico("chevron-down", 14),
            )
          : txt(pages[s.page][0], "current ellipsis"),
        box("grow"),
        (p.memory.audio || p.memory.welink) && btn("停止模拟记录", "memory.stop", {}, "btn danger sm", "square"),
        req && iconBtn("folder-cog", "工作区设置", "tab.open", { id: req.id, kind: "settings" }),
        tap("demo", "guide", {}, ico("flask-conical", 14), txt(sdk ? "本机联调" : "离线演练")),
        iconBtn("circle-help", "使用指引", "guide"),
      ),
      req &&
        row(
          "tabs-bar gap4",
          iconBtn("arrow-left", "返回上级页面", "space.back"),
          !ws.tabs.some((t) => t.kind === "library") &&
            btn("门户库", "portal.home", {}, "btn quiet sm pinned-portal", "layout-grid"),
          box(
            "tabs-scroll",
            ws.tabs
              .slice()
              .sort((a, b) => Number(b.kind === "library") - Number(a.kind === "library"))
              .map((t) =>
                row(
                  "app-tab gap0 " + (t === tab ? "current-tab" : ""),
                  tap(
                    "tab-label",
                    "tab.activate",
                    { id: t.id },
                    ico(t.icon, 15),
                    txt(t.title, "ellipsis"),
                    t.doc?.mode === "running" && box("connected-dot"),
                  ),
                  iconBtn("x", "关闭 " + t.title, "tab.close", { id: t.id }, "tab-x"),
                ),
              ),
          ),
          iconBtn("plus", "新建标签页", "tab.new"),
          btn(
            "全部 " + ws.tabs.filter((t) => t.kind !== "library").length,
            "tab.all",
            {},
            "btn quiet sm tab-list",
            "panels-top-left",
          ),
        ),
      col("content page-" + s.page + (tab ? " pane-" + tab.kind : ""), view),
    ),
    s.mobile && btn("收起侧栏", "rail", {}, "drawer-scrim"),
  );
}
export function overview(req, db, ws) {
  const id = req.id;
  const goto = (label, kind, icon, cls = "btn", extra = {}) =>
    btn(label, "tab.open", { id, kind, ...extra }, cls, icon);
  const stageItems = Object.keys(stages);
  const si = stageItems.indexOf(req.stage);
  const labels = {
    discover: ["打磨体验原型", "prototype", "smartphone"],
    design: ["查看 SE 方案", "artifacts", "files"],
    build: ["查看端云 Story", "artifacts", "git-branch"],
    verify: ["核对测试证据", "evidence", "clipboard-check"],
    release: ["交付记录", "trace", "history"],
  };
  const [label, kind, ic] = labels[req.stage];
  const issues = db.issues.filter((i) => i.reqId === id);
  const next = stageItems[si + 1];
  return col(
    "gap20",
    head(
      req.title,
      [req.id, req.source, req.rr, req.version, req.owner].filter(Boolean).join(" · "),
      goto("继续对话", "session", "message-square"),
      btn("创建 Issue", "issue.new", { id }, "btn primary", "plus"),
    ),
    row(
      "stage-steps",
      stageItems.map((k, n) =>
        row(
          "stage " + (n === si ? "active" : n < si ? "done" : ""),
          ico(n < si ? "circle-check" : n === si ? "circle-dot" : "circle", 15),
          txt(stages[k]),
        ),
      ),
    ),
    box(
      "task-detail-grid",
      col(
        "gap16",
        col(
          "panel gap16",
          row("between wrap", title("当前进展", 3), tag(req.signal, req.health === "blocked" ? "amber" : "blue")),
          txt(req.summary, "sub readable"),
          ...req.acceptance.map((t, j) => row("start", ico("check", 16, "blue"), txt(t))),
          row(
            "wrap top-line",
            goto(label, kind, ic, "btn primary", { section: req.stage === "design" ? "se" : "story" }),
            goto("协同决策", "decision", "workflow"),
            next && btn("进入" + stages[next], "stage.next", { id }, "btn quiet", "arrow-right"),
          ),
        ),
        col(
          "panel",
          row("between", title("关联 Issue", 3), btn("添加", "issue.new", { id }, "btn quiet sm", "plus")),
          issues.length
            ? issues.map((i) =>
                tap(
                  "route-row",
                  "issue.open",
                  { id: i.id },
                  txt(i.id, "small muted mono"),
                  txt(i.title, "grow"),
                  tag(taskColumns[i.status]),
                  ico("chevron-right", 14),
                ),
              )
            : txt("还没有关联任务。", "muted"),
        ),
      ),
      col(
        "gap16",
        col(
          "panel gap8",
          title("工作区工具", 3),
          [
            ["bindings", "需求工作区 · 知识库与代码库", "folder-git-2"],
            ["prototype", "交互原型", "smartphone"],
            ["artifacts", "PRD、SE、Story 与测试方案", "files"],
            ["device", "鸿蒙真机联调", "smartphone"],
            ["evidence", "端云测试验收", "clipboard-check"],
            ["tree", "层级专家树", "network"],
            ["library", "本地工作台 · 门户库", "layout-grid"],
            ["memory", "工作记忆", "notebook-pen"],
            ["trace", "运行轨迹", "route"],
          ].map(([k, t, icon]) =>
            tap("route-row", "tab.open", { id, kind: k }, ico(icon, 16), txt(t, "grow"), ico("chevron-right", 14)),
          ),
        ),
        col(
          "panel gap8",
          title("当前环境", 3),
          txt(ws.branch, "mono muted"),
          row("wrap", tag("本机"), tag("服务器")),
          goto("工作区设置", "settings", "settings-2", "btn quiet sm left"),
        ),
      ),
    ),
  );
}
export function spaceSettings(req, ws) {
  const roots = workspaceRoots(ws);
  return col(
    "gap20",
    head(
      "工作区设置",
      req.id + " · " + req.title,
      btn("返回交付概览", "nav", { page: "requests" }, "btn", "columns-3"),
    ),
    box(
      "two-cols",
      col(
        "panel gap16",
        title("独立目录与分支", 3),
        txt("以下为 Windows 和 EulerOS 适配示例，离线页面不会创建真实仓库。", "small sub"),
        txt("本机根目录", "strong"),
        txt(roots.pc, "mono path-box"),
        txt("服务器目录", "strong"),
        txt(roots.server, "mono path-box"),
        txt("当前分支", "strong"),
        txt(ws.branch, "mono path-box"),
        [
          ["app", "端侧 ArkTS · /app"],
          ["api", "云侧 Java · /api"],
          ["tests", "自动化测试 · /tests"],
        ].map(([key, caption]) => check(caption, ws.repos[key], "repo.toggle", { key })),
      ),
      col(
        "panel gap16",
        title("会话与运行位置", 3),
        txt("切换需求或成员会同时切换目录、草稿、专家树和标签页。", "sub"),
        Object.entries(runtimeName).map(([key, location]) =>
          col(
            "soft-block",
            row("between", txt(location, "strong"), tag(ws.sessions[key] ? "已建立" : "未发起")),
            txt(ws.sessions[key]?.id || "首次进入时新建独立会话", "mono small"),
            row(
              "wrap",
              btn("打开 DSH 会话", "tab.open", { id: req.id, kind: "session", key }, "btn sm", "messages-square"),
              btn("专家树", "tab.open", { id: req.id, kind: "tree", key }, "btn sm", "network"),
            ),
          ),
        ),
        txt("本机和服务器演练互相独立。接入真实运行时需由宿主校验访问范围。", "small muted"),
      ),
    ),
  );
}
export function addTabMenu(req, p) {
  return col(
    "gap16",
    txt("工作区页面", "sub strong"),
    box(
      "pick-grid",
      Object.entries(tabInfo)
        .filter(([k]) => k !== "issue" && k !== "settings" && k !== "playback")
        .map(([kind, [label, icon]]) => btn(label, "tab.open", { id: req.id, kind }, "btn left", icon)),
    ),
    row(
      "between",
      txt("常用门户", "sub strong"),
      btn("管理门户库", "tab.open", { id: req.id, kind: "library" }, "btn quiet sm", "layout-grid"),
    ),
    box(
      "pick-grid",
      portalList(p.portals)
        .slice(0, 9)
        .map((portal) =>
          btn(
            portal.title,
            "tab.open",
            { id: req.id, kind: "portal", key: portal.id, duplicate: true },
            "btn left",
            portal.icon,
          ),
        ),
    ),
  );
}
export function tabList(ws) {
  return col(
    "gap12",
    ws.tabs.length
      ? ws.tabs.map((t) =>
          row(
            "gap6",
            btn(
              t.title,
              "tab.activate",
              { id: t.id },
              "btn grow left " + (t.id === ws.active ? "on" : ""),
              t.icon,
            ),
            iconBtn("x", "关闭 " + t.title, "tab.close", { id: t.id }),
          ),
        )
      : txt("暂无打开的标签。", "muted"),
    row(
      "wrap",
      btn("新建标签页", "tab.new", {}, "btn", "plus"),
      ws.closed.length > 0 && btn("重新打开上一个", "tab.reopen", {}, "btn", "undo-2"),
    ),
  );
}
export function moreTools(req) {
  return col(
    "gap8",
    [
      ["library", "本地工作台", "门户库、多标签与操作接管", "layout-grid"],
      ["decision", "协同决策", "由对应的同事处理例外", "workflow"],
      ["device", "鸿蒙真机联调", "下发用例、接收事件并核对打点", "smartphone"],
      ["tree", "层级专家树", "查看每个节点的案例与复核记录", "network"],
      ["memory", "工作记忆", "查看经确认的摘要和本地记录", "notebook-pen"],
      ["session", "DSH 会话", "继续本机或服务器上的对话", "messages-square"],
    ].map(([kind, label, caption, icon]) =>
      tap(
        "tool-pick",
        "quick.open",
        { kind },
        ico(icon, 18),
        col("grow gap4", txt(label, "strong"), txt(caption, "small sub")),
        ico("chevron-right", 14),
      ),
    ),
    btn("Issue 看板", "nav", { page: "board" }, "btn quiet left", "columns-3"),
    btn("本机自动推进", "brain.settings", {}, "btn quiet left", "brain-circuit"),
    btn("查看当前布局 · A2UI", "debug", {}, "btn quiet left", "braces"),
  );
}
export function dialogBox(heading, body, narrow = false) {
  return col(
    "dialog-body " + (narrow ? "narrow" : ""),
    row("between", title(heading, 2), iconBtn("x", "关闭对话框", "modal.close")),
    body,
  );
}
export function guide(sdk) {
  return col(
    "gap16",
    row(
      "hint",
      ico("flask-conical"),
      txt(
        sdk
          ? "已连接隔离 DSH，使用固定回复。业务数据与外部操作均为演练。"
          : "独立 HTML 使用本地演练数据，不会访问企业账号、网站、设备或真实消息。",
      ),
    ),
    title("从这里开始", 3),
    [
      ["board", "Issue 看板", "查看 PG-108 的协作进度，或点「专注」只留一项。"],
      ["agent", "SuperAgent", "提问、匹配案例、绑定 WeLink 员工助手。"],
      ["requests", "交付概览", "从 WiseDevOps 导入，或者通过两个助手自建。"],
      ["bots", "Bot 平台", "对话补齐技能，试跑、回复卡片，再模拟上线。"],
      ["cases", "团队知识库", "选择 C42 v2，从历史方法创建本次任务。"],
    ].map(([page, t, n]) =>
      tap(
        "tool-pick",
        "nav",
        { page },
        ico(pages[page][1], 17),
        col("grow gap4", txt(t, "strong"), txt(n, "sub small")),
        ico("chevron-right", 15),
      ),
    ),
    txt("在交付概览按 / 搜索需求。点右上角展开图标可回到该需求上次打开的标签。", "muted small"),
    row(
      "wrap",
      btn("试用关机后调整 Bot", "guide.bot", {}, "btn sm", "server"),
      btn("试用鸿蒙联调", "tab.open", { id: "PG-248", kind: "device" }, "btn sm", "smartphone"),
      btn("试用多标签接管", "tab.open", { id: "PG-242", kind: "library" }, "btn sm", "layout-grid"),
    ),
    row(
      "wrap",
      btn("查看布局消息", "debug", {}, "btn", "braces"),
      btn("重置演练", "reset.ask", {}, "btn quiet danger", "rotate-ccw"),
    ),
  );
}
