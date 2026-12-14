import { members } from "./domain.mjs";

/** A local turn-based rehearsal. No messages, jobs or device commands leave this model. */
export const locations = { local: "本机 PC", server: "服务器" };
const recipes = {
  report: {
    name: "质量日报",
    icon: "file-chart-column",
    source: "云龙 APITest",
    skill: "汇总回归结果",
    example: "每天整理质量日报，把异常用例发给我",
    result: "回归样例共 12 项，11 项符合预期，1 项待排查。",
    detail: "第 7 条用例的返回值与断言不一致。回读用例与执行结果需要分开核对。",
  },
  device: {
    name: "鸿蒙真机助手",
    icon: "smartphone",
    source: "本机 USB 真机",
    skill: "采集真机回执",
    example: "在鸿蒙真机上检查负一屏弱网回归",
    result: "已整理 3 份演练材料，端侧结果待测试复核。",
    detail: "真机报告、截图和设备日志已列入清单。自动采集不等于测试通过。",
  },
  events: {
    name: "运营埋点巡检",
    icon: "radio",
    source: "埋点日志平台",
    skill: "核对上报序列",
    example: "巡检领券成功事件，出现重复时通知运营",
    result: "同一编号记录到 2 条成功事件，需要核对是否重报。",
    detail: "样例发券流水有 1 笔。还需比对采集窗口与汇总表的去重规则。",
  },
  code: {
    name: "代码变更助手",
    icon: "git-branch",
    source: "代码仓",
    skill: "比对构建版本",
    example: "核对提交和测试环境的构建版本",
    result: "已合入的修改与演练环境构建版本不一致。",
    detail: "构建记录早于最后一次合入。建议部署后再核对提交编号。",
  },
  story: {
    name: "需求跟进助手",
    icon: "list-checks",
    source: "WiseDevOps",
    skill: "整理待跟进项",
    example: "整理需求和 Story 中待跟进的事项",
    result: "当前需求有一项待补充的验收记录。",
    detail: "请核对 PRD、SE 方案与端云 Story 的关联关系，再查看测试证据。",
  },
};
export const skills = recipes;
export function recipeChain(c) {
  const selected = [c.skill, ...(c.extra || [])].map((id) => recipes[id]).filter(Boolean);
  if (c.retryLimit && selected.includes(recipes.report)) {
    const p = selected.indexOf(recipes.report);
    selected[p] = { ...recipes.report, result: "初跑结果共 12 项，11 项符合预期，1 项失败。" };
    selected.push({
      source: "失败用例",
      skill: "失败重试，最多 " + c.retryLimit + " 次",
      result: "初跑失败的 1 项在第 1 次重试后符合预期，保留原始失败记录。",
      detail: "只复跑同一条只读测试用例，成功即止。初跑和补跑记录分别列出。",
    });
  }
  return selected;
}
const usesReport = (c) => c.skill === "report" || !!c.extra?.includes("report");
const retryRequest = (text) => /失败.{0,8}(重试|重跑|补跑)|重试失败/.test(text) && !/[?？吗]$/.test(text);
const changeRequest = (text) =>
  !/[?？吗]$/.test(text) &&
  (/改到|改成|改为|改名|取名|加上|再加|新增|补充技能|发给|迁移到|换到|增加技能/.test(text) || retryRequest(text));

const needsUSB = (c) => recipeChain(c).includes(recipes.device);
const reportFor = (c) =>
  recipeChain(c)
    .map((rec) => rec.result)
    .join(" ");
function uniqueName(s, b) {
  const c = b.draft?.config;
  if (!c?.name || b.live?.name === c.name) return;
  const occupied = s.list.filter((v) => v !== b).map((item) => configOf(item)?.name);
  if (!occupied.includes(c.name)) return;
  const base = c.name.slice(0, 20);
  let i = 2;
  while (occupied.includes(base + " " + i)) i++;
  c.name = base + " " + i;
}
export const fieldsInOrder = ["goal", "req", "skill", "where", "when", "to"];
export const labels = {
  retryLimit: "失败重试",
  extra: "补充技能",
  goal: "任务目标",
  req: "工作区",
  skill: "数据与技能",
  where: "运行位置",
  when: "触发条件",
  to: "WeLink 接收人",
  name: "Bot 名称",
};
const people = members.map((m) => m.name);
export const locationName = (c) => (c.where === "local" ? "本机" : "服务器");
const normalize = (s) => (typeof s === "string" ? s.trim().slice(0, 240) : "");
const selected = (s) => s.list.find((b) => b.id === s.active);
export const configOf = (b) => b.live ?? b.draft?.config;
const botId = (n) => "BOT-" + String(n).padStart(2, "0");
const nameHint = (input) => {
  const match = input.match(
    /(?:名字?叫|取名|叫做|命名为|名称改为|改名为|改名叫)\s*[「“]?([^，。；、,！!？?「」“”\s]{1,20})/,
  );
  return match?.[1] || "";
};
const findReq = (reqs, id) => reqs.find((r) => r.id === id && r.workspaceId);
function mapSkill(text) {
  if (retryRequest(text)) return "report";
  if (/埋点|打点|上报|事件|漏报|重报|巡检|重复领券|运营/i.test(text)) return "events";
  if (/鸿蒙|真机|USB|设备/i.test(text)) return "device";
  if (/代码|变更|构建|合入|版本|部署|提交|仓库/i.test(text)) return "code";
  if (/日报|报表|周报|云龙|APITest|质量|测试|回归|报告|异常用例/i.test(text)) return "report";
  if (/需求|跟进|Story|WiseDevOps|PRD|待办/i.test(text)) return "story";
  return "";
}
function timeRule(text) {
  if (/手动|按需|随时|问我|叫它/.test(text)) return "按需触发";
  if (/异常时|失败时|出现异常|出现重复|发生异常|有异常|仅异常|有错误/.test(text)) return "仅异常时";
  const compact = text.replace(/\s+/g, "");
  const match = compact.match(/(?:^|[^\d])(\d{1,2})(?:[:：](\d{2})(?!\d)|[点时](?:(\d{1,2})(?!\d)|半)?(?!\d))/);
  if (!match) return "";
  let hour = Number(match[1]);
  const minute = /[点时]半/.test(compact) ? 30 : Number(match[2] || match[3] || 0);
  if (hour > 23 || minute > 59) return "";
  if (/下午|晚上|傍晚/.test(text) && hour < 12) hour += 12;
  if (/凌晨/.test(text) && hour === 12) hour = 0;
  const weekly = compact.match(/每(?:周|星期)([一二三四五六日天])/);
  if (!weekly && /周|星期|每月/.test(compact)) return "";
  return (
    (weekly ? "每周" + weekly[1] + " " : /工作日/.test(text) ? "工作日 " : "每天 ") +
    String(hour).padStart(2, "0") +
    ":" +
    String(minute).padStart(2, "0")
  );
}
function locationRule(text) {
  if (/服务器|云端|云侧|远端/.test(text)) return "server";
  if (/本机|本地|电脑|PC/i.test(text)) return "local";
  return "";
}
function recipient(text, member) {
  if (/给我|我自己|本人|^我$/.test(text)) return member;
  const role = text.replace(/^.*?(通知|给|让)/, "");
  const named = people.filter((n) => text.includes(n));
  if (named.length > 1) return "";
  const byRole = members.filter((m) => m.role === role || (role && m.role.startsWith(role)));
  return named[0] || (byRole.length === 1 ? byRole[0].name : "");
}
function newBot(id) {
  return {
    id,
    live: null,
    enabled: false,
    draft: null,
    runs: [],
    history: [],
    tab: "chat",
    chat: "",
    selectedRun: "",
    reply: "",
  };
}
function makeDraft(b, config = {}, note = "") {
  b.draft = {
    config: {
      name: "",
      goal: "",
      req: "",
      workspaceId: "",
      skill: "",
      extra: [],
      where: "",
      when: "",
      to: "",
      ...config,
    },
    rev: 1,
    edit: "",
    history: [],
    input: "",
    search: "",
    trial: "",
    showAll: false,
    note,
  };
  b.tab = "build";
}
function setRequirement(c, req) {
  c.req = req.id;
  c.workspaceId = req.workspaceId;
}
function seed(bot, name, goal, skill, where, when, req, to, enabled = true) {
  bot.live = { name, goal, skill, where, when, req, workspaceId: "ws-" + req.toLowerCase(), to, version: 1 };
  bot.enabled = enabled;
  return bot;
}
/** Five examples exactly split between three local PCs and two server jobs. */
export function initBots() {
  return {
    scope: "all",
    active: botId(1),
    nextId: 6,
    serial: 0,
    offline: false,
    list: [
      seed(
        newBot(botId(1)),
        "质量日报",
        "汇总回归结果，向测试发送异常明细和待处理项。",
        "report",
        "server",
        "每天 09:00",
        "PG-248",
        "沈越",
      ),
      seed(
        newBot(botId(2)),
        "鸿蒙真机助手",
        "检查负一屏弱网缓存，收集截图、报告和设备日志。",
        "device",
        "local",
        "每天 08:30",
        "PG-248",
        "李沐",
      ),
      seed(
        newBot(botId(3)),
        "运营埋点巡检",
        "核对领券成功事件，出现重复或漏报时请运营复核。",
        "events",
        "server",
        "每天 17:30",
        "PG-242",
        "赵晴",
      ),
      seed(
        newBot(botId(4)),
        "代码变更助手",
        "对照代码仓与部署版本，标记尚未生效的改动。",
        "code",
        "local",
        "按需触发",
        "PG-241",
        "顾川",
        false,
      ),
      seed(
        newBot(botId(5)),
        "需求跟进助手",
        "查询需求、Story 和验收标准，整理待跟进事项。",
        "story",
        "local",
        "按需触发",
        "PG-247",
        "宋宁",
      ),
    ],
  };
}
/** Start from an empty conversation or a scoped request handed off by SuperAgent. */
export function beginBot(s, goal = "", reqId = "", reqs = [], member = "宋宁") {
  const b = newBot(botId(s.nextId++));
  makeDraft(b);
  const req = findReq(reqs, reqId);
  if (req) setRequirement(b.draft.config, req);
  s.list.unshift(b);
  s.scope = "all";
  s.active = b.id;
  if (normalize(goal)) {
    answer(b, normalize(goal), reqs, member);
    uniqueName(s, b);
  }
}
export function stageFor(d) {
  const capNeeded = usesReport(d.config) && retryRequest(d.config.goal) && !d.config.retryLimit;
  return d.edit || fieldsInOrder.find((key) => !d.config[key]) || (capNeeded ? "retryLimit" : "ready");
}
export function stepsFor(d) {
  return fieldsInOrder.filter((key) => d.config[key]).length;
}
export function currentTrial(b) {
  return b.draft && b.runs.find((r) => r.id === b.draft.trial && r.rev === b.draft.rev);
}
function firstChoices(d, reqs) {
  const q = d.search.trim().toLowerCase();
  const preferred =
    d.config.goal.match(/PG-\d+/i)?.[0].toUpperCase() ||
    { report: "PG-248", device: "PG-248", code: "PG-241", events: "PG-242", story: "PG-247" }[
      mapSkill(d.config.goal)
    ];
  return reqs
    .filter((r) => r.workspaceId && (!q || [r.id, r.service, r.title].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred))
    .slice(0, 4)
    .map((r) => r.id + " · " + r.title);
}
function skillChoices(c) {
  const key = mapSkill(c.goal);
  const list = Object.keys(recipes);
  if (key) list.unshift(...list.splice(list.indexOf(key), 1));
  return list.map((id) => recipes[id].source + " · " + recipes[id].skill);
}
/** Ask for the first incomplete capability. Suggestions remain local and user-confirmed. */
export function promptFor(b, reqs, member) {
  const d = b.draft,
    c = d.config;
  const stage = stageFor(d);
  const recommended = timeRule(c.goal);
  const pick = recipient(c.goal, member);
  const times = [...new Set([recommended, "每天 09:00", "工作日 17:30", "仅异常时", "按需触发"].filter(Boolean))];
  const dest = [...new Set([pick, member, ...people].filter(Boolean))];
  let question, choices;
  switch (stage) {
    case "goal":
      question = "你想让这个 Bot 帮你做什么？先说目标，缺的能力我会接着问。";
      choices = [recipes.report.example, recipes.device.example, recipes.events.example];
      break;
    case "req":
      question = "在哪条需求下工作？运行记录和材料会单独留在这个工作区。";
      choices = firstChoices(d, reqs);
      break;
    case "skill":
      question = "需要读取什么数据、完成哪一步？我会把选中的技能和 WeLink 回执一起试跑。";
      choices = skillChoices(c);
      break;
    case "extra":
      question = "还要它一起检查什么？每加一项技能，都要重新验证整条链路。";
      choices = skillChoices(c).filter((item) => !recipeChain(c).some((rec) => item.startsWith(rec.source)));
      break;
    case "where":
      question = needsUSB(c)
        ? "需要本机 USB。可以在本机执行，也可以由服务器先接单，等本机在线再采集。"
        : "放在哪里运行？服务器可以在电脑关机后继续接单和回复。";
      choices =
        locationRule(c.goal) === "local" || (needsUSB(c) && !locationRule(c.goal))
          ? ["本机 PC", "服务器"]
          : ["服务器", "本机 PC"];
      break;
    case "when":
      question = "什么时候触发？可以输入具体时间，例如工作日 08:30。";
      choices = times;
      break;
    case "to":
      question = "WeLink 员工助手要把交互卡片发给谁？可以选自己，先看一次接收体验。";
      choices = dest.map((n) => (n === member ? "发给我 · " + n : n));
      break;
    case "retryLimit":
      question = "我会分开列出初跑和重试结果。只补跑失败的只读测试用例，成功就停。最多重试几次？";
      choices = ["最多重试 1 次", "最多重试 2 次", "最多重试 3 次"];
      break;
    case "name":
      question = "这个 Bot 叫什么？";
      choices = [recipes[c.skill]?.name || "工作助手"];
      break;
    case "ready":
      question = "所需能力已齐。先试跑，再从 WeLink 卡片回复确认。";
      choices = [];
  }
  return { stage, question, choices };
}
function training(d, who, text) {
  d.history.push({ who, text });
  if (d.history.length > 36) d.history.splice(0, d.history.length - 36);
}
function revise(b) {
  const d = b.draft;
  const old = currentTrial(b);
  if (old && ["waiting", "queued", "device"].includes(old.status)) old.status = "expired";
  d.rev++;
  d.trial = "";
  d.note = "";
  d.edit = "";
  d.search = "";
  d.input = "";
  b.reply = "";
}
function answer(b, text, reqs, member) {
  const d = b.draft,
    c = d.config;
  const stage = stageFor(d);
  const { question } = promptFor(b, reqs, member);
  if (!text) return "先输入一条回答";
  let key = stage;
  if (stage === "ready" && retryRequest(text)) {
    if (!usesReport(c)) {
      d.note = "先补充云龙 APITest 技能，才能重试失败用例。";
      d.edit = "extra";
      return d.note;
    }
    training(d, "我", text);
    d.input = "";
    d.note = "";
    d.edit = "retryLimit";
    return;
  }
  if (stage === "ready") {
    if (/补充|再加|再查|还要|增加|新增|加上/.test(text)) {
      if (!mapSkill(text)) {
        d.edit = "extra";
        d.input = "";
        training(d, "我", text);
        return;
      }
      key = "extra";
    } else if (/名字|改名|命名|取名/.test(text)) key = "name";
    else if (/PG-\d+/i.test(text)) key = "req";
    else if (/目标|改做|改为整理/.test(text)) key = "goal";
    else if (/发给|接收人|通知/.test(text) && recipient(text, member)) key = "to";
    else if (locationRule(text)) key = "where";
    else if (timeRule(text) || /改到|每月|每周|每天|时间|触发/.test(text)) key = "when";
    else if (recipient(text, member)) key = "to";
    else if (mapSkill(text)) key = "skill";
    else {
      d.note = "还没识别要调整的内容。可以说「再加代码仓」或「改到工作日 18:00」。";
      return d.note;
    }
  }
  let value = text,
    err = "";
  if (key === "goal") {
    const oldSkill = mapSkill(c.goal);
    c.goal = text;
    if (c.skill && mapSkill(text) !== oldSkill) {
      c.skill = "";
      c.extra = [];
    }
    if (!c.name || nameHint(text)) c.name = nameHint(text) || recipes[mapSkill(text)]?.name || text.slice(0, 14);
  } else if (key === "req") {
    const term = text.match(/PG-\d+/i)?.[0]?.toUpperCase();
    const matches = reqs.filter((r) => r.workspaceId && (term ? r.id === term : r.title.includes(text)));
    if (matches.length !== 1) err = "请用需求编号或更具体的标题选定一个工作区。";
    else setRequirement(c, matches[0]);
  } else {
    if (key === "retryLimit") {
      const num = text.match(/(?:^|[^\d])([123一二三两])\s*次?(?:$|[，。！])/);
      value = Number(num?.[1]) || { 一: 1, 二: 2, 两: 2, 三: 3 }[num?.[1]];
      if (!value || !usesReport(c)) err = "请为云龙失败用例选择 1 到 3 次的重试上限。";
    } else if (key === "skill" || key === "extra") {
      value = Object.keys(recipes).find((key) => text.includes(recipes[key].source)) || mapSkill(text);
      if (!value) err = "还没有这项技能。先选择一个可演练的数据来源。";
      else if (key === "extra") {
        if (c.skill === value || c.extra?.includes(value)) err = "已包含这项技能，换一项试试。";
        else value = [...(c.extra || []), value];
      } else c.extra = (c.extra || []).filter((item) => item !== value);
    } else if (key === "when") {
      value = timeRule(text);
      if (!value) err = "还没识别触发条件。请输入时间、仅异常时或按需触发。";
    } else if (key === "where") {
      value = locationRule(text);
      if (!value) err = "请选择本机 PC 或服务器。";
    } else if (key === "to") {
      value = recipient(text, member);
      if (!value) err = "这位接收人不在演练成员中，请重新选择。";
    } else if (key === "name") value = (nameHint(text) || text).slice(0, 24);
    if (!err) c[key] = value;
  }
  if (err) {
    d.note = err;
    return err;
  }
  if (!usesReport(c)) delete c.retryLimit;
  training(d, "助手", question);
  training(d, "我", text);
  revise(b);
}
export function summary(c, key) {
  if (key === "skill") return recipes[c.skill]?.skill;
  if (key === "where") return locations[c.where];
  return c[key];
}

/** A receipt always belongs to the captured version and workspace, even when a later draft exists. */
export const statusText = {
  waiting: "等待 WeLink 回复",
  passed: "回复已确认",
  returned: "已退回",
  expired: "旧版已失效",
  device: "等待本机 USB",
  missing: "技能未就绪",
  queued: "等待本机接收",
  skipped: "本机离线，已跳过",
};
const stamp = () =>
  new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const log = (r, what) => r.trace.push({ at: stamp(), what });
const inFlight = (r) => r && ["waiting", "queued", "device"].includes(r.status);
export const offlineReason = (s, c) =>
  !s.offline
    ? ""
    : c.where === "local"
      ? "电脑当前离线，本机任务暂停接收。"
      : needsUSB(c)
        ? "服务器可接单，连接本机 USB 后才能采集。"
        : "";
function scopeValid(c, reqs) {
  return findReq(reqs, c.req)?.workspaceId === c.workspaceId && !!c.workspaceId;
}
function deliverCard(r) {
  const c = r.snapshot;
  r.status = "waiting";
  r.card = true;
  for (const recipe of recipeChain(c)) log(r, "读取" + recipe.source + "样例，完成「" + recipe.skill + "」");
  log(r, "WeLink 员工助手模拟投递给" + c.to + "，等待交互回复");
}
function run(s, b, reqs, member, kind) {
  const d = b.draft;
  const c = kind === "draft" ? d?.config : b.live;
  if (!c || fieldsInOrder.some((k) => !c[k]) || (kind === "draft" && stageFor(d) !== "ready"))
    return "请先补齐当前能力";
  if (!scopeValid(c, reqs)) return "工作区绑定已变更，请重新选定并试跑";
  if (kind === "live" && !b.enabled) return "当前版本已停用";
  if (kind === "draft" && inFlight(currentTrial(b))) return "已有试运行待处理";
  const r = {
    id: b.id + "-R" + ++s.serial,
    serial: s.serial,
    kind,
    owner: member,
    rev: kind === "draft" ? d.rev : 0,
    version: kind === "draft" ? (b.live?.version || 0) + 1 : b.live.version,
    snapshot: { ...c },
    created: stamp(),
    trace: [],
    status: "",
    card: false,
    exchanges: [],
    replyAs: "",
    showTrace: false,
  };
  b.runs.unshift(r);
  b.selectedRun = r.id;
  b.reply = "";
  if (kind === "draft") {
    d.trial = r.id;
    d.note = "";
  } else b.tab = "runs";
  log(r, locationName(c) + " · " + c.req + " · " + (kind === "live" ? c.when : "手动试运行"));
  if (s.offline && c.where === "local") {
    r.status = "skipped";
    log(r, "本机离线，未读取数据，未投递卡片");
  } else if (s.offline && needsUSB(c)) {
    r.status = "device";
    log(r, "服务器已接单，等待本机 USB");
  } else if (kind === "draft" && d.demoFailure) {
    r.status = "missing";
    d.demoFailure = false;
    log(r, recipes[c.skill].source + "未就绪，未投递卡片");
  } else deliverCard(r);
}
function applyReply(r, answer, text) {
  const actor = r.snapshot.to;
  r.replies = (r.replies || 0) + 1;
  r.receipt = "WL-" + r.serial + "-" + r.replies;
  r.respondedBy = actor;
  log(r, "模拟身份核对通过 · " + actor + " · " + r.receipt);
  const response =
    answer === "confirm"
      ? "已记录确认"
      : answer === "return"
        ? "已退回，请调整后重试"
        : answerFor(r.snapshot, text, r);
  r.exchanges.push({ who: actor, text, response });
  if (r.exchanges.length > 10) r.exchanges.shift();
  if (answer === "confirm") r.status = "passed";
  if (answer === "return") r.status = "returned";
  log(r, actor + " · " + text);
}
function reply(s, b, ctx, member, reqs) {
  const r = b.runs.find((r) => r.id === ctx.run);
  if (!r || r.status !== "waiting" || !r.card || !scopeValid(r.snapshot, reqs) || r.id !== b.selectedRun)
    return "卡片不再有效，未接收操作";
  const actor = r.snapshot.to;
  if (ctx.actor !== actor || (actor !== member && (r.replyAs !== actor || r.previewBy !== member)))
    return "请由指定接收人确认";
  if (r.kind === "draft" && currentTrial(b)?.id !== r.id) return "草稿已更新，请重新试运行";
  const value = { confirm: "确认收到", return: "退回调整", detail: "请补充明细", text: b.reply.trim() }[
    ctx.answer
  ];
  if (typeof value !== "string" || !value) return "请填写回复";
  b.reply = "";
  if (ctx.answer === "text" && changeRequest(value) && r.kind !== "draft" && b.live?.version === r.version) {
    if (b.draft) return "请先完成已有修订";
    if (s.offline && r.snapshot.where === "local") return "请在本机上线后再提交修订";
    makeDraft(b, b.live);
    log(r, "WeLink 收到修订建议，原版本继续运行");
    const result = answer(b, value, reqs, actor);
    if (!result) b.draft.note = "WeLink · " + actor + " 提交的修订，试跑并确认后方可上线。";
    return result;
  }
  if (s.offline && r.snapshot.where === "local") {
    r.queued = { answer: ctx.answer, text: value };
    r.status = "queued";
    log(r, "WeLink 已暂存回复，本机上线后再接收");
  } else applyReply(r, ctx.answer, value);
}
/** A peer trial only joins the same requirement and leaves separate receipts for each executor. */
export function peers(s, b) {
  return s.list.filter(
    (other) =>
      other !== b &&
      other.enabled &&
      other.live &&
      other.live.req === b.live?.req &&
      other.live.workspaceId === b.live?.workspaceId,
  );
}
function pairTrial(s, b, partnerId, reqs, member) {
  const peer = peers(s, b).find((v) => v.id === partnerId);
  if (!peer || !b.enabled || !scopeValid(b.live, reqs)) return "请先启用同工作区的两个 Bot";
  for (const item of [b, peer]) run(s, item, reqs, member, "test");
  for (const [item, other] of [
    [b, peer],
    [peer, b],
  ]) {
    const r = item.runs[0];
    r.peerId = other.runs[0].id;
    r.peerName = other.live.name;
    log(r, "关联 " + r.peerName + " · " + r.peerId + "，分别核对本次回执");
    item.pair = false;
  }
}
function flipPower(s, reqs) {
  s.offline = !s.offline;
  if (!s.offline) {
    for (const b of s.list)
      for (const r of b.runs) {
        if (!["queued", "device"].includes(r.status)) continue;
        if (!scopeValid(r.snapshot, reqs)) {
          r.status = "expired";
          continue;
        }
        if (r.status === "device") {
          log(r, "本机恢复在线，USB 步骤继续");
          deliverCard(r);
        } else {
          applyReply(r, r.queued.answer, r.queued.text);
          delete r.queued;
        }
      }
  }
  return s.offline ? "已模拟本机关机，服务器仍在线" : "本机已恢复，继续处理待接收的卡片";
}
function publish(b, reqs) {
  const d = b.draft,
    r = currentTrial(b);
  if (
    !d ||
    d.edit ||
    !r ||
    r.status !== "passed" ||
    !r.receipt ||
    r.respondedBy !== d.config.to ||
    !scopeValid(d.config, reqs) ||
    JSON.stringify(r.snapshot) !== JSON.stringify(d.config)
  )
    return "当前版本需先完成试运行并确认 WeLink 回执";
  for (const prior of b.runs)
    if (inFlight(prior) && prior.version < r.version) {
      prior.status = "expired";
      delete prior.queued;
      log(prior, "已发布新版本，原有卡片停止接收回复");
    }
  b.live = { ...d.config, version: r.version };
  b.enabled = true;
  b.draft = null;
  b.tab = "chat";
  b.selectedRun = r.id;
  b.history = [];
  log(r, "v" + r.version + " 已在" + locationName(r.snapshot) + "模拟上线");
  return "v" + r.version + " 已模拟上线";
}
function answerFor(c, text, r, req) {
  if (/何时|几点|什么时候|时间|多久|频率/.test(text))
    return locationName(c) + " · " + c.when + "，由 WeLink 员工助手通知" + c.to + "。";
  if (/验收|标准|口径/.test(text) && req?.acceptance?.length) return req.acceptance.join("；");
  if (/关机|离线|停机/.test(text))
    return c.where === "local"
      ? "本机关机时会跳过当期触发，开机后恢复接收。"
      : needsUSB(c)
        ? "服务器可先接单，本机 USB 恢复后继续采集。"
        : "电脑关机后服务器仍可执行和接收 WeLink 回复。";
  if (/谁|给哪|接收人/.test(text)) return "WeLink 接收人是" + c.to + "。";
  if (!r) return "还没有这版的运行材料。请先点「试运行」生成一张 WeLink 演练卡片。";
  if (!r.card) return statusText[r.status] + "。请查看本次运行轨迹。";
  return recipeChain(c)
    .map((rec) => rec.result + " " + rec.detail)
    .join(" ");
}
function chat(b, input, reqs) {
  const c = b.live;
  if (!c || !input) return "请先输入问题";
  const req = findReq(reqs, c.req);
  if (!scopeValid(c, reqs)) return "当前工作区不可用";
  const r = b.runs.find(
    (r) =>
      r.version === c.version &&
      r.snapshot.workspaceId === c.workspaceId &&
      r.status !== "expired" &&
      r.snapshot.skill === c.skill,
  );
  b.history.push({ who: "我", text: input }, { who: c.name, text: answerFor(c, input, r, req) });
  b.history = b.history.slice(-12);
  b.chat = "";
}
export function botCards(s, member) {
  return allRuns(s)
    .filter((r) => r.card && r.snapshot.to === member && r.status !== "expired")
    .map((r) => ({
      id: r.id,
      title: r.snapshot.name + " · " + r.snapshot.req,
      status: statusText[r.status],
      description: reportFor(r.snapshot),
    }));
}
function allRuns(s) {
  return s.list.flatMap((b) => b.runs).sort((a, b) => b.serial - a.serial);
}
export function botRuns(s) {
  return allRuns(s).map((r) => ({
    id: r.id,
    title: r.kind === "live" ? "上线触发" : "试运行",
    bot: r.snapshot.name,
    req: r.snapshot.req,
    workspaceId: r.snapshot.workspaceId,
    scope: r.snapshot.where,
    status:
      {
        passed: "done",
        waiting: "running",
        queued: "queued",
        device: "paused",
        expired: "paused",
        skipped: "paused",
      }[r.status] || "failed",
    meta: statusText[r.status],
  }));
}
const inScope = (s, b) => s.scope === "all" || configOf(b)?.where === s.scope;
export const filteredBots = (s) => s.list.filter((b) => inScope(s, b));
function goToRun(s, id) {
  const b = s.list.find((item) => item.runs.some((r) => r.id === id));
  if (!b) return "对应的记录已不可用";
  s.active = b.id;
  s.scope = "all";
  b.selectedRun = id;
  b.reply = "";
  b.tab = currentTrial(b)?.id === id ? "build" : "runs";
  if (b.tab === "build") b.draft.edit = "";
}
function inputValue(b, field, value) {
  if (typeof value !== "string") return;
  const draft = b.draft;
  if (draft && field === "bot.search") draft.search = value.slice(0, 60);
  if (draft && field === "bot.input") draft.input = value.slice(0, 240);
  if (field === "bot.chat") b.chat = value.slice(0, 240);
  if (field === "bot.reply") b.reply = value.slice(0, 240);
}
function adjust(b, key) {
  if (!Object.hasOwn(labels, key)) return;
  if (!b.draft && b.live) makeDraft(b, b.live);
  b.tab = "build";
  b.draft.edit = key;
  b.draft.input = "";
  b.draft.search = "";
  b.draft.note = "";
}
/** All transition handlers target the selected Bot. Stale card IDs cannot confirm a new draft. */
export function botsAction(s, name, ctx = {}, reqs = [], member = "宋宁") {
  if (
    name.startsWith("bot.we.") ||
    name === "bot.weSend" ||
    (name === "bot.field" && ctx.field?.startsWith("bot.we."))
  ) {
    return weAction(s, name, ctx, reqs, member);
  }
  const b = selected(s);
  if (name === "bot.new") return beginBot(s, "", "", reqs, member);
  if (name === "bot.power") return flipPower(s, reqs);
  if (name === "bot.card") return goToRun(s, ctx.id);
  if (name === "bot.scope" && ["all", "local", "server"].includes(ctx.key)) {
    s.scope = ctx.key;
    if (!b || !inScope(s, b)) s.active = filteredBots(s)[0]?.id || "";
    return;
  }
  if (name === "bot.select") {
    const next = filteredBots(s).find((row) => row.id === ctx.id);
    if (next) {
      s.active = next.id;
      next.reply = "";
    }
    return;
  }
  if (!b || (ctx.id && ctx.id !== b.id)) return;
  const d = b.draft;
  const r = b.runs.find((row) => row.id === ctx.run);
  if (name === "bot.field") return inputValue(b, ctx.field, ctx.value);
  if (name === "bot.tab") {
    if ((b.live && ["chat", "runs"].includes(ctx.key)) || (d && ctx.key === "build")) {
      b.tab = ctx.key;
      if (b.tab === "build") b.selectedRun = currentTrial(b)?.id || "";
      b.reply = "";
    }
    return;
  }
  if (name === "bot.configure" && b.live) {
    if (!d) makeDraft(b, b.live, "已复制当前版本。选择要调整的内容，重新试跑后再上线。");
    b.tab = "build";
    b.selectedRun = currentTrial(b)?.id || "";
    return;
  }
  if (name === "bot.toggle" && b.live) {
    b.enabled = !b.enabled;
    return b.enabled ? "已在演练中启用" : "已停用，新触发已停止";
  }
  if (name === "bot.copy" && b.live) {
    const copy = newBot(botId(s.nextId++));
    makeDraft(
      copy,
      { ...b.live, name: b.live.name.slice(0, 19) + " 副本", to: "" },
      "选择接收人后，请单独试跑这个副本。",
    );
    s.list.unshift(copy);
    s.active = copy.id;
    s.scope = "all";
    uniqueName(s, copy);
    return;
  }
  if (name === "bot.pair" && b.live) {
    b.pair = !b.pair;
    return;
  }
  if (name === "bot.pairTry" && b.live) return pairTrial(s, b, ctx.peer, reqs, member);
  if (name === "bot.trace" && r) {
    r.showTrace = !r.showTrace;
    return;
  }
  if (name === "bot.as" && r && r.card && r.status === "waiting") {
    r.replyAs = r.replyAs && r.previewBy === member ? "" : r.snapshot.to;
    r.previewBy = member;
    return;
  }
  if (name === "bot.reply") return reply(s, b, ctx, member, reqs);
  if (name === "bot.run" && b.live) return run(s, b, reqs, member, ctx.kind === "live" ? "live" : "test");
  if (name === "bot.ask" || (name === "bot.send" && b.tab === "chat")) {
    if (!b.live) return;
    if (s.offline && b.live.where === "local") return "本机离线，恢复后才能回复";
    const input = normalize(ctx.text || b.chat);
    if (changeRequest(input)) {
      if (!b.draft) makeDraft(b, b.live);
      b.tab = "build";
      b.chat = "";
      if (stageFor(b.draft) !== "ready") {
        b.draft.input = input;
        return "请先完成上次修订";
      }
      const result = answer(b, input, reqs, member);
      if (!result) {
        uniqueName(s, b);
        b.draft.note = "变更已记入草稿，试跑后才能替换现用版本。";
      }
      return result;
    }
    return chat(b, input, reqs);
  }
  if (name === "bot.send" && b.tab === "runs")
    return reply(
      s,
      b,
      { run: b.selectedRun, actor: b.runs.find((row) => row.id === b.selectedRun)?.snapshot.to, answer: "text" },
      member,
      reqs,
    );
  if (!d || b.tab !== "build" || (ctx.rev !== undefined && ctx.rev !== d.rev)) return;
  if (name === "bot.more") {
    d.showAll = !d.showAll;
    return;
  }
  if (name === "bot.cancel") {
    const old = currentTrial(b);
    if (old && inFlight(old)) old.status = "expired";
    if (b.live) {
      b.draft = null;
      b.tab = "chat";
    } else {
      s.list = s.list.filter((row) => row.id !== b.id);
      s.active = filteredBots(s)[0]?.id || "";
    }
    return;
  }
  if (name === "bot.edit") {
    adjust(b, ctx.key);
    return;
  }
  if (name === "bot.unskill" && d.config.extra?.includes(ctx.key)) {
    d.config.extra = d.config.extra.filter((key) => key !== ctx.key);
    if (!usesReport(d.config)) delete d.config.retryLimit;
    revise(b);
    return;
  }
  if (name === "bot.back") {
    d.edit = "";
    d.note = "";
    d.input = "";
    return;
  }
  if (name === "bot.fail") {
    d.demoFailure = !d.demoFailure;
    return;
  }
  if (name === "bot.try") return run(s, b, reqs, member, "draft");
  if (name === "bot.publish" && (!ctx.run || ctx.run === d.trial)) {
    const msg = publish(b, reqs);
    if (!inScope(s, b)) s.scope = "all";
    return msg;
  }
  if (name === "bot.answer" || name === "bot.send") {
    if (name === "bot.send" && b.reply && currentTrial(b)?.status === "waiting")
      return reply(s, b, { run: d.trial, answer: "text", actor: d.config.to }, member, reqs);
    const text = normalize(ctx.text || d.input);
    const result = answer(b, text, reqs, member);
    if (!result) uniqueName(s, b);
    if (!inScope(s, b)) s.scope = "all";
    return result;
  }
}

/** The WeLink surface shares a published Bot and its revision pipeline, never its user's local tabs. */
export const serverBots = (s) => s.list.filter((b) => b.enabled && b.live?.where === "server");
export function serverBot(s, botId) {
  const items = serverBots(s);
  return items.find((b) => b.id === (s.weId || botId)) || items[0];
}
export function weDelivery(b) {
  return b.runs.find(
    (r) =>
      r.id === b.selectedRun && r.snapshot.where === "server" && r.kind === "live" && r.version === b.live.version,
  );
}
function weAction(s, name, ctx, reqs, member) {
  if (name === "bot.we.power") return flipPower(s, reqs);
  if (name === "bot.field" && ctx.field === "bot.we.choice") {
    const chosen = serverBots(s).find((b) => b.id === ctx.value);
    if (!chosen) return "请选择已启用的服务器 Bot";
    s.weId = chosen.id;
    s.weField = "";
    return;
  }
  if (!s.weId && ctx.id && serverBots(s).some((item) => item.id === ctx.id)) s.weId = ctx.id;
  const b = serverBot(s);
  if (!b || (ctx.id && ctx.id !== b.id)) return "请选择当前服务器 Bot";
  s.weId = b.id;
  const d = b.draft;
  if (!scopeValid(b.live, reqs)) return "工作区绑定已变更，请在 Bot 平台重新选择";
  const route = (action, context = {}) => {
    // Preserve the Bot platform selection when the inbox is used separately.
    const surface = { ...s, active: b.id, scope: "all" };
    const result = botsAction(surface, "bot." + action, { id: b.id, ...context }, reqs, member);
    s.serial = surface.serial;
    return result;
  };
  if (name === "bot.field") {
    const field = ctx.field.slice("bot.we.".length);
    if (!["search", "input", "reply", "chat"].includes(field)) return;
    s.weField = field;
    return inputValue(b, "bot." + field, ctx.value);
  }
  const id =
    name === "bot.weSend"
      ? s.weField === "reply"
        ? "reply"
        : s.weField === "input"
          ? "send"
          : "feedback"
      : name.slice("bot.we.".length);
  if (id === "run") {
    const result = route("run", { kind: "live" });
    if (!result) log(b.runs[0], "从 WeLink 触发 · " + member);
    return result;
  }
  if (id === "configure") return route("configure");
  if (id === "chat") return route("tab", { key: "chat" });
  if (id === "feedback" || id === "reply") {
    const run = weDelivery(b);
    const replyId = ctx.run || b.selectedRun;
    const text = normalize(id === "feedback" ? ctx.text || b.chat : b.reply);
    if (id === "feedback" && changeRequest(text)) {
      if (replyId && ctx.run && replyId !== b.selectedRun) return "请查看当前版本的卡片";
      if (d) {
        route("configure");
        return "请先完成已有修订，再添加其他要求";
      }
      makeDraft(b, b.live);
      b.chat = "";
      b.reply = "";
      const result = answer(b, text, reqs, member);
      if (!result) {
        b.draft.note =
          "WeLink · " + member + " 提交的修订。v" + b.live.version + " 继续运行，试跑通过后才能替换。";
        if (run) log(run, "WeLink 收到修订建议，当前版本继续运行");
      }
      return result;
    }
    if (id === "feedback") {
      if (!text) return "请输入改进建议或问题";
      return chat(b, text, reqs);
    }
    const r = b.runs.find((row) => row.id === replyId);
    if (!r || r.snapshot.where !== "server") return "请先打开服务器卡片";
    return route("reply", { run: r.id, answer: ctx.answer || "text", actor: ctx.actor || r.snapshot.to });
  }
  if (id === "as" || id === "trace") return route(id, ctx);
  if (!d || b.tab !== "build") return;
  if ((id === "try" || id === "publish") && d.config.where !== "server") return "本机草稿请在 Bot 平台继续";
  if (id === "edit" && ctx.key === "where") return "WeLink 只管理服务器 Bot";
  if (id === "send" && stageFor(d) === "ready" && locationRule(d.input) === "local" && !mapSkill(d.input))
    return "如要迁回本机，请从 Bot 平台配置";
  if (!["send", "answer", "back", "more", "try", "edit", "unskill", "fail", "cancel", "publish"].includes(id))
    return;
  const result = route(id, ctx);
  if (id === "try" && !result) log(b.runs[0], "WeLink 试运行 · " + member);
  if (id === "publish" && !b.draft) {
    b.wePublished = b.live.version;
    log(b.runs[0], "WeLink 上线确认 · " + member);
    b.chat = "";
  }
  return result;
}
