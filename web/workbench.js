window.mountPaymentDesk = () => {
  const root = document.getElementById("paymentgo-workbench"),
    area = window.pgArea,
    unit = area.unit;
  const get = (id) => root.querySelector("#fw-" + id);
  const ico = (name) => '<i data-lucide="' + name + '" aria-hidden="true"></i>';
  const btn = (op, body, style = "", note = "", off = false) =>
    '<button type="button" data-do="' +
    op +
    '" class="' +
    style +
    '" ' +
    (note ? 'aria-label="' + note + '" data-tooltip="' + note + '" ' : "") +
    (off ? "disabled" : "") +
    ">" +
    body +
    "</button>";
  const tag = (s, type = "") => '<span class="fw-state ' + type + '">' + s + "</span>";
  const info = (msg, sym = "info") => '<div class="fw-hint">' + ico(sym) + "<span>" + msg + "</span></div>";
  const pair = (name, text) => '<div class="fw-chatline"><h4>' + name + "</h4><div>" + text + "</div></div>";
  const line = (icon, text) => '<div class="fw-line">' + ico(icon) + text + "</div>";
  const ports = [
    {
      name: "WiseDevOps",
      ico: "git-branch",
      host: "wise.example",
      path: "/story/482",
      identity: "研发协作",
      tint: "var(--blue)",
    },
    {
      name: "鸿蒙真机",
      ico: "smartphone",
      host: "lab.example",
      path: "/devices/HM-07",
      identity: "设备实验室",
      tint: "var(--pass)",
    },
    {
      name: "云服务",
      ico: "cloud",
      host: "cloud.example",
      path: "/traces/R218",
      identity: "云测试环境",
      tint: "var(--violet)",
    },
    {
      name: "埋点",
      ico: "radio",
      host: "events.example",
      path: "/events/claim",
      identity: "运营分析",
      tint: "var(--amber)",
    },
    {
      name: "Bot 平台",
      ico: "bot",
      host: "team.example",
      path: "/bots",
      identity: "本机与服务器",
      aliases: "日报 Bot 机器人 自动化",
      tint: "var(--blue)",
    },
    {
      name: "日志平台",
      ico: "logs",
      host: "logs.example",
      path: "/trace/R218",
      identity: "服务日志",
      tint: "var(--amber)",
      aliases: "log logs 日志查询 链路追踪",
      tool: "logs trace R218",
      summary: "R218 有两次请求，第二次重试被识别为重复请求。发券服务只发券一次。",
    },
    {
      name: "代码仓",
      ico: "git-fork",
      host: "git.example",
      path: "/payments/coupon",
      identity: "代码仓库",
      tint: "var(--violet)",
      aliases: "git repo 代码托管 仓库 合并请求",
      tool: "repo changes ST-482",
      summary: "关联变更有 3 项，客户端和发券服务已合入，埋点去重仍在评审。",
    },
    {
      name: "测试用例平台",
      ico: "list-checks",
      host: "cases.example",
      path: "/plan/ST-482",
      identity: "测试管理",
      tint: "var(--pass)",
      aliases: "case 用例库 质量 测试计划",
      tool: "cases list ST-482",
      summary: "3 条关联用例中，2 条通过，1 条埋点验收失败。HM-07 的端侧断言已通过。",
    },
    {
      name: "WiseDBA",
      ico: "database",
      host: "wisedba.example",
      path: "/changes/ST-482",
      identity: "数据库工单",
      tint: "var(--blue)",
      aliases: "DBA 数据库 变更 工单",
      tool: "wisedba status ST-482",
      summary: "测试环境有 2 条已完成的变更，另有 1 条待评审。这里只查询工单状态。",
    },
    {
      name: "Google",
      ico: "search",
      host: "www.google.com",
      path: "/",
      identity: "公开搜索",
      tint: "var(--blue)",
      aliases: "谷歌 web 搜索",
      external: true,
    },
    {
      name: "Bilibili",
      ico: "tv-minimal-play",
      host: "www.bilibili.com",
      path: "/",
      identity: "视频学习",
      tint: "light-dark(#b3336a,#ff9bc5)",
      aliases: "哔哩哔哩 b站 bilibili 视频",
      external: true,
    },
  ];
  const builtins = ports.length;
  const sections = ["研发", "测试", "运维", "运营", "团队", "运维", "研发", "测试", "运维", "外部", "外部"];
  const order = [0, 6, 7, 5, 8, 1, 2, 3, 4, 9, 10];
  const categories = ["全部", "收藏", "研发", "测试", "运维", "运营", "团队", "外部", "自定义"];
  let hub = "library",
    filter = "全部",
    term = "",
    pageIndex = 0,
    editing = -1,
    selectedTool = null,
    tabStart = 0;
  const stars = new Set([0, 7, 5]);
  const names = ["PRD", "SE 方案", "Story", "开发构建"];
  const roles = { qa: "测试", ops: "运营" };
  const clean = () => ({
    v: 2,
    role: window.memberUI.role,
    tabs: [0, 1, 2, 3].map((p, i) => ({ id: i + 1, p, w: 1, view: 2 })),
    at: 1,
    last: 4,
    window: 1,
    logins: ports.map(() => true),
    human: [],
    step: 0,
    paused: false,
    brain: false,
    adopt: false,
    mobile: 0,
    ping: 0,
    receipt: 0,
    sent: false,
    bot: true,
    time: "09:00",
    aud: "交付群",
    report: false,
    question: 0,
    offline: false,
    follow: true,
    remote: false,
    usb: false,
    morning: false,
    waiting: false,
    late: false,
  });
  const safe = (x) =>
    x &&
    x.v === 2 &&
    Array.isArray(x.tabs) &&
    (x.tabs.length ? x.tabs.some((t) => t.id === x.at) : x.at === null) &&
    x.tabs.every(
      (t) => ports[t.p] && Number.isInteger(t.id) && Number.isInteger(t.w) && Number.isInteger(t.view),
    ) &&
    Array.isArray(x.logins) &&
    ["qa", "ops"].includes(x.role) &&
    ["08:30", "09:00", "17:30"].includes(x.time) &&
    ["交付群", "运营群", "仅自己"].includes(x.aud) &&
    Number.isInteger(x.step) &&
    x.step >= 0 &&
    x.step <= 5;
  const read = (init) => (safe(init?.privateContent) ? init.privateContent : clean());
  function storedState() {
    try {
      return { privateContent: JSON.parse(localStorage.getItem(window.memberUI.deskKey)) };
    } catch (error) {
      console.warn("当前页面将使用临时工作区", error);
    }
  }
  let s = read(storedState()),
    modal = "",
    running = false,
    clock = 0,
    pingTimer = 0,
    prior = null,
    query = "";
  function restoreHub() {
    if (!validSessions(s.sessions)) {
      delete s.sessions;
      s.sessions = initialSessions();
      s.expertView = true;
      s.study = false;
      if (s.step > 0) for (let i = 0; i < Math.min(4, s.step); i++) workEvent(i);
      if (s.morning) serverReceipts();
    }
    if (typeof s.expertView !== "boolean") s.expertView = false;
    if (!validPlatform(s.platform)) {
      s.platform = initialPlatform();
      s.botPage = true;
      s.expertView = false;
    }
    if (!validBoard(s.board)) {
      s.board = initialBoard();
      s.issuePage = true;
      s.expertView = false;
      s.botPage = false;
    }
    if (!["lanes", "focus", "detail", "list"].includes(s.board.view)) s.board.view = "lanes";
    if (s.board.view === "focus" && s.board.alertOpen && !s.board.alert) {
      s.board.alertOpen = false;
      s.board.view = "lanes";
    }
    if (!Number.isInteger(s.board.expanded)) s.board.expanded = 0;
    if (!Number.isInteger(s.board.revealed)) s.board.revealed = 0;
    restoreRuns();
    if (
      !s.learn ||
      s.learn.v !== 1 ||
      !Number.isInteger(s.learn.step) ||
      s.learn.step < 0 ||
      s.learn.step > 7 ||
      !Number.isInteger(s.learn.node) ||
      s.learn.node < 0 ||
      s.learn.node > (s.learn.step && !s.learn.light ? 7 : 4) ||
      ![0, 1, 2].includes(s.learn.scope)
    )
      s.learn = firstTree();
    if (!s.portalPrefs) {
      s.remote = false;
      hub = "library";
    } else {
      hub = ["library", "opened", ""].includes(s.portalPrefs.hub) ? s.portalPrefs.hub : "library";
      stars.clear();
      s.portalPrefs.stars.forEach((k) => stars.add(k));
    }
    if (!s.tabs.length && !hub) hub = "library";
    while (s.logins.length < ports.length) s.logins.push(true);
  }
  let chat = [],
    draft = "";
  const escapeText = (value) =>
    value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  const cur = () => s.tabs.find((t) => t.id === s.at);
  const lookup = (p) =>
    s.tabs.find((t) => t.p === p && t.id === s.target?.[p]) || s.tabs.find((t) => t.p === p);
  const handle = (t) => "T" + String(t.id).padStart(2, "0");
  const activeP = () => Math.min(s.step, 3);
  const result = () => s.mobile === 2;
  const activeTab = () => (s.target?.[activeP()] === 0 ? undefined : lookup(activeP()));
  const mode = () => s.role === "qa";
  const item = () => (mode() ? "缺陷草稿" : "运营核对单");
  const pmark = (p) =>
    '<span style="color:' + ports[p].tint + ';display:inline-flex">' + ico(ports[p].ico) + "</span>";
  function save() {
    s.portalPrefs = { hub, stars: [...stars].filter((k) => k < builtins) };
    const stored = JSON.parse(JSON.stringify(s));
    stored.tabs = stored.tabs.filter((t) => t.p < builtins);
    stored.logins = stored.logins.slice(0, builtins);
    if (stored.at !== null && !stored.tabs.some((t) => t.id === stored.at)) {
      stored.at = stored.tabs[0]?.id ?? null;
      stored.portalPrefs.hub = "library";
    }
    try {
      localStorage.setItem(window.memberUI.deskKey, JSON.stringify(stored));
    } catch (error) {
      get("live").textContent = "无法保存演示数据";
      window.pgNotify?.("当前更改仅保留在本页");
    }
  }
  function show(msg = "") {
    paint();
    save();
    if (msg) get("live").textContent = msg;
  }
  function stop() {
    running = false;
    clearTimeout(clock);
  }
  function open(p, duplicate = false, focus = true) {
    let t = !duplicate && lookup(p);
    if (!t) {
      t = { id: ++s.last, p, w: cur()?.w ?? 1, view: 2 };
      s.tabs.push(t);
      if (s.at === null) s.at = t.id;
    }
    if (focus) {
      s.at = t.id;
      hub = "";
    }
    return t;
  }
  function table(head, rows) {
    return (
      '<div class="fw-listing" role="table" aria-label="' +
      head[0] +
      '">' +
      [head, ...rows]
        .map(
          (r, i) =>
            '<div role="row" class="fw-gridline">' +
            r
              .map(
                (v, j) =>
                  '<span role="' +
                  (i ? "cell" : "columnheader") +
                  '">' +
                  (j === 2 && i ? tag(v, r[3] || "") : v) +
                  "</span>",
              )
              .slice(0, 3)
              .join("") +
            "</div>",
        )
        .join("") +
      "</div>"
    );
  }
  function hero(icon, title, desc, op) {
    return (
      '<div class="fw-hero"><span class="fw-ico">' +
      ico(icon) +
      "</span><h3>" +
      title +
      '</h3><div class="fw-sub">' +
      desc +
      "</div>" +
      op +
      "</div>"
    );
  }
  function heading(kicker, title, subtitle, side = "") {
    return (
      '<div class="fw-heading"><div class="fw-clip"><div class="fw-sub">' +
      kicker +
      "</div><h2>" +
      title +
      '</h2><div class="fw-sub">' +
      subtitle +
      "</div></div>" +
      side +
      "</div>"
    );
  }
  function wise(t) {
    let pages = [
      [
        "PRD-128",
        "弱网领券体验",
        "验收目标 · 用户单次领取，权益和运营数据均只计一次",
        ["验收项", "期望结果", "状态"],
        [
          ["重复请求", "发券一次", "已评审", "ok"],
          ["领券成功提示", "成功页展示一次", "已评审", "ok"],
          ["运营转化统计", "成功事件仅一次", "已评审", "ok"],
        ],
      ],
      [
        "SE-46",
        "端云去重方案",
        "关联需求 PRD-128 · 以同一次领取请求关联端云记录",
        ["模块", "处理要求", "进度"],
        [
          ["鸿蒙客户端", "重试沿用请求编号", "已实现", "ok"],
          ["发券微服务", "相同请求只发券一次", "已实现", "ok"],
          ["运营事件", "按领取编号去重", "待验证", "warn"],
        ],
      ],
      [
        "ST-482",
        "弱网下重复领券校验",
        "PRD-128  /  SE-46  /  迭代 12  /  测试环境",
        ["子任务", "所属模块", "进度"],
        [
          ["ST-482A · 断网重试", "鸿蒙客户端", "已构建", "ok"],
          ["ST-482B · 发券去重", "发券微服务", "已部署", "ok"],
          [
            "ST-482C · 转化上报",
            "运营埋点",
            s.sent ? "已记录" : s.step >= 4 ? "异常" : "待验收",
            s.sent ? "blue" : s.step >= 4 ? "bad" : "warn",
          ],
        ],
      ],
      [
        "CI-318",
        "开发构建与部署",
        "关联 Story ST-482 · 验收版本 RC.8",
        ["构建对象", "构建号", "流水线"],
        [
          ["鸿蒙应用", "HAP 318", "通过", "ok"],
          ["coupon-service", "Build 217", "已部署", "ok"],
          ["event-collector", "Build 091", "已部署", "ok"],
        ],
      ],
    ][t.view];
    return (
      '<div class="fw-trail">' +
      names.map((x, i) => btn("view:" + i, x, t.view === i ? "fw-sel" : "")).join("") +
      "</div>" +
      heading(
        "WiseDevOps  /  " + pages[0],
        pages[1],
        pages[2],
        tag(s.sent ? "已回写" : s.step >= 4 ? "待处理" : "联调中", s.step >= 4 && !s.sent ? "warn" : "blue"),
      ) +
      table(pages[3], pages[4]) +
      (s.sent
        ? info(item() + "已关联 ST-482 · " + (mode() ? "BUG-067" : "OPS-067"), "circle-check")
        : s.step === 4
          ? btn("review", ico("file-check-2") + "查看" + item(), "fw-out")
          : info("验收用例 HM-07  ·  断网 5 秒后重连，核对发券次数与成功事件数。", "list-checks"))
    );
  }
  function phone() {
    const r = result(),
      busy = s.mobile === 1;
    return (
      heading(
        "设备实验室  /  端侧自动化",
        "HarmonyOS 真机 07",
        "设备 H-07 · 演示连接 · HAP 318",
        tag(busy ? "执行中" : "在线", "ok"),
      ) +
      '<div class="fw-banner"><div class="fw-tile"><span class="fw-ico">' +
      ico("smartphone") +
      '</span><div><h3>HM-07 · 弱网领券</h3><div class="fw-sub">断网 → 重连 → 重试 → 校验成功页</div></div></div></div>' +
      table(
        ["通信方向", "消息", "设备回执"],
        [
          ["PC → 真机", "运行 HM-07", s.mobile ? "已下发" : "待下发", s.mobile ? "blue" : ""],
          ["真机 → PC", "用例接收确认", s.mobile ? "已接收" : "等待中", s.mobile ? "ok" : ""],
          ["真机 → PC", "成功页展示次数", r ? "1 次" : "等待中", r ? "ok" : ""],
        ],
      ) +
      '<div class="fw-row">' +
      btn(
        "phone",
        ico("play") + (r ? "已执行用例" : busy ? "等待回执" : "下发测试用例"),
        "fw-out",
        "",
        s.mobile > 0 || running || !mode(),
      ) +
      btn("ping", ico("send") + (s.ping ? "查看分析请求" : "模拟真机主动提问"), "fw-link", "", !r) +
      "</div>" +
      (s.ping
        ? info(
            s.receipt
              ? "PC 已回复真机 · 已收到两次上报，正在核对服务端记录。"
              : "真机请求分析 · 成功页只出现一次，为何有两次埋点？",
            "message-circle",
          )
        : r
          ? info("真机回执 · 请求 R218，端侧用例通过。", "check")
          : !mode()
            ? info("运营工作区可查看已有的真机回执。")
            : "")
    );
  }
  function cloud() {
    return (
      heading(
        "云端测试环境  /  服务调用",
        "微服务调用记录",
        "请求 R218 · 同一领取编号 · 重试 1 次",
        tag("已完成", "ok"),
      ) +
      table(
        ["服务", "调用结果", "检查"],
        [
          ["api-gateway", "接收 2 次请求", "重试", "blue"],
          ["coupon-service", "实际发券 1 次", "通过", "ok"],
          ["event-collector", "成功事件 2 条", "待核对", "warn"],
        ],
      ) +
      info("服务端只发放了 1 张券。两条事件需要与埋点规则一起核对。", "scan-search")
    );
  }
  function metrics() {
    return (
      heading(
        "运营分析  /  埋点验收",
        "领券成功事件",
        "事件 coupon_claim_success · 编号 R218",
        tag("重复上报", "bad"),
      ) +
      table(
        ["检查项", "期望 / 实际", "结论"],
        [
          ["成功事件次数", "1 / 2", "异常", "bad"],
          ["活动字段", "A12 / A12", "通过", "ok"],
          ["渠道字段", "应用内 / 应用内", "通过", "ok"],
        ],
      ) +
      info(
        "同一编号下有 2 条成功事件。原始事件多计 1 次，最终报表是否受影响还需核对去重口径。",
        "triangle-alert",
      ) +
      (s.step === 4 ? btn("review", ico("file-check-2") + "预览" + item(), "fw-out") : "")
    );
  }
  function bot() {
    return (
      heading(
        "PaymentGo / 自动化",
        "Bot 平台",
        "本机和服务器上的 Bot 统一管理",
        tag(s.platform.items.length + " 个 Bot", "blue"),
      ) +
      info("查看运行位置、启停状态、定时规则和每个 Bot 的会话。", "bot") +
      btn("bots", ico("bot") + "打开 Bot 平台", "fw-main")
    );
  }
  function enterHub(next) {
    hub = next;
    term = "";
    filter = "全部";
    pageIndex = 0;
    editing = -1;
    selectedTool = null;
  }
  function tabCapacity() {
    return Math.max(1, Math.floor((get("web").clientWidth - 204) / 118));
  }
  let lastCapacity = 0;
  function navStrip(t = cur(), tabs = s.tabs.filter((x) => x.w === t?.w)) {
    const maxTabs = (lastCapacity = tabCapacity());
    const i = tabs.findIndex((x) => x.id === t?.id);
    tabStart = Math.max(0, Math.min(i, Math.max(tabStart, i - maxTabs + 1), tabs.length - maxTabs));
    const shown = tabs.slice(tabStart, tabStart + maxTabs);
    const strip = shown
      .map((x) => {
        const a = ports[x.p],
          owner = running && activeTab()?.id === x.id;
        return (
          '<span class="fw-tab ' +
          (!hub && x.id === t.id ? "chosen" : "") +
          '">' +
          btn(
            "tab:" + x.id,
            pmark(x.p) + '<span class="pg-short">' + a.name + "</span>" + (owner ? ico("bot") : ""),
            "",
            a.name + " · " + handle(x),
          ) +
          btn(
            "close:" + x.id,
            ico("x"),
            "fw-x",
            owner ? "请先暂停 DSH 任务，再关闭 " + handle(x) : "关闭 " + handle(x),
            owner,
          ) +
          "</span>"
        );
      })
      .join("");
    return (
      '<nav class="pg-head" aria-label="工作区标签">' +
      btn("home", ico("layout-grid") + "门户库", hub === "library" ? "pg-hot" : "") +
      strip +
      btn("add", ico("plus"), "fw-icon", "新建标签页") +
      btn(
        "opened",
        ico("panels-top-left") + '<span class="pg-opened">全部 ' + s.tabs.length + "</span>",
        "pg-counter " + (hub === "opened" ? "pg-hot" : ""),
        "查看所有窗口的标签",
      ) +
      "</nav>"
    );
  }
  function tile(p) {
    const a = ports[p],
      star = stars.has(p),
      count = s.tabs.filter((x) => x.p === p).length;
    const sub = count
      ? "已打开 " + count + " 页"
      : a.external
        ? "外部网站"
        : a.custom
          ? a.imported
            ? "浏览器导入"
            : "自定义门户"
          : a.identity;
    return (
      '<div class="pg-tile">' +
      btn(
        "new:" + p,
        '<span class="fw-ico" style="--tint:' +
          a.tint +
          '">' +
          pmark(p) +
          '</span><span class="pg-text"><span class="pg-short pg-title">' +
          a.name +
          '</span><span class="pg-short pg-desc">' +
          sub +
          "</span></span>",
        "pg-entry",
        "新标签打开 " + a.name,
        s.offline && p !== 4,
      ) +
      '<button type="button" class="pg-star" aria-label="' +
      (star ? "取消收藏 " : "收藏 ") +
      a.name +
      '" data-do="star:' +
      p +
      '" aria-pressed="' +
      star +
      '">' +
      ico("star") +
      "</button></div>"
    );
  }
  function tabrow(t) {
    const a = ports[t.p],
      lock = running && activeTab()?.id === t.id;
    return (
      '<div class="pg-tile">' +
      btn(
        "tab:" + t.id,
        '<span class="fw-ico" style="--tint:' +
          a.tint +
          '">' +
          pmark(t.p) +
          '</span><span class="pg-text"><span class="pg-title pg-short">' +
          a.name +
          " · " +
          handle(t) +
          '</span><span class="pg-desc pg-short">窗口 ' +
          t.w +
          " · " +
          a.host +
          (t.p === 0 ? " / " + names[t.view] : a.path) +
          "</span></span>",
        "pg-entry",
        "切换到 " + handle(t) + " · " + a.name,
      ) +
      (lock
        ? tag("运行中", "ok")
        : s.human.includes(t.id)
          ? tag("接管中", "warn")
          : s.target?.[t.p] === t.id
            ? tag("DSH", "blue")
            : "") +
      btn(
        "drop:" + t.id,
        ico("x"),
        "fw-icon",
        lock ? "请先暂停 DSH 任务，再关闭 " + handle(t) : "关闭标签 " + handle(t),
        lock,
      ) +
      "</div>"
    );
  }
  function results() {
    const opened = hub === "opened",
      q = term.trim().toLowerCase(),
      match = (p, suffix = "") => {
        const a = ports[p];
        return [a.name, a.host, a.path, a.identity, a.aliases, sections[p], suffix]
          .join(" ")
          .toLowerCase()
          .includes(q);
      };
    const list = opened
      ? s.tabs.filter((t) => match(t.p, handle(t) + " 窗口 " + t.w + " " + (t.p === 0 ? names[t.view] : "")))
      : order.filter(
          (p) =>
            !ports[p].removed &&
            (filter === "全部" || (filter === "收藏" && stars.has(p)) || sections[p] === filter) &&
            match(p),
        );
    const per = opened ? 6 : 12,
      total = Math.max(1, Math.ceil(list.length / per));
    pageIndex = Math.max(0, Math.min(total - 1, pageIndex));
    const segment = list.slice(pageIndex * per, pageIndex * per + per);
    const filters = opened
      ? ""
      : '<div class="pg-filters">' +
        categories.map((v, i) => btn("group:" + i, v, filter === v ? "pg-current" : "")).join("") +
        "</div>";
    const grid =
      opened && !s.tabs.length
        ? hero(
            "panels-top-left",
            "暂无打开的标签",
            "从门户库选择页面即可打开新标签。",
            btn("home", "返回门户库", "fw-out"),
          )
        : list.length
          ? '<div class="pg-grid ' +
            (opened ? "pg-list" : "") +
            '">' +
            segment.map(opened ? tabrow : tile).join("") +
            "</div>"
          : hero(
              "search-x",
              q ? "没有匹配项" : filter === "收藏" ? "还没有收藏" : "暂无门户",
              opened ? "可以搜索标签编号、窗口或网址。" : "试试其他分类，或添加一个网址。",
              opened ? btn("home", "返回门户库", "fw-out") : btn("create", "添加门户", "fw-out"),
            );
    const pages =
      total === 1
        ? ""
        : '<div class="pg-arrow">' +
          btn("prev", ico("chevron-left"), "fw-out", "上一页", !pageIndex) +
          '<span class="fw-sub">' +
          (pageIndex + 1) +
          " / " +
          total +
          "</span>" +
          btn("nextpage", ico("chevron-right"), "fw-out", "下一页", pageIndex === total - 1) +
          "</div>";
    get("lookup").innerHTML =
      filters +
      grid +
      '<div class="pg-footer"><span class="pg-caption" aria-live="polite">' +
      list.length +
      (opened ? " 个标签" : " 个门户") +
      "</span>" +
      pages +
      (opened
        ? btn("home", "新开门户", "fw-link")
        : btn(
            "bundle",
            ico("panels-top-left") + "打开研发联调组",
            "fw-link",
            "一次打开 WiseDevOps、代码仓、测试用例平台、日志平台与 WiseDBA",
            s.offline,
          )) +
      "</div>";
  }
  const portalLibrary = window.createPortalLibrary({
    ports,
    sections,
    order,
    stars,
    escapeText,
    ico,
    btn,
    state: () => s,
    current: () => cur()?.p,
    blocked: () =>
      !!(
        root.hidden ||
        s.offline ||
        s.remote ||
        hub ||
        s.issuePage ||
        s.expertView ||
        s.botPage ||
        modal ||
        running ||
        s.human.includes(cur()?.id) ||
        document.querySelector("dialog[open]")
      ),
    attach: (p) => {
      enterHub("");
      open(p, true);
      show("已导入选中的门户入口");
    },
    redraw: () => show(),
  });
  function shelf() {
    const opened = hub === "opened";
    return (
      '<section class="pg-shelf"><div class="fw-heading"><h2>' +
      (opened ? "所有窗口的标签" : "门户库") +
      "</h2>" +
      '<div class="fw-row hub-actions">' +
      (opened
        ? ""
        : btn("browser-manage", ico("history") + "浏览器资料", "fw-link", "", s.offline) +
          btn("import-browser", ico("download") + "从浏览器导入", "fw-out", "", s.offline)) +
      btn(opened ? "home" : "create", ico("plus") + (opened ? "新标签页" : "添加门户"), "fw-main") +
      "</div>" +
      "</div>" +
      '<div class="pg-searchblock"><label class="pg-search">' +
      ico("search") +
      '<input id="fw-find" type="search" autocomplete="off" value="' +
      escapeText(term) +
      '" aria-label="搜索门户或标签" placeholder="' +
      (opened ? "搜索名称、网址或标签编号，例如 T05" : "搜索门户名称、网址或别名") +
      '"></label>' +
      (opened
        ? btn("merge", "合并窗口", "fw-out", "", new Set(s.tabs.map((t) => t.w)).size < 2)
        : btn("opened", ico("list") + "已打开 " + s.tabs.length, "fw-out")) +
      '</div><div id="fw-lookup"></div></section>'
    );
  }
  function portalContent(t) {
    const p = t.p,
      a = ports[p],
      name = a.name;
    if (a.external || a.custom) {
      return (
        heading(
          a.custom ? "我的门户" : "外部网站",
          name,
          a.host + a.path,
          tag(a.imported ? "浏览器导入" : "仅浏览"),
        ) +
        (a.imported
          ? '<div id="sample-revision"></div>'
          : hero(
              a.ico,
              name + " · 页面预览",
              "这是模拟标签页，不会访问该网址。",
              btn("new:" + p, ico("copy-plus") + "再开一页", "fw-out"),
            )) +
        '<div class="fw-row">' +
        (a.imported ? btn("new:" + p, ico("copy-plus") + "再开一页", "fw-out") : "") +
        btn("fav:" + p, ico("star") + (stars.has(p) ? "取消收藏" : "加入收藏"), "fw-out") +
        (a.custom
          ? (a.imported ? "" : btn("edit:" + p, "编辑门户", "fw-out")) +
            btn("remove:" + p, a.removed ? "重新加入门户库" : "移出门户库", "fw-link")
          : "") +
        "</div>"
      );
    }
    const detail = {
      5: [
        "服务日志 · R218",
        ["时间", "模块", "事件"],
        [
          ["10:02:11.203", "网关", "请求已接收", "ok"],
          ["10:02:11.486", "发券服务", "发券完成", "ok"],
          ["10:02:16.107", "发券服务", "重复请求", "warn"],
        ],
        "汇总请求日志",
      ],
      6: [
        "代码变更 · ST-482",
        ["合并请求", "代码仓", "状态"],
        [
          ["!318 断网重试", "应用端", "已合入", "ok"],
          ["!217 发券去重", "发券服务", "已合入", "ok"],
          ["!091 埋点校验", "事件采集", "评审中", "blue"],
        ],
        "汇总合并请求",
      ],
      7: [
        "领券验收 · ST-482",
        ["用例", "检查项", "结果"],
        [
          ["HM-07", "页面展示", "通过", "ok"],
          ["API-26", "发券次数", "通过", "ok"],
          ["EV-12", "成功埋点", "失败", "bad"],
        ],
        "汇总用例结果",
      ],
      8: [
        "数据库变更 · ST-482",
        ["工单", "测试环境", "状态"],
        [
          ["DB-102", "领取记录表", "已完成", "ok"],
          ["DB-105", "查询索引", "已完成", "ok"],
          ["DB-109", "事件归档", "待评审", "warn"],
        ],
        "查询变更进度",
      ],
    }[p];
    const bound = s.target?.[p] === t.id;
    return (
      heading(name + " / 示例项目", detail[0], "弱网领券 · 测试环境", tag("只读", "blue")) +
      table(detail[1], detail[2]) +
      '<div class="pg-flow"><div class="fw-flex"><h4>DSH · ' +
      handle(t) +
      "</h4>" +
      btn("read:" + t.id, ico("bot") + detail[3], "fw-main", "", s.human.includes(t.id) || running) +
      "</div>" +
      '<code class="fw-command">paymentgo ' +
      a.tool +
      " --tab " +
      handle(t) +
      "</code>" +
      (selectedTool === t.id && bound
        ? '<div aria-live="polite">' + info(a.summary, "circle-check") + "</div>"
        : '<span class="fw-sub">只在选定标签中演示，不会修改平台数据。</span>') +
      "</div>"
    );
  }
  function web() {
    const t = cur();
    const windows = Array.from(new Set(s.tabs.map((x) => x.w))).sort((a, b) => a - b);
    const tabs = s.tabs.filter((x) => x.w === t?.w);
    const bars =
      windows.length > 1
        ? '<div class="fw-windows">' +
          windows
            .map((w) =>
              btn(
                "win:" + w,
                ico("panels-top-left") + "窗口 " + w + " · " + s.tabs.filter((t) => t.w === w).length + " 页",
                t.w === w ? "fw-sel" : "",
              ),
            )
            .join("") +
          btn("merge", "合并窗口", "fw-link") +
          "</div>"
        : "";
    const roof = navStrip(t, tabs);
    if (hub || !t) {
      get("web").innerHTML = bars + roof + shelf();
      results();
      return;
    }
    const p = t.p,
      a = ports[p],
      hold = s.human.includes(t.id),
      owned = activeTab()?.id === t.id && running;
    const locked = s.offline && p !== 4;
    const browse = a.external || a.custom;
    const detached = s.target?.[p] === 0;
    const bind =
      !browse && p !== 4 && (detached || s.tabs.filter((x) => x.p === p).length > 1)
        ? '<div class="fw-flex">' +
          (detached
            ? tag("原操作页已关闭", "warn")
            : lookup(p) === t
              ? tag(handle(t) + " 是 " + a.name + " 的 DSH 操作页", "blue")
              : tag("当前目标 " + handle(lookup(p)), "")) +
          (detached || lookup(p) !== t
            ? btn("bind", "指定 " + handle(t) + " 给 DSH", "fw-out", "", running || locked || hold)
            : "") +
          "</div>"
        : "";
    const addr =
      '<div class="fw-addr"><span class="fw-url">' +
      ico("globe") +
      "<span>" +
      handle(t) +
      " · " +
      a.host +
      (p === 0 ? ["/prd/128", "/se/46", "/story/482", "/build/318"][t.view] : a.path) +
      "</span></span>" +
      (browse && !a.imported
        ? ""
        : btn(
            "identity",
            ico("circle-user-round") + (s.logins[p] ? "模拟已登录" : "模拟待登录"),
            s.logins[p] ? "" : "warn",
            "门户登录管理",
          )) +
      btn("pop", ico("external-link") + "移到新窗口", "", "模拟独立窗口", tabs.length < 2) +
      (p === 4 || browse
        ? ""
        : btn(
            "hold",
            ico(hold ? "bot" : "hand") + (hold ? "交还 DSH" : owned ? "暂停并接管" : "人工接管"),
            hold ? "fw-sel" : "fw-out",
            "",
            locked || !s.logins[p],
          )) +
      "</div>";
    let body = locked
      ? hero(
          "monitor-off",
          "本机已离线",
          "可继续查看服务器 Bot 的日报和交互。",
          btn("offline", "恢复 PC 在线", "fw-main"),
        )
      : (!browse || a.imported) && !s.logins[p]
        ? hero(
            "lock-keyhole",
            a.name + " · " + (a.imported ? portalLibrary.note(p) : "登录已失效"),
            a.imported
              ? "在专用窗口完成登录后才能刷新。这里仅演示状态，不连接门户。"
              : "数据更新已暂停，请在专用窗口完成登录后继续。",
            btn("login", a.imported ? "模拟本人登录" : "模拟本人重新登录", "fw-main") +
              (a.imported ? btn("remove:" + p, "移出门户库", "fw-link") : ""),
          )
        : p < 5
          ? [wise, phone, cloud, metrics, bot][p](t)
          : portalContent(t);
    get("web").innerHTML =
      bars +
      roof +
      addr +
      portalLibrary.zone(p) +
      '<div class="fw-body">' +
      bind +
      (hold && s.logins[p] && !locked
        ? info(handle(t) + " 由你操作，DSH 已暂停在此标签上的操作。", "hand")
        : "") +
      body +
      '<div class="fw-quick">' +
      (p === 4
        ? btn("back", "返回 Story", "fw-out", "", s.offline)
        : btn("bots", ico("bot") + "Bot 平台", "fw-out")) +
      (p === 4 ? "" : btn("issuePortal", ico("circle-plus") + "创建 Issue", "fw-out", "", locked)) +
      (p !== 1 ? btn("goto:1", ico("smartphone") + "真机通信", "fw-link", "", s.offline) : "") +
      '<span class="fw-fill"></span>' +
      btn("catalog", ico("terminal") + "工具目录", "fw-link") +
      "</div></div>";
    portalLibrary.paint();
  }
  function scriptRows() {
    return [
      ["对照 PRD、SE 与 Story", "ST-482 · RC.8 构建通过", "wise inspect ST-482"],
      [
        mode() ? "下发鸿蒙用例 HM-07" : "查看鸿蒙用例回执",
        "成功页展示 1 次",
        mode() ? "device run HM-07 --device H-07" : "device result HM-07",
      ],
      ["关联云端微服务", "1 次发券 · 2 条事件", "cloud trace R218"],
      ["核对运营埋点", "成功事件重复上报", "events check R218"],
    ];
  }
  function command(k) {
    const t = lookup(k);
    if (s.target?.[k] === 0) return "等待指定 " + ports[k].name + " 标签";
    return "paymentgo " + scriptRows()[k][2] + " --tab " + (t ? handle(t) : "auto");
  }
  function problem() {
    let t = activeTab();
    if (s.offline) return "PC 已离线";
    const dest = s.step >= 4 ? 0 : activeP();
    if (s.target?.[dest] === 0) return "重新指定 " + ports[dest].name + " 标签";
    if (s.step >= 4)
      return !s.logins[0]
        ? "WiseDevOps 需要登录"
        : s.human.includes(lookup(0)?.id)
          ? handle(lookup(0)) + " 等待交还"
          : "";
    if (!s.logins[activeP()]) return ports[activeP()].name + " 需要登录";
    if (s.human.includes(t?.id) && s.step < 4) return handle(t) + " 等待交还";
    return "";
  }
  function flow() {
    const k = s.step,
      problemText = problem(),
      complete = k === 5,
      wait = k === 4;
    const title = s.offline
      ? "本机离线"
      : complete
        ? "已完成"
        : problemText
          ? "等待处理"
          : running
            ? "运行中"
            : wait
              ? "待确认"
              : s.paused
                ? "已暂停"
                : "就绪";
    let conversation =
      '<div class="fw-dialogue"><div class="fw-agent">' +
      (mode()
        ? "联调 ST-482，跑鸿蒙弱网领券用例，核对发券和埋点，生成缺陷草稿。"
        : "核对 ST-482 的真机回执、实际发券和转化上报，整理运营核对单。") +
      "</div>" +
      (s.brain
        ? '<div class="fw-reply"><div class="fw-sub">团队大脑 · 服务器</div>建议用领取编号关联端云，检查上报重复与实际发券。' +
          (s.adopt
            ? '<div class="fw-sub ok">PC 已采纳 · 按领取编号分组</div>'
            : btn("adopt", "采纳到核对单", "fw-link", "", complete || s.offline)) +
          "</div>"
        : "") +
      (s.ping
        ? '<div class="fw-reply"><div class="fw-sub">真机 H-07</div>已展示一次，能帮我核对上报吗？' +
          (s.receipt
            ? '<div class="fw-sub ok">PC 已回复 · 设备已收悉</div>'
            : btn("respond", "回复真机", "fw-link", "", s.offline)) +
          "</div>"
        : "") +
      "</div>";
    let steps =
      '<div class="fw-steps">' +
      scriptRows()
        .map((r, i) => {
          const done = i < k,
            now = i === k;
          return (
            '<div class="fw-step"><div class="fw-number ' +
            (done ? "done" : now ? "now" : "") +
            '">' +
            (done ? ico("check") : i + 1) +
            "</div><div><h4>" +
            r[0] +
            '</h4><div class="fw-sub ' +
            (done && i === 3 ? "bad" : "") +
            '">' +
            (done
              ? r[1]
              : now && running
                ? "执行中…"
                : (lookup(i) ? handle(lookup(i)) + " · " : "") + ports[i].name) +
            "</div></div></div>"
          );
        })
        .join("") +
      "</div>";
    const showingRead = !hub && selectedTool === cur().id && s.target?.[cur().p] === selectedTool && !running;
    let cmd = showingRead
      ? "paymentgo " + ports[cur().p].tool + " --tab " + handle(cur())
      : k < 4
        ? command(k)
        : wait
          ? "paymentgo wise draft ST-482 --preview"
          : "paymentgo wise status ST-482";
    let terminal =
      '<div class="fw-terminal"><div class="fw-row">' +
      ico("terminal") +
      (showingRead ? "当前门户 · 已模拟查询" : "联调 CLI 预览 · 模拟") +
      "</div><code><b>› </b>" +
      cmd +
      "</code></div>";
    let actions = s.offline
      ? btn("offline", "恢复 PC 在线", "fw-out")
      : complete
        ? btn("review", "查看回写结果", "fw-out") + btn("again", "再演示一次", "fw-main")
        : running
          ? btn("pause", ico("pause") + "暂停任务", "fw-out") +
            btn("take", ico("hand") + "接管当前步骤", "fw-main")
          : problemText
            ? btn("fix", problemText, "fw-main")
            : wait
              ? btn("review", ico("file-check") + "确认前预览" + item(), "fw-main")
              : btn("next", "单步", "fw-out") +
                btn("go", ico("play") + (k || s.paused ? "继续执行" : "运行演示"), "fw-main");
    get("flow").innerHTML =
      '<div class="fw-flex"><div class="fw-line"><span class="fw-ico">' +
      ico("monitor") +
      "</span><h3>本机 DSH</h3></div>" +
      tag(title, complete ? "ok" : running ? "blue" : problemText || wait ? "warn" : "") +
      "</div>" +
      sessionEntry(1) +
      conversation +
      '<div class="fw-flex">' +
      btn(
        "team",
        ico("brain-circuit") + (s.brain ? "团队大脑已加入" : "邀请团队大脑"),
        "fw-link",
        "",
        s.offline,
      ) +
      btn("follow", s.follow ? "跟随标签" : "后台执行", "fw-out", "切换是否自动跟随任务切换标签") +
      "</div>" +
      steps +
      terminal +
      '<div class="fw-actions">' +
      actions +
      "</div>";
  }
  function taskSummary() {
    if (!s.morning)
      return (
        "任务 S-482 已由服务器接收。02:00 核对云端埋点，02:15 调度" +
        (s.usb ? "本机 USB 真机。" : "实验室真机。")
      );
    if (s.waiting) return "云端检查完成，发现一条重复埋点。HM-07 还在等本机 USB 真机，暂时没有端侧结论。";
    return "ST-482 的成功页仅展示一次，服务端发券一次，埋点上报两次。端侧通过，埋点验收失败。";
  }
  function botAnswer(text) {
    if (/关机|开机|在线|离线|电脑|PC/i.test(text)) {
      if (s.waiting) return "需要开启 PC 并连接 USB 手机才能补跑 HM-07。服务器上的检查和对话不受影响。";
      if (s.morning) return "本次检查都已完成。PC 可以关机，我会继续在服务器上回复。";
      return s.usb
        ? "服务器会按时核对埋点和回复。真机是 USB 直连，需要等本机在线。"
        : "这次使用实验室真机。服务器已经接单，PC 可以关机，我也能继续回复。";
    }
    if (/时间|日报|几点|发送/.test(text))
      return (
        (s.bot ? "每日北京时间 " + s.time + "，发送至" + s.aud + "。" : "日报定时已关闭，仍可查询任务。") +
        (s.morning ? botDailyText() : "")
      );
    if (/为什么|重复|埋点|发券|多领/.test(text) && s.morning)
      return "请求 R218 有两条成功事件，但发券服务只发放一张券。转化报表是否多算还要核对去重规则。";
    if (/真机|设备|鸿蒙|手机/.test(text))
      return (
        (s.usb ? "H-07 接在个人 PC 上。" : "H-07 接在常在线的实验室节点上。") +
        (s.waiting ? "当前等待本机。" : s.morning ? "已收到 HM-07 回执，成功页展示一次。" : "02:15 开始执行。")
      );
    if (/进度|任务|结果|执行|完成|测试|跑|异常|用例|状态|482/.test(text)) return taskSummary();
    return "当前演示可以查 ST-482 进度、真机状态、关机影响和日报时间。";
  }
  function talk(text) {
    if (!text.trim() || !botUp(teamBot())) return;
    const key = /开机|关机|在线|离线|电脑|PC/i.test(text)
      ? 10
      : /重复|埋点|发券/.test(text)
        ? 4
        : /真机|鸿蒙|手机/.test(text)
          ? 2
          : /日报|发送|时间/.test(text)
            ? 9
            : detectTopic(text);
    askTopic(byId(2), key, { question: text.trim() });
    chat.push({ q: text.trim(), a: botAnswer(text), before: !s.morning });
    chat = chat.slice(-2);
    draft = "";
  }
  function serverView() {
    const h = s.morning,
      blocked = s.waiting,
      active = botUp(teamBot());
    const snapshot =
      h && s.platform.last ? s.platform.last : { time: s.time, to: s.aud, enabled: active, scheduled: s.bot };
    const target = s.usb ? "本机 USB 真机" : "实验室真机";
    const task = (time, sym, title, desc, status, tone) =>
      '<div class="fw-event"><time>' +
      time +
      '</time><span class="fw-ico">' +
      ico(sym) +
      "</span><div><h4>" +
      title +
      '</h4><div class="fw-sub">' +
      desc +
      "</div></div>" +
      tag(status, tone) +
      "</div>";
    const state = h ? (blocked ? "部分完成" : "执行结束") : "服务器已接单";
    const output =
      s.report && h
        ? '<div class="fw-botmsg"><div class="fw-sub">' +
          snapshot.time +
          " · 质量日报 · " +
          snapshot.to +
          "</div><h4>ST-482　弱网领券</h4><div>发券 1 次，成功事件 2 条。" +
          (blocked || s.late ? "USB 真机等待本机上线。" : "真机成功页展示 1 次。") +
          "</div></div>"
        : "";
    const messages = (before) =>
      chat
        .filter((x) => x.before === before)
        .map(
          (x) =>
            '<div class="fw-agent fw-question">' +
            escapeText(x.q) +
            '</div><div class="fw-botmsg">' +
            x.a +
            "</div>",
        )
        .join("");
    const summary = blocked
      ? s.offline
        ? "仅真机步骤等待本机。云端检查可继续执行。"
        : "PC 已上线，可单独补跑真机步骤。"
      : s.late
        ? "真机结果已补齐，原有记录保持不变。"
        : h
          ? "服务器已保存本次结果。PC 再上线时只同步记录。"
          : s.usb
            ? "PC 关机后，USB 真机步骤会等待。"
            : "任务使用在线实验室设备，不依赖个人 PC。";
    get("web").innerHTML =
      '<div class="fw-host">' +
      '<div class="fw-hostbar"><span class="fw-line">' +
      ico("monitor") +
      "本地 DSH</span>" +
      tag(s.offline ? "PC 已关机" : "PC 在线", s.offline ? "" : "ok") +
      btn("power", ico("power") + (s.offline ? "模拟 PC 开机" : "模拟 PC 关机"), "fw-out") +
      "</div>" +
      heading(
        "服务器 DSH  /  任务 S-482",
        "夜间端云回归",
        "WiseDevOps · ST-482　弱网领券",
        tag(state, blocked ? "warn" : "ok"),
      ) +
      '<div class="fw-stage"><label for="fw-device">鸿蒙用例 HM-07</label><select id="fw-device" ' +
      (h ? "disabled" : "") +
      '><option value="lab">实验室真机 · 独立在线</option><option value="usb">本机 USB 真机 · 依赖 PC</option></select></div>' +
      '<div aria-live="polite">' +
      task(
        "02:00",
        "cloud",
        "云端埋点核对",
        h ? "同一请求出现两条成功事件" : "微服务与事件平台",
        h ? "发现异常" : "已排程",
        h ? "warn" : "blue",
      ) +
      task(
        "02:15",
        "smartphone",
        "鸿蒙真机回归",
        h && !blocked ? target + " · 成功页展示 1 次" : target,
        blocked ? "等待本机" : s.late ? "补跑完成" : h ? "已通过" : "已排程",
        blocked ? "warn" : h ? "ok" : "blue",
      ) +
      task(
        snapshot.scheduled ? snapshot.time : "—",
        "send",
        "质量日报",
        snapshot.to + " · 北京时间",
        !snapshot.enabled ? "Bot 已停用" : !snapshot.scheduled ? "定时关闭" : h ? "已模拟发送" : "已排程",
        snapshot.enabled && snapshot.scheduled ? (h ? "ok" : "blue") : "",
      ) +
      "</div>" +
      info(summary, blocked ? "clock" : "server") +
      '<div class="fw-actions">' +
      (h
        ? btn("night", "再演示一晚", "fw-out") +
          (blocked && !s.offline ? btn("retryusb", "仅补跑真机", "fw-main") : "")
        : btn("schedule", ico("clock") + "定制日报", "fw-out", "", !active) +
          btn("morning", ico("fast-forward") + "模拟到次日", "fw-main")) +
      "</div></div>";
    get("device").value = s.usb ? "usb" : "lab";
    get("flow").innerHTML =
      '<div class="fw-heading"><div class="fw-row"><span class="fw-ico">' +
      ico("bot") +
      '</span><h3 class="fw-clip">' +
      botName(teamBot()) +
      "</h3></div>" +
      botStatus(teamBot()) +
      "</div>" +
      sessionEntry(2) +
      '<div class="fw-heading"><span class="fw-statusline">企业 IM · 模拟对话</span>' +
      btn("botLink:1", "管理 Bot", "fw-link") +
      "</div>" +
      '<div class="fw-chat" aria-live="polite">' +
      (h ? messages(true) : "") +
      (output || '<div class="fw-botmsg"><div class="fw-sub">服务器 DSH</div>' + taskSummary() + "</div>") +
      (s.late ? '<div class="fw-reply">补充回执 · HM-07 已通过，成功页展示一次。</div>' : "") +
      messages(!h) +
      '</div><div class="fw-chat">' +
      '<div class="fw-samples">' +
      ["现在进度如何？", "需要开机吗？", h ? "为什么重复？" : "日报几点发送？"]
        .map((q, i) => btn("quick:" + i, q, "fw-out", "", !active))
        .join("") +
      "</div>" +
      '<div class="fw-row"><input id="fw-im" aria-label="给团队 Bot 提问" maxlength="80" autocomplete="off" placeholder="' +
      (active ? "问任务进度或真机状态" : "请先在平台启用 Bot") +
      '" ' +
      (active ? "" : "disabled") +
      ">" +
      btn("message", ico("send") + "发送", "fw-main", "", !active) +
      "</div></div>";
    get("im").value = draft;
  }
  function firstTree() {
    return {
      v: 1,
      step: 0,
      node: 4,
      light: false,
      missing: false,
      local: false,
      guide: true,
      scope: 0,
      skipped: false,
      paused: false,
    };
  }
  const branches = [
    {
      title: "重复发生在哪一环？",
      owner: "主对话",
      parent: -1,
      case: 120,
      v: 2,
      previous: "H-871",
      method: "对照真机展示和实际发券数。",
      delta: "加入原始事件核验，单列报表影响。",
      fact: "成功页 1 次，发券 1 次，成功事件 2 条。报表影响待核实。",
    },
    {
      title: "端云联合核验",
      owner: "联调调度",
      parent: 0,
      case: 67,
      v: 1,
      previous: "H-542",
      method: "按同一领取编号拆成真机、发券、运营三个任务。",
      fact: "三份回执已按 R218 对齐，只有原始事件超过一次。",
    },
    {
      title: "成功页显示几次？",
      owner: "鸿蒙真机专家",
      parent: 1,
      case: 19,
      v: 3,
      previous: "H-223",
      method: "按操作序列核对断网重连后的界面断言。",
      fact: "HM-07 的真机回执记录成功页 1 次。",
    },
    {
      title: "实际发了几张券？",
      owner: "发券服务专家",
      parent: 1,
      case: 42,
      v: 2,
      previous: "H-736",
      method: "按领取编号核对发券结果，分开统计请求数和权益数。",
      fact: "服务端收到 2 次请求，重试已去重，实际发券 1 次。",
    },
    {
      title: "成功事件重复了吗？",
      owner: "运营埋点专家",
      parent: 1,
      case: 86,
      v: 1,
      previous: "H-612",
      method: "按时间窗口统计成功事件总数。",
      delta: "补充领取编号和事件名，排除同一时段的其他领取。",
      fact: "同一领取编号对应 2 条成功事件，统计侧去重结果未知。",
    },
    {
      title: "埋点交叉核验",
      owner: "运营埋点专家",
      parent: 4,
      case: 131,
      method: "先核对关联键，再查采集明细。两项齐全才判定重复。",
      fact: "关联键一致，采集窗口内有 2 条原始记录。",
    },
    {
      title: "是同一次领取吗？",
      owner: "链路专家",
      parent: 5,
      case: 29,
      v: 2,
      previous: "H-406",
      method: "比对首次请求和重试的领取编号。",
      fact: "两次请求引用同一领取编号 R218。",
    },
    {
      title: "采集了几条？",
      owner: "采集专家",
      parent: 5,
      case: 132,
      method: "在采集窗口结束后按领取编号和事件名查原始条数，缺回执则报告未知。",
      fact: "采集回执 EV-52 包含 2 条 coupon_claim_success。",
    },
  ];
  const tmark = (i) =>
    '<span aria-hidden="true" class="pg-symbol' + ([1, 5].includes(i) ? " pg-block" : "") + '"></span>';
  const tcase = (b, v) => "C" + b.case + " v" + v;
  const trun = (i) => "A-0" + (i + 1);
  const tnote = (title, body, voice = false) =>
    '<div class="pg-note' +
    (voice ? " pg-voice" : "") +
    '"><h4>' +
    title +
    "</h4><div>" +
    body +
    "</div></div>";
  const trule = (icon, title, body) =>
    '<div class="pg-rule">' +
    ico(icon) +
    '<div><div class="fw-sub">' +
    title +
    "</div>" +
    body +
    "</div></div>";
  const tbar = (...buttons) => '<div class="pg-do">' + buttons.join("") + "</div>";
  function peerContext(l) {
    const denied = l.scope !== 0;
    const picker =
      btn("scope:0", "同项目 · 弱网领券", l.scope === 0 ? "fw-sel" : "fw-out") +
      btn("scope:1", "其他项目", l.scope === 1 ? "fw-sel" : "fw-out") +
      btn("scope:2", "批量发券", l.scope === 2 ? "fw-sel" : "fw-out");
    const title = l.step === 7 ? "团队维护人" : "同事 B 的工作区";
    const question =
      l.scope === 2 ? "一次允许发多张券，如何核对活动权益？" : "这次重试也有两条成功事件，会不会发了两张券？";
    return (
      '<aside class="pg-tree" aria-label="' +
      title +
      '"><div class="fw-heading"><h3 class="fw-row">' +
      ico(l.step === 7 ? "server" : "monitor") +
      title +
      "</h3>" +
      tag(l.step === 7 ? "服务器 DSH" : "PC B · 新对话", "blue") +
      "</div>" +
      (l.step === 5 ? '<div class="fw-row">' + picker + "</div>" : "") +
      trule("message-circle", "这次的问题", question) +
      trule(
        "list-checks",
        "当前任务",
        l.scope === 1
          ? "不同项目 · 独立查询"
          : l.scope === 2
            ? "批量发券 · 每次可发多张"
            : "单次领取 · 预期一张券 · 重试沿用编号",
      ) +
      trule("book-open", "已采用的示例", l.step < 6 ? "无" : "C120 v3 · 端云联合核验") +
      (l.step >= 6
        ? trule(
            "file-check-2",
            "本次调研",
            l.step === 6 ? "B-01 · 待确认" : l.paused ? "B-01 · 待复核" : "B-01 · 已验收",
          )
        : "") +
      '<div class="pg-last">' +
      line("shield-check", denied ? "未下发团队内容" : "仅按本次任务的权限访问") +
      '<div class="fw-sub">同事 A 的会话、设备和原始日志均留在原工作区。</div></div></aside>'
    );
  }
  function studyView() {
    const l = s.learn,
      k = l.step,
      idx = l.node,
      b = branches[idx],
      count = k && !l.light ? 8 : 5,
      accepted = k >= 3;
    const current = k < 2 ? 0 : k === 2 ? 1 : k < 5 ? 2 : 3;
    const version = (x) => (accepted ? (x.v || 0) + (!x.v || x.delta ? 1 : 0) : x.v);
    const pending = (i) => k < 2 && ![2, 3, 6].includes(i);
    const tree = (i) => {
      const x = branches[i],
        v = version(x);
      const caption = v ? tcase(x, v) : "无案例";
      const desc = accepted ? trun(i) : x.previous || "未命中";
      const kids = branches.slice(0, count).flatMap((z, j) => (z.parent === i ? [tree(j)] : []));
      return (
        '<li><button type="button" class="pg-node" data-do="picknode:' +
        i +
        '" aria-pressed="' +
        (idx === i) +
        '" aria-label="' +
        x.title +
        "，" +
        caption +
        "，成功记录 " +
        desc +
        '">' +
        tmark(i) +
        "<span>" +
        x.title +
        '</span><span class="pg-id ' +
        (accepted ? "ok" : v ? "fw-sub" : "warn") +
        '">' +
        desc +
        "</span></button>" +
        (kids.length ? "<ul>" + kids.join("") + "</ul>" : "") +
        "</li>"
      );
    };
    const story =
      '<div class="pg-path"><div class="pg-story fw-fill"><h3>' +
      (k < 5
        ? '弱网领券核验　<span class="fw-sub">ST-482</span>'
        : k === 7
          ? "团队经验回流"
          : "领券验收　<span class=fw-sub>新任务</span>") +
      "</h3></div>" +
      ["递归调研", "逐级回传", "沉淀案例", "团队复用"]
        .map(
          (v, i) =>
            '<span class="fw-row ' +
            (i === current ? "blue" : "fw-sub") +
            '" ' +
            (i === current ? 'aria-current="step"' : "") +
            '><span class="fw-number ' +
            (i === current ? "now" : i < current ? "done" : "") +
            '">' +
            (i < current ? ico("check") : i + 1) +
            "</span>" +
            v +
            "</span>",
        )
        .join("") +
      "</div>";
    const legend =
      '<div class="fw-row fw-sub">' +
      tmark(0) +
      "决策问题　" +
      tmark(1) +
      '调研方案<span class="fw-fill"></span>' +
      (accepted ? "本次成功 ID" : "历史成功 ID") +
      "</div>";
    const graph =
      '<section class="pg-tree" aria-label="同事 A 的任务树"><div class="fw-heading"><h3 class="fw-row">' +
      ico("network") +
      "层级专家树</h3>" +
      tag("PC A · " + count + " 个节点", accepted ? "ok" : "blue") +
      "</div>" +
      legend +
      "<ul>" +
      tree(0) +
      "</ul>" +
      '<div class="pg-last">' +
      line("lock-keyhole", "主对话与子任务分开保存") +
      '<div class="fw-sub">' +
      (k < 2
        ? "主对话只等联调结果。各分支独立核对证据，逐级交回摘要。"
        : "主对话收到 1 份汇总。明细保留在各自的子任务，可按权限追查。") +
      "</div></div></section>";
    const origin = b.v ? tcase(b, b.v) + " · 成功 " + b.previous : "未命中历史案例";
    const change = b.v ? (b.delta ? "修订" : "追加成功记录") : "首次沉淀";
    const facts = pending(idx)
      ? l.missing
        ? "缺少采集回执，暂不判定"
        : "调研中"
      : k < 2
        ? "已取证"
        : accepted
          ? "已验收"
          : "待验收";
    const chain = [];
    for (let i = idx; i !== -1; i = branches[i].parent) chain.push(i === 0 ? "主对话" : trun(i));
    const route = idx
      ? '<div class="fw-row pg-route" aria-label="摘要逐级回传路径"><span>摘要回传</span>' +
        chain.map((t) => "<span>" + t + "</span>").join(ico("arrow-right")) +
        "</div>"
      : "";
    const node =
      '<div class="pg-nodeinfo"><div class="fw-heading"><span class="fw-row fw-sub">' +
      tmark(idx) +
      b.owner +
      " · " +
      trun(idx) +
      "</span>" +
      tag(facts, l.missing && pending(idx) ? "warn" : pending(idx) ? "blue" : "ok") +
      "</div><h2>" +
      b.title +
      "</h2>" +
      '<div class="fw-row"><span class="pg-id ' +
      (b.v ? "blue" : "warn") +
      '">' +
      origin +
      "</span>" +
      (accepted
        ? '<span class="fw-sub">→ ' +
          change +
          '</span><span class="pg-id ok">' +
          tcase(b, version(b)) +
          " · " +
          trun(idx) +
          "</span>"
        : "") +
      "</div>" +
      "<div>" +
      (b.v ? "原方法　" : "本次方法　") +
      b.method +
      "</div>" +
      (accepted && b.delta ? '<div class="blue">修订　' + b.delta + "</div>" : "") +
      (!pending(idx) ? '<div class="fw-sub">本次证据　' + b.fact + "</div>" : "") +
      route +
      "</div>";
    get("experts").innerHTML =
      story +
      '<div class="pg-space">' +
      (k >= 5 ? peerContext(l) : graph) +
      '<article class="pg-detail">' +
      (k >= 5 ? "" : node) +
      '<div class="pg-inspect">' +
      treePanel(l) +
      "</div></article></div>";
    const phase =
      k === 0
        ? "主任务已分派"
        : k === 1
          ? "已委派两层"
          : k >= 5
            ? "独立任务"
            : l.light
              ? "一层调研已回传"
              : "两层调研已回传";
    get("foot").innerHTML =
      tag(phase, "blue") +
      tag(
        k < 4
          ? "仅本机可见"
          : k === 4
            ? "团队待审核"
            : l.paused
              ? "团队已暂停推荐"
              : l.scope
                ? "无适用案例"
                : "支付测试组已发布",
        k >= 5 && !l.paused && !l.scope ? "ok" : "",
      ) +
      '<span class="fw-fill"></span>' +
      btn("replaytree", ico("rotate-ccw") + "重演案例", "fw-link") +
      "<span>模拟数据 · 无外部操作</span>";
  }
  function treePanel(l) {
    const guide = "先按领取编号确认实际发券数，再查运营上报。";
    const sample = "同一次领取，成功页 1 次、发券 1 次、原始事件 2 条。仅确认原始事件重复，报表影响待查。";
    switch (l.step) {
      case 0:
        return (
          '<div class="fw-heading"><h3>' +
          (l.light ? "运营专家可直接核验" : "运营专家需要继续拆题") +
          '</h3><div class="fw-row">' +
          btn("detailinput", "查明细", l.light ? "fw-out" : "fw-sel") +
          btn("briefinput", "已有汇总回执", l.light ? "fw-sel" : "fw-out") +
          "</div></div>" +
          '<div class="pg-budget"><div><div class="fw-sub">预估输入</div><strong>' +
          (l.light ? "680" : "12,400") +
          '</strong> tokens</div><div><div class="fw-sub">本轮可用</div><strong>3,200</strong> tokens</div><div><div class="fw-sub">回传上限</div><strong class="blue">320</strong> tokens</div></div>' +
          tnote("用户纠正", "“我说的重复是指运营上报。" + guide + "”", true) +
          (l.light
            ? trule(
                "file-check-2",
                "当前上下文足够",
                "汇总回执已含领取编号和事件条数，运营专家可在当前分支独立完成。",
              )
            : trule(
                "git-fork",
                "再派两个独立子任务",
                "链路专家核对领取编号，采集专家查事件条数。只带本题条件和验收标准。",
              )) +
          tbar(
            l.light
              ? btn("directreceipt", ico("check") + "直接核验并回传", "fw-main")
              : btn("spawnkids", ico("network") + "递归委派 2 个子任务", "fw-main"),
            btn("picknode:0", "看主问题", "fw-link"),
          )
        );
      case 1:
        return (
          "<h3>运营专家核对两份回执</h3>" +
          trule("check-circle-2", "链路专家 · A-07", "关联键相同，已排除不同领取。") +
          trule(
            l.missing ? "circle-alert" : "inbox",
            "采集专家 · A-08",
            l.missing ? "采集回执未到。当前分支没有成功 ID。" : "等待采集窗口结束，按同一编号和事件名查证。",
          ) +
          (l.missing
            ? info("保留已完成的分支。只重试 A-08，主任务暂缓验收。", "pause-circle")
            : info("明细留在子会话。采集专家交给运营专家复核，再由联调任务汇总。", "corner-left-up")) +
          tbar(
            btn("getreceipt", l.missing ? "重试采集并逐级回传" : "核对回执并逐级回传", "fw-main"),
            l.missing ? "" : btn("missreceipt", "模拟回执缺失", "fw-out"),
          )
        );
      case 2:
        return (
          "<h3>主对话收到的内容</h3>" +
          tnote("联调任务 A-02 · 只回传摘要", sample, true) +
          trule("file-check-2", "证据引用", "真机 HM-07、发券回执 R218、采集回执 EV-52。") +
          trule(
            "clipboard-check",
            "待确认",
            "调研查出了埋点异常。确认调研完成后，为每个通过核验的节点记一条成功记录，埋点用例仍为失败。",
          ) +
          tbar(
            btn("accepttree", ico("check") + "确认调研成功，保存到本机", "fw-main"),
            btn("recheck", l.light ? "退回运营复核" : "退回采集复核", "fw-out"),
          )
        );
      case 3: {
        const used = branches.slice(0, l.light ? 5 : 8);
        const fresh = used.filter((x) => !x.v).length,
          edits = used.filter((x) => x.delta).length;
        return (
          '<div class="fw-heading"><h3>本机已保存 ' +
          used.length +
          " 条成功记录</h3>" +
          tag(fresh + " 个新案例 · " + edits + " 个修订 · " + (used.length - fresh - edits) + " 个补证", "ok") +
          "</div>" +
          tnote("分享预览 · 仅支付测试组", sample) +
          '<label class="pg-check"><input id="fw-guide" type="checkbox" ' +
          (l.guide ? "checked" : "") +
          "><span>附上用户纠正的摘要</span></label>" +
          (l.guide ? '<div class="blue">' + guide + "</div>" : "") +
          '<div class="fw-sub">附带核验步骤和脱敏记录编号。完整会话、设备标识和日志明细留在本地。</div>' +
          (l.local ? info("已仅存本机，其他成员无法检索这次修订。", "lock-keyhole") : "") +
          tbar(
            btn("sharecase", ico("cloud-upload") + "提交团队大脑提炼", "fw-main"),
            l.local ? "" : btn("localcase", "仅存本机", "fw-out"),
          )
        );
      }
      case 4:
        return (
          '<div class="fw-heading"><h3>服务器 DSH · 案例审核</h3>' +
          tag("C120 v2 → v3", "blue") +
          "</div>" +
          trule("list-filter", "适用范围", "支付测试组 · 单次领券 · 重试沿用领取编号 · 采集窗口已结束。") +
          trule(
            "notebook-pen",
            "提炼要点 · IoT",
            "请求、实际权益、原始事件、最终报表分开核对。缺失的证据标为未知。",
          ) +
          (l.guide ? trule("message-square-text", "采纳的用户纠正", guide) : "") +
          tnote("候选工作流", "核对领取编号 → 对照真机与实际权益 → 核对事件 → 单列报表影响。", true) +
          tbar(btn("publishcase", "审核通过并发布 v3", "fw-main"), btn("withdrawcase", "撤回候选", "fw-out"))
        );
      case 5:
        return (
          '<div class="fw-heading"><h3>团队大脑 · 按题检索</h3>' +
          (!l.scope ? tag("支付测试组 · C120 v3", "ok") : tag("未命中", "warn")) +
          "</div>" +
          (l.scope === 1
            ? info("项目权限不匹配，未向 B 下发案例。", "lock-keyhole")
            : l.scope === 2
              ? info("一次可发多张券，单次领券案例不适用。继续独立调研。", "circle-alert")
              : trule("list-filter", "匹配条件", "项目授权、单次领券和重试关联条件均符合。") +
                (l.skipped
                  ? info("本次已跳过。新对话没有插入示例，成功记录数不变。", "circle-minus") +
                    tbar(btn("undodismiss", "重新查看建议", "fw-out"))
                  : tnote("团队示例 · Few-shot · C120 v3", sample, true) +
                    "<div>" +
                    (l.guide ? guide : "按同一领取编号复核真机、发券和采集结果。") +
                    " 缺少统计回执时保留疑问。</div>" +
                    tbar(
                      btn("applycase", ico("play") + "采用方法，复核新数据", "fw-main"),
                      btn("skipcase", "跳过示例", "fw-out"),
                    )))
        );
      case 6:
        return (
          "<h3>同事 B · 本次结果不同</h3>" +
          trule("files", "新证据 · B-01", "同一次领取，成功页 1 次、实际发券 2 次、原始事件 2 条。") +
          tnote("本次结论", "发现重复发券。需优先核对权益异常，再单独确认埋点口径。") +
          trule("message-square-plus", "同事 B 补充", "若实际权益超过预期，先通知发券服务负责人。") +
          tbar(
            btn("feedbackcase", "确认有效，回传修订建议", "fw-main"),
            btn("pausecase", "有争议，暂停推荐", "fw-out"),
          )
        );
      case 7:
        return (
          "<h3>团队案例 · C120</h3>" +
          (l.paused
            ? tnote("v3 已暂停推荐", "本次没有增加成功记录。保留原版与争议记录，等待维护人复核。")
            : tnote(
                "v3 已新增成功记录 B-01",
                "A-01 确认原始事件重复。B-01 使用同一方法，查出重复发券。",
                true,
              ) +
              trule(
                "git-pull-request",
                "v4 待审核 · v3 仍在使用",
                "若实际发券超出预期，优先交给发券服务负责人。",
              )) +
          tbar(btn("replaytree", "重新演练", "fw-out"), btn("pcview", "返回本地工作台", "fw-link"))
        );
    }
  }
  // Only approved examples and short, verifiable checks are available to a node.
  const topics = [
    ...branches.map((b) => ({ title: b.title, owner: b.owner })),
    { title: "报表多算了吗？", owner: "运营分析专家" },
    { title: "日报何时送达？", owner: "团队 Bot" },
    { title: "关机能继续执行吗？", owner: "服务器调度专家" },
    { title: "涉及哪些代码改动？", owner: "代码仓专家" },
    { title: "待明确的新问题", owner: "主对话" },
    { title: "分项核验", owner: "任务调度" },
    { title: "验收标准是什么？", owner: "产品与测试专家" },
  ];
  const examples = [
    [
      "C120 v2",
      "H-871",
      "弱网重试后看到了两次请求",
      "先分别检查成功页和已发放权益，暂不判断重复。",
      ["明确单次领取的预期权益。", "按领取编号分别核对端侧展示和发券结果。"],
    ],
    [
      "C67 v1",
      "H-542",
      "一次领取涉及客户端、云服务和运营",
      "拆成独立子题，按领取编号汇总。",
      ["给每个专家下发同一业务范围。", "核对各自回执，列出缺失项。"],
    ],
    [
      "C19 v3",
      "H-223",
      "页面重连后出现两次渲染",
      "核对展示断言，渲染次数不能代表成功次数。",
      ["确认同一操作序列。", "读取成功页断言，缺回执则待核实。"],
    ],
    [
      "C42 v2",
      "H-736",
      "同一编号有两次调用，第二次为重试",
      "若权益记录只有一条，实际只发了一张券。",
      ["按领取编号关联重试。", "核对实际发券流水，区分请求数和权益数。"],
    ],
    [
      "C86 v1",
      "H-612",
      "采集窗口中出现两条成功事件",
      "先按事件名统计。无关联键时不能判定重复。",
      ["核对采集窗口是否结束。", "统计成功事件的原始条数，标记待关联项。"],
    ],
    null,
    [
      "C29 v2",
      "H-406",
      "两次调用的领取编号一致",
      "同一领取下的重试可以一起核验。",
      ["比对领取编号与业务范围。", "编号不同则分别计算。"],
    ],
    null,
    [
      "C95 v2",
      "H-525",
      "采集两条，汇总表仅一条",
      "原始事件重复，报表已去重。",
      ["核对统计日期和汇总窗口。", "比对去重键与入表条数，缺报表回执则待核实。"],
    ],
    [
      "C71 v2",
      "H-357",
      "定时日报已生成，尚无投递回执",
      "报告生成成功，送达状态未知。",
      ["核对计划、收件组与执行记录。", "按投递回执确认送达，避免重复发送。"],
    ],
    [
      "C53 v1",
      "H-248",
      "PC 已关机，任务依赖本机 USB",
      "服务器可继续云端步骤，USB 步骤等待上线。",
      ["查询服务器接单记录。", "区分云端资源、实验室真机和本机设备。"],
    ],
    [
      "C56 v2",
      "H-458",
      "代码已合入，测试环境仍运行旧构建",
      "尚不能确认修复已生效。",
      ["按 Story 查关联变更。", "检查部署版本与合入版本是否一致。"],
    ],
    null,
    [
      "C34 v1",
      "H-198",
      "一次追问里有两种独立证据",
      "把可独立验收的部分分别派题。",
      ["保留目标和验收条件。", "只汇总已有证据与未决项。"],
    ],
    [
      "C20 v1",
      "H-309",
      "一次点击后断网重试",
      "成功提示、实际权益和成功事件均应只计一次。",
      ["确定本次 PRD 与 Story 版本。", "分项列出预期值，逐项验收。"],
    ],
    [
      "C94 v1",
      "H-904",
      "同一时间窗里有两条成功事件，领取编号不同",
      "两次独立领取，不能据此判定重复。",
      ["将事件名与领取编号作为关联条件。", "按同一领取编号计数，报表去重另行核验。"],
    ],
    [
      "C120 v3",
      "A-01",
      "同一领取，发券一次，成功事件两条",
      "确认原始事件重复，报表影响仍待核实。",
      ["按编号核对成功页与权益。", "检查原始事件，再单独核验报表。"],
    ],
    [
      "C132 v1",
      "",
      "同一领取编号在采集窗口内有两条成功事件",
      "可判定原始事件重复，报表结果未知。",
      ["确认窗口已结束且领取编号相同。", "按事件名核对原始记录，再索取汇总回执。"],
    ],
  ];
  const knownFacts = branches
    .map((b) => b.fact)
    .concat([
      "尚无汇总表回执，报表影响未知。",
      "日报已生成，缺少收件人的投递回执。",
      "服务器已接单，本机 USB 任务依赖 PC 在线。",
      "本次示例中 3 项变更已关联，埋点去重仍在评审。",
      "",
      "",
      "ST-482 要求单次领取的成功页、发券和成功事件都只计一次。",
    ]);
  const promptText = [
    "弱网重试，怎么排查重复领券？",
    "",
    "核对鸿蒙真机成功页",
    "核对实际发券数",
    "成功事件重复了吗？",
    "",
    "两次是同一次领取吗？",
    "查采集明细",
    "报表也多算了吗？",
    "查日报是否送达",
    "关机后任务还能跑吗？",
    "核对代码改动",
    "",
    "",
    "查看验收标准",
  ];
  if (unit.topics) {
    for (const [index, [title, answer, fact, first, second]] of unit.topics.entries()) {
      const k = 18 + index;
      topics[k] = { title, owner: unit.owner };
      promptText[k] = title;
      knownFacts[k] = fact;
      examples[k] = [
        "C" + (unit.caseID + index) + " v1",
        "H-" + (1000 + unit.caseID + index),
        title,
        answer,
        [first, second],
      ];
    }
  }
  const blocks = [1, 5, 13],
    LIMIT_NODES = 20,
    LIMIT_SESSIONS = 16;
  const ephemeral = area.restoreMap("questions"),
    drafts = area.restoreMap("drafts");
  const sessionName = (c) => "S" + String(c.id).padStart(2, "0");
  const nodeId = (c, i) => sessionName(c) + "-N" + String(i + 1).padStart(2, "0");
  const byId = (id) => s.sessions.list.find((c) => c.id === id);
  const currentSession = () => byId(s.sessions.current);
  const blankSession = (id, cloud = false) => ({ id, cloud, nodes: [], turn: 0, pick: -1 });
  const isBlock = (k) => blocks.includes(k);
  function validSessions(g) {
    return (
      g?.v === 1 &&
      Array.isArray(g.list) &&
      g.list.length >= 2 &&
      g.list.length <= LIMIT_SESSIONS &&
      Number.isInteger(g.current) &&
      g.current > 0 &&
      g.current <= g.list.length &&
      g.list.every(
        (c, j) =>
          c?.id === j + 1 &&
          Array.isArray(c.nodes) &&
          c.nodes.length <= LIMIT_NODES &&
          Number.isSafeInteger(c.turn) &&
          Number.isInteger(c.pick) &&
          (c.nodes.length ? !!c.nodes[c.pick] : c.pick === -1) &&
          c.nodes.every(
            (x, i) =>
              x &&
              Number.isInteger(x.k) &&
              !!topics[x.k] &&
              Number.isInteger(x.p) &&
              (i === 0 ? x.p === -1 : x.p >= 0 && x.p < i) &&
              Number.isSafeInteger(x.t) &&
              Number.isSafeInteger(x.u) &&
              (x.h === -1 || (Number.isInteger(x.h) && !!examples[x.h])) &&
              (x.prev === undefined || (Number.isInteger(x.prev) && !!examples[x.prev])),
          ),
      )
    );
  }
  function initialSessions() {
    const a = blankSession(1),
      b = blankSession(2, true);
    const g = { v: 1, list: [a, b], current: 1 };
    for (const k of unit.topics ? [18, 19, 20] : [0, 3, 4]) askTopic(a, k);
    askTopic(b, 9);
    return g;
  }
  function detectTopic(q) {
    if (unit.topics) {
      const match = unit.topics.findIndex(([title]) => q === title);
      if (match >= 0) return 18 + match;
    }
    if (/报表|入表|多算|转化|漏斗/.test(q)) return 8;
    if (/日报|送达|报送|推送/.test(q)) return 9;
    if (/关机|离线|电脑|usb|服务器/i.test(q)) return 10;
    if (/代码|提交|合入|仓库|构建|commit/i.test(q)) return 11;
    if (/真机|成功页|展示|鸿蒙|手机|按钮/.test(q)) return 2;
    if (/验收|需求|prd|story/i.test(q)) return 14;
    if (/采集|明细|原始记录/.test(q)) return 7;
    if (/编号|关联键|同一次/.test(q)) return 6;
    if (/埋点|事件|上报/.test(q)) return 4;
    if (/发券|权益|几张|发了/.test(q)) return 3;
    if (/领券|重试|弱网|重复/.test(q)) return 0;
    return 12;
  }
  function recall(c, k) {
    if (k === 7 && !c.cloud && s.sessions?.localSample) return 17;
    if (k === 0 && s.sessions?.published) return 16;
    return examples[k] ? k : -1;
  }
  function addNode(c, k, p) {
    const x = { k, p, h: recall(c, k), t: c.turn, u: c.turn };
    if (p >= 0)
      for (const j of ancestry(c, p)) {
        const parent = c.nodes[j];
        if (parent.done) {
          delete parent.done;
          parent.recheck = 1;
        }
      }
    c.nodes.push(x);
    return c.nodes.length - 1;
  }
  function findNode(c, k) {
    return c.nodes.findIndex((x) => x.k === k);
  }
  function ancestry(c, i) {
    const path = [];
    while (i >= 0) {
      path.push(i);
      i = c.nodes[i].p;
    }
    return path;
  }
  function eventFor(c, x) {
    return ephemeral.get(sessionName(c) + "/" + x.u);
  }
  function rememberQuestion(c, question) {
    if (question) {
      ephemeral.set(sessionName(c) + "/" + c.turn, question);
      const keep = new Set(c.nodes.map((x) => sessionName(c) + "/" + x.u));
      for (const key of ephemeral.keys())
        if (key.startsWith(sessionName(c) + "/") && !keep.has(key)) ephemeral.delete(key);
    }
  }
  function askTopic(c, k, opt = {}) {
    const nodes = c.nodes;
    let parent = 0;
    const old =
      k === 12
        ? nodes.findIndex((x) => x.k === 12 && opt.question && eventFor(c, x) === opt.question)
        : findNode(c, k);
    if (nodes.length && old < 0) {
      const metrics = findNode(c, 4);
      if (opt.parent !== undefined) parent = opt.parent;
      else if (metrics >= 0 && [6, 7, 8].includes(k)) parent = metrics;
      else if (k === 12) parent = c.pick;
      if (!isBlock(nodes[parent].k)) {
        const plan = nodes.findIndex((x) => x.p === parent && isBlock(x.k));
        if (plan >= 0) parent = plan;
      }
      const add = isBlock(nodes[parent].k) ? 1 : 2;
      if (nodes.length + add > LIMIT_NODES || ancestry(c, parent).length + add > 7) {
        c.limit = true;
        return false;
      }
    }
    if (!opt.sameTurn) c.turn++;
    delete c.limit;
    if (old >= 0) c.pick = old;
    else if (!nodes.length) c.pick = addNode(c, k, -1);
    else {
      if (!isBlock(nodes[parent].k)) {
        const group = nodes[parent].k === 4 ? 5 : nodes[parent].k === 0 ? 1 : 13;
        parent = addNode(c, group, parent);
      }
      c.pick = addNode(c, k, parent);
    }
    const x = nodes[c.pick];
    x.u = c.turn;
    if (opt.receipt) {
      const inputs = nodes.filter((y) => y.p === c.pick);
      if (inputs.every((y) => y.done)) {
        x.done = 1;
        x.checked = x.h === 15 && !x.off;
        delete x.recheck;
      } else x.received = 1;
    }
    if (opt.correct) {
      if (x.h !== 15) {
        x.prev = x.h;
        x.h = 15;
      }
      x.recheck = 1;
      delete x.done;
      delete x.off;
      delete x.received;
      for (const j of ancestry(c, c.pick).slice(1)) {
        delete nodes[j].done;
        nodes[j].recheck = 1;
      }
    }
    rememberQuestion(c, opt.question);
    return true;
  }
  function workEvent(step) {
    askTopic(byId(1), [14, 2, 3, 4][step], { receipt: true });
  }
  function serverReceipts() {
    if (s.platform && !teamBot().enabled) return;
    const c = byId(2);
    askTopic(c, 4, { receipt: true });
    if (!s.waiting) askTopic(c, 2, { receipt: true });
    if (s.report) askTopic(c, 9, { receipt: true });
  }
  function sessionEntry(id) {
    const c = byId(id);
    return btn(
      "session:" + id,
      ico("network") +
        " " +
        sessionName(c) +
        " · 会话专家树" +
        '<span class="fw-sub">' +
        c.nodes.length +
        " 节点</span>",
      "fw-out ps-entry",
    );
  }
  function nodeTitle(c, i) {
    const x = c.nodes[i];
    return x.k === 12 && eventFor(c, x) ? escapeText(eventFor(c, x).slice(0, 18)) : topics[x.k].title;
  }
  function sessionTitle(c) {
    const bot = c.id === 2 ? teamBot() : s.platform.items.find((b) => b.id === c.botId);
    const name =
      c.issue && issueBy(c.issue)
        ? issueKey(issueBy(c.issue)) + " · " + escapeText(issueBy(c.issue).title)
        : bot
          ? botName(bot) + " · Bot"
          : c.id === 1
            ? unit.title + " · ST-482"
            : c.nodes.length
              ? nodeTitle(c, 0)
              : "新会话";
    return sessionName(c) + "　" + (c.cloud ? "服务器" : "本机") + " · " + name;
  }
  function nodeMark(k) {
    return '<span aria-hidden="true" class="pg-symbol' + (isBlock(k) ? " pg-block" : "") + '"></span>';
  }
  function renderSessionTree(c) {
    const xs = c.nodes;
    const used = xs.filter((x) => x.h >= 0 && !x.off).length;
    const lane = (i) => {
      const x = xs[i],
        chosen = i === c.pick;
      const children = xs.flatMap((child, j) => (child.p === i ? [lane(j)] : []));
      const sample = examples[x.h];
      const hint = x.off ? "已停用" : sample ? sample[0].split(" ")[0] : x.accepted ? "已沉淀" : "待沉淀";
      return (
        '<li><button type="button" data-do="node:' +
        i +
        '" class="pg-node" aria-pressed="' +
        chosen +
        '">' +
        nodeMark(x.k) +
        "<span>" +
        nodeTitle(c, i) +
        '</span><span class="pg-id ' +
        (x.off ? "fw-sub" : sample ? "blue" : x.accepted ? "ok" : "warn") +
        '">' +
        hint +
        "</span></button>" +
        (children.length ? "<ul>" + children.join("") + "</ul>" : "") +
        "</li>"
      );
    };
    const head =
      '<div class="fw-heading"><h3 class="fw-row">' +
      ico("network") +
      "会话专家树</h3>" +
      tag(xs.length + " 个节点", "blue") +
      "</div>";
    return (
      '<aside class="pg-tree" aria-label="' +
      sessionName(c) +
      ' 专家树">' +
      head +
      '<div class="fw-row fw-sub">' +
      nodeMark(0) +
      "问题　" +
      nodeMark(1) +
      '调研方案<span class="fw-fill"></span>已复用 ' +
      used +
      " 项</div>" +
      (xs.length ? "<ul>" + lane(0) + "</ul>" : info("首个问题将成为这段对话的根节点。", "message-circle")) +
      '<div class="pg-last">' +
      line("lock-keyhole", sessionName(c) + " · 独立上下文") +
      '<div class="fw-sub">同一问题补充本次证据。其他会话只能复用已获准的案例。</div></div></aside>'
    );
  }
  function sessionDetail(c) {
    const i = c.pick,
      x = c.nodes[i];
    if (!x)
      return (
        '<div class="pg-inspect"><h2>开始一段新对话</h2>' +
        trule(
          "messages-square",
          "本次会话还没有问题",
          "输入一个任务，或从下面的示例开始。每个问题单独匹配可复用的经验。",
        ) +
        "</div>"
      );
    const hit = examples[x.h],
      topic = topics[x.k],
      id = nodeId(c, i);
    const joined = c.nodes.filter((y) => y.p === i);
    const ready = joined.length && joined.every((y) => y.done);
    const q = eventFor(c, x);
    const label = isBlock(x.k) ? "调研方案" : topic.owner;
    const header =
      '<div class="pg-nodeinfo"><div class="fw-heading"><span class="fw-row fw-sub">' +
      nodeMark(x.k) +
      label +
      " · " +
      id +
      "</span>" +
      tag(
        x.accepted
          ? "已验收"
          : x.done
            ? "已回传"
            : x.recheck
              ? "待复核"
              : joined.length
                ? "等待下级"
                : "待取证",
        x.done ? "ok" : x.recheck ? "warn" : "blue",
      ) +
      "</div>" +
      "<h2>" +
      (x.k === 12 && q ? escapeText(q) : topic.title) +
      '</h2><div class="fw-sub">第 ' +
      x.t +
      " 轮新增" +
      (x.u > x.t ? " · 第 " + x.u + " 轮更新" : "") +
      (x.p >= 0 ? "　上级 " + nodeId(c, x.p) : "　会话根问题") +
      "</div></div>";
    const source = hit ? (x.h === 17 ? s.sessions.localSample : hit[1]) : "";
    const correction =
      x.prev !== undefined
        ? tnote(
            "用户纠正 · 本题已重新匹配",
            "按领取编号核对。原案例 " + examples[x.prev][0] + " 保留在历史记录。",
            true,
          )
        : "";
    const frozen = x.h === 16 && !s.sessions.published;
    const match = hit
      ? '<div class="pg-inspect"><div class="fw-heading"><h3 class="fw-row">' +
        ico("book-open") +
        " " +
        hit[0] +
        "</h3>" +
        btn("usecase", frozen ? "团队已暂停" : x.off ? "恢复本节点复用" : "本节点停用", "fw-link", "", frozen) +
        "</div>" +
        '<div class="fw-sub">' +
        (x.h === 17 ? "本机已验收" : "团队已发布") +
        " · 历史成功 ID " +
        escapeText(String(source)) +
        "</div>" +
        (x.off
          ? info("这次核验已排除历史示例和 IoT，其他节点不受影响。", "circle-minus")
          : '<div class="pg-note pg-voice"><h4>Few-shot · 已用于本节点</h4><div>问　' +
            hit[2] +
            "</div><div>答　" +
            hit[3] +
            "</div></div>" +
            '<h4>IoT · 本题核验步骤</h4><div class="ps-iot">' +
            hit[4]
              .map((v, j) => '<div><span class="fw-number">' + (j + 1) + "</span><span>" + v + "</span></div>")
              .join("") +
            "</div>") +
        "</div>"
      : x.accepted
        ? tnote(
            "已在本机沉淀 C132 v1",
            "成功 ID " + id + "。本次执行保留首次未命中的记录，新会话可复用本次方法。",
            true,
          )
        : info("没有适用的成功案例。本节点独立调研，验收前不计入成功记录。", "search");
    let controls = "";
    if (x.k === 4) {
      if (findNode(c, 7) < 0 || findNode(c, 6) < 0)
        controls += btn("splitnode", ico("git-fork") + "拆成两个子题", "fw-main");
      if (x.h !== 15) controls += btn("correctnode", "纠正为按领取编号核对", "fw-out");
    }
    if (x.k === 7 && x.done && !x.accepted && !c.cloud && !hit && !s.sessions.localSample)
      controls += btn("keepcase", ico("check") + "验收并沉淀到本机", "fw-main");
    if (!x.done && (ready || (!joined.length && knownFacts[x.k] && ![0, 8].includes(x.k))))
      controls += btn("nodeproof", ready ? "汇总回传" : "模拟取回回执", controls ? "fw-out" : "fw-main");
    const evidence = x.k === 4 && !x.checked ? "采集到 2 条原始事件，尚未核对领取编号。" : knownFacts[x.k];
    const summary = x.done
      ? joined.length
        ? "仅汇总 " + joined.length + " 份子任务回执，详细记录留在各自节点。"
        : evidence
      : joined.length
        ? (x.received ? "已收到本层回执。" : "") +
          "已回传 " +
          joined.filter((y) => y.done).length +
          " / " +
          joined.length +
          " 份子任务回执。"
        : x.k === 8
          ? knownFacts[8]
          : x.k === 7
            ? "核对窗口内相同领取编号和事件名的原始条数。"
            : "等待本次证据，历史示例不作为本次结论。";
    return (
      header +
      correction +
      match +
      '<div class="ps-evidence">' +
      trule("clipboard-check", "本次核验 · " + id, summary) +
      (controls ? tbar(controls) : "") +
      "</div>"
    );
  }
  function sessionView() {
    const c = currentSession(),
      x = c.nodes[c.pick];
    const owner = c.id === 2 ? teamBot() : s.platform.items.find((b) => b.id === c.botId);
    const readOnly = owner && !botUp(owner);
    const head =
      '<div class="ps-head"><h3 class="fw-row">' +
      ico("messages-square") +
      '会话</h3><select id="fw-session" aria-label="切换会话">' +
      s.sessions.list
        .map(
          (a) =>
            '<option value="' + a.id + '" ' + (a === c ? "selected" : "") + ">" + sessionTitle(a) + "</option>",
        )
        .join("") +
      "</select>" +
      btn("newsession", ico("plus") + "新会话", "fw-out", "", s.sessions.list.length >= LIMIT_SESSIONS) +
      btn("issueSession", ico("circle-plus") + "转为 Issue", "fw-out", "", !x) +
      (c.issue && issueBy(c.issue)
        ? btn("issuePick:" + c.issue, "返回 PG-" + c.issue, "fw-link")
        : issueBacklinks((v) => v.sessions.includes(c.id))) +
      '<span class="fw-sub">' +
      (s.sessions.list.length >= LIMIT_SESSIONS ? "已达演示会话上限 · " : "") +
      "第 " +
      c.turn +
      " 轮</span></div>";
    const choices =
      unit.topics && !c.cloud
        ? [18, 19, 20, 2, 4, 11, 14, 8]
        : !x
          ? [0, 4, 7, 9]
          : c.cloud
            ? [10, 2, 4, 8]
            : [8, 2, 3, 4, 11, 7, 14, 0];
    const presets = choices.filter((k) => findNode(c, k) < 0).slice(0, 3);
    const latest = c.nodes.find((z) => z.u === c.turn && !isBlock(z.k));
    const last = latest ? eventFor(c, latest) || promptText[latest.k] || topics[latest.k].title : "";
    const composer =
      '<div class="ps-ask fw-chat">' +
      (c.limit ? info("已到演示树的深度或节点上限，请新开会话继续。", "circle-alert") : "") +
      (last ? '<div class="ps-last">最近一轮　' + escapeText(last) + "</div>" : "") +
      (presets.length
        ? '<div class="fw-row"><span class="fw-sub">' +
          (x ? "继续追问" : "试一试") +
          "</span>" +
          presets.map((k) => btn("prompt:" + k, promptText[k], "fw-out")).join("") +
          "</div>"
        : "") +
      '<div class="fw-row">' +
      (x
        ? '<select id="fw-parent" aria-label="新增问题的位置"><option value="auto">自动归类</option><option value="here">在当前节点下追问</option></select>'
        : "") +
      '<input id="fw-ask" aria-label="向当前会话提问" autocomplete="off" maxlength="96" placeholder="' +
      (x ? "追问或输入新任务" : "输入第一个问题") +
      '">' +
      btn("ask", ico("send") + "发送", "fw-main") +
      "</div></div>";
    get("experts").innerHTML =
      head +
      '<div class="pg-space ps-shell">' +
      renderSessionTree(c) +
      '<article class="pg-detail">' +
      sessionDetail(c) +
      "</article></div>" +
      composer;
    get("ask").value = drafts.get(c.id) || "";
    if (readOnly) {
      get("experts")
        .querySelectorAll(".pg-detail button,.ps-ask button,.ps-ask input,.ps-ask select")
        .forEach((control) => {
          control.disabled = true;
        });
      get("experts").querySelector(".ps-ask").innerHTML = info(
        (owner.enabled ? "本机已离线" : "Bot 已停用") + "。可查看历史会话，当前不接收新问题。",
        "circle-pause",
      );
    }
    get("foot").innerHTML =
      tag((c.cloud ? "服务器" : "本机") + " · " + sessionName(c), "blue") +
      '<span>模拟匹配 · 不发送真实请求</span><span class="fw-fill"></span>' +
      (c.id === 2 || c.botId
        ? btn("botLink:" + (c.id === 2 ? 1 : Number(c.botId)), ico("bot") + "管理此 Bot", "fw-link")
        : "") +
      btn("study", ico("workflow") + "案例回流演练", "fw-link");
  }
  const botKinds = {
    daily: {
      label: "质量日报",
      icon: "file-chart-column",
      topic: 9,
      description: "汇总端云回归、用例结果和埋点异常，生成质量日报。",
      question: "今天的质量结果如何？",
      result: "模拟回归有 3 项检查。成功页与发券通过，原始事件重复。",
    },
    device: {
      label: "鸿蒙真机",
      icon: "smartphone",
      topic: 2,
      description: "检查这台 PC 的 USB 真机和测试回执，定位端侧用例异常。",
      question: "真机验收结果如何？",
      result: "HM-07 弱网重连后成功页展示 1 次，端侧断言通过。",
      localOnly: true,
    },
    events: {
      label: "运营埋点",
      icon: "radio",
      topic: 4,
      description: "核对领取编号、原始事件与入表口径，列出需要复核的运营数据。",
      question: "成功事件是否重复？",
      result: "同一领取编号有 2 条成功事件。实际发券 1 次，报表去重仍待核实。",
    },
    code: {
      label: "代码变更",
      icon: "git-pull-request",
      topic: 11,
      description: "按 Story 对照代码合入与部署版本，整理待核验的变更。",
      question: "哪些改动还在评审？",
      result: "ST-482 有 3 项关联改动。端侧和服务端已合入，埋点去重仍在评审。",
    },
    wise: {
      label: "WiseDevOps",
      icon: "list-checks",
      topic: 14,
      description: "查询需求、Story 和验收标准，整理待跟进事项。",
      question: "ST-482 如何验收？",
      result: "一次领取只应出现一次成功提示、一次发券和一条成功事件。",
    },
  };
  const botTimes = ["08:30", "09:00", "17:30"],
    botChannels = ["仅自己", "交付群", "运营群"],
    MAX_BOTS = 8;
  const botThreads = new Map(),
    botDrafts = new Map();
  const botName = (b) => escapeText(b.name);
  const selectedBot = () => s.platform.items[s.platform.selected - 1];
  const teamBot = () => s.platform.items[0];
  const botUp = (b) => b.enabled && (b.cloud || !s.offline);
  const botTime = (b) => (b.id === 1 ? (s.bot ? s.time : "") : b.time);
  const botTo = (b) => (b.id === 1 ? s.aud : b.to);
  const botPlace = (b) => (b.cloud ? "团队服务器" : "本机 PC");
  const botStatus = (b) =>
    !b.enabled ? tag("已停用") : botUp(b) ? tag("已启用", "ok") : tag("本机离线", "warn");
  const botTrigger = (b) => (botTime(b) ? "每天 " + botTime(b) : "按需触发");
  const botSession = (b) => (b.id === 1 ? byId(2) : s.sessions.list.find((c) => c.botId === b.id));
  function initialPlatform() {
    const seed = [
      ["质量日报", "daily", true, true, "09:00", "交付群"],
      ["鸿蒙真机助手", "device", false, true, "08:30", "仅自己"],
      ["运营埋点巡检", "events", true, true, "17:30", "运营群"],
      ["代码变更助手", "code", false, false, "", "仅自己"],
    ];
    if (unit.topics) {
      seed[0][0] = unit.name + "质量日报";
      seed[2][0] = unit.name + "事件巡检";
    }
    const items = seed.map(([name, kind, cloud, enabled, time, to], i) => ({
      id: i + 1,
      name,
      kind,
      cloud,
      enabled,
      time,
      to,
      history: [],
    }));
    return {
      v: 1,
      items,
      selected: 1,
      filter: 0,
      pane: 0,
      day: s.morning ? 1 : 0,
      last: s.morning ? { time: s.time, to: s.aud, enabled: true, scheduled: !!s.report } : null,
    };
  }
  function validPlatform(p) {
    return (
      p?.v === 1 &&
      Array.isArray(p.items) &&
      p.items.length > 0 &&
      p.items.length <= MAX_BOTS &&
      Number.isInteger(p.selected) &&
      p.selected > 0 &&
      p.selected <= p.items.length &&
      [0, 1, 2].includes(p.filter) &&
      [0, 1].includes(p.pane) &&
      Number.isSafeInteger(p.day) &&
      (!p.last || (botTimes.includes(p.last.time) && botChannels.includes(p.last.to))) &&
      p.items.every(
        (b, i) =>
          b?.id === i + 1 &&
          typeof b.name === "string" &&
          b.name.length <= 24 &&
          Object.hasOwn(botKinds, b.kind) &&
          typeof b.cloud === "boolean" &&
          typeof b.enabled === "boolean" &&
          (!b.cloud || !botKinds[b.kind].localOnly) &&
          (i !== 0 || (b.kind === "daily" && b.cloud)) &&
          (!b.time || botTimes.includes(b.time)) &&
          botChannels.includes(b.to) &&
          Array.isArray(b.history) &&
          b.history.every(
            (r) =>
              Number.isInteger(r.day) &&
              (!r.time || botTimes.includes(r.time)) &&
              (!r.to || botChannels.includes(r.to)) &&
              ["trial", "due", "down", "wait", "new", "on", "off", "edit"].includes(r.what),
          ),
      )
    );
  }
  function botRecord(b, what) {
    const entry = {
      what,
      day: s.platform.day,
      time: botTime(b),
      to: botTo(b),
      wait: b.id === 1 && s.usb && s.offline,
    };
    if (b.cloud && ["trial", "due", "wait"].includes(what)) entry.run = makeRun(b, what).id;
    b.history.unshift(entry);
    b.history.length = Math.min(4, b.history.length);
  }
  function botDailyText() {
    const last = s.platform.last;
    if (s.report) return "最近一期已于 " + (last?.time || s.time) + " 模拟发送至" + (last?.to || s.aud) + "。";
    return last?.enabled === false ? "最近一期未运行，当时 Bot 已停用。" : "最近一期未发送，当时未启用定时。";
  }
  function advanceBots() {
    const p = s.platform;
    p.day++;
    p.last = { time: s.time, to: s.aud, enabled: teamBot().enabled, scheduled: s.bot };
    s.morning = true;
    s.waiting = s.usb && s.offline;
    s.late = false;
    s.report = teamBot().enabled && s.bot;
    s.question = 0;
    query = "";
    for (const b of p.items) {
      if (!b.enabled || !botTime(b)) continue;
      botRecord(b, !botUp(b) ? "down" : b.id === 1 && s.waiting ? "wait" : "due");
      if (b.kind === "events" && botUp(b) && !s.board.alert) s.board.alert = { bot: b.id, day: p.day };
    }
    serverReceipts();
  }
  function threadFor(b) {
    let c = botSession(b);
    if (!c && s.sessions.list.length < LIMIT_SESSIONS) {
      c = blankSession(s.sessions.list.length + 1, b.cloud);
      c.botId = b.id;
      s.sessions.list.push(c);
    }
    return c;
  }
  function platformTalk(b, text) {
    const q = text.trim();
    if (!q || !botUp(b)) return;
    if (b.id === 1) {
      talk(q);
      return;
    }
    const kind = botKinds[b.kind],
      about = /何时|定时|时间|几点|关机|运行位置|频率/.test(q);
    const answer = about
      ? botPlace(b) + " · " + botTrigger(b) + "。" + (b.cloud ? "本机关机后仍在线。" : "需要本机在线。")
      : detectTopic(q) === kind.topic || /进度|状态|情况|结果|巡检|哪些|如何|重复|检查/.test(q)
        ? kind.result
        : "我可以处理" + kind.label + "相关的示例查询。试试“" + kind.question + "”";
    const messages = botThreads.get(b.id) || [];
    messages.push({ q, a: answer });
    botThreads.set(b.id, messages.slice(-3));
    const c = threadFor(b);
    if (c) askTopic(c, about ? 10 : kind.topic, { question: q });
    botDrafts.delete(b.id);
  }
  const runNames = {
    live: "执行中",
    holding: "等待暂停回执",
    paused: "已暂停",
    review: "待确认",
    stopping: "等待取消回执",
    stopped: "已取消",
    sent: "已模拟投递",
    draft: "已存草稿",
    preview: "仅预览",
  };
  const runSources = { manual: "手动", trial: "试运行", due: "定时", wait: "定时" };
  const terminalRun = (r) => ["sent", "draft", "preview", "stopped"].includes(r.state);
  const runsOf = (b) => s.runs.list.filter((r) => r.bot === b.id);
  const activeRun = (b) => runsOf(b).find((r) => !terminalRun(r));
  const actualRun = () => runsOf(selectedBot()).find((r) => r.id === s.runs.at);
  let tracePanel = "detail",
    traceIndex = -1,
    lostLink = null;
  const visibleRun = () => lostLink || actualRun();
  function clearInspector() {
    tracePanel = "detail";
    traceIndex = -1;
    lostLink = null;
  }
  function runTime(r, offset) {
    const [hh, mm] = r.start.split(":").map(Number),
      total = hh * 3600 + mm * 60 + offset;
    return [Math.floor(total / 3600) % 24, Math.floor(total / 60) % 60, total % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  }
  function runPlan(r) {
    const steps = {
      events: [
        [
          "读取核验范围",
          "WiseDevOps",
          "ST-482 · 弱网领券",
          "以领取编号 R218 为准",
          "验收标准要求一次领取只发券一次、只上报一次成功事件。",
        ],
        [
          "查询成功事件",
          "埋点平台",
          "R218 · 成功事件",
          "发现 2 条成功事件",
          "EV-731、EV-732 均对应 R218。原始上报重复，报表是否去重仍需核实。",
        ],
        [
          "核对发券流水",
          "发券服务",
          "R218 · 只读查询",
          "实际发券 1 次",
          "两次请求返回同一权益流水 V-318。第二次请求已去重。",
        ],
        [
          "生成巡检结论",
          "服务器 DSH",
          "汇总 EV-731、EV-732 和 V-318",
          "原始上报重复，发券未重复",
          "同一领取编号有 2 条成功事件，实际发券 1 次。尚无报表侧回执，统计影响待核实。",
        ],
      ],
      daily: [
        [
          "读取回归清单",
          "用例平台",
          "ST-482 · 质量日报",
          "读取 3 项检查",
          "检查成功页、发券次数和原始成功事件。",
        ],
        [
          "核对端云回执",
          "设备与发券服务",
          "HM-07 · R218",
          r.wait ? "等待本机真机回执" : "端云检查通过",
          r.wait ? "USB 真机离线。发券流水 1 条，端侧状态未知。" : "成功页展示 1 次，实际发券 1 次。",
        ],
        [
          "检查事件次数",
          "埋点平台",
          "R218 · 成功事件",
          "发现 2 条成功事件",
          "EV-731 与 EV-732 引用同一领取编号。",
        ],
        [
          "生成日报",
          "服务器 DSH",
          "整理上述检查结果",
          r.wait ? "日报含待补项" : "2 项通过，1 项待核实",
          r.wait
            ? "真机回执待补。实际发券 1 次，原始事件 2 条。"
            : "成功页和发券通过。原始事件重复，需要运营确认入表结果。",
        ],
      ],
      code: [
        ["读取变更范围", "WiseDevOps", "ST-482", "找到 3 项变更", "关联端侧、发券服务和埋点去重。"],
        ["核验合入状态", "代码仓", "3 项关联变更", "2 项已合入", "端侧和服务端已合入，埋点去重仍在评审。"],
        ["查询构建记录", "流水线", "CI-318", "构建完成", "当前构建包含已合入的两项变更。"],
        [
          "汇总发布差异",
          "服务器 DSH",
          "构建与变更对照",
          "1 项待评审",
          "埋点去重变更尚未合入，不计入本次构建。",
        ],
      ],
      wise: [
        ["查询需求", "WiseDevOps", "PRD-128", "已定位弱网领券需求", "一次领取不得重复发券。"],
        ["匹配方案", "方案库", "SE-46", "已关联端云方案", "按领取编号核对重试结果。"],
        ["核对 Story", "WiseDevOps", "ST-482", "找到 3 项标准", "覆盖成功页展示、发券流水和成功事件。"],
        [
          "提取验收条件",
          "服务器 DSH",
          "PRD-128、SE-46、ST-482",
          "已整理 3 项条件",
          "同一次领取只展示一次成功页、发放一张券、上报一条成功事件。",
        ],
      ],
    }[r.kind];
    const end =
      r.state === "draft"
        ? ["草稿已保存", "本次没有向任何群发送消息。"]
        : r.state === "preview"
          ? ["预览完成", "试运行不投递。"]
          : ["已模拟投递至" + r.to, "回执 DEMO-" + r.id + " · 仅演示，未联系真实收件人。"];
    return [
      ...steps,
      [
        r.state === "draft" || r.state === "preview" || r.only ? "保留结果" : "确认投递",
        "消息服务",
        r.only ? "仅草稿" : "目标 · " + r.to,
        ...end,
      ],
    ];
  }
  function runEvent(r, desc, delta = 2) {
    r.seconds += delta;
    r.audit.push([r.seconds, desc]);
    if (r.audit.length > 12) r.audit.splice(1, 1);
  }
  function stepRun(r) {
    if (r.state === "stopping") {
      r.state = "stopped";
      runEvent(r, "执行节点已确认取消，保留已完成步骤");
      return;
    }
    if (!["live", "holding"].includes(r.state)) return;
    const n = r.steps.length;
    r.seconds += [2, 4, 3, 5][n];
    r.steps.push(r.seconds);
    if (r.steps.length === 4) {
      if (r.only) finishRun(r, "draft");
      else {
        r.state = "review";
        runEvent(r, "草稿就绪，等待人工确认投递", 0);
      }
    } else if (r.state === "holding") {
      r.state = "paused";
      runEvent(r, "执行节点已在第 " + (n + 1) + " 步后暂停", 0);
    }
  }
  function finishRun(r, state) {
    r.state = state;
    runEvent(
      r,
      state === "sent"
        ? "已取得模拟投递回执"
        : state === "preview"
          ? "试运行已结束"
          : "已保留草稿，本次不再投递",
    );
    r.steps.push(r.seconds);
  }
  function makeRun(b, source, seed = false) {
    const book = s.runs;
    const r = {
      id: ++book.serial,
      bot: b.id,
      kind: b.kind,
      source,
      to: botTo(b),
      start: source === "due" || source === "wait" ? botTime(b) || "17:30" : "17:32",
      day: seed ? -1 : s.platform.day,
      wait: source === "wait" || (b.id === 1 && s.usb && s.offline),
      steps: [],
      seconds: 0,
      state: "live",
      audit: [],
      only: false,
      note: "",
    };
    runEvent(
      r,
      (source === "manual" ? "我" : source === "trial" ? "我 · 试运行" : "定时调度") + " · 服务器已接单",
      0,
    );
    if (source !== "manual") {
      for (let i = 0; i < 4; i++) stepRun(r);
      r.audit.pop();
      finishRun(r, source === "trial" ? "preview" : "sent");
    }
    book.list.unshift(r);
    const keep = runsOf(b).filter(terminalRun).slice(0, 4);
    book.list = book.list.filter((a) => a.bot !== b.id || !terminalRun(a) || keep.includes(a));
    return r;
  }
  function restoreRuns() {
    const book = s.runs;
    clearInspector();
    const valid =
      book?.v === 1 &&
      Number.isSafeInteger(book.serial) &&
      Array.isArray(book.list) &&
      book.list.every((r) => {
        const b = s.platform.items[r?.bot - 1];
        return (
          b?.cloud &&
          b.kind === r.kind &&
          Number.isSafeInteger(r.id) &&
          r.id <= book.serial &&
          Number.isInteger(r.day) &&
          Object.hasOwn(runSources, r.source) &&
          Object.hasOwn(runNames, r.state) &&
          botChannels.includes(r.to) &&
          typeof r.start === "string" &&
          /^[0-2][0-9]:[0-5][0-9]$/.test(r.start) &&
          Number.isInteger(r.seconds) &&
          typeof r.note === "string" &&
          typeof r.only === "boolean" &&
          Array.isArray(r.steps) &&
          r.steps.length <= 5 &&
          r.steps.every(Number.isInteger) &&
          (terminalRun(r) ||
            (r.steps.length <= 4 && (r.state === "review" || r.state === "stopping" || r.steps.length < 4))) &&
          Array.isArray(r.audit) &&
          r.audit.every((a) => Array.isArray(a) && Number.isInteger(a[0]) && typeof a[1] === "string")
        );
      });
    if (valid) {
      if (!s.botPage || !selectedBot().cloud || (!actualRun() && runsOf(selectedBot()).length))
        book.open = false;
      return;
    }
    s.runs = { v: 1, serial: 2040, at: 0, list: [], open: false };
    const b = s.platform.items.find((x) => x.cloud && x.kind === "events" && x.enabled) || teamBot();
    if (!b.enabled) return;
    if (botTime(b)) makeRun(b, "due", true);
    const r = makeRun(b, "manual");
    stepRun(r);
    stepRun(r);
    s.runs.at = r.id;
    s.runs.open = false;
    s.platform.selected = b.id;
    s.platform.filter = 0;
    s.platform.pane = 0;
  }
  function runLinks(b) {
    if (!b.cloud) return "";
    const rows = runsOf(b).filter((r) => !b.history.some((h) => h.run === r.id));
    if (!rows.length) return "";
    return (
      '<section class="pr-panel">' +
      rows
        .map(
          (r) =>
            '<div class="fw-row"><span class="fw-sub">' +
            runSources[r.source] +
            "</span>" +
            btn("traceOpen:" + r.id, "RUN-" + r.id + ico("arrow-up-right"), "fw-link") +
            '<span class="fw-fill"></span>' +
            runBadge(r) +
            "</div>",
        )
        .join("") +
      "</section>"
    );
  }
  function runBadge(r) {
    return tag(
      runNames[r.state],
      r.state === "live" ? "blue" : r.state === "sent" ? "ok" : terminalRun(r) ? "" : "warn",
    );
  }
  function runDetail(r, plan, selected) {
    const done = selected < r.steps.length,
      step = plan[selected];
    const stopped = r.state === "stopped",
      last = selected === 4,
      previous = plan[r.steps.length - 1];
    const result = done ? step : last ? plan[3] : previous;
    const head = done
      ? "步骤回执 · " + runTime(r, r.steps[selected])
      : stopped
        ? "未完成"
        : r.state === "paused"
          ? "下一步 · 已暂停"
          : last
            ? "确认前预览"
            : "当前步骤";
    const body = result
      ? '<div class="pr-proof"><div class="fw-sub">' +
        (done ? step[1] + " · 已返回" : last ? "报告草稿" : "上一条回执 · " + previous[1]) +
        "</div><strong>" +
        result[3] +
        "</strong><div>" +
        result[4] +
        "</div></div>"
      : '<div class="pr-proof">尚未收到步骤回执。</div>';
    const guide =
      r.note && selected >= 3
        ? '<div><div class="fw-sub">我的补充指令</div>' + escapeText(r.note) + "</div>"
        : "";
    const decision =
      last && !done && r.state === "review" && !lostLink
        ? '<div class="pr-actions">' +
          btn("traceSend", "模拟发送至" + r.to, "fw-main") +
          btn("traceDraft", "只留草稿", "fw-out") +
          "</div>"
        : "";
    const move =
      selected < Math.min(4, r.steps.length)
        ? btn("traceStep:" + (selected + 1), "下一步" + ico("chevron-right"), "fw-link")
        : "";
    return (
      '<div class="pr-panel"><span class="fw-sub">' +
      head +
      "</span><h3>" +
      step[0] +
      '</h3><div class="pr-caption">' +
      step[1] +
      "　·　" +
      step[2] +
      "</div>" +
      body +
      guide +
      decision +
      "</div>" +
      '<div class="fw-row pr-bottom">' +
      (selected ? btn("traceStep:" + (selected - 1), ico("chevron-left") + "上一步", "fw-link") : "") +
      '<span class="fw-fill"></span>' +
      move +
      "</div>"
    );
  }
  function runInspector(r, plan, selected) {
    if (tracePanel === "stop")
      return (
        '<div class="pr-panel"><h3>取消 RUN-' +
        r.id +
        '？</h3><div>后续步骤将停止。已发生的操作不会撤销，下一期计划不变。</div><div class="pr-actions">' +
        btn("traceConfirmStop", "确认取消本次", "fw-out pr-stop") +
        btn("traceDetail", "返回", "fw-out") +
        "</div></div>"
      );
    if (tracePanel === "edit")
      return (
        '<div class="pr-panel pr-editor"><h3>给这次运行补充指令</h3>' +
        '<label>下一个步骤生效<textarea id="fw-runNote" rows="3" maxlength="120" placeholder="例如，请在报告里注明缺失的证据。">' +
        escapeText(r.note) +
        "</textarea></label>" +
        '<label class="pr-check"><input id="fw-onlyDraft" type="checkbox" ' +
        (r.only ? "checked" : "") +
        ">完成后只留草稿，跳过投递</label>" +
        '<div class="pr-caption">演示中说明会附在报告上，是否投递由上方选项控制。</div><div role="alert" class="bad" id="fw-runError"></div>' +
        '<div class="pr-actions">' +
        btn("traceSave", ico("check") + "保存指令", "fw-main") +
        btn("traceDetail", "返回", "fw-out") +
        "</div></div>"
      );
    const tabs =
      '<div class="pb-links">' +
      btn("traceDetail", "步骤详情", tracePanel === "detail" ? "fw-sel" : "") +
      btn("traceAudit", ico("history") + "操作记录", tracePanel === "audit" ? "fw-sel" : "") +
      '<span class="fw-fill"></span>' +
      (traceIndex >= 0 && traceIndex !== Math.min(4, r.steps.length)
        ? btn("traceFollow", "回到最新" + ico("corner-down-right"), "fw-link")
        : "") +
      "</div>";
    if (tracePanel === "audit")
      return (
        tabs +
        "<div>" +
        [...r.audit]
          .reverse()
          .map(
            ([t, entry]) =>
              '<div class="pr-log"><span class="fw-sub">' +
              runTime(r, t) +
              "</span><span>" +
              escapeText(entry) +
              "</span></div>",
          )
          .join("") +
        "</div>"
      );
    return tabs + runDetail(r, plan, selected);
  }
  function runControls(b, r) {
    if (lostLink) return btn("traceReconnect", ico("refresh-cw") + "重连并补齐", "fw-main");
    if (["stop", "edit"].includes(tracePanel)) return "";
    if (!r || terminalRun(r)) {
      const current = activeRun(b);
      return current
        ? btn("traceOpen:" + current.id, "回到当前运行", "fw-out")
        : btn("traceNew", ico("play") + "开始新运行", "fw-main", "", !b.enabled);
    }
    if (r.state === "stopping" || r.state === "holding")
      return btn("traceTick", ico("arrow-down-to-line") + "模拟收到回执", "fw-main");
    return (
      (r.state === "live"
        ? btn("traceHold", ico("pause") + "暂停本次", "fw-out")
        : r.state === "paused"
          ? btn("traceEdit", ico("pencil-line") + "补充指令", "fw-out") +
            btn("traceResume", ico("play") + "继续执行", "fw-main")
          : "") + btn("traceStop", ico("square") + "取消本次", "pr-stop")
    );
  }
  function renderRun(b) {
    const r = visibleRun(),
      all = runsOf(b),
      inForm = ["stop", "edit"].includes(tracePanel);
    const picker = r
      ? '<select id="fw-runSelect" aria-label="选择运行记录" ' +
        (lostLink || inForm ? "disabled" : "") +
        ">" +
        (lostLink ? [r] : all)
          .map(
            (x) =>
              '<option value="' +
              x.id +
              '" ' +
              (x.id === r.id ? "selected" : "") +
              ">" +
              "RUN-" +
              x.id +
              " · " +
              (x.day < 0 ? "昨日" : x.day ? "第 " + x.day + " 天" : "演示日") +
              " " +
              x.start +
              " · " +
              runSources[x.source] +
              " · " +
              (lostLink ? "待同步" : runNames[x.state]) +
              "</option>",
          )
          .join("") +
        "</select>"
      : "";
    const online = lostLink
      ? tag("已断线", "warn")
      : '<span class="pr-connection">' + ico("radio") + "已连接</span>";
    const header =
      '<div class="pr-top">' +
      btn("traceBack", ico("arrow-left") + "Bot 平台", "") +
      '<span class="fw-sub">运行轨迹</span><span class="fw-fill"></span>' +
      picker +
      online +
      "</div>" +
      '<div class="pr-title"><span class="fw-ico">' +
      ico(botKinds[b.kind].icon) +
      '</span><div class="fw-fill"><div class="fw-row"><h2>' +
      botName(b) +
      "</h2>" +
      (r ? (lostLink ? tag("状态未知", "warn") : runBadge(r)) : "") +
      '</div><div class="fw-sub">EulerOS · pg-worker-02　/　服务器 DSH　/　BOT-' +
      String(b.id).padStart(2, "0") +
      '</div></div><div class="pr-actions">' +
      runControls(b, r) +
      "</div></div>";
    let banner = "",
      main = "";
    if (r) {
      const texts = {
        holding: "暂停请求已送达，当前步骤结束后不再启动下一步。",
        paused: "已收到暂停回执。可以补充指令，确认后再继续。",
        stopping: "已提交取消请求，等待执行节点确认。",
        review: "报告已生成。请确认接收方，或仅保留草稿。",
        stopped: "已取消本次运行，原有定时计划保持不变。",
      };
      const hint = lostLink ? "画面停留在断线前的回执。服务器仍可执行，重连后按序补齐。" : texts[r.state];
      if (hint && !inForm)
        banner =
          '<div class="pr-alert">' +
          ico(lostLink ? "wifi-off" : "info") +
          '<span class="fw-fill">' +
          hint +
          "</span></div>";
      const plan = runPlan(r),
        selected = traceIndex < 0 ? Math.min(4, r.steps.length) : traceIndex;
      const timeline = plan
        .map(([title, tool], i) => {
          const done = i < r.steps.length,
            now = i === r.steps.length,
            at = done
              ? runTime(r, r.steps[i])
              : now
                ? lostLink
                  ? "待同步"
                  : {
                      live: "执行中",
                      holding: "收尾中",
                      stopping: "取消中",
                      paused: "已暂停",
                      review: "待确认",
                      stopped: "已取消",
                    }[r.state]
                : "未开始";
          const sym = done
            ? "circle-check"
            : now
              ? r.state === "stopped"
                ? "circle-x"
                : r.state === "live"
                  ? "circle-dot"
                  : "circle-pause"
              : "circle";
          return (
            '<button type="button" data-do="traceStep:' +
            i +
            '" class="pr-step ' +
            (done ? "passed" : now ? "current" : "") +
            '" aria-pressed="' +
            (i === selected) +
            '" ' +
            (!inForm && (done || now) ? "" : "disabled") +
            ">" +
            '<span class="pr-dot">' +
            ico(sym) +
            '</span><span class="pr-label">' +
            title +
            '<span class="fw-sub">' +
            tool +
            '</span></span><span class="fw-sub">' +
            at +
            "</span></button>"
          );
        })
        .join("");
      main =
        '<div class="pr-grid"><section class="pr-rail" aria-label="运行步骤"><h3>执行轨迹<span class="fw-sub">' +
        r.steps.length +
        " / 5 已完成</span></h3>" +
        timeline +
        "</section>" +
        '<article class="pr-info">' +
        runInspector(r, plan, selected) +
        "</article></div>";
    } else
      main =
        '<div class="pk-blank">' +
        (b.enabled ? "当前还没有运行记录。" : "此 Bot 已停用，可返回平台启用。") +
        "</div>";
    const step =
      r && r.state === "live" && !inForm
        ? btn("traceTick", ico("fast-forward") + (lostLink ? "模拟服务器推进一步" : "模拟下一步"), "fw-out")
        : "";
    const unplug =
      r && r.state === "live" && !inForm && !lostLink ? btn("traceLose", ico("unplug") + "模拟断线", "") : "";
    get("bots").innerHTML = header + banner + main;
    get("foot").innerHTML = '<span>模拟数据 · 不实际投递</span><span class="fw-fill"></span>' + unplug + step;
  }
  function traceCommand(op, n) {
    const b = selectedBot(),
      book = s.runs,
      r = actualRun();
    if (!b.cloud) return;
    let msg = "已更新运行轨迹";
    if (op === "Back") {
      book.open = false;
      clearInspector();
      show("Bot 平台");
      return;
    }
    if (op === "Open") {
      const row = runsOf(b).find((x) => x.id === n) || activeRun(b) || runsOf(b)[0];
      book.at = row?.id || 0;
      book.open = true;
      clearInspector();
    } else if (op === "New" && b.enabled && !activeRun(b) && !lostLink) {
      book.at = makeRun(b, "manual").id;
      clearInspector();
      msg = "已开始新运行";
    } else if (!r) return;
    else if (op === "Step" && Number.isInteger(n) && n >= 0 && n <= Math.min(4, visibleRun().steps.length)) {
      traceIndex = n;
      tracePanel = "detail";
      msg = "查看第 " + (n + 1) + " 步";
    } else if (op === "Audit") tracePanel = "audit";
    else if (op === "Detail") tracePanel = "detail";
    else if (op === "Follow") {
      tracePanel = "detail";
      traceIndex = -1;
    } else if (op === "Reconnect") {
      const count = r.steps.length - lostLink.steps.length;
      clearInspector();
      msg = "连接已恢复，补齐 " + count + " 个步骤";
    } else if (op === "Lose") {
      lostLink = structuredClone(r);
      msg = "模拟断线，显示上次同步内容";
    } else if (op === "Tick") {
      stepRun(r);
      if (!lostLink) {
        traceIndex = -1;
        tracePanel = "detail";
        msg = "服务器回执 · " + runNames[r.state];
      } else msg = "已在服务器模拟推进，等待重连";
    } else if (lostLink || terminalRun(r)) return;
    else if (op === "Hold" && r.state === "live") {
      r.state = "holding";
      runEvent(r, "我 · 请求在当前步骤结束后暂停", 0);
      tracePanel = "detail";
      traceIndex = -1;
      msg = "等待暂停回执";
    } else if (op === "Stop") tracePanel = "stop";
    else if (op === "ConfirmStop" && tracePanel === "stop") {
      r.state = "stopping";
      runEvent(r, "我 · 请求取消本次运行");
      tracePanel = "detail";
      traceIndex = -1;
      msg = "等待取消回执";
    } else if (op === "Edit" && r.state === "paused") tracePanel = "edit";
    else if (op === "Save" && r.state === "paused" && tracePanel === "edit") {
      const text = get("runNote").value.trim(),
        only = get("onlyDraft").checked;
      if (!text && !only) {
        get("runError").textContent = "请填写指令或选择只留草稿。";
        get("runNote").focus();
        return;
      }
      r.note = text;
      r.only = only;
      runEvent(r, "我 · " + (only ? "仅保留草稿" : "投递前需确认") + (text ? " · " + text : ""));
      tracePanel = "audit";
      msg = "补充指令已保存，仍处于暂停状态";
    } else if (op === "Resume" && r.state === "paused") {
      r.state = "live";
      runEvent(r, "我 · 继续执行，节点已确认");
      traceIndex = -1;
      tracePanel = "detail";
      msg = "已恢复执行";
    } else if (["Draft", "Send"].includes(op) && r.state === "review") {
      runEvent(r, op === "Send" ? "我 · 同意模拟投递至" + r.to : "我 · 只留草稿");
      finishRun(r, op === "Send" ? "sent" : "draft");
      traceIndex = -1;
      tracePanel = "detail";
      msg = runNames[r.state];
    } else return;
    show(msg);
    if (tracePanel === "edit") get("runNote")?.focus({ preventScroll: true });
    else {
      const area = get("bots");
      const target =
        area.querySelector(
          'button[data-do="trace' + op + (Number.isInteger(n) ? ":" + n : "") + '"]:enabled',
        ) ||
        area.querySelector('button.pr-step[aria-pressed="true"]') ||
        area.querySelector("button");
      target?.focus({ preventScroll: true });
    }
  }
  function platformRecords(b) {
    const history = b.history
      .map((r) => {
        const [label, result, tone] = {
          trial: [
            "试运行",
            "仅预览 · " + (r.wait ? "成功事件 2 条，USB 真机回执等待本机上线。" : botKinds[b.kind].result),
            "blue",
          ],
          due: ["已完成", "定时任务完成，已模拟投递至" + r.to + "。", "ok"],
          wait: ["部分完成", "已模拟投递至" + r.to + "，USB 真机结果等待本机上线。", "warn"],
          down: ["已跳过", "执行时本机离线，本期未运行。", "warn"],
          new: ["已创建", "已在" + botPlace(b) + "启用。", "blue"],
          edit: ["已更新", r.time ? "每天 " + r.time + " · " + r.to : "按需触发，定时已关闭。", "blue"],
          on: ["已启用", "恢复处理新请求。", "ok"],
          off: ["已停用", "停止接收新请求和定时触发。", ""],
        }[r.what];
        const time =
          (r.day ? "第 " + r.day + " 天" : "今天") +
          (["due", "down", "wait"].includes(r.what) ? " " + r.time : "");
        const inspect =
          r.run && s.runs.list.some((x) => x.id === r.run && x.bot === b.id)
            ? btn("traceOpen:" + r.run, "RUN-" + r.run + ico("arrow-up-right"), "fw-link")
            : "";
        return (
          '<div class="pb-record"><span class="fw-sub">' +
          time +
          '</span><span class="pb-line">' +
          result +
          inspect +
          "</span>" +
          tag(label, tone) +
          "</div>"
        );
      })
      .join("");
    return (
      '<div aria-live="polite">' +
      (history ||
        (runsOf(b).length
          ? ""
          : trule("history", "暂无运行记录", "试运行只预览模拟结果，不向收件人发送消息。"))) +
      "</div>"
    );
  }
  function platformChat(b) {
    const bot = botKinds[b.kind],
      messages = b.id === 1 ? chat : botThreads.get(b.id) || [];
    const up = botUp(b);
    const prompt = b.id === 1 ? "现在进度如何？" : bot.question;
    const bubble = messages
      .map(
        (m) =>
          '<div class="fw-agent">' +
          escapeText(m.q) +
          '</div><div class="fw-botmsg">' +
          escapeText(m.a) +
          "</div>",
      )
      .join("");
    return (
      '<div class="pb-chat fw-chat"><div class="fw-chat" aria-live="polite">' +
      (bubble ||
        '<div class="fw-botmsg">' +
          (up ? "我负责" + bot.label + "。可以询问本次结果或运行时间。" : "当前没有可用的回复服务。") +
          "</div>") +
      "</div>" +
      '<div class="fw-row">' +
      btn("botPrompt:0", prompt, "fw-out", "", !up) +
      btn("botPrompt:1", "几点运行？", "fw-out", "", !up) +
      "</div>" +
      '<div class="fw-row"><input autocomplete="off" id="fw-botQ" aria-label="向所选 Bot 提问" maxlength="80" placeholder="向这个 Bot 提问" ' +
      (up ? "" : "disabled") +
      ">" +
      btn("botSend", ico("send") + "发送", "fw-main", "", !up) +
      "</div></div>"
    );
  }
  function filterBots(n) {
    return s.platform.items.filter((b) => n === 0 || b.cloud === (n === 2));
  }
  function renderPlatform() {
    const p = s.platform,
      b = selectedBot(),
      kind = botKinds[b.kind],
      online = botUp(b),
      link = botSession(b);
    if (s.runs.open && b.cloud) {
      renderRun(b);
      return;
    }
    const intro =
      '<div class="pb-banner"><h2>Bot 平台</h2><div class="fw-row pb-machines">' +
      tag(s.offline ? "本机离线" : "本机在线", s.offline ? "warn" : "ok") +
      tag("服务器在线", "ok") +
      btn("power", ico("power") + (s.offline ? "模拟开机" : "模拟关机"), "fw-link") +
      '</div><span class="fw-fill"></span>' +
      btn("botNew", ico("plus") + "新建 Bot", "fw-main", "", p.items.length >= MAX_BOTS) +
      "</div>";
    const options = ["全部", "本机", "服务器"]
      .map((name, i) =>
        btn("botFilter:" + i, name + " " + filterBots(i).length, i === p.filter ? "fw-sel" : ""),
      )
      .join("");
    const badge = (x) =>
      '<span class="fw-ico ' + (x.cloud ? "" : "pc") + '">' + ico(botKinds[x.kind].icon) + "</span>";
    const list = filterBots(p.filter)
      .map(
        (x) =>
          '<button type="button" class="pb-item" aria-pressed="' +
          (b.id === x.id) +
          '" data-do="botPick:' +
          x.id +
          '">' +
          badge(x) +
          '<span class="pb-name"><strong>' +
          botName(x) +
          '</strong><span class="pb-scope fw-sub">' +
          ico(x.cloud ? "server" : "monitor") +
          (x.cloud ? "服务器" : "本机") +
          " · " +
          botTrigger(x) +
          "</span></span>" +
          botStatus(x) +
          "</button>",
      )
      .join("");
    const field = (name, value) =>
      '<div><span class="fw-sub">' + name + "</span><span>" + value + "</span></div>";
    const summary =
      '<div class="pb-title">' +
      badge(b) +
      '<div class="fw-fill"><h2>' +
      botName(b) +
      '</h2><div class="fw-sub">BOT-' +
      String(b.id).padStart(2, "0") +
      "　" +
      (b.cloud ? "团队管理" : "个人管理") +
      "</div></div>" +
      botStatus(b) +
      btn("botEdit", ico("settings-2") + "配置", "fw-out", "", !b.cloud && s.offline) +
      "</div>" +
      "<p>" +
      kind.description +
      '</p><div class="pb-stats">' +
      field("运行位置", botPlace(b)) +
      field("触发规则", botTrigger(b)) +
      field("结果发送至", botTime(b) ? botTo(b) : "仅会话") +
      "</div>";
    const notice = !b.enabled
      ? "已停用。定时和对话均已暂停，已有记录仍可查看。"
      : !online
        ? "本机已关机，无法执行或回复。服务器上的 Bot 可继续工作。"
        : b.cloud
          ? b.id === 1 && s.usb
            ? "服务器独立回复。若本机离线，USB 真机步骤等待上线。"
            : "由服务器 DSH 执行。本机关机后仍可运行并回复。"
          : "由本机 DSH 执行。关机时跳过当期任务，开机后恢复接收。";
    const controls =
      '<div class="fw-row">' +
      (b.cloud ? btn("traceOpen", ico("route") + "运行轨迹", "fw-main") : "") +
      btn("botTest", ico("play") + "试运行", b.cloud ? "fw-out" : "fw-main", "", !online) +
      btn(
        "botToggle",
        ico(b.enabled ? "pause" : "power") + (b.enabled ? "停用 Bot" : "启用 Bot"),
        "fw-out",
        "",
        !b.cloud && s.offline,
      ) +
      btn(
        "botCopy",
        ico("copy-plus") + "复制部署",
        "fw-link",
        "",
        p.items.length >= MAX_BOTS || (kind.localOnly && s.offline),
      ) +
      btn("issueBot", ico("circle-plus") + "创建 Issue", "fw-out") +
      '<button data-act="go:team" class="fw-link">' +
      ico("messages-square") +
      "跨 Bot 演练</button>" +
      (b.id === 1 ? btn("serverview", "查看回归任务" + ico("arrow-up-right"), "fw-link") : "") +
      "</div>";
    const tabs =
      '<div class="pb-links">' +
      btn("botPane:0", ico("history") + "运行记录", p.pane === 0 ? "fw-sel" : "") +
      btn("botPane:1", ico("messages-square") + "对话", p.pane === 1 ? "fw-sel" : "") +
      '<span class="fw-fill"></span>' +
      btn(
        "botTree",
        ico("network") + (link ? sessionName(link) + " 专家树" : "打开会话树"),
        "fw-link",
        "",
        !link && (!online || s.sessions.list.length >= LIMIT_SESSIONS),
      ) +
      "</div>";
    const linked = issueBacklinks((v) => v.exec === b.id || v.originBot === b.id);
    const related =
      linked || s.board.alert?.bot === b.id
        ? '<div class="fw-row fw-sub">关联任务 ' +
          linked +
          (s.board.alert?.bot === b.id ? btn("issueCard:0", "查看异常候选", "fw-out") : "") +
          "</div>"
        : "";
    get("bots").innerHTML =
      intro +
      '<div class="pb-body"><aside class="pb-list" aria-label="Bot 列表"><div class="fw-row pb-options">' +
      options +
      "</div>" +
      list +
      (p.items.length >= MAX_BOTS ? '<span class="fw-sub">已达演示数量上限</span>' : "") +
      "</aside>" +
      '<article class="pb-info">' +
      summary +
      info(notice, !online ? "circle-pause" : b.cloud ? "server" : "monitor") +
      controls +
      related +
      tabs +
      (p.pane ? platformChat(b) : runLinks(b) + platformRecords(b)) +
      "</article></div>";
    if (p.pane) get("botQ").value = b.id === 1 ? draft : botDrafts.get(b.id) || "";
    get("foot").innerHTML =
      tag(p.items.filter(botUp).length + " / " + p.items.length + " 可用", p.items.some(botUp) ? "ok" : "") +
      "<span>北京时间 · " +
      (p.day ? "第 " + p.day + " 天" : "今天") +
      '</span><span class="fw-fill"></span>' +
      btn("botDay", ico("fast-forward") + "模拟到次日", "fw-out") +
      "<span>模拟数据 · 不实际投递</span>";
  }
  const issueStages = ["待办", "进行中", "待验收", "已完成"];
  const issueOwners = ["我", "张三 · 开发", "李晓 · 测试", "陈欣 · 运营"];
  const issueRef = /^[A-Z][A-Z0-9]{0,15}-[0-9]{1,10}$/;
  const issueBy = (id) => s.board.items.find((v) => v.id === id);
  const currentIssue = () => issueBy(s.board.at);
  const issueKids = (v) => s.board.items.filter((k) => k.parent === v.id);
  const issueExecutor = (v) =>
    v.exec === -2
      ? "服务器 DSH"
      : v.exec === -1
        ? "本机 DSH"
        : v.exec === 0
          ? "人工处理"
          : s.platform.items[v.exec - 1].name;
  const issueBlocked = (v) =>
    v.exec > 0 && !s.platform.items[v.exec - 1].enabled
      ? "执行 Bot 已停用"
      : s.offline && (v.exec === -1 || (v.exec > 0 && !s.platform.items[v.exec - 1].cloud))
        ? "等待本机上线"
        : "";
  const issueKey = (v) => "PG-" + v.id;
  const issueStatus = (v) =>
    v.stage === 1 && issueBlocked(v)
      ? tag("等待执行", "warn")
      : tag(issueStages[v.stage], ["", "blue", "warn", "ok"][v.stage]);
  const issuePriority = (v) =>
    '<span class="pi-priority ' + (v.priority <= 1 ? "warn" : "") + '">P' + v.priority + "</span>";
  const issueAction = (op, label, icon, style = "fw-out", disabled = false) =>
    btn("issue" + op, (icon ? ico(icon) : "") + label, style, "", disabled);
  let issueEdit = null,
    issuePanel = "summary";
  function initialBoard() {
    const seed = [
      [
        "弱网领券重复上报排查",
        "核对同一领取编号的真机回执、发券流水和成功事件，说明报表影响是否已确认。",
        0,
        -2,
        1,
        1,
        0,
        [1, 2],
        "WiseDevOps · ST-482",
        "",
      ],
      [
        "鸿蒙端弱网复现",
        "保留断网重试后的成功页展示次数。",
        2,
        2,
        1,
        3,
        108,
        [1],
        "鸿蒙真机",
        "HM-07 成功页仅显示一次，真机断言通过。",
      ],
      [
        "核对云端发券流水",
        "区分请求次数和实际发券张数，记录重试结果。",
        1,
        -2,
        1,
        2,
        108,
        [1],
        "日志平台",
        "R218 收到 2 次请求，第二次被识别为重试，实际发券 1 次。",
      ],
      [
        "核验运营成功事件",
        "检查同一编号的原始事件条数，注明入表去重是否已核实。",
        3,
        3,
        1,
        0,
        108,
        [],
        "运营埋点巡检",
        "",
      ],
      ["检查代码合入与部署版本", "核对 Story 关联的三项变更及部署状态。", 1, -1, 2, 1, 0, [], "代码仓", ""],
      [
        "确认退款重试只入账一次",
        "同一退款单超时重试后，账户应只收到一笔退款，金额与原单一致。",
        0,
        -2,
        1,
        2,
        0,
        [],
        "退款服务 · 回归回执",
        "退款单 RF-306，原单金额 68 元。两次请求返回同一流水号，账本中只有一条 68 元的入账记录。",
      ],
      [
        "安排鸿蒙端二次回归",
        "检查 HM-07 断网重试后成功页是否只展示一次，保留设备回执。",
        0,
        2,
        2,
        0,
        0,
        [],
        "测试用例平台",
        "",
      ],
      [
        "汇总夜间回归结果",
        "根据当日用例和运营回执整理报告，缺少回执的项目单独标明。",
        0,
        1,
        2,
        1,
        0,
        [2],
        "质量日报",
        "",
      ],
    ];
    if (unit.topics) {
      seed[0][0] = unit.primary;
      seed[0][1] = unit.topics[0][1];
      seed[3][0] = unit.event;
      seed[3][1] = unit.topics[2][1];
      seed[4][0] = unit.release;
      seed[5][0] = unit.verification;
      seed[5][1] = unit.topics[2][1];
      seed[5][8] = unit.name + " · 回归回执";
      seed[5][9] = unit.topics[2][2];
      seed[6][0] = unit.next;
      seed[6][1] = unit.topics[1][1];
      seed[7][0] = "汇总" + unit.name + "回归结果";
    }
    const items = seed.map(
      ([title, criterion, owner, exec, priority, stage, parent, sessions, source, evidence], i) => ({
        id: 108 + i,
        title,
        criterion,
        owner,
        exec,
        priority,
        stage,
        parent,
        sessions,
        source,
        evidence,
        ref: i === 5 ? "ST-491" : i === 7 ? "" : "ST-482",
        run: stage ? 1 : 0,
        log:
          stage === 3
            ? ["创建任务", "开始执行", "提交回执", "验收通过"]
            : stage === 2
              ? ["创建任务", "开始执行", "提交回执"]
              : stage === 1
                ? ["创建任务", "开始执行"]
                : ["创建任务"],
      }),
    );
    return { v: 1, items, at: 108, filter: -1, view: "lanes" };
  }
  function validBoard(board) {
    if (
      board?.v !== 1 ||
      !Array.isArray(board.items) ||
      !board.items.some((i) => i?.id === board.at) ||
      ![-1, 0, 1, 2, 3].includes(board.filter)
    )
      return false;
    if (
      board.alert &&
      (!Number.isInteger(board.alert.day) ||
        !Number.isInteger(board.alert.bot) ||
        !s.platform.items[board.alert.bot - 1])
    )
      return false;
    return board.items.every(
      (v, i) =>
        v &&
        v.id === i + 108 &&
        Number.isInteger(v.stage) &&
        !!issueStages[v.stage] &&
        [0, 1, 2, 3].includes(v.owner) &&
        [0, 1, 2, 3].includes(v.priority) &&
        Number.isInteger(v.exec) &&
        v.exec >= -2 &&
        v.exec <= s.platform.items.length &&
        [v.title, v.criterion, v.source, v.ref, v.evidence, v.lesson ?? "", v.reason ?? ""].every(
          (a) => typeof a === "string",
        ) &&
        (!v.ref || issueRef.test(v.ref)) &&
        (!v.due || (typeof v.due === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v.due))) &&
        (!v.sample ||
          board.items.some(
            (p) => p.id === v.sample && p.id < v.id && !!p.published && typeof p.lesson === "string",
          )) &&
        Number.isInteger(v.run) &&
        (!v.parent || board.items.some((p) => p.id === v.parent && p.id < v.id)) &&
        Array.isArray(v.sessions) &&
        v.sessions.every((id) => Number.isInteger(id) && !!byId(id)) &&
        Array.isArray(v.log) &&
        v.log.every((m) => typeof m === "string"),
    );
  }
  function setIssueView(id) {
    s.issuePage = true;
    s.expertView = false;
    s.botPage = false;
    if (issueBy(id)) {
      s.board.at = id;
      s.board.alertOpen = false;
      s.board.emptyFocus = false;
      if (s.board.view === "list") s.board.filter = -1;
      else {
        s.board.view = "detail";
        delete s.board.fromFocus;
      }
    }
    issueEdit = null;
    issuePanel = "summary";
  }
  function issueEvent(v, description) {
    v.log.push(description);
    v.log = v.log.slice(-10);
  }
  function issueBacklinks(matches) {
    return s.board.items
      .filter(matches)
      .slice(-2)
      .map((v) => btn("issuePick:" + v.id, issueKey(v), "fw-link"))
      .join("");
  }
  function alertTarget() {
    return s.board.items.find(
      (v) => v.stage < 3 && v.ref === "ST-482" && (v.id === 111 || v.alertKey === "R218"),
    );
  }
  function issueAlert() {
    const a = s.board.alert;
    if (!a || issueEdit) return "";
    const old = alertTarget();
    return (
      '<div class="pi-alert"><div class="fw-fill"><h4>' +
      botName(s.platform.items[a.bot - 1]) +
      " · 第 " +
      a.day +
      " 天 · 待确认</h4><div>ST-482 的 R218 出现两条成功事件。</div></div>" +
      (old ? issueAction("Append", "补充至 " + issueKey(old), "link", "fw-out") : "") +
      issueAction("Alert", old ? "另建 Issue" : "创建 Issue", "plus", "fw-out") +
      issueAction("Ignore", "忽略", "", "fw-link") +
      "</div>"
    );
  }
  function issueOptions(list, value) {
    return list
      .map(
        ([id, label]) =>
          '<option value="' +
          id +
          '" ' +
          (String(id) === String(value) ? "selected" : "") +
          ">" +
          escapeText(label) +
          "</option>",
      )
      .join("");
  }
  function issueSelect(label, name, options, value) {
    return (
      '<label class="pg-form">' +
      label +
      '<select id="fw-i' +
      name +
      '">' +
      issueOptions(options, value) +
      "</select></label>"
    );
  }
  function issueInput(label, name, value, limit, placeholder, wide = false) {
    return (
      '<label class="pg-form' +
      (name === "Ref" ? "" : " pi-wide") +
      '">' +
      label +
      (wide ? '<textarea rows="3"' : '<input autocomplete="off"') +
      ' id="fw-i' +
      name +
      '" maxlength="' +
      limit +
      '" placeholder="' +
      placeholder +
      '"' +
      (wide ? ">" + escapeText(value) + "</textarea>" : ' value="' + escapeText(value) + '">') +
      "</label>"
    );
  }
  function issueDraft(kind) {
    const old = currentIssue(),
      c = currentSession(),
      b = selectedBot(),
      t = cur();
    const draft = {
      title: "",
      criterion: "",
      owner: 0,
      exec: 0,
      priority: 2,
      ref: "",
      parent: 0,
      sessions: [],
      source: "手动创建",
    };
    if (kind === "Edit" || kind === "Stop") Object.assign(draft, old, { sessions: [...old.sessions] });
    if (kind === "Child")
      Object.assign(draft, {
        parent: old.id,
        priority: old.priority,
        ref: old.ref,
        source: issueKey(old) + " · 子任务",
      });
    if (kind === "Reuse")
      Object.assign(draft, { sample: old.id, source: "经验 · " + issueKey(old), criterion: old.lesson });
    if (kind === "Session") {
      const x = c.nodes[c.pick];
      if (!x) return;
      draft.source = "会话 " + nodeId(c, c.pick);
      draft.sessions = [c.id];
      draft.title = (x.k === 12 ? eventFor(c, x) : "") || topics[x.k].title;
      draft.exec = c.id === 2 ? 1 : c.botId || (c.cloud ? -2 : -1);
      draft.criterion = "根据本次核验回执说明结论、证据和未确认项。";
      if (c.id <= 2) draft.ref = "ST-482";
    }
    if (kind === "Bot") {
      const thread = botSession(b);
      draft.source = "BOT-" + String(b.id).padStart(2, "0") + " · " + b.name;
      draft.exec = b.id;
      draft.originBot = b.id;
      draft.title = b.name + " · 跟进检查结果";
      draft.criterion = botKinds[b.kind].description;
      if (thread) draft.sessions = [thread.id];
      if (b.id === 1) draft.ref = "ST-482";
    }
    if (kind === "Alert") {
      const a = s.board.alert;
      Object.assign(draft, {
        title: "复查 R218 成功事件重复上报",
        source: "第 " + a.day + " 天 · " + s.platform.items[a.bot - 1].name,
        ref: "ST-482",
        priority: 1,
        exec: a.bot,
        originBot: a.bot,
        alertKey: "R218",
        criterion: "同一领取记录出现两条成功事件，核对实际发券次数和报表去重。",
      });
    }
    if (kind === "Portal" && t) {
      const known = t.p < builtins && !ports[t.p].external;
      const display = known ? ports[t.p].name : t.p >= builtins ? "自定义门户" : "外部网页";
      draft.source = display + " · " + handle(t);
      draft.exec = -1;
      draft.title = display + " · 跟进当前页面";
      if (known) {
        draft.ref = "ST-482";
        draft.portal = t.p;
        if (t.p === 0) {
          draft.ref = ["PRD-128", "SE-46", "ST-482", "CI-318"][t.view];
          draft.title =
            draft.ref + " · " + ["弱网领券体验", "端云去重方案", "弱网领券验收", "检查构建版本"][t.view];
        }
        if (t.p === 1) {
          draft.title = "鸿蒙真机 HM-07 · 跟进弱网复现";
          draft.exec = 2;
          draft.criterion = "记录断网重试后的成功页展示次数，并关联真机回执。";
        }
        if (t.p === 3) {
          draft.title = "核实成功事件重复上报";
          draft.exec = 3;
          draft.criterion = "按领取编号核对采集事件，确认去重口径。";
        }
      }
    }
    const back = s.botPage ? "bots" : s.expertView ? "expertview" : s.issuePage ? "issues" : "pcview";
    setIssueView();
    issueEdit = { kind, draft, back };
  }
  function issueForm(v) {
    const { kind, draft: d } = issueEdit;
    const editing = kind === "Edit" || kind === "Stop";
    const executors = [
      [0, "人工处理"],
      [-1, "本机 DSH"],
      [-2, "服务器 DSH"],
      ...s.platform.items.map((b) => [
        b.id,
        b.name + " · " + (b.cloud ? "服务器" : "本机") + (b.enabled ? "" : " · 已停用"),
      ]),
    ];
    const label =
      kind === "Stop"
        ? "暂停并重新指派 " + issueKey(v)
        : editing
          ? "编辑 " + issueKey(v)
          : d.parent
            ? "创建子 Issue"
            : "创建 Issue";
    const linked = d.ref && s.board.items.filter((x) => x.ref === d.ref && (!editing || x !== v)).length;
    return (
      '<div class="fw-heading"><h2>' +
      label +
      '</h2><span class="fw-sub">' +
      escapeText(d.source) +
      "</span></div>" +
      '<div class="pi-fields">' +
      issueInput("任务标题", "Title", d.title, 72, "例如 排查弱网下领券成功事件重复") +
      issueInput(
        "目标与验收标准",
        "Criterion",
        d.criterion,
        200,
        "写清期望结果和需要提供的证据，可稍后补充",
        true,
      ) +
      issueSelect(
        "负责人",
        "Owner",
        issueOwners.map((name, i) => [i, name]),
        d.owner,
      ) +
      issueSelect("执行者", "Exec", executors, d.exec) +
      issueSelect(
        "优先级",
        "Priority",
        [0, 1, 2, 3].map((i) => [i, "P" + i + " · " + ["紧急", "高", "正常", "低"][i]]),
        d.priority,
      ) +
      issueInput("关联 WiseDevOps 编号", "Ref", d.ref, 28, "如 ST-482，可留空") +
      '<label class="pg-form pi-wide">计划完成日期（可选）<input type="date" id="fw-iDue" value="' +
      (d.due || "") +
      '"></label></div>' +
      '<div class="fw-sub" id="fw-iRefHint">' +
      (linked ? "该编号已有 " + linked + " 条关联任务。" : "") +
      "仅建立引用，不会在 WiseDevOps 重复建单。</div>" +
      (d.sessions.length
        ? line(
            "messages-square",
            "关联会话 " + d.sessions.map((id) => sessionName(byId(id))).join("、") + " · 不复制对话原文",
          )
        : "") +
      (d.sample ? tnote("参考经验 · PG-" + d.sample, escapeText(issueBy(d.sample).lesson), true) : "") +
      '<div class="bad" id="fw-iError" role="alert"></div><div class="pi-actions fw-row">' +
      issueAction(
        "Save",
        kind === "Stop" ? "确认暂停并改派" : editing ? "保存修改" : "创建并指派",
        editing ? "check" : "plus",
        "fw-main",
      ) +
      issueAction("Cancel", "取消") +
      "</div>"
    );
  }
  function issueError(text, control) {
    get("iError").textContent = text;
    if (control) get("i" + control).focus();
  }
  function issueSave() {
    const d = issueEdit.draft,
      editing = issueEdit.kind === "Edit" || issueEdit.kind === "Stop";
    const title = get("iTitle").value.trim(),
      criterion = get("iCriterion").value.trim(),
      ref = get("iRef").value.trim().toUpperCase();
    if (!title) return issueError("请填写任务标题。", "Title");
    if (ref && !issueRef.test(ref)) return issueError("请用 ST-482 这样的工单编号。", "Ref");
    if (
      s.board.items.some(
        (v) => v.id !== d.id && v.stage !== 3 && v.title === title && v.ref === ref && v.parent === d.parent,
      )
    )
      return issueError("已存在同一工单下的同名任务，请检查后调整标题。", "Title");
    if (!get("iDue").validity.valid) return issueError("请检查计划完成日期。", "Due");
    const fields = {
      title,
      criterion,
      ref,
      due: get("iDue").value,
      owner: Number(get("iOwner").value),
      exec: Number(get("iExec").value),
      priority: Number(get("iPriority").value),
    };
    if (editing) {
      const v = currentIssue();
      if (issueEdit.kind === "Stop" && v.stage === 1) {
        v.stage = 0;
        issueEvent(v, "暂停第 " + v.run + " 次执行");
      }
      if (v.stage !== 0) return;
      Object.assign(v, fields);
      issueEvent(v, "更新指派 · " + issueOwners[v.owner] + " / " + issueExecutor(v));
    } else {
      const v = {
        ...d,
        ...fields,
        id: 108 + s.board.items.length,
        stage: 0,
        run: 0,
        evidence: "",
        log: ["创建并指派 · " + issueOwners[fields.owner] + " / " + issueExecutor(fields)],
      };
      s.board.items.push(v);
      s.board.at = v.id;
      if (issueEdit.kind === "Alert") delete s.board.alert;
      if (v.parent) issueEvent(issueBy(v.parent), "新增子任务 " + issueKey(v));
    }
    setIssueView(editing && s.board.view === "focus" ? undefined : s.board.at);
    show(editing ? "已更新指派" : "已创建 " + issueKey(currentIssue()));
    focusIssueControl();
  }
  function demoProof(v) {
    if (!v.run || v.exec === 0 || v.ref !== "ST-482") return "";
    if (v.id === 108) return "R218 的真机成功页展示一次，实际发券一次，原始成功事件两条。报表影响仍待核实。";
    if (v.id === 110) return "R218 发生两次请求，第二次重试已去重，实际发券一次。";
    if (v.id === 112) return botKinds.code.result;
    return v.exec > 0 ? botKinds[s.platform.items[v.exec - 1].kind].result : "";
  }
  function issueFollowup(v, kind) {
    const list = s.sessions.list.filter((c) => !v.sessions.includes(c.id));
    const forms = {
      Result: ["提交执行结果", "本次结论、证据或回执编号", demoProof(v), "提交验收"],
      Back: ["退回补充", "需要补充的证据", "", "退回待办"],
      Share: [
        "提炼经验",
        "只保留可复用的核验步骤",
        v.id === 108
          ? "单次领券先按编号核对实际发券数，再查原始成功事件与报表去重。缺少报表回执时保留未知项。"
          : "",
        "提交团队审核",
      ],
      Link: ["关联已有会话", "", "", "建立关联"],
    };
    const [heading, label, value, action] = forms[kind];
    const field =
      kind === "Link"
        ? '<label class="pg-form">会话<select id="fw-iSession">' +
          list.map((c) => '<option value="' + c.id + '">' + sessionTitle(c) + "</option>").join("") +
          "</select></label>"
        : issueInput(
            label,
            "Response",
            value,
            220,
            kind === "Share" ? "适用条件、核验步骤和不适用情形" : "请输入本次说明",
            true,
          );
    return (
      '<section class="pi-section pi-cut"><h3>' +
      heading +
      "</h3>" +
      field +
      (kind === "Share"
        ? info("仅提交上方文字。请移除账号和个人信息。原始对话和附件保留在原会话。", "lock-keyhole")
        : kind === "Result"
          ? '<div class="fw-sub">由负责人核对证据后验收。提交不会更新 WiseDevOps。</div>'
          : "") +
      '<div class="bad" role="alert" id="fw-iError"></div><div class="fw-row">' +
      issueAction("Confirm", action, "check", "fw-main") +
      issueAction("Cancel", "取消") +
      "</div></section>"
    );
  }
  function issueControls(v, pending, blocked) {
    if (s.board.view === "detail" && v.owner !== 0 && v.stage < 3) {
      const person = issueOwners[v.owner].split(" · ")[0];
      return (
        '<span class="fw-sub">' +
        (v.stage === 2 ? "等待 " + person + " 验收" : person + " 负责此任务") +
        "</span>"
      );
    }
    const controls = [];
    if (v.stage === 0) {
      controls.push(
        issueAction("Start", "开始执行", "play", "fw-main", !!blocked),
        issueAction("Edit", "编辑与指派", "pencil"),
      );
    } else if (v.stage === 1) {
      controls.push(
        issueAction("Result", "提交结果", "file-check", "fw-main", !!(pending.length || blocked)),
        issueAction("Stop", "暂停并重新指派", "pause"),
      );
    } else if (v.stage === 2) {
      controls.push(
        issueAction("Accept", "验收通过", "check", "fw-main", !!pending.length || !v.evidence),
        issueAction("Back", "退回补充", "undo-2"),
      );
    } else if (!v.lesson) controls.push(issueAction("Share", "提炼为团队经验", "book-open", "fw-main"));
    else if (!v.published)
      controls.push(
        issueAction("Publish", "模拟审核并发布", "check", "fw-main"),
        issueAction("Withdraw", "撤回候选", "undo-2"),
      );
    else controls.push(issueAction("Reuse", "用此经验创建 Issue", "copy-plus", "fw-main"));
    return controls.join("");
  }
  function issueSummary(v) {
    const children = issueKids(v),
      pending = children.filter((x) => x.stage !== 3),
      blocked = issueBlocked(v);
    const lineField = (k, val) => '<div><span class="fw-sub">' + k + "</span>" + val + "</div>";
    const refs = v.sessions
      .map((id) => issueAction("Thread:" + id, sessionName(byId(id)), "messages-square", "fw-link"))
      .join("");
    const childrenHtml = children
      .map(
        (child) =>
          '<button type="button" class="pi-row" data-do="issuePick:' +
          child.id +
          '"><span class="pi-id">' +
          issueKey(child) +
          "</span><span>" +
          escapeText(child.title) +
          '</span><span class="fw-sub">' +
          escapeText(issueExecutor(child)) +
          "</span>" +
          issueStatus(child) +
          "</button>",
      )
      .join("");
    const runLink = /^演练 RUN-(\d+) · v(\d+)$/.exec(v.source);
    const traceButton =
      runLink && Number.isSafeInteger(v.started)
        ? '<button data-act="reviewRun:' +
          runLink[1] +
          ":" +
          runLink[2] +
          ":" +
          v.started +
          '" class="fw-link">' +
          ico("activity") +
          "回看关联证据</button>"
        : v.ref === "ST-482"
          ? '<button data-act="delegate" class="fw-link">' + ico("sparkles") + "交给 SuperAgent 核验</button>"
          : "";
    const refsLine =
      '<div class="pi-line fw-sub">会话与专家树 ' +
      (refs || "暂无关联") +
      (v.sessions.length < s.sessions.list.length ? issueAction("Link", "关联会话", "link", "fw-link") : "") +
      "</div>";
    return (
      '<div class="pb-stats">' +
      lineField("负责人", issueOwners[v.owner]) +
      lineField(
        "执行者",
        v.exec > 0
          ? btn("botLink:" + v.exec, escapeText(issueExecutor(v)) + ico("arrow-up-right"), "fw-link")
          : escapeText(issueExecutor(v)),
      ) +
      lineField(
        "WiseDevOps",
        v.ref === "ST-482"
          ? issueAction("Wise", "ST-482", "arrow-up-right", "fw-link")
          : escapeText(v.ref || "未关联"),
      ) +
      "</div>" +
      '<div class="pi-section"><h4>目标与验收标准</h4><div class="pi-content">' +
      escapeText(v.criterion || "尚未补充验收标准。") +
      "</div>" +
      traceButton +
      refsLine +
      "</div>" +
      (v.sample ? tnote("参考经验 · PG-" + v.sample, escapeText(issueBy(v.sample).lesson), true) : "") +
      (v.reason && v.stage < 2 ? tnote("上次退回原因", escapeText(v.reason)) : "") +
      (v.stage >= 2 ? tnote("第 " + v.run + " 次执行 · 核验结果", escapeText(v.evidence), true) : "") +
      (v.lesson
        ? tnote(v.published ? "经验已发布 · " + issueKey(v) : "经验候选 · 待审核", escapeText(v.lesson))
        : "") +
      (children.length || v.stage < 2
        ? '<div><div class="fw-heading"><h4>子 Issue　<span class="fw-sub">' +
          (children.length - pending.length) +
          " / " +
          children.length +
          " 已完成</span></h4>" +
          (v.stage < 2 ? issueAction("Child", "添加子 Issue", "plus", "fw-link") : "") +
          "</div>" +
          childrenHtml +
          "</div>"
        : "") +
      (v.stage < 2 && blocked
        ? info(blocked + "。可等待恢复或重新指派，任务不会自动迁移。", "circle-pause")
        : "") +
      (pending.length && v.stage === 1
        ? '<div class="fw-sub">还有 ' + pending.length + " 个子 Issue 未完成。全部验收后可以提交汇总。</div>"
        : "") +
      '<div class="pi-actions pi-cut fw-row">' +
      issueControls(v, pending, blocked) +
      "</div>"
    );
  }
  function issueDetail(v) {
    const header =
      '<div class="pi-section"><div class="pi-line"><span class="pi-id">' +
      issueKey(v) +
      "</span>" +
      issuePriority(v) +
      issueStatus(v) +
      '<span class="fw-fill"></span>' +
      (v.parent ? issueAction("Pick:" + v.parent, "上级 PG-" + v.parent, "corner-left-up", "fw-link") : "") +
      "</div><h2>" +
      escapeText(v.title) +
      "</h2>" +
      '<div class="fw-sub">来源　' +
      escapeText(v.source) +
      (v.run ? "　·　第 " + v.run + " 次执行" : "") +
      (v.due ? "　·　计划完成 " + v.due : "") +
      "</div></div>";
    if (issueEdit) return issueForm(v);
    if (!["summary", "log"].includes(issuePanel)) return header + issueFollowup(v, issuePanel);
    const tabs =
      '<div class="pb-links">' +
      btn("issueSummary", "任务详情", issuePanel === "summary" ? "fw-sel" : "") +
      btn("issueHistory", ico("history") + "动态 " + v.log.length, issuePanel === "log" ? "fw-sel" : "") +
      "</div>";
    const history =
      '<div class="pi-section"><div class="fw-chat"><div class="fw-row"><input aria-label="补充任务进展" autocomplete="off" maxlength="120" id="fw-iNote" placeholder="补充进展或说明"><button type="button" data-do="issueNote" class="fw-out">添加记录</button></div></div><div id="fw-iError" class="bad" role="alert"></div>' +
      [...v.log]
        .reverse()
        .map(
          (entry) =>
            '<div class="pi-log">' +
            ico("circle-dot") +
            '<span class="fw-fill">' +
            escapeText(entry) +
            "</span></div>",
        )
        .join("") +
      "</div>";
    return header + tabs + (issuePanel === "log" ? history : issueSummary(v));
  }
  function issueBoardHeader() {
    const view = s.board.view;
    const tab = (op, icon, label, on) =>
      '<button type="button" data-do="issue' +
      op +
      '" aria-pressed="' +
      on +
      '">' +
      ico(icon) +
      label +
      "</button>";
    return (
      '<div class="pk-bar"><div class="pk-tabs" role="group" aria-label="任务视图">' +
      tab("Lanes", "columns-3", "看板", view === "lanes") +
      tab("Focus", "focus", "专注", false) +
      tab("List", "list", "列表", view === "list") +
      "</div>" +
      '<button type="button" class="fw-out pk-create" data-do="issueNew" aria-label="创建 Issue">' +
      ico("plus") +
      '<span class="pk-large">创建 Issue</span><span class="pk-mini">新建</span></button></div>'
    );
  }
  function issueLanes() {
    const lanes = [[], [], [], []],
      alert = s.board.alert,
      match = alert && alertTarget();
    if (alert)
      lanes[0].push({
        id: 0,
        key: match ? issueKey(match) : "ST-482",
        title: match ? match.title : "核对 R218 的两条成功事件",
        icon: "bot",
        by: s.platform.items[alert.bot - 1].name,
        note: "新线索",
        action: "核对提醒",
        priority: match?.priority ?? 1,
        order: 2,
      });
    for (const v of s.board.items) {
      if (v === match) continue;
      const children = issueKids(v),
        waiting = children.filter((k) => k.stage !== 3).length;
      const blocked = v.stage < 2 && issueBlocked(v),
        owner = issueOwners[v.owner].split(" · ")[0];
      const row = {
        id: v.id,
        key: issueKey(v),
        title: v.title,
        by: v.exec === 0 ? owner : issueExecutor(v),
        icon: v.exec === 0 ? "user-round" : v.exec > 0 ? "bot" : v.exec === -1 ? "monitor" : "server",
        priority: v.priority,
        order: 0,
      };
      if (v.stage === 3) {
        lanes[3].push({ ...row, note: "已验收" });
        continue;
      }
      if (waiting && v.stage !== 0) {
        lanes[2].push({
          ...row,
          by: "等 " + waiting + " 个子任务",
          icon: "git-branch",
          note: children.length - waiting + " / " + children.length + " 已完成",
        });
      } else if (!blocked && v.stage === 1 && v.exec !== 0 && !children.length) {
        lanes[1].push({ ...row, note: v.owner === 0 ? "" : owner + " 负责" });
      } else if (v.owner !== 0) {
        lanes[2].push({
          ...row,
          icon: "user-round",
          by: issueOwners[v.owner],
          note: blocked || ["待启动", "待提交", "待验收"][v.stage],
        });
      } else {
        const [note, action, order] = blocked
          ? [blocked, "调整指派", 1]
          : v.stage === 2
            ? ["待验收", "查看证据", 0]
            : v.stage === 1
              ? [children.length ? "可汇总" : "待提交", "提交结果", 2]
              : [v.reason ? "已退回" : "待启动", "查看安排", 3];
        lanes[0].push({ ...row, note, action, order });
      }
    }
    lanes[0].sort((a, b) => a.priority - b.priority || a.order - b.order || a.id - b.id);
    return lanes;
  }
  function issueCard(row, first = false) {
    const top =
      '<span class="pk-top"><span class="pi-id">' +
      row.key +
      "</span><span>" +
      (row.priority === 0 ? "紧急　" : "") +
      escapeText(row.note) +
      "</span></span>";
    const action = row.action ? '<span class="pk-next">' + row.action + ico("arrow-right") + "</span>" : "";
    const bottom =
      '<span class="pk-bottom"><span class="pk-by">' +
      ico(row.icon) +
      escapeText(row.by) +
      "</span>" +
      action +
      "</span>";
    return btn(
      "issueCard:" + row.id,
      top + '<span class="pk-task">' + escapeText(row.title) + "</span>" + bottom,
      "pk-card" + (first ? " is-next" : ""),
    );
  }
  function issueLaneBoard() {
    const board = s.board,
      lanes = issueLanes(),
      done = lanes[3];
    const heads = [
      ["inbox", "待我处理", "暂时没有需要你处理的事"],
      ["circle-play", "执行中", "暂无执行中的任务"],
      ["clock-3", "等待协作", "暂无等待中的任务"],
    ];
    const columns = heads
      .map(([icon, label, empty], index) => {
        const rows = lanes[index],
          expanded = !!(board.expanded & (1 << index));
        const visible = expanded ? rows : rows.slice(0, 3);
        const cards = visible.map((row, i) => issueCard(row, index === 0 && i === 0)).join("");
        const more =
          rows.length > 3
            ? '<button type="button" data-do="issueExpand:' +
              index +
              '" aria-expanded="' +
              expanded +
              '" class="pk-reveal">' +
              ico(expanded ? "chevron-up" : "chevron-down") +
              (expanded ? "收起" : "还有 " + (rows.length - 3) + " 件") +
              "</button>"
            : "";
        const count = '<span class="pk-count">' + rows.length + "</span>";
        const fold = index
          ? '<button type="button" data-do="issueFold:' +
            index +
            '" class="pk-fold" aria-expanded="' +
            !!(board.revealed & (1 << index)) +
            '" aria-controls="pk-items-' +
            index +
            '">' +
            ico(icon) +
            label +
            count +
            '<span class="fw-fill"></span><span class="pk-chevron">' +
            ico("chevron-right") +
            "</span></button>"
          : "";
        return (
          '<section class="pk-rail' +
          (index === 0 ? " me" : "") +
          '" aria-label="' +
          label +
          '"><div class="pk-railhead">' +
          ico(icon) +
          "<h3>" +
          label +
          "</h3>" +
          count +
          "</div>" +
          fold +
          '<div id="pk-items-' +
          index +
          '" class="pk-stack">' +
          (cards || '<div class="pk-blank">' + empty + "</div>") +
          more +
          "</div></section>"
        );
      })
      .join("");
    const archived =
      '<div class="pk-bottomrow"><button type="button" data-do="issueAllDone" aria-expanded="' +
      !!board.done +
      '" aria-controls="pk-complete">' +
      ico(board.done ? "chevron-down" : "chevron-right") +
      "已完成" +
      '<span class="pk-count">' +
      done.length +
      "</span></button></div>" +
      '<section id="pk-complete" aria-label="已完成" class="pk-done" ' +
      (board.done ? "" : "hidden") +
      ">" +
      (board.done ? done.map((row) => issueCard(row)).join("") : "") +
      "</section>";
    return issueBoardHeader() + '<div class="pk-board">' + columns + "</div>" + archived;
  }
  function issueFocusView(v) {
    const board = s.board,
      rows = issueLanes()[0],
      alert = board.alertOpen && board.alert;
    const current = rows.find((row) => row.id === (alert ? 0 : v.id));
    const more = rows.length > (current ? 1 : 0);
    const top =
      '<div class="pk-summary">' +
      issueAction("Lanes", "返回看板", "arrow-left", "") +
      '<span class="fw-fill"></span><span class="fw-sub">待我处理 ' +
      rows.length +
      "</span>" +
      (current && more ? issueAction("Next", "先跳过", "skip-forward", "") : "") +
      "</div>";
    if (board.emptyFocus)
      return (
        top +
        (rows.length
          ? issueAction("Focus", "查看待处理任务", "arrow-right", "fw-out")
          : '<div class="pk-blank">暂时没有需要你处理的事。</div>')
      );
    if (alert) {
      const match = alertTarget();
      return (
        top +
        "<h2>" +
        (match ? issueKey(match) + "　" + escapeText(match.title) : "核对重复上报") +
        "</h2>" +
        issueAlert()
      );
    }
    if (!["summary", "log"].includes(issuePanel))
      return '<article class="pi-detail">' + issueDetail(v) + "</article>";
    const full = issueAction("Full", "完整详情", "panel-right-open", "pk-more");
    const title =
      '<div class="pk-reading"><div class="fw-sub">' +
      issueKey(v) +
      "　·　" +
      escapeText(issueExecutor(v)) +
      (v.due ? "　·　计划完成 " + v.due : "") +
      "</div><h2>" +
      escapeText(v.title) +
      "</h2></div>";
    if (!current) {
      const outcome =
        v.stage === 3
          ? "已验收通过"
          : v.owner !== 0
            ? "已交给 " + issueOwners[v.owner]
            : v.stage === 1 && !issueBlocked(v)
              ? "已开始执行"
              : "等待协作";
      return (
        top +
        title +
        '<div class="pk-summary pk-answer">' +
        ico(v.stage === 3 ? "circle-check" : "clock-3") +
        outcome +
        (more ? "" : "，暂时没有其他待处理任务。") +
        '</div><div class="pk-actions fw-row">' +
        (more ? issueAction("Next", "下一件", "arrow-right", "fw-main") : "") +
        full +
        "</div>"
      );
    }
    const section = (label, body, shade = false) =>
      '<section class="pk-reading' +
      (shade ? " pk-answer" : "") +
      '"><h3>' +
      label +
      '</h3><div class="pi-content">' +
      escapeText(body) +
      "</div></section>";
    const target = section("验收标准", v.criterion || "未填写验收标准。");
    const result =
      v.stage === 2
        ? section("执行证据 · " + escapeText(v.source), v.evidence || "未收到证据，请退回补充。", true)
        : v.reason
          ? section("退回原因", v.reason, true)
          : "";
    const blocked = v.stage < 2 && issueBlocked(v);
    const actions = blocked
      ? issueAction(v.stage === 0 ? "Edit" : "Stop", "重新指派", "user-round-pen", "fw-main") +
        (s.offline && blocked === "等待本机上线" ? btn("power", ico("power") + "模拟开机", "fw-out") : "")
      : issueControls(v, [], false);
    return (
      top +
      title +
      target +
      result +
      (blocked ? section("执行受阻", blocked + "。可以等待恢复或改派给其他执行者。", true) : "") +
      '<div class="pk-actions fw-row">' +
      actions +
      full +
      "</div>"
    );
  }
  function renderIssues() {
    const board = s.board,
      v = currentIssue();
    const simulation = "<span>模拟数据 · 不写入 WiseDevOps</span>";
    const power = btn("power", ico("power") + (s.offline ? "模拟开机" : "模拟关机"), "");
    const machines =
      board.view === "list" && !issueEdit
        ? "<span>" + (s.offline ? "本机离线" : "本机在线") + " · 服务器在线</span>" + power
        : "";
    get("foot").innerHTML = machines + '<span class="fw-fill"></span>' + simulation;
    if (issueEdit)
      get("issues").innerHTML =
        '<div class="pk-only"><article class="pi-detail">' + issueForm(v) + "</article></div>";
    else if (board.view === "list") renderIssueList();
    else if (board.view === "lanes") get("issues").innerHTML = issueLaneBoard();
    else {
      const back =
        board.fromFocus === v.id
          ? issueAction("Resume", "返回专注", "arrow-left", "")
          : issueAction("Lanes", "返回看板", "arrow-left", "");
      const detail =
        (["summary", "log"].includes(issuePanel) ? '<div class="pk-summary">' + back + "</div>" : "") +
        '<article class="pi-detail">' +
        issueDetail(v) +
        "</article>";
      get("issues").innerHTML =
        '<div class="pk-only">' + (board.view === "focus" ? issueFocusView(v) : detail) + "</div>";
    }
  }
  function renderIssueList() {
    const board = s.board,
      v = currentIssue(),
      rows = board.items.filter((x) => board.filter === -1 || x.stage === board.filter);
    const header = issueBoardHeader();
    const filters =
      '<div class="fw-heading"><h3>任务 <span class="fw-sub"> ' +
      rows.length +
      '</span></h3><select aria-label="按状态筛选" id="fw-iFilter" ' +
      (issueEdit ? "disabled" : "") +
      ">" +
      issueOptions([[-1, "全部状态"], ...issueStages.map((label, i) => [i, label])], board.filter) +
      "</select></div>";
    const picker =
      '<select class="pi-mobile" aria-label="选择 Issue" id="fw-iMobile">' +
      issueOptions(
        rows.map((x) => [x.id, issueKey(x) + " " + x.title]),
        v.id,
      ) +
      "</select>";
    const items = rows
      .map(
        (x) =>
          '<button type="button" class="pi-item" data-do="issuePick:' +
          x.id +
          '" aria-pressed="' +
          (x === v) +
          '" ' +
          (issueEdit ? "disabled" : "") +
          ">" +
          '<span class="pi-line"><span class="pi-id">' +
          issueKey(x) +
          "</span>" +
          issuePriority(x) +
          '<span class="fw-fill"></span>' +
          issueStatus(x) +
          "</span>" +
          '<span class="pi-title">' +
          (x.parent ? ico("corner-down-right") + " " : "") +
          escapeText(x.title) +
          "</span>" +
          '<span class="fw-sub">' +
          issueOwners[x.owner] +
          " · " +
          escapeText(issueExecutor(x)) +
          "</span></button>",
      )
      .join("");
    const detail =
      issueEdit || rows.length
        ? issueDetail(v)
        : hero(
            "list-checks",
            "当前没有符合条件的任务",
            "切换筛选条件或创建新任务。",
            issueAction("Clear", "显示全部"),
          );
    get("issues").innerHTML =
      header +
      issueAlert() +
      '<div class="pi-body ' +
      (issueEdit ? "pi-writing" : "") +
      '"><aside class="pi-list" aria-label="Issue 列表">' +
      filters +
      (rows.length ? picker : "") +
      items +
      "</aside>" +
      '<article class="pi-detail">' +
      detail +
      "</article></div>";
  }
  function confirmIssueAction(v) {
    const form = issuePanel;
    const value = get("iResponse")?.value.trim();
    if (form !== "Link" && !value) return issueError("请填写本次说明。", "Response");
    if (form === "Link") {
      const id = Number(get("iSession").value);
      if (!byId(id) || v.sessions.includes(id)) return issueError("请选择尚未关联的会话。");
      v.sessions.push(id);
      issueEvent(v, "关联会话 " + sessionName(byId(id)));
    } else if (form === "Result" && v.stage === 1) {
      if (issueKids(v).some((x) => x.stage !== 3) || issueBlocked(v))
        return issueError("请先确认子任务和执行环境。");
      v.evidence = value;
      v.stage = 2;
      delete v.reason;
      issueEvent(v, "第 " + v.run + " 次提交验收 · " + value);
    } else if (form === "Back" && v.stage === 2) {
      v.stage = 0;
      v.reason = value;
      issueEvent(v, "退回补充 · " + value);
    } else if (form === "Share" && v.stage === 3) {
      v.lesson = value;
      issueEvent(v, "提交经验候选，等待团队审核");
    }
    setIssueView(s.board.view === "focus" ? undefined : v.id);
    show("已更新 " + issueKey(v));
    focusIssueControl();
  }
  function focusIssueControl(preferred) {
    const area = get("issues");
    const control = (action) => area.querySelector('button[data-do="' + action + '"]:enabled');
    const target =
      (preferred && control(preferred)) ||
      control("issueResume") ||
      control("issueLanes") ||
      control("issueNew");
    target?.focus({ preventScroll: true });
  }
  function navigateIssues(op, n) {
    const board = s.board,
      oldView = board.view;
    const last = board.alertOpen ? 0 : board.at;
    let target;
    if (oldView === "list") board.listAt = board.at;
    if (op === "Card" || op === "Focus" || op === "Next") {
      const mine = issueLanes()[0];
      const index = mine.findIndex((row) => row.id === last);
      const id =
        op === "Card" ? n : op === "Next" && mine.length ? mine[(index + 1) % mine.length].id : mine[0]?.id;
      if (id !== undefined && !(id === 0 ? board.alert : issueBy(id))) return;
      board.alertOpen = id === 0;
      board.emptyFocus = id === undefined;
      if (id) board.at = id;
      board.view = board.emptyFocus || mine.some((row) => row.id === id) ? "focus" : "detail";
      delete board.fromFocus;
    } else if (op === "Full") {
      board.fromFocus = board.at;
      board.view = "detail";
    } else if (op === "Resume") {
      board.view = "focus";
      delete board.fromFocus;
    } else if (op === "AllDone") {
      board.done = !board.done;
      target = "issueAllDone";
    } else if (op === "Expand") {
      board.expanded = (board.expanded || 0) ^ (1 << n);
      target = "issueExpand:" + n;
    } else if (op === "Fold") {
      board.revealed = (board.revealed || 0) ^ (1 << n);
      target = "issueFold:" + n;
    } else {
      board.view = op === "List" ? "list" : "lanes";
      delete board.fromFocus;
      board.alertOpen = false;
      board.emptyFocus = false;
      if (board.view === "list") {
        const options = board.items.filter((x) => board.filter === -1 || x.stage === board.filter);
        board.at =
          options.find((x) => x.id === board.listAt)?.id ??
          options.find((x) => x.id === board.at)?.id ??
          options[0]?.id ??
          board.at;
        target = "issueList";
      } else if (["focus", "detail"].includes(oldView)) {
        target = "issueCard:" + last;
      }
    }
    setIssueView();
    const msg =
      board.view === "focus"
        ? board.emptyFocus
          ? "暂无待处理任务"
          : board.alertOpen
            ? "核对提醒"
            : "专注处理 " + issueKey(currentIssue())
        : board.view === "detail"
          ? "任务详情 " + issueKey(currentIssue())
          : board.view === "list"
            ? "任务列表"
            : "任务看板";
    show(msg);
    focusIssueControl(target);
  }
  function issueCommand(op, n) {
    const v = currentIssue(),
      board = s.board;
    if (
      ["Card", "Lanes", "Focus", "Next", "Full", "Resume", "List", "Expand", "Fold", "AllDone"].includes(op)
    ) {
      navigateIssues(op, n);
      return;
    }
    if (["New", "Edit", "Child", "Reuse", "Portal", "Session", "Bot", "Alert"].includes(op)) {
      issueDraft(op);
      show("填写任务信息");
      get("iTitle")?.focus({ preventScroll: true });
      return;
    }
    if (op === "Save") {
      issueSave();
      return;
    }
    if (op === "Confirm") {
      confirmIssueAction(v);
      return;
    }
    if (op === "Cancel") {
      const back = issueEdit?.back;
      issueEdit = null;
      issuePanel = "summary";
      if (back && back !== "issues") {
        act(back);
        return;
      }
    } else if (op === "Append" && board.alert && alertTarget()) {
      const target = alertTarget(),
        a = board.alert;
      issueEvent(
        target,
        "第 " + a.day + " 天 · " + s.platform.items[a.bot - 1].name + " 发现 R218 出现两条成功事件。",
      );
      delete board.alert;
      setIssueView(target.id);
      issuePanel = "log";
    } else if (op === "Ignore") {
      delete board.alert;
      if (board.alertOpen) {
        navigateIssues("Lanes");
        return;
      }
    } else if (op === "Pick" && issueBy(n)) {
      if (board.view === "list") {
        if (board.filter !== -1 && issueBy(n).stage !== board.filter) board.filter = -1;
        board.at = n;
        setIssueView();
      } else setIssueView(n);
    } else if (op === "Filter" || op === "Clear") {
      board.filter = op === "Filter" ? n : -1;
      const first = board.items.find((x) => x.stage === n);
      if (first && v.stage !== n) board.at = first.id;
      issuePanel = "summary";
    } else if (op === "Note") {
      const note = get("iNote").value.trim();
      if (!note) return issueError("请填写进展或说明。", "Note");
      issueEvent(v, "我 · " + note);
      issuePanel = "log";
    } else if (op === "History") issuePanel = "log";
    else if (op === "Summary") issuePanel = "summary";
    else if (["Result", "Back", "Share", "Link"].includes(op)) issuePanel = op;
    else if (op === "Thread" && byId(n)) {
      act("session:" + n);
      return;
    } else if (op === "Wise") {
      s.issuePage = false;
      s.remote = false;
      const page = open(0, true);
      page.view = 2;
    } else if (op === "Start" && v.stage === 0 && !issueBlocked(v)) {
      v.stage = 1;
      v.run++;
      const b = v.exec > 0 ? s.platform.items[v.exec - 1] : null;
      if (v.exec !== 0 && s.sessions.list.length < LIMIT_SESSIONS) {
        const c = blankSession(s.sessions.list.length + 1, b ? b.cloud : v.exec === -2);
        c.issue = v.id;
        if (b) c.botId = b.id;
        s.sessions.list.push(c);
        askTopic(c, b ? botKinds[b.kind].topic : detectTopic(v.title), { question: v.title });
        v.sessions.push(c.id);
      }
      issueEvent(v, "第 " + v.run + " 次开始执行 · " + issueExecutor(v));
      if (board.view === "list") board.filter = -1;
    } else if (op === "Stop" && v.stage === 1) {
      issueDraft("Stop");
    } else if (op === "Accept" && v.stage === 2 && v.evidence && !issueKids(v).some((x) => x.stage !== 3)) {
      v.stage = 3;
      issueEvent(v, issueOwners[v.owner] + " · 验收通过");
      if (board.view === "list") board.filter = -1;
      if (v.parent) issueEvent(issueBy(v.parent), issueKey(v) + " 验收通过");
    } else if (op === "Publish" && v.lesson && !v.published) {
      v.published = true;
      issueEvent(v, "通过审核，经验已可复用");
    } else if (op === "Withdraw" && !v.published) {
      delete v.lesson;
      issueEvent(v, "撤回经验候选");
    }
    show(op === "Accept" && v.stage === 3 ? issueKey(v) + " 已验收通过" : "已更新任务中心");
    if (get("iResponse")) get("iResponse").focus({ preventScroll: true });
    else if (issueEdit) get("iTitle")?.focus({ preventScroll: true });
    else if (s.issuePage && ["focus", "detail"].includes(board.view)) focusIssueControl();
  }
  function paint() {
    get("role").value = s.role;
    get("role").disabled = running;
    const remote = s.remote !== false,
      workspace = !s.expertView && !s.botPage && !s.issuePage;
    get("view").innerHTML =
      btn("pcview", ico("monitor") + "本地工作台", workspace && !remote ? "fw-sel" : "") +
      btn("serverview", ico("server") + "服务器 DSH", workspace && remote ? "fw-sel" : "") +
      btn(
        "expertview",
        ico("messages-square") + (s.expertView && s.study ? "返回会话" : "会话"),
        s.expertView ? "fw-sel" : "",
      ) +
      btn("issues", ico("list-checks") + "Issue 任务中心", s.issuePage ? "fw-sel" : "") +
      btn("bots", ico("bot") + "Bot 平台", s.botPage ? "fw-sel" : "");
    get("issues").hidden = !s.issuePage;
    const focusing = s.issuePage && s.board.view === "focus";
    get("view").hidden = focusing;
    root.querySelector(".fw-label").textContent = focusing ? "专注" : "工作台";
    get("bots").hidden = !s.botPage;
    get("experts").hidden = !s.expertView;
    root.querySelector(".fw-layout").hidden = !workspace;
    root.querySelector(".fw-tools").hidden = remote || !workspace;
    if (s.issuePage) renderIssues();
    else if (s.botPage) renderPlatform();
    else if (s.expertView) {
      if (s.study) studyView();
      else sessionView();
    } else {
      root.querySelector(".fw-layout").classList.toggle("fw-remote", remote);
      get("web").setAttribute("aria-label", remote ? "服务器任务" : "平台浏览器");
      get("flow").setAttribute("aria-label", remote ? "企业 IM 对话" : "DSH 任务");
      if (remote) serverView();
      else {
        web();
        flow();
      }
      get("foot").innerHTML =
        tag("本地 DSH " + (s.offline ? "离线" : "在线"), s.offline ? "" : "ok") +
        tag("服务器 DSH 在线", "ok") +
        (remote
          ? ""
          : "<span>" + new Set(s.tabs.map((t) => t.w)).size + " 窗口 · " + s.tabs.length + " 标签</span>") +
        '<span class="fw-fill"></span><span>模拟数据 · 无外部操作</span>';
    }
    const mask = get("mask");
    mask.hidden = !modal;
    root.querySelectorAll(".fw-top,.fw-layout,#fw-experts,#fw-bots,#fw-issues,.fw-bottom").forEach((el) => {
      el.inert = !!modal;
    });
    if (modal) dialog();
    window.refreshDesk?.();
    if (globalThis.lucide) lucide.createIcons({ attrs: { width: 16, height: 16 } });
  }
  function botFields() {
    const local = botKinds[get("botKind").value].localOnly;
    const place = get("botPlace");
    if (local) place.value = "pc";
    place.disabled = modal === "botEdit" || local;
    const down = place.value === "pc" && s.offline;
    get("botAudience").disabled = !get("botTime").value;
    get("botHint").textContent = down
      ? "本机已关机，请开机或选择可在服务器运行的模板。"
      : local
        ? "该模板依赖本机 USB，限本机运行。"
        : modal === "botEdit"
          ? "修改对后续任务生效。要更换运行位置，请使用复制部署。"
          : modal === "botCopy"
            ? "只复制模板配置，新 Bot 使用独立会话和运行记录。默认关闭定时，避免重复推送。"
            : place.value === "pc"
              ? "依赖本机 DSH。关机期间跳过定时执行。"
              : "服务器 DSH 独立运行，个人 PC 关机后仍可用。";
    get("dialog").querySelector('[data-do="botSave"]').disabled = down;
  }
  function saveBotConfig() {
    const p = s.platform,
      edit = modal === "botEdit",
      base = selectedBot();
    const name = get("botName").value.trim(),
      kind = get("botKind").value,
      cloud = get("botPlace").value === "cloud";
    const time = get("botTime").value,
      to = get("botAudience").value;
    const issue = (problem) => {
      get("botError").textContent = problem;
      get("botName").focus();
      return false;
    };
    if (!name || name.length > 24) return issue("请输入 1 至 24 个字符的名称。");
    if (p.items.some((b) => (!edit || b !== base) && b.name.toLowerCase() === name.toLowerCase()))
      return issue("已有同名 Bot，请换一个名称。");
    if (
      !Object.hasOwn(botKinds, kind) ||
      (cloud && botKinds[kind].localOnly) ||
      (!cloud && s.offline) ||
      (!edit && p.items.length >= MAX_BOTS)
    )
      return issue("当前运行位置不可用。");
    if (edit && (base.kind !== kind || base.cloud !== cloud)) return issue("原部署的位置和模板保持不变。");
    const b = edit ? base : { id: p.items.length + 1, enabled: true, history: [] };
    Object.assign(b, { name, kind, cloud, time, to });
    if (b.id === 1) {
      s.bot = !!time;
      if (time) s.time = time;
      s.aud = to;
    }
    if (!edit) p.items.push(b);
    if (!filterBots(p.filter).includes(b)) p.filter = 0;
    p.selected = b.id;
    p.pane = 0;
    botRecord(b, edit ? "edit" : "new");
    return true;
  }
  function dialog() {
    const p = cur()?.p,
      a = ports[p];
    const d = get("dialog");
    const pane = (title, inside, controls = "") => {
      d.innerHTML =
        '<div class="fw-heading"><h3 id="fw-title">' +
        title +
        "</h3>" +
        btn("dismiss", ico("x"), "fw-icon", "关闭弹窗") +
        "</div>" +
        inside +
        (controls ? '<div class="fw-actions">' + controls + "</div>" : "");
    };
    const checks = (items) =>
      '<div class="fw-checks">' + items.map((x) => line("check", x)).join("") + "</div>";
    switch (modal) {
      case "botNew":
      case "botEdit":
      case "botCopy": {
        const b = selectedBot(),
          edit = modal === "botEdit",
          copy = modal === "botCopy";
        const options = (list) => list.map((v) => "<option>" + v + "</option>").join("");
        pane(
          edit ? "配置 Bot" : copy ? "复制部署" : "新建 Bot",
          '<label class="pg-form">Bot 名称<input id="fw-botName" autocomplete="off" maxlength="24" placeholder="例如 支付回归助手"></label>' +
            '<div class="pb-settings"><label class="pg-form">工作模板<select id="fw-botKind" ' +
            (edit || copy ? "disabled" : "") +
            ">" +
            Object.entries(botKinds)
              .map(([k, x]) => '<option value="' + k + '">' + x.label + "</option>")
              .join("") +
            "</select></label>" +
            '<label class="pg-form">运行位置<select id="fw-botPlace"><option value="pc">本机 PC</option><option value="cloud">团队服务器</option></select></label>' +
            '<label class="pg-form">定时触发<select id="fw-botTime"><option value="">关闭，仅按需</option>' +
            botTimes.map((time) => '<option value="' + time + '">每天 ' + time + "</option>").join("") +
            "</select></label>" +
            '<label class="pg-form">结果发送至<select id="fw-botAudience">' +
            options(botChannels) +
            "</select></label></div>" +
            '<div class="fw-hint">' +
            ico("info") +
            '<span id="fw-botHint"></span></div><div class="fw-sub">按北京时间执行 · 演示不会实际部署或发送消息</div><div class="bad" role="alert" id="fw-botError"></div>',
          btn("dismiss", "取消", "fw-out") + btn("botSave", edit ? "保存配置" : "创建并启用", "fw-main"),
        );
        get("botName").value = edit ? b.name : copy ? b.name.slice(0, 20) + " 副本" : "";
        get("botKind").value = edit || copy ? b.kind : "wise";
        get("botPlace").value = (edit ? b.cloud : copy ? !b.cloud : s.platform.filter === 2 || s.offline)
          ? "cloud"
          : "pc";
        get("botTime").value = edit ? botTime(b) : "";
        get("botAudience").value = edit ? botTo(b) : "仅自己";
        botFields();
        break;
      }
      case "custom": {
        const entry = ports[editing];
        pane(
          entry ? "编辑自定义门户" : "添加门户",
          '<label class="pg-form">门户名称<input id="fw-titleinput" maxlength="50" placeholder="例如：发布管理" autocomplete="off"></label>' +
            '<label class="pg-form">页面网址<input id="fw-address" maxlength="384" type="url" autocomplete="off" placeholder="https://release.example/plans"></label>' +
            '<div id="fw-invalid" role="alert" class="pg-error bad"></div>' +
            info("请用示例网址。自定义门户仅在本次演示中保留，刷新后清空。", "info"),
          btn("dismiss", "取消", "fw-out") + btn("savePortal", entry ? "保存修改" : "添加并打开", "fw-main"),
        );
        if (entry) {
          get("titleinput").value = entry.label;
          get("address").value = entry.url;
        }
        break;
      }
      case "identity":
        pane(
          a.name + " · 登录管理",
          '<div class="fw-tile"><span class="fw-ico">' +
            ico("shield-check") +
            "</span><div><h3>" +
            a.identity +
            " · " +
            roles[s.role] +
            '演示账号</h3><div class="fw-sub">' +
            a.host +
            " · " +
            (s.logins[p] ? "模拟已登录" : "模拟待登录") +
            "</div></div></div>" +
            checks([
              "专属浏览器配置",
              "同账号共用 " + s.tabs.filter((t) => t.p === p).length + " 个标签",
              "门户授权失效时暂停刷新",
              "与日常浏览器分开",
            ]) +
            info("仅演练专用窗口中的登录状态。自动刷新只更新样例数据，不能延长门户授权。", "lock-keyhole"),
          s.logins[p]
            ? btn("expire", "模拟登录过期", "fw-out") + btn("dismiss", "完成", "fw-main")
            : btn("login", "模拟本人重新登录", "fw-main"),
        );
        break;
      case "install":
        pane(
          "Windows 安装预览",
          '<div class="fw-tile"><div class="fw-ico">' +
            ico("package-open") +
            '</div><div><h2>安装 PaymentGo 工作台</h2><div class="fw-sub">PaymentGo-Setup.exe · Windows x64</div></div></div>' +
            checks(["工作台与本地 DSH 运行环境", "经验证的插件与门户工具", "桌面快捷方式与开始菜单入口"]) +
            '<div class="fw-sub">演示公司统一分发的稳定版，岗位由企业账号决定。</div>',
          btn("installed", "模拟一键安装", "fw-main"),
        );
        break;
      case "installed":
        pane(
          "已完成模拟安装",
          hero("circle-check", "PaymentGo.exe", "双击桌面图标即可再次启动。", "") +
            '<div class="fw-row"><label for="fw-idrole">演示身份</label><select id="fw-idrole"><option value="qa">测试同事</option><option value="ops">运营同事</option></select></div>',
          btn("launch", ico("play") + "模拟启动 PaymentGo.exe", "fw-main"),
        );
        get("idrole").value = s.role;
        break;
      case "team":
        pane(
          "团队大脑 · 当前对话",
          s.brain
            ? pair("已加入 ST-482", "服务器可提供建议，本机保留执行权。")
            : pair("发送给服务器的模拟摘要", "ST-482 · 弱网领券，成功页、发券和成功事件均应只计一次。") +
                info("仅本次摘要。浏览器登录数据、私人对话和原始日志留在 PC。", "shield-check"),
          s.brain
            ? btn("leave", "结束参与", "fw-out") + btn("dismiss", "返回对话", "fw-main")
            : btn("dismiss", "取消", "fw-out") + btn("join", "分享摘要并邀请", "fw-main"),
        );
        break;
      case "ping":
        pane(
          "真机 H-07 → 本机 DSH",
          pair("用例 HM-07", "成功页只出现一次，为什么收到了两条上报？") +
            pair("PC 回复预览", "R218 已收到两条上报，正在核对服务端记录。"),
          s.receipt ? btn("dismiss", "设备已收到", "fw-main") : btn("respond", "模拟回复真机", "fw-main"),
        );
        break;
      case "catalog":
        pane(
          "受控工具目录",
          '<div class="fw-chat">' +
            scriptRows()
              .map(
                (x, i) =>
                  "<div><h4>" +
                  ports[i].name +
                  " · " +
                  x[0] +
                  '</h4><div class="fw-command">' +
                  command(i) +
                  "</div></div>",
              )
              .join("") +
            "</div>" +
            info("CLI 和 DSH 调用同一套业务动作。回写操作需预览确认。", "terminal"),
          btn("dismiss", "返回工作台", "fw-main"),
        );
        break;
      case "schedule":
        pane(
          "定制服务器日报",
          pair("报告内容", "端云用例结果、异常埋点、关联 Story") +
            '<div class="fw-checks"><div class="fw-flex"><label for="fw-hour">每天 · 北京时间</label><select id="fw-hour">' +
            ["08:30", "09:00", "17:30"].map((v) => "<option>" + v + "</option>").join("") +
            "</select></div>" +
            '<div class="fw-flex"><label for="fw-aud">模拟接收方</label><select id="fw-aud">' +
            ["交付群", "运营群", "仅自己"].map((v) => "<option>" + v + "</option>").join("") +
            "</select></div></div>" +
            info("只调整日报定时，关闭后仍可向 Bot 提问。", "calendar-days"),
          (s.bot ? btn("botstop", "关闭定时", "fw-out") : "") + btn("savebot", "保存定时", "fw-main"),
        );
        get("hour").value = s.time;
        get("aud").value = s.aud;
        break;
      case "review":
        pane(
          item() + (s.sent ? " · 已模拟回写" : " · 待确认"),
          pair("ST-482 · 同一领取编号出现两次成功事件", "验收要求 1 次，实际记录 2 次。最终统计影响待核实。") +
            checks([
              "真机 H-07 成功页显示 1 次",
              "发券服务实际发券 1 次",
              "事件中心记录 2 条" + (s.adopt ? " · 按 R218 分组" : ""),
            ]) +
            info(
              s.sent
                ? "模拟记录 " + (mode() ? "BUG-067" : "OPS-067") + " 已关联 Story。"
                : problem() || "仅演示写入 WiseDevOps，不触达公司系统。",
              "file-text",
            ),
          s.sent
            ? btn("dismiss", "完成", "fw-main")
            : btn("dismiss", "保留草稿", "fw-out") + btn("submit", "确认模拟回写", "fw-main", "", !!problem()),
        );
        break;
      case "role":
        pane(
          "切换模拟身份",
          pair(
            "切换到" + roles[s.role === "qa" ? "ops" : "qa"] + "工作区",
            "切换将重新开始当前演示，各岗位展示对应的内置工具。",
          ),
          btn("dismiss", "取消", "fw-out") + btn("switch", "切换工作区", "fw-main"),
        );
        break;
    }
  }
  function choose(role) {
    stop();
    clearTimeout(pingTimer);
    s = {
      ...clean(),
      role,
      remote: false,
      expertView: false,
      botPage: false,
      issuePage: false,
      board: s.board,
      runs: s.runs,
      platform: s.platform,
      learn: s.learn,
      sessions: s.sessions,
      offline: s.offline,
      bot: s.bot,
      time: s.time,
      aud: s.aud,
      usb: s.usb,
      morning: s.morning,
      waiting: s.waiting,
      late: s.late,
      report: s.report,
    };
    portalLibrary.resetLogin();
    if (!mode()) {
      s.mobile = 2;
      s.at = 4;
    }
    enterHub("library");
  }
  function handleStep(auto) {
    if (s.step >= 4 || problem()) return;
    let t = open(activeP(), false, s.follow);
    if (!t) return;
    if (s.step === 0) t.view = 2;
    if (s.step === 1 && mode() && !s.mobile) {
      s.mobile = 1;
      clearTimeout(pingTimer);
      pingTimer = setTimeout(() => {
        if (s.mobile === 1) {
          s.mobile = 2;
          show("真机已回传结果");
        }
      }, 900);
    }
    running = auto;
    s.paused = false;
    if (auto) {
      show();
      clock = setTimeout(() => {
        if (running) finish(true);
      }, 1700);
    } else finish(false);
  }
  function finish(auto) {
    if (s.step === 1) s.mobile = 2;
    workEvent(s.step);
    s.step++;
    stop();
    if (s.step === 4) {
      show(item() + "已生成，请确认。");
      return;
    }
    if (auto && !problem() && !modal) handleStep(true);
    else {
      if (auto) s.paused = true;
      show("步骤完成");
    }
  }
  function popup(name) {
    if (running) {
      stop();
      s.paused = true;
    }
    if (!modal) prior = document.activeElement?.dataset?.do || "";
    modal = name;
    paint();
    (name === "custom" ? get("titleinput") : get("dialog").querySelector("button"))?.focus({
      preventScroll: true,
    });
  }
  function savePortal() {
    const raw = get("address").value.trim(),
      label = get("titleinput").value.trim();
    function issue(text, id) {
      get("invalid").textContent = text;
      get(id).focus({ preventScroll: true });
      return false;
    }
    if (!label) return issue("请填写门户名称。", "titleinput");
    if (!raw || /\s/.test(raw)) return issue("请输入网址，例如 https://release.example/plans。", "address");
    let url;
    try {
      url = new URL(raw.includes("://") ? raw : "https://" + raw);
    } catch (error) {
      return issue("无法识别网址，请检查域名和端口。", "address");
    }
    if (
      !["https:", "http:"].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      /^[a-z]+:(?!\/\/|\d)/i.test(raw)
    )
      return issue("请输入普通 HTTP 或 HTTPS 页面地址，不要包含账号、密码、查询参数或片段。", "address");
    const data = {
      custom: true,
      external: false,
      label,
      name: escapeText(label),
      ico: "globe",
      host: escapeText(url.host),
      path: escapeText(url.pathname),
      url: url.href,
      identity: "自定义",
      aliases: label,
      tint: "var(--blue)",
    };
    if (editing === -1) {
      const id = ports.push(data) - 1;
      sections.push("自定义");
      order.unshift(id);
      s.logins[id] = true;
      open(id, true);
    } else {
      ports[editing] = data;
    }
    editing = -1;
    return true;
  }
  function act(action) {
    const [op, arg] = action.split(":"),
      n = Number(arg),
      t = cur(),
      p = t?.p;
    if (op.startsWith("trace")) {
      traceCommand(op.slice(5), n);
      return;
    }
    if (
      s.runs.open &&
      ["issues", "bots", "botLink", "pcview", "serverview", "session", "expertview"].includes(op)
    ) {
      s.runs.open = false;
      clearInspector();
    }
    if (op === "issues") {
      if (s.issuePage && ["focus", "detail"].includes(s.board.view) && !issueEdit) {
        navigateIssues("Lanes");
        return;
      }
      setIssueView();
      show("Issue 任务中心");
      return;
    }
    if (op.startsWith("issue")) {
      issueCommand(op.slice(5), n);
      return;
    }
    if (["pcview", "serverview", "bots", "botLink", "session", "expertview"].includes(op)) {
      s.issuePage = false;
      issueEdit = null;
      issuePanel = "summary";
    }
    const l = s.learn;
    const c = currentSession(),
      x = c.nodes[c.pick];
    const platform = s.platform,
      b = selectedBot();
    let msg = "";
    const input = op === "botSend" ? get("botQ") : op === "message" ? get("im") : op === "ask" ? get("ask") : null;
    if (input && !input.disabled && window.openPaymentPrototype?.(input.value)) {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (op === "import-browser" || op === "browser-manage" || op === "import-links") {
      if (running) {
        stop();
        s.paused = true;
        show();
      }
      if (op === "browser-manage") portalLibrary.manage();
      else if (op === "import-links") portalLibrary.showLinks();
      else portalLibrary.show();
      return;
    }
    if (op === "feed-auto") {
      portalLibrary.toggle(p);
      return;
    }
    if (op === "feed-now") {
      portalLibrary.tick(true);
      return;
    }
    if (op === "edit" || op === "create") {
      editing = op === "edit" ? n : -1;
      popup("custom");
      return;
    }
    if (op === "savePortal" && !savePortal()) return;
    if (op === "botSave" && !saveBotConfig()) return;
    if (
      [
        "identity",
        "team",
        "install",
        "catalog",
        "review",
        "schedule",
        "installed",
        "botNew",
        "botEdit",
        "botCopy",
      ].includes(op)
    ) {
      popup(op);
      return;
    }
    const closing = !!modal;
    modal = "";
    switch (op) {
      case "home":
      case "add":
        enterHub("library");
        break;
      case "opened":
        enterHub("opened");
        break;
      case "group":
        filter = categories[n];
        pageIndex = 0;
        break;
      case "prev":
        pageIndex--;
        break;
      case "nextpage":
        pageIndex++;
        break;
      case "star":
      case "fav":
        if (stars.has(n)) stars.delete(n);
        else {
          stars.add(n);
          ports[n].removed = false;
        }
        if (ports[n].imported && ports[n].remember) portalLibrary.save();
        break;
      case "remove":
        ports[n].removed = !ports[n].removed;
        stars.delete(n);
        if (ports[n].imported) {
          if (ports[n].remember) portalLibrary.save();
          s.tabs = s.tabs.filter((t) => t.p !== n);
          if (!s.tabs.some((t) => t.id === s.at)) s.at = s.tabs[0]?.id ?? null;
          s.logins[n] = false;
          enterHub("library");
        }
        break;
      case "bundle": {
        for (const id of [0, 6, 7, 5, 8]) open(id, false, false);
        enterHub("opened");
        msg = "联调门户已打开，可按标签编号切换。";
        break;
      }
      case "read":
        if (n === t.id && ports[p].tool && !running && !s.offline && !s.human.includes(n)) {
          s.target = { ...s.target, [p]: n };
          selectedTool = n;
          msg = ports[p].summary;
          if ([5, 6, 7].includes(p)) askTopic(byId(1), { 5: 3, 6: 11, 7: 14 }[p], { receipt: p !== 7 });
        }
        break;
      case "pcview":
        s.expertView = false;
        s.botPage = false;
        s.remote = false;
        break;
      case "serverview":
        s.expertView = false;
        s.botPage = false;
        s.remote = true;
        break;
      case "bots":
      case "botLink":
        if (op === "botLink" && platform.items[n - 1]) {
          platform.selected = n;
          platform.filter = 0;
          platform.pane = 0;
        }
        s.expertView = false;
        s.botPage = true;
        msg = "Bot 平台";
        break;
      case "botFilter": {
        const list = filterBots(n);
        if (list.length) {
          platform.filter = n;
          if (!list.includes(b)) {
            platform.selected = list[0].id;
            platform.pane = 0;
          }
        }
        break;
      }
      case "botPick":
        platform.selected = n;
        platform.pane = 0;
        break;
      case "botPane":
        platform.pane = n;
        break;
      case "botSave":
        msg = "Bot 配置已保存";
        break;
      case "botToggle":
        if (b.cloud || !s.offline) {
          b.enabled = !b.enabled;
          botRecord(b, b.enabled ? "on" : "off");
          platform.pane = 0;
          msg = b.enabled ? "Bot 已启用" : "Bot 已停用";
        }
        break;
      case "botTest":
        if (botUp(b)) {
          botRecord(b, "trial");
          platform.pane = 0;
          msg = "已生成预览，没有实际发送消息";
        }
        break;
      case "botDay":
        advanceBots();
        platform.pane = 0;
        msg = "已模拟下一天的定时任务";
        break;
      case "botPrompt":
      case "botSend":
        platformTalk(
          b,
          op === "botSend"
            ? get("botQ").value
            : n
              ? "几点运行？"
              : b.id === 1
                ? "现在进度如何？"
                : botKinds[b.kind].question,
        );
        break;
      case "botTree": {
        const thread = botSession(b) || (botUp(b) && threadFor(b));
        if (!thread) break;
        if (!thread.nodes.length && botUp(b))
          askTopic(thread, botKinds[b.kind].topic, { question: botKinds[b.kind].question });
        s.sessions.current = thread.id;
        s.botPage = false;
        s.expertView = true;
        s.study = false;
        break;
      }
      case "session":
      case "expertview":
        s.botPage = false;
        if (op === "session" && byId(n)) s.sessions.current = n;
        s.expertView = true;
        s.study = false;
        msg = "已进入 " + sessionName(currentSession()) + " 的专家树";
        break;
      case "newsession": {
        if (s.sessions.list.length >= LIMIT_SESSIONS) break;
        const id = s.sessions.list.length + 1;
        s.sessions.list.push(blankSession(id, c.cloud));
        s.sessions.current = id;
        msg = "新会话 " + sessionName(currentSession()) + " 已创建";
        break;
      }
      case "node":
        c.pick = n;
        msg = topics[c.nodes[n].k].title;
        break;
      case "ask":
      case "prompt": {
        const question = op === "ask" ? get("ask").value.trim() : promptText[n];
        if (!question) {
          get("ask").focus();
          return;
        }
        const correct = /更正|修正|改为|纠正|按领取编号/.test(question) && /领取编号|关联键/.test(question);
        const k = op === "prompt" ? n : correct ? 4 : detectTopic(question);
        const length = c.nodes.length;
        const parent = get("parent")?.value === "here" ? c.pick : undefined;
        if (askTopic(c, k, { question, correct, parent })) {
          if (op === "ask") drafts.delete(c.id);
          msg =
            (c.nodes.length === length ? "已更新原节点" : "已增加 " + (c.nodes.length - length) + " 个节点") +
            " · " +
            topics[k].title;
        } else msg = "演示树已到上限";
        break;
      }
      case "splitnode": {
        const extra =
          [6, 7].filter((k) => findNode(c, k) < 0).length +
          (c.nodes.some((y) => y.p === c.pick && isBlock(y.k)) ? 0 : 1);
        if (c.nodes.length + extra > LIMIT_NODES || ancestry(c, c.pick).length + 2 > 7) {
          c.limit = true;
          break;
        }
        const parent = c.pick;
        let sameTurn = false;
        for (const k of [6, 7])
          if (findNode(c, k) < 0) {
            askTopic(c, k, { parent, sameTurn });
            sameTurn = true;
          }
        rememberQuestion(c, "拆分核验领取编号和原始采集条数。");
        msg = "已委派关联核验和采集核验，分别检索经验";
        break;
      }
      case "usecase":
        x.off = x.off ? 0 : 1;
        msg = x.off ? "该节点已停用历史案例" : "已恢复本节点经验";
        break;
      case "correctnode":
        askTopic(c, 4, { correct: true, question: "更正，请按领取编号核对运营事件。" });
        msg = "已重查当前节点的案例，保留其他分支";
        break;
      case "nodeproof":
        x.done = 1;
        x.checked = x.h === 15 && !x.off;
        delete x.recheck;
        msg = "已收到本次回执";
        break;
      case "keepcase":
        if (x.k === 7 && x.done && !x.accepted && !c.cloud && x.h === -1 && !s.sessions.localSample) {
          x.accepted = 1;
          s.sessions.localSample = nodeId(c, c.pick);
          msg = "本机案例 C132 已可复用";
        }
        break;
      case "study":
        s.study = true;
        msg = "案例回流演练";
        break;
      case "picknode":
        l.node = n;
        msg = branches[n].title;
        break;
      case "replaytree":
        s.learn = firstTree();
        msg = "已重新开始示例";
        break;
      case "detailinput":
      case "briefinput":
        l.light = op === "briefinput";
        l.node = 4;
        msg = l.light ? "已有汇总，不再派题" : "需要继续拆题";
        break;
      case "directreceipt":
        l.step = 2;
        l.node = 1;
        msg = "已核验汇总回执，无需派出新任务";
        break;
      case "spawnkids":
        l.step = 1;
        l.node = 7;
        msg = "已派出链路和采集子智能体";
        break;
      case "missreceipt":
        l.missing = true;
        l.node = 7;
        msg = "回执未到，无法验收";
        break;
      case "getreceipt":
        l.missing = false;
        l.step = 2;
        l.node = 1;
        msg = "三份回执已汇总，等待验收";
        break;
      case "recheck":
        l.step = l.light ? 0 : 1;
        l.node = l.light ? 4 : 7;
        msg = "已退回复核";
        break;
      case "accepttree":
        l.step = 3;
        l.node = 4;
        msg = "成功记录已保存至本机";
        break;
      case "localcase":
        l.local = true;
        msg = "仅本机可见";
        break;
      case "sharecase":
        l.step = 4;
        l.node = 0;
        l.local = false;
        msg = "团队大脑已生成候选案例";
        break;
      case "withdrawcase":
        l.step = 3;
        l.local = true;
        msg = "已撤回候选";
        break;
      case "publishcase":
        l.step = 5;
        s.sessions.published = true;
        msg = "已发布，查看同事 B 的新任务";
        break;
      case "scope":
        l.scope = n;
        l.skipped = false;
        msg = n ? "未下发团队示例" : "匹配到团队示例";
        break;
      case "skipcase":
        l.skipped = true;
        msg = "已跳过";
        break;
      case "undodismiss":
        l.skipped = false;
        msg = "已恢复推荐";
        break;
      case "applycase":
        l.step = 6;
        msg = "同事 B 发现重复发券";
        break;
      case "feedbackcase":
      case "pausecase":
        l.step = 7;
        l.paused = op === "pausecase";
        s.sessions.published = !l.paused;
        if (l.paused)
          for (const group of s.sessions.list) for (const item of group.nodes) if (item.h === 16) item.off = 1;
        msg = l.paused ? "暂停推荐" : "新修订待审核";
        break;
      case "power":
        if (running) {
          stop();
          s.paused = true;
        }
        s.offline = !s.offline;
        msg = s.offline ? "本机 DSH 已停止，服务器 DSH 在线" : "本机 DSH 已上线";
        break;
      case "morning":
        advanceBots();
        serverReceipts();
        msg = taskSummary();
        break;
      case "night":
        s.morning = false;
        s.waiting = false;
        s.late = false;
        s.report = false;
        s.question = 0;
        query = "";
        chat = [];
        draft = "";
        break;
      case "retryusb":
        s.waiting = false;
        s.late = true;
        if (botUp(teamBot())) askTopic(byId(2), 2, { receipt: true });
        msg = "已补跑真机任务";
        break;
      case "quick":
        talk(["现在进度如何？", "需要开机吗？", s.morning ? "为什么重复？" : "日报几点发送？"][n]);
        break;
      case "message":
        talk(get("im").value);
        break;
      case "tab":
        s.at = n;
        enterHub("");
        break;
      case "bind":
        s.target = { ...s.target, [p]: t.id };
        msg = "已指定 " + handle(t);
        break;
      case "win":
        s.at = s.tabs.find((x) => x.w === n).id;
        enterHub("");
        break;
      case "new":
        open(n, true);
        break;
      case "goto":
        open(n);
        break;
      case "drop":
      case "close": {
        const gone = s.tabs.find((x) => x.id === n);
        if (!gone || (running && activeTab()?.id === n)) break;
        const left = s.tabs.filter((x) => x.id !== n);
        if (
          s.target?.[gone.p] === n ||
          (gone.p < 4 && lookup(gone.p) === gone && left.some((x) => x.p === gone.p))
        ) {
          s.target = { ...s.target, [gone.p]: 0 };
        }
        if (selectedTool === n) selectedTool = null;
        s.tabs = left;
        s.human = s.human.filter((x) => x !== n);
        if (n === s.at) s.at = (left.find((x) => x.w === gone.w) || left[0])?.id ?? null;
        if (!left.length) {
          enterHub("library");
          msg = "所有标签已关闭，已返回门户库";
        }
        break;
      }
      case "pop":
        t.w = ++s.window;
        msg = "已模拟移入窗口 " + t.w;
        break;
      case "merge":
        s.tabs.forEach((x) => (x.w = 1));
        break;
      case "view":
        t.view = n;
        break;
      case "hold":
        if (s.human.includes(t.id)) s.human = s.human.filter((x) => x !== t.id);
        else {
          if (running && activeTab()?.id === t.id) {
            stop();
            s.paused = true;
          }
          s.human.push(t.id);
        }
        break;
      case "follow":
        s.follow = !s.follow;
        break;
      case "go":
        handleStep(true);
        return;
      case "next":
        handleStep(false);
        return;
      case "pause":
        stop();
        s.paused = true;
        break;
      case "take":
        stop();
        s.paused = true;
        if (activeTab()) {
          s.at = activeTab().id;
          s.human.push(s.at);
          enterHub("");
        }
        break;
      case "fix": {
        let dest = s.step >= 4 ? 0 : activeP();
        let target = open(dest);
        if (target && s.logins[dest]) s.human = s.human.filter((x) => x !== target.id);
        break;
      }
      case "submit":
        if (s.step === 4 && !problem()) {
          s.sent = true;
          s.step = 5;
          const x = open(0);
          if (x) x.view = 2;
        }
        break;
      case "again":
        s.sent = false;
        s.mobile = mode() ? 0 : 2;
        s.step = 0;
        s.ping = 0;
        s.receipt = 0;
        s.paused = false;
        open(0);
        break;
      case "expire":
        s.logins[p] = false;
        portalLibrary.login(p, false);
        break;
      case "login":
        s.logins[p] = true;
        portalLibrary.login(p, true);
        break;
      case "phone":
        s.mobile = 1;
        clearTimeout(pingTimer);
        pingTimer = setTimeout(() => {
          s.mobile = 2;
          show("真机已回传结果");
        }, 900);
        break;
      case "ping":
        s.ping = 1;
        popup("ping");
        return;
      case "respond":
        s.receipt = 1;
        break;
      case "adopt":
        s.adopt = true;
        askTopic(byId(1), 4, { correct: true, question: "按领取编号核对运营上报。" });
        break;
      case "join":
        s.brain = true;
        break;
      case "leave":
        s.brain = false;
        break;
      case "back":
        open(0);
        break;
      case "botstop":
        s.bot = false;
        botRecord(teamBot(), "edit");
        break;
      case "savebot":
        s.bot = true;
        s.time = get("hour").value;
        s.aud = get("aud").value;
        botRecord(teamBot(), "edit");
        break;
      case "offline":
        stop();
        s.offline = !s.offline;
        s.paused = s.step < 4;
        break;
      case "launch":
        choose(get("idrole").value);
        msg = "模拟启动完成";
        break;
      case "switch":
        choose(mode() ? "ops" : "qa");
        break;
      case "dismiss":
        break;
    }
    show(msg);
    if (op === "botSend") get("botQ")?.focus({ preventScroll: true });
    if (op === "ask" || op === "newsession") get("ask")?.focus({ preventScroll: true });
    if (op === "add" || op === "opened") get("find")?.focus({ preventScroll: true });
    const focus = closing ? prior : action;
    if (focus)
      Array.from(root.querySelectorAll("button:enabled"))
        .find((b) => b.dataset.do === focus && !b.closest("[hidden],[inert]"))
        ?.focus({ preventScroll: true });
  }
  // Accept only an explicit URL drop in the visible local portal library.
  const linkDrop = (e) =>
    !root.hidden &&
    hub === "library" &&
    !s.remote &&
    !s.offline &&
    !modal &&
    !running &&
    e.target.closest(".pg-shelf") &&
    e.dataTransfer?.types.includes("text/uri-list");
  root.addEventListener("dragover", (e) => {
    if (linkDrop(e)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  });
  root.addEventListener("drop", (e) => {
    if (!linkDrop(e)) return;
    e.preventDefault();
    const urls = e.dataTransfer
      .getData("text/uri-list")
      .split(/\r?\n/)
      .filter((line) => !line.startsWith("#") && /^https?:\/\/[^\s\\?#]+$/i.test(line) && line.length <= 384)
      .slice(0, 40);
    if (!urls.length) {
      window.pgNotify("仅接受无参数的普通页面链接");
      return;
    }
    const safe = urls.filter((raw) => {
      try {
        const u = new URL(raw);
        return !u.username && !u.password;
      } catch (error) {
        return false;
      }
    });
    if (safe.length) portalLibrary.showLinks(safe.join("\n"));
    else window.pgNotify("请选择不含账号的普通网址");
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-do]");
    if (b && !b.disabled) act(b.dataset.do);
    else if (e.target === get("mask")) act("dismiss");
  });
  get("role").addEventListener("change", () => {
    if (get("role").value !== s.role) popup("role");
  });
  root.addEventListener("change", (e) => {
    if (e.target.id === "fw-device" && !s.morning) {
      s.usb = e.target.value === "usb";
      show("设备选择已更新");
    }
  });
  root.addEventListener("change", (e) => {
    if (e.target.id === "fw-runSelect") {
      act("traceOpen:" + e.target.value);
      get("runSelect")?.focus({ preventScroll: true });
      return;
    }
    if (e.target.id === "fw-iFilter") {
      act("issueFilter:" + e.target.value);
      return;
    }
    if (e.target.id === "fw-iMobile") {
      act("issuePick:" + e.target.value);
      return;
    }
    if (["fw-botKind", "fw-botPlace", "fw-botTime"].includes(e.target.id)) {
      botFields();
      return;
    }
    if (e.target.id === "fw-session") {
      act("session:" + e.target.value);
      get("session").focus({ preventScroll: true });
      return;
    }
    if (e.target.id !== "fw-guide") return;
    s.learn.guide = e.target.checked;
    show(s.learn.guide ? "已包含纠正摘要" : "已排除纠正摘要");
    get("guide").focus({ preventScroll: true });
  });
  root.addEventListener("input", (e) => {
    if (e.target.id === "fw-iRef") {
      const ref = e.target.value.trim().toUpperCase();
      const count = s.board.items.filter((v) => v.ref === ref && v.id !== issueEdit.draft.id).length;
      get("iRefHint").textContent =
        (ref && count ? "该编号已有 " + count + " 条关联任务。" : "") +
        "仅建立引用，不会在 WiseDevOps 重复建单。";
    }
    if (e.target.id === "fw-botQ") {
      const b = selectedBot();
      if (b.id === 1) draft = e.target.value;
      else botDrafts.set(b.id, e.target.value);
    }
    if (e.target.id === "fw-ask") drafts.set(currentSession().id, e.target.value);
    if (e.target.id === "fw-im") draft = e.target.value;
    if (e.target.id === "fw-find") {
      term = e.target.value;
      pageIndex = 0;
      results();
      if (globalThis.lucide) lucide.createIcons({ attrs: { width: 16, height: 16 } });
    }
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && s.botPage && s.runs.open && !modal) {
      e.preventDefault();
      act(tracePanel === "detail" ? "traceBack" : "traceDetail");
      return;
    }
    if (e.key === "Enter" && !e.isComposing && e.target.id === "fw-iNote") {
      e.preventDefault();
      act("issueNote");
      return;
    }
    if (e.key === "Escape" && s.issuePage && (issueEdit || !["summary", "log"].includes(issuePanel))) {
      e.preventDefault();
      act("issueCancel");
      return;
    }
    if (e.key === "Escape" && s.issuePage && ["focus", "detail"].includes(s.board.view)) {
      e.preventDefault();
      act(s.board.view === "detail" && s.board.fromFocus === s.board.at ? "issueResume" : "issueLanes");
      return;
    }
    if (e.key === "Enter" && !e.isComposing && e.target.id === "fw-botQ") {
      e.preventDefault();
      act("botSend");
      return;
    }
    if (e.key === "Enter" && !e.isComposing && e.target.id === "fw-botName") {
      e.preventDefault();
      if (get("dialog").querySelector('[data-do="botSave"]:enabled')) act("botSave");
      return;
    }
    if (e.key === "Enter" && !e.isComposing && e.target.id === "fw-ask") {
      e.preventDefault();
      act("ask");
      return;
    }
    if (e.key === "Enter" && !e.isComposing && e.target.id === "fw-find") {
      e.preventDefault();
      get("lookup").querySelector("button.pg-entry:enabled")?.click();
      return;
    }
    if (e.key === "Enter" && !e.isComposing && modal === "custom" && e.target.matches("input")) {
      e.preventDefault();
      act("savePortal");
      return;
    }
    if (e.key === "Enter" && !e.isComposing && e.target.id === "fw-im") {
      e.preventDefault();
      act("message");
      get("im").focus({ preventScroll: true });
      return;
    }
    if (!modal) return;
    if (e.key === "Escape") {
      e.preventDefault();
      act("dismiss");
    }
    if (e.key === "Tab") {
      const list = get("dialog").querySelectorAll("button:enabled,select:enabled,input:enabled");
      if (e.shiftKey && e.target === list[0]) {
        e.preventDefault();
        list[list.length - 1].focus();
      }
      if (!e.shiftKey && e.target === list[list.length - 1]) {
        e.preventDefault();
        list[0].focus();
      }
    }
  });
  window.paymentDesk = {
    act,
    current: () =>
      s.issuePage
        ? "issues"
        : s.botPage
          ? "bots"
          : s.expertView
            ? s.study
              ? "study"
              : "expertview"
            : s.remote
              ? "serverview"
              : "pcview",
    pending: () => issueLanes()[0].length,
    role: () => (s.role === "qa" ? "测试" : "运营"),
    focus: () => s.issuePage && s.board.view === "focus" && !issueEdit,
    modal: () => !!modal,
    issues: () => s.board.items.map(({ title, id, ref, stage }) => ({ title, id, ref, stage })),
    examples: unit.topics ? [...examples.slice(18), ...examples.slice(0, 18)] : examples,
    makeIssue(title, criterion, source, started) {
      act("issues");
      issueDraft("New");
      Object.assign(issueEdit.draft, {
        title,
        criterion,
        source,
        started,
        priority: 1,
        ref: started ? "ST-482" : "",
      });
      show();
      get("iTitle")?.focus({ preventScroll: true });
    },
  };
  window.addEventListener("pagehide", () => {
    area.saveMap("questions", ephemeral);
    area.saveMap("drafts", drafts);
  });
  restoreHub();
  portalLibrary.restore();
  if (s.mobile === 1) s.mobile = 2;
  paint();
  new ResizeObserver(() => {
    const strip = root.querySelector(".pg-head");
    if (!strip || tabCapacity() === lastCapacity) return;
    strip.outerHTML = navStrip();
    if (globalThis.lucide) lucide.createIcons({ attrs: { width: 16, height: 16 } });
  }).observe(get("web"));
};
