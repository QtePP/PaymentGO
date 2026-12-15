import { stages } from "./domain.mjs";

const builtins = [
  ["wise", "WiseDevOps", "git-branch", "研发", "需求管理", "wise.example", "blue", "wdo 需求单 prd story"],
  ["code", "代码仓", "git-fork", "研发", "代码仓库", "git.example", "purple", "git 代码托管 合并请求 repo"],
  [
    "tests",
    "测试用例平台",
    "list-checks",
    "测试",
    "测试管理",
    "case.example",
    "green",
    "apitest 云龙 用例库 case",
  ],
  ["logs", "日志平台", "scroll-text", "运维", "服务日志", "logs.example", "gold", "log 链路追踪 trace"],
  ["dba", "WiseDBA", "database", "运维", "数据库工单", "wisedba.example", "blue", "dba 数据库 变更"],
  ["device", "鸿蒙真机", "smartphone", "测试", "设备实验室", "lab.example", "green", "hdc harmony 设备 手机"],
  ["cloud", "云服务", "cloud", "运维", "云测试环境", "cloud.example", "purple", "微服务 java server"],
  ["events", "埋点", "radio", "运营", "运营分析", "events.example", "gold", "上报 打点 分析 采集"],
  ["bots", "Bot 平台", "bot", "团队", "本机与服务器", "bots.example", "blue", "机器人 bot 自动化 日报"],
  ["google", "Google", "search", "外部", "外部网站", "www.google.com", "blue", "谷歌 搜索"],
  ["bilibili", "Bilibili", "tv-minimal-play", "外部", "外部网站", "www.bilibili.com", "pink", "b站 视频 哔哩哔哩"],
].map(([id, title, icon, category, subtitle, host, tint, aliases]) => ({
  id,
  title,
  icon,
  category,
  subtitle,
  url: "https://" + host,
  tint,
  aliases,
}));

export const categories = ["全部", "收藏", "研发", "测试", "运维", "运营", "团队", "外部", "自定义"];
export const rolloutGroup = ["wise", "code", "tests", "logs", "dba"];
export const samples = [
  ["docs", "鸿蒙开发文档", "https://developer.huawei.com/consumer/"],
  ["webview", "WebView2 参考", "https://learn.microsoft.com/microsoft-edge/webview2/"],
  ["java", "Java 文档", "https://docs.oracle.com/en/java/"],
  ["mdn", "MDN Web Docs", "https://developer.mozilla.org/"],
].map(([id, title, url]) => ({ id, title, url }));

export function samplesFor(source) {
  return samples.filter((s) => s.id !== (source === "Edge" ? "docs" : "webview"));
}

export function initPortals() {
  return { category: "全部", query: "", stars: ["wise", "tests", "logs"], custom: [], form: null };
}

export function portalList(library) {
  return [...builtins, ...library.custom];
}

export function filteredList(library) {
  const term = library.query.trim().toLowerCase();
  return portalList(library).filter((p) => {
    const match =
      library.category === "全部" ||
      library.category === p.category ||
      (library.category === "收藏" && library.stars.includes(p.id));
    return match && [p.title, p.url, p.subtitle, p.aliases].join(" ").toLowerCase().includes(term);
  });
}

function add(library, bookmark) {
  const name = bookmark.title.trim();
  let url;
  try {
    url = new URL(bookmark.url.trim());
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
  }
  if (!name || name.length > 32) return "请填写 1 至 32 个字的门户名称";
  if (
    !url ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.href.length > 240
  )
    return "请使用 HTTPS 地址，去掉账号、参数和锚点";
  if (
    portalList(library).some(
      (p) => p.title.toLowerCase() === name.toLowerCase() || new URL(p.url).href === url.href,
    )
  )
    return "门户名称或网址已经存在";
  library.custom.push({
    id: "custom-" + (library.custom.length + 1),
    title: name,
    icon: "globe",
    tint: "blue",
    aliases: bookmark.aliases?.trim() || "",
    url: url.href,
    subtitle: url.hostname,
    category: "自定义",
  });
}

function editLibrary(library, name, ctx) {
  const form = library.form;
  if (name === "portal.field") {
    const value = String(ctx.value);
    if (ctx.field === "portal.search") library.query = value.slice(0, 120);
    if (!form) return;
    if (ctx.field === "portal.name") form.title = value.slice(0, 32);
    if (ctx.field === "portal.alias") form.aliases = value.slice(0, 60);
    if (ctx.field === "portal.url") form.url = value.slice(0, 240);
    if (ctx.field === "portal.source" && ["Chrome", "Edge"].includes(value)) {
      form.source = value;
      form.selected = form.selected.filter((id) => samplesFor(value).some((s) => s.id === id));
    }
    form.error = "";
    return;
  }
  if (name === "portal.filter" && categories.includes(ctx.category)) library.category = ctx.category;
  if (name === "portal.reset") {
    library.query = "";
    library.category = "全部";
  }
  if (name === "portal.star" && portalList(library).some((p) => p.id === ctx.key)) {
    library.stars = library.stars.includes(ctx.key)
      ? library.stars.filter((k) => k !== ctx.key)
      : [...library.stars, ctx.key];
  }
  if (name === "portal.compose" && ["add", "import"].includes(ctx.kind)) {
    library.form = {
      kind: ctx.kind,
      title: "",
      url: "",
      aliases: "",
      selected: [],
      source: "Chrome",
      error: "",
    };
    return;
  }
  if (name === "portal.cancel") library.form = null;
  if (name === "portal.pick" && form?.kind === "import" && samplesFor(form.source).some((s) => s.id === ctx.key)) {
    form.selected = form.selected.includes(ctx.key)
      ? form.selected.filter((k) => k !== ctx.key)
      : [...form.selected, ctx.key];
    form.error = "";
  }
  if (name !== "portal.save" || !form) return;
  const before = library.custom.length;
  if (form.kind === "add") {
    form.error = add(library, form);
    if (form.error) return;
  } else {
    const choices = samplesFor(form.source).filter((s) => form.selected.includes(s.id));
    for (const sample of choices) add(library, sample);
    if (library.custom.length === before) {
      form.error = choices.length ? "所选门户都已存在" : "请至少选择一条样例书签";
      return;
    }
  }
  library.category = "自定义";
  library.query = "";
  library.form = null;
  return "已添加 " + (library.custom.length - before) + " 个门户";
}

const log = (doc, text) => {
  doc.history.push({ text, step: doc.step });
  doc.history = doc.history.slice(-10);
};
function validRequest(req) {
  return Boolean(req?.workspaceId && req.id);
}

/** A logical document belongs to one workspace and one requirement revision. */
export function initPortalDoc(library, req, key) {
  if (!validRequest(req) || !portalList(library).some((p) => p.id === key))
    throw Error("请选择当前工作区中的门户");
  return {
    id: crypto.randomUUID(),
    workspaceId: req.workspaceId,
    reqId: req.id,
    version: req.version,
    key,
    mode: "human",
    step: 0,
    rev: 0,
    selected: -1,
    query: "",
    note: "",
    memo: "",
    history: [],
  };
}
export function belongs(req, tab) {
  const doc = tab?.doc;
  return Boolean(
    validRequest(req) &&
    tab?.kind === "portal" &&
    doc &&
    (!Object.hasOwn(tab, "workspaceId") || tab.workspaceId === req.workspaceId) &&
    doc.reqId === req.id &&
    doc.workspaceId === req.workspaceId &&
    doc.version === req.version &&
    doc.key === tab.key,
  );
}
export function pausePortal(tab) {
  if (tab?.kind !== "portal" || tab.doc?.mode !== "running") return false;
  tab.doc.mode = "paused";
  tab.doc.rev++;
  log(tab.doc, "离开当前页面，已暂停");
  return true;
}

const yes = "green",
  wait = "amber",
  plain = "plain";
const record = (id, label, status, detail, tone = plain) => ({ id, label, status, detail, tone });
export function scenario(req, key) {
  const [first = "核对主流程结果", second = "复测异常场景", third = "等待确认验收说明"] = req.acceptance ?? [];
  const coupon = req.id === "PG-242";
  const commute = req.id === "PG-248";
  const refund = req.id === "PG-239";
  const order = coupon ? "领取编号" : refund ? "退款编号" : "请求编号";
  const trace = "R" + req.id.slice(3);
  const story = req.rr || req.id;
  const outcome = coupon
    ? "实际发券 1 次"
    : refund
      ? "入账流水 1 笔"
      : commute
        ? "缓存已过期，展示联网提示"
        : "结果已返回";
  const counter = coupon ? "领券成功" : refund ? "退款成功" : commute ? "通勤卡片展示" : "结果页曝光";
  const illustration = {
    wise: [
      "需求与设计",
      "需求单与设计说明",
      [
        record(story, req.title, stages[req.stage], req.summary, "blue"),
        record("SE", "需求设计说明书", req.version, "端云协同范围 · " + second),
        record("Story", "验收条件", "待核对", third, wait),
      ],
    ],
    code: [
      "关联变更",
      "分支与合入状态",
      [
        record("ArkTS", req.service + " · 客户端", "已合入", req.id + " 对应的端侧展示已更新。", yes),
        record("Java", req.service + " · 服务端", "已合入", req.id + " 的服务分支已合入测试分支。", yes),
        record("CI", "测试环境构建", "待部署", "当前环境仍为上次构建，需核对发布回执。", wait),
      ],
    ],
    tests: [
      "测试计划",
      "本轮测试点",
      [
        record("TC-01", "主流程", "已执行", first, yes),
        record("TC-02", "边界场景", "待复核", second, wait),
        record("TC-03", "端云联调", "待执行", third, plain),
      ],
    ],
    logs: [
      "请求链路",
      "请求发生顺序",
      [
        record("10:26:01", "首次请求 · " + trace, "已受理", order + " " + trace + "，关联需求 " + req.id + "。"),
        record("10:26:03", "相同编号再次到达", "重试", trace + " 已命中同一业务记录，核对下游处理次数。", wait),
        record("10:26:04", "处理结果", "已返回", outcome + "。单独核对运营事件和实际流水。", yes),
      ],
    ],
    dba: [
      "变更工单",
      "本次变更范围",
      [
        record("CHG-01", "测试库索引", "已完成", req.service + " 的查询索引已在测试环境创建。", yes),
        record("CHG-02", "版本核对", "已完成", req.id + " 变更单关联版本 " + req.version + "。", yes),
        record("CHG-03", "变更复核", "待评审", "保留历史数据，等待评审后再安排变更。", wait),
      ],
    ],
    device: [
      "实验室真机",
      "鸿蒙测试机",
      [
        record("HM-07", req.service + " · 主流程", "已采集", first + "。可复核 taskReport 样例。", yes),
        record(
          "HM-11",
          "断网与恢复",
          "待复核",
          commute
            ? req.revision > 1
              ? first
              : "缓存 4 分钟时仍显示预计时长，超过 10 分钟改为刷新提示。"
            : second,
          wait,
        ),
        record("HM-15", "低电量场景", "排队中", "实验室设备正在充电，暂无本次设备日志。"),
      ],
    ],
    cloud: [
      "云侧追踪",
      "微服务调用",
      [
        record(trace, "请求接入", "已接收", order + " " + trace + " 匹配当前需求 " + req.id + "。"),
        record("RPC", req.service + " · 业务服务", "已处理", outcome + "。", yes),
        record("MQ", "异步通知", "待回执", "消息已入队，需单独核对消费记录。", wait),
      ],
    ],
    events: [
      "事件明细",
      "同一业务编号下的原始事件",
      [
        record("10:26:01", "入口曝光", "1 条", "关联编号 " + trace + "。"),
        record(
          "10:26:03",
          counter,
          coupon ? "2 条" : "1 条",
          coupon
            ? "同一领取编号在采集窗口出现 2 条原始成功事件，需比对汇总表。"
            : "运营事件样例已按 " + trace + " 归集。",
          coupon ? wait : yes,
        ),
        record("10:27:00", "汇总表更新", "待核对", "未收到汇总回执，暂不能推断报表重复。", wait),
      ],
    ],
    bots: [
      "机器人任务",
      "按任务查看",
      [
        record("BOT-01", "质量日报", "服务器", "每日 09:00 汇总失败用例，等待团队反馈。"),
        record("BOT-02", "鸿蒙真机助手", "本机", "本机任务依赖设备在线。"),
        record("BOT-03", "运营埋点巡检", "服务器", "汇总采集记录与报表之间的差异。"),
      ],
    ],
    google: [
      "搜索样例",
      "可浏览的离线条目",
      [
        record("开发", "ArkTS 布局说明", "文档", "窗口宽度变化时重新计算列数。"),
        record("测试", "如何设计重试用例", "文章", "先确定业务编号，再核对重复请求的实际影响。"),
        record("服务", "异步任务与回执", "指南", "队列接单后还需核对消费者回执。"),
      ],
    ],
    bilibili: [
      "视频目录样例",
      "可浏览的离线简介",
      [
        record("06:20", "鸿蒙卡片开发入门", "简介", "开发卡片与查看多尺寸布局。"),
        record("12:10", "真机测试演练", "简介", "对照预期顺序与实际事件。"),
        record("08:50", "微服务日志分析", "简介", "追踪同一次请求的跨服务调用。"),
      ],
    ],
  };
  const [heading, subject, rows] = illustration[key] || [
    "自定义门户",
    "页面演练",
    [
      record("01", "门户入口", "已登记", "本地保留名称和地址，未发起网络访问。"),
      record("02", "可见标签操作", "可演练", "切换标签时自动暂停，返回后可手动继续。"),
      record("03", "业务内容", "未接入", "接入企业适配器后可在可见标签内查看实际内容。", wait),
    ],
  ];
  return { heading, subject, rows };
}

export function matchingRows(rows, query) {
  const q = query.trim().toLowerCase();
  return rows
    .map((r, index) => ({ ...r, index }))
    .filter((r) => [r.label, r.id, r.detail, r.status].join(" ").toLowerCase().includes(q));
}
export function canEdit(doc) {
  return ["human", "done"].includes(doc.mode);
}

/** Only the shell schedules a tick, and only while the same native tab remains visible. */
export function portalTick(req, tab) {
  if (!belongs(req, tab) || tab.doc.mode !== "running") return false;
  const doc = tab.doc;
  const rows = matchingRows(scenario(req, doc.key).rows, doc.query);
  if (doc.step === 0) {
    log(doc, "定位当前页的 " + rows.length + " 项记录");
  } else if (doc.step <= rows.length) {
    const match = rows[doc.step - 1];
    doc.selected = match.index;
    log(doc, match.label + " · " + match.status);
  } else {
    doc.mode = "done";
    const pending = rows.filter((r) => r.tone === wait);
    log(doc, !rows.length ? "当前筛选没有匹配记录" : pending.length ? "仍需关注 " + pending.map((r) => r.label).join("、") : "本页样例已读完");
  }
  doc.step++;
  return true;
}

export function portalAction(library, req, tab, name, ctx = {}) {
  if (!validRequest(req)) return "请先选择工作区";
  if (tab?.workspaceId && tab.workspaceId !== req.workspaceId) return "工作区已变更，请重新打开门户";
  if (tab?.kind === "library") return editLibrary(library, name, ctx);
  if (!belongs(req, tab)) return "工作区已变更，请重新打开门户";
  const doc = tab.doc;
  if (name === "portal.field") {
    if (!canEdit(doc)) return;
    if (ctx.field === "portal.find." + doc.id) {
      doc.query = String(ctx.value).slice(0, 120);
      doc.selected = -1;
    }
    if (ctx.field === "portal.note." + doc.id) doc.note = String(ctx.value).slice(0, 300);
    return;
  }
  if (ctx.doc !== doc.id || ctx.rev !== doc.rev) return "页面已更新，请重新选择操作";
  if (name === "portal.run" && canEdit(doc)) {
    const handback = doc.mode === "human" && doc.rev > 0;
    const changed = doc.runQuery !== doc.query;
    doc.rev++;
    if (!handback || changed) doc.step = 0;
    doc.runQuery = doc.query;
    doc.mode = "running";
    log(doc, !handback ? "助手开始读取当前页" : changed
      ? "已交还给 Agent，按当前筛选重新核对"
      : "已交还给 Agent，继续上次进度");
  } else if (name === "portal.pause" && doc.mode === "running") {
    doc.rev++;
    doc.mode = "paused";
    log(doc, "已暂停，保留当前进度");
  } else if (name === "portal.resume" && doc.mode === "paused") {
    doc.rev++;
    doc.mode = "running";
    log(doc, "继续核对");
  } else if (name === "portal.take" && !canEdit(doc)) {
    doc.rev++;
    doc.mode = "human";
    log(doc, "已切换为手工操作");
  } else if (
    name === "portal.select" &&
    canEdit(doc) &&
    Number.isInteger(ctx.index) &&
    matchingRows(scenario(req, doc.key).rows, doc.query).some((r) => r.index === ctx.index)
  ) {
    doc.selected = ctx.index;
  } else if (name === "portal.write" && canEdit(doc) && doc.note.trim()) {
    doc.memo = doc.note.trim();
    log(doc, "已记录本页备注");
    return "备注已保存在这个标签中";
  }
}
