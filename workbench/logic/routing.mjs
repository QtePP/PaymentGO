import { topicByReq } from "./hiboard.mjs";
import { scopeCatalog } from "./knowledge.mjs";
import { caseBook, timeNow, record } from "./domain.mjs";

// Small rehearsal index. A score ranks candidates, never equals an execution result.
const intentIndex = [
  ["C42", "PG-242", ["同一编号", "同一领取", "两次调用", "第二次为重试", "权益记录", "两次请求"]],
  ["C86", "PG-242", ["成功事件", "采集窗口", "重复上报", "运营上报", "打点", "事件重复"]],
  ["C120", "PG-242", ["弱网", "领券", "重复发券", "重试", "两次请求", "发券流水", "重复领券"]],
  ["C67", "PG-242", ["跨端", "客户端", "涉及", "联动", "运营同事"]],
  ["C19", "PG-242", ["重复渲染", "两次渲染", "页面重连"]],
  ["C29", "PG-242", ["领取编号一致", "请求编号", "关联编号"]],
  ["C95", "PG-242", ["汇总表", "汇总窗口", "采集两条", "报表去重"]],
  ["C71", "PG-221", ["投递回执", "日报已生成", "送达", "未收到"]],
  ["C53", "PG-248", ["关机", "USB", "本机设备", "鸿蒙真机", "本机不在线"]],
  ["C56", "PG-241", ["代码合入", "部署版本", "合并记录", "代码已合入", "旧构建", "测试环境"]],
  ["C34", "PG-229", ["独立证据", "分项核验"]],
  ["C20", "PG-242", ["一次点击", "断网重试", "点了两次"]],
  ["C94", "PG-242", ["领取编号不同", "独立领取"]],
  ["C138", "PG-248", ["弱网缓存", "缓存过期", "通勤", "弱网下的通勤", "联网刷新", "二次回归"]],
  ["C146", "PG-239", ["退款", "入账", "退款重试", "退款号"]],
  ["C152", "PG-234", ["参考用例", "云龙", "APITest", "断言", "执行凭证"]],
  ["C163", "PG-221", ["质量日报", "回归结果", "夜间回归", "夜间质量", "失败重跑"]],
];
const normalize = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[\s·，。、？,.!?：:]/g, "");
export function findCases(text, catalog = caseBook) {
  const q = normalize(text);
  if (!q) return [];
  const exact = q.match(/c\d{2,6}(?!\d)/i)?.[0];
  const version = exact && q.match(/c\d{2,6}v\d+/i)?.[0];
  const chosen = new Map();
  for (const item of catalog) {
    if (version && normalize(item.id) !== version) continue;
    const [code, v] = item.id.split(" v");
    if (!chosen.has(code) || Number(v) > Number(chosen.get(code).id.split(" v")[1])) chosen.set(code, item);
  }
  return [...chosen.values()]
    .map((entry) => {
      const code = entry.id.split(" ")[0];
      const row = intentIndex.find((x) => x[0] === code);
      const matches = (row?.[2] || entry.keywords || []).filter((k) => k && q.includes(normalize(k)));
      const score = exact
        ? normalize(code) === exact
          ? 90
          : 0
        : q.includes(normalize(entry.title)) || (q.length >= 3 && normalize(entry.title).includes(q))
          ? 60
          : matches.reduce((n, k) => n + (k.length >= 4 ? 4 : k.length >= 3 || k === "游戏" ? 3 : 1), 0);
      return { entry, score, matches, reqId: entry.reqId || row?.[1] };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);
}
export function routeQuestion(db, text, scope = "", brain) {
  const query = String(text).trim();
  const names = [...new Set(Array.from(query.matchAll(/\bPG-\d+\b/gi), (v) => v[0].toUpperCase()))];
  const refs = names.map((id) => db.issues.find((i) => i.id === id)?.reqId || id);
  const external = [...query.toUpperCase().matchAll(/\b(?:SR|RR|AR)[0-9][A-Z0-9-]*\b/g)].map((m) => m[0]);
  const direct = [
    ...new Set([...refs, ...external.map((ticket) => db.reqs.find((r) => r.rr === ticket)?.id || ticket)]),
  ];
  const available = allCases(db).filter(
    (c) => !brain || brain.serverOnline || brain.cache.some((m) => m.id === c.id),
  );
  const explicit = db.issues.find((i) => names.includes(i.id));
  const expanded = query + " " + (explicit?.title || "");
  const hits = findCases(expanded, available);
  const bot =
    /(?:新建|创建|帮我建|做一个|我想要|配置).{0,16}(?:bot|机器人|助手)|每(?:天|周|晚|早).*(?:推送|日报|提醒|汇报|发给|报表)/i.test(
      query,
    );
  let selected,
    reason = "";
  if (direct.some((id) => !db.reqs.some((r) => r.id === id))) reason = "没找到这个编号，请确认范围。";
  else if (direct.length > 1 || (scope && direct.length && direct[0] !== scope))
    reason = "明确的编号与当前工作区不一致。请切换工作区或调整助手绑定。";
  else if (scope) selected = scope;
  else if (direct.length === 1) selected = direct[0];
  else if (
    hits.length &&
    hits[0].score >= 3 &&
    hits.every((h) => h.score < hits[0].score || h.reqId === hits[0].reqId)
  )
    selected = hits[0].reqId;
  else {
    const precise = db.reqs.filter(
      (r) =>
        normalize(query).includes(normalize(r.title)) ||
        (r.title.includes(" · ") && normalize(query).includes(normalize(r.title.split(" · ").at(-1)))),
    );
    if (precise.length === 1) selected = precise[0].id;
  }
  const blocked = Boolean(reason);
  const req = db.reqs.find((r) => r.id === selected);
  const scoped = req ? findCases(expanded, scopeCatalog(req, available)) : [];
  const match = scoped[0];
  return {
    query,
    blocked,
    reqId: req?.id || "",
    caseId: match && match.score >= 3 && scoped[1]?.score !== match.score ? match.entry.id : "",
    candidates: scoped.slice(0, 3).map((h) => h.entry.id),
    bot,
    reason: reason || (!req ? "请明确本次使用的工作区。" : ""),
    why: match?.matches.join("、") || (direct.length ? "需求或任务编号" : "需求主题"),
  };
}

export const allCases = (db) => [...(db.published || []), ...caseBook];
export const toolSet = {
  story: "需求与 Story 查询",
  logs: "日志检索",
  ledger: "流水核对",
  events: "打点序列比对",
  deploy: "构建版本对比",
  device: "真机回执查询",
  report: "报表回执查询",
  api: "APITest 结果回读",
};
export function recipe(entry) {
  const code = entry.id.split(" ")[0];
  const linked = entry.tools?.map(
    (label) => Object.keys(toolSet).find((k) => toolSet[k] === label) || "unavailable",
  );
  const tools = linked?.length
    ? linked
    : {
        C42: ["logs", "ledger"],
        C120: ["device", "ledger", "events"],
        C86: ["events", "report"],
        C95: ["events", "report"],
        C71: ["report"],
        C53: ["device"],
        C56: ["story", "deploy"],
        C138: ["device", "events"],
        C146: ["logs", "ledger"],
        C152: ["api"],
        C163: ["api", "report"],
      }[code] || ["story", "logs"];
  return {
    id: entry.id,
    history: entry.history,
    title: entry.title,
    steps: [...entry.steps],
    tools,
    condition:
      entry.condition ||
      {
        C42: "同一领取编号且后一次调用属于重试",
        C120: "弱网状态下单次领取发生重试",
        C138: "端侧保留弱网通勤缓存",
        C146: "同一退款号存在重试",
        C152: "目标用例由参考用例生成",
      }[code] ||
      entry.title,
  };
}
export function newBrain() {
  return {
    enabled: true,
    serverOnline: true,
    cache: ["C56 v2", "C138 v1", "C71 v2"].map((id) => recipe(caseBook.find((c) => c.id === id))),
    enabledTools: Object.keys(toolSet),
  };
}
export function startBrain(db, issue, req, memberId, forceCase = "") {
  if (issue.reqId !== req.id || issue.status === "done" || issue.parent)
    throw Error("请回到当前需求发起核验");
  if (issue.run?.running) throw Error("正在推进这条任务");
  const runNo = (issue.run?.no || 0) + 1;
  if (runNo > 1) issue.checked = [];
  if (forceCase && issue.kind === "custom") {
    const match = allCases(db).find((c) => c.id === forceCase);
    if (!match) throw Error("请从已复核的案例中选择");
    issue.steps = [...match.steps];
    issue.caseId = match.id;
    issue.history = match.history;
  }
  issue.run = {
    no: runNo,
    id: issue.id + "-R" + runNo,
    actor: memberId,
    workspaceId: req.workspaceId,
    version: req.version,
    bindingRev: req.assets?.rev ?? 1,
    revision: req.revision ?? 1,
    started: Date.now(),
    lastProgress: Date.now(),
    stage: "match",
    requested: forceCase || issue.caseId || "",
    running: true,
    log: [],
    outputs: [],
  };
  issue.status = "doing";
  issue.hint = "匹配成功案例";
  record(issue, "本机启动第 " + runNo + " 轮检查");
}
function trace(run, text) {
  run.lastProgress = Date.now();
  run.log.push({ at: timeNow(), text, code: run.stage });
}
function park(issue, hint, text) {
  issue.run.running = false;
  issue.status = "todo";
  issue.hint = hint;
  trace(issue.run, text);
}
export function pauseBrain(issue, reason = "已暂停") {
  const run = issue?.run;
  if (run?.running) park(issue, "已暂停", reason);
}
export function resumeBrain(issue, req, memberId) {
  const run = issue.run;
  if (
    !run ||
    run.actor !== memberId ||
    run.workspaceId !== req.workspaceId ||
    run.version !== req.version ||
    run.running ||
    ["review", "manual"].includes(run.stage)
  )
    throw Error("请重新发起本次核验");
  run.running = true;
  issue.status = "doing";
  issue.hint = "继续核验";
  trace(run, "恢复检查");
}
// Only in-memory fixture readers are allowed. A team case cannot provide executables.
function readFixture(tool, req) {
  const topic = topicByReq(req.id);
  if (topic) {
    const results = {
      游戏: {
        events: "演练卡片、点击指向 game-A，需另查落地回执。",
        device: "缺少目标游戏到达回执，当前不能确认进入游戏。",
      },
      元服务: {
        api: "本次目标为 service-A，失败后允许重试。",
        device: "本次打开失败，兜底入口已显示，不能计为服务打开成功。",
      },
      内容分发: {
        events: "演练位置 1 重报、位置 2 漏报，与计划不一致。",
        report: "总数仍为 3 条、2 种内容，请按位置和实例键核对。",
      },
    };
    if (Object.hasOwn(results[topic.topic], tool)) return results[topic.topic][tool];
  }
  const key = req.id.slice(3);
  return {
    story: "已定位 " + req.id + " · " + req.version + " 的 Story",
    logs: "业务请求 " + key + "A 有两次调用，第二次标记为重试",
    ledger: "本次样例按业务号 " + key + "A 汇总为 1 笔流水",
    events:
      req.id === "PG-242"
        ? "采集到 2 条成功事件，和预期 1 条不一致"
        : "已取得 " + req.id + " 的事件样例，仍需核对顺序与缺失项",
    deploy: "当前测试构建为 " + req.version + "，待核对具体提交",
    device: "本次已取得 " + req.id + " 的端侧记录，等待测试手工复核",
    report: "已生成汇总，缺少送达凭证",
    api: "已取得 " + req.id + " 的用例摘要，请核对推送与执行两个报告",
  }[tool];
}
export function stepBrain(db, profile, issue, req, memberId) {
  const run = issue.run;
  if (!run?.running || run.actor !== memberId || run.awaiting) return false;
  const brain = profile.brain;
  if (
    !brain.enabled ||
    (req?.revision ?? 1) !== run.revision ||
    req?.id !== issue.reqId ||
    run.workspaceId !== req?.workspaceId ||
    req.version !== run.version
  ) {
    pauseBrain(issue, "自动推进关闭，或工作区与版本已变化");
    return true;
  }
  if ((run.bindingRev ?? 1) !== (req.assets?.rev ?? 1)) {
    run.stage = "manual";
    park(issue, "知识源有变更", "原引用已冻结，请按最新绑定重新匹配。");
    return true;
  }
  if (run.stage === "match") {
    const catalog = scopeCatalog(req, allCases(db));
    let entry = catalog.find((c) => c.id === run.requested);
    const matches = findCases(issue.title, catalog);
    if (!run.requested && matches[0]?.score >= 3 && matches[0].score !== matches[1]?.score)
      entry = matches[0].entry;
    if (!entry) {
      run.stage = "manual";
      park(issue, "请选案例", "当前需求已绑定的案例库里无唯一适用方法。请核对绑定，或从专家树起草新方法。");
      return true;
    }
    run.caseId = entry.id;
    run.stage = "fetch";
    run.source = brain.cache.some((c) => c.id === entry.id) ? "本机" : "团队服务器";
    trace(run, "命中 " + entry.id + " · 成功记录 " + entry.history + " · 来源 " + run.source);
    issue.hint = "读取检查方法";
  } else if (run.stage === "fetch") {
    let method = brain.cache.find((c) => c.id === run.caseId);
    const entry = scopeCatalog(req, allCases(db)).find((c) => c.id === run.caseId);
    if (!entry) {
      run.stage = "manual";
      park(issue, "案例已撤回", "请重新选择已发布版本。");
      return true;
    }
    if (!method) {
      if (!brain.serverOnline) {
        park(issue, "团队库离线", "本机没有此版本，联网后可继续。");
        return true;
      }
      method = recipe(entry);
      brain.cache.push(method);
    }
    run.method = structuredClone(method);
    for (const hint of run.hints ?? []) supplement(run, hint);
    trace(
      run,
      (run.source === "本机" ? "从缓存读取" : "从团队库拉取") +
        " " +
        run.caseId +
        " 的适用条件、核验步骤与工具清单",
    );
    run.stage = "tools";
    issue.hint = "核对工具";
  } else if (run.stage === "tools") {
    const missing = run.method.tools.find(
      (t) => !Object.hasOwn(toolSet, t) || !brain.enabledTools.includes(t),
    );
    if (missing) {
      park(issue, "缺少工具", "需要 " + (toolSet[missing] || "未知工具") + "，本机未启用。");
      return true;
    }
    trace(run, "可用的只读工具 · " + run.method.tools.map((t) => toolSet[t]).join("、"));
    run.stage = "read";
    issue.hint = "核对本次证据";
  } else if (run.stage === "read") {
    const tool = run.method.tools[run.outputs.length];
    if (!brain.enabledTools.includes(tool) || !Object.hasOwn(toolSet, tool)) {
      run.stage = "tools";
      park(issue, "缺少工具", "工具状态变化，请重新检查。");
      return true;
    }
    const result = readFixture(tool, req);
    run.outputs.push({ tool, result, reqId: req.id, version: req.version, revision: req.revision ?? 1 });
    trace(run, toolSet[tool] + " · " + result);
    issue.hint = "已读取 " + run.outputs.length + " / " + run.method.tools.length;
    if (run.outputs.length === run.method.tools.length) {
      run.stage = "review";
      park(
        issue,
        run.outputs.some((o) => o.result.includes("不一致")) ? "存在差异" : "待复核",
        "只读检查结束，等待本次人工复核。",
      );
      record(issue, run.id + " 已提交本轮检查记录");
    }
  } else return false;
  return true;
}

function supplement(run, hint) {
  run.method.steps.push("本次补充 · " + hint.text);
  if (!run.method.tools.includes(hint.tool)) run.method.tools.push(hint.tool);
}
export function guideRun(issue, req, actor, runId, note, tool) {
  const run = issue.run;
  if (
    run?.id !== runId ||
    run.actor !== actor ||
    run.workspaceId !== req.workspaceId ||
    run.revision !== (req.revision ?? 1) ||
    run.running ||
    ["review", "manual"].includes(run.stage)
  )
    throw Error("请刷新当前任务后再补充");
  if (!note.trim() || !Object.hasOwn(toolSet, tool)) throw Error("请说明补充项，并选择一个登记工具");
  const hint = { text: note.trim().slice(0, 320), tool };
  (run.hints ??= []).push(hint);
  if (run.method) supplement(run, hint);
  if (!issue.steps.includes(hint.text)) issue.steps.push(hint.text);
  trace(run, "成员补充 · " + hint.text + " · " + toolSet[tool]);
  if (run.stage === "read") run.stage = "tools";
  resumeBrain(issue, req, actor);
  return hint;
}
export function checkSilence(issue, now) {
  const run = issue.run;
  if (!run?.running || now - run.lastProgress <= (run.awaiting ? 50000 : 30000)) return false;
  park(issue, "缺少回执", "等待过久，已暂停。请核对现场后再继续。");
  return true;
}
