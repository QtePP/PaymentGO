/** PaymentGo 鸿蒙负一屏协作演练。模型只处理样例数据和显式命令。 */
import { trackingSnapshot, trackLabels } from "./tracking.mjs";
import { archivePreview, localPlan } from "./sources.mjs";
import { inspectCloud, emptySlots, slotNames, demoReadback, demoRun } from "./evidence.mjs";
export const roles = {
  pm: ["产品", "林芮", "需求与体验"],
  se: ["SE", "高远", "端云方案"],
  ark: ["ArkTS", "李沐", "端侧开发"],
  java: ["Java", "顾川", "云侧开发"],
  qa: ["测试", "沈越", "用例与验收"],
};
export const items = [
  {
    id: "AC-01",
    file: "display",
    title: "在线展示路况",
    want: "打开负一屏时，能看到去公司的预计用时。",
    rule: "有效行程展示预计用时。无可用行程时收起卡片。",
    design: "服务返回可用行程与预计分钟数。端侧先判断行程是否可用，再渲染通勤卡片。",
    ark: "展示预计用时与空态",
    java: "返回可用行程与 ETA",
    qa: "核对正常行程与空行程",
    proof: "有行程显示 32 分钟，空行程不占位。",
  },
  {
    id: "AC-02",
    file: "cache",
    title: "弱网缓存降级",
    want: "网络中断后，我能分清近期路况与已过期的估时。",
    rule: "",
    design: "云侧为每条估时附生成时间和有效期。端侧离线时按生成时间计龄，到期隐藏 ETA，保留刷新入口。",
    ark: "处理弱网缓存和过期态",
    java: "下发路况有效期",
    qa: "校验临界秒与弱网恢复",
    proof: "断网后在临界秒隐藏估时，恢复网络后刷新为新估时。",
  },
  {
    id: "AC-03",
    file: "exposure",
    title: "曝光上报去重",
    want: "同次进入负一屏时，卡片刷新不增加曝光次数。",
    rule: "同一卡片在一次访问中仅计一次曝光。退出后再次进入可重新计数。",
    design: "端侧按访问与卡片组合生成事件编号，云侧按事件编号去重。仅记录聚合计数，不附带位置。",
    ark: "复用单次访问的事件编号",
    java: "按事件编号去重入账",
    qa: "比对刷新与重入曝光数",
    proof: "刷新后仍为 1 次，重新进入后累计 2 次。",
  },
];
export const sides = ["ark", "java"];
export const focus = items[1];
export const needs = {
  resolve: "pm",
  raise: "pm",
  sync: "se",
  design: "se",
  ark: "ark",
  java: "java",
  appTest: "qa",
  apiTest: "qa",
  apiPush: "qa",
  materials: "qa",
  sdd: "se",
  tracking: "qa",
};
export const roleName = (r) => roles[r][0];
export const rule = (a, m) =>
  a === focus
    ? `弱网时，缓存不足 ${m} 分钟可展示估时并标明更新时间。达到 ${m} 分钟立即隐藏估时，提示刷新。`
    : a.rule;
export const recent = (age, ttl) => Number.isSafeInteger(age) && age >= 0 && age < ttl;
export const revision = (s, a) => (a === focus ? s.version : 1);
export const topic = (a, side) =>
  side === "qa" ? "测试用例.xlsx" : `story-${side === "ark" ? "arkts" : "java"}-${a.file}.md`;
export const suiteFor = { ark: "appTest", java: "apiTest" };
export const testSide = { appTest: "ark", apiPush: "java", apiTest: "java" };
export const lanes = { appTest: "端侧自动化", apiTest: "云龙 APITest", mgmt: "运营台复核" };
export const ticket = "SR-DEMO-217";
export function storyRef(s, a, k) {
  const salt = (a === focus ? s[k]?.ref || "none" : "base") + a.file + k;
  const hash = [...salt]
    .reduce((v, c) => Math.imul(v ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
    .toString(16)
    .padStart(8, "0");
  return {
    repo: k === "ark" ? "demo-arkts" : "demo-java",
    path: localPlan,
    feature: "COMMUTE",
    anchor: a.id,
    detailPath: "features/commute/" + topic(a, k),
    commit: a === focus && !s[k] ? null : hash,
    revision: revision(s, a),
  };
}
export const caseLane = (c) =>
  c.lane ||
  (c.id === "TC-13" || c.id === "TC-33" || ["TC-20", "TC-27", "TC-28"].includes(c.id) ? "apiTest" : "appTest");
export const contract = (s) => `C${s.version}`;
export const number = (s) => `v${s.version}`;
export const timeOf = (s) => s.events.length + 1;
export const current = (s) => s.se === s.version;
export const ready = (s) => current(s) && s.ark?.v === s.version && s.java?.v === s.version;
export const pair = (s) => sides.map((k) => s[k]?.ref || "—").join(" / ");
export function scopeOK(s, k) {
  return k === "java" && inspectCloud(s).outcomeOK;
}
export const seText = (m) =>
  `generatedAtMs 为 UTC 毫秒时间戳，ttlSec = ${m * 60}。缓存年龄等于或大于有效期时隐藏估时。字段缺失、设备时钟倒退时也隐藏。重新联网获取新数据，首个有效响应恢复估时。`;
export const sample = (m) => ({
  cardId: "commute-demo",
  etaMin: 32,
  generatedAtMs: 1807574400000,
  ttlSec: m * 60,
});
export const build = (side, v, seq, mode = "normal") => ({
  v,
  mode,
  ref: (side === "ark" ? "ARK" : "SVC") + "-" + v + "." + seq,
});
export function scenarios(a, m) {
  if (a === items[0])
    return [
      ["存在有效行程", "展示 32 分钟"],
      ["无可用行程", "收起卡片"],
      ["查询有效行程接口", "返回 ETA"],
    ];
  if (a === items[2])
    return [
      ["同次进入刷新三次", "1 次"],
      ["退出再进入", "2 次"],
      ["重复投递同一事件", "1 次"],
    ];
  return [
    [`缓存 ${m * 60 - 1} 秒`, "显示估时"],
    [`缓存 ${m * 60} 秒`, "隐藏估时"],
    [`缓存 ${m * 60 + 1} 秒`, "隐藏估时"],
    ["缺少生成时间", "隐藏估时"],
    ["设备时钟倒退", "隐藏估时"],
    ["联网收到新估时", "显示估时"],
  ];
}
/** Runs the Java response and ArkTS display doubles against the current PRD. */
export function runCases(s, lane) {
  if (!current(s) || s[testSide[lane]]?.v !== s.version) throw Error("当前分支构建还没有对齐方案。");
  const m = s.minutes,
    ttl = m * 60;
  const actualTtl = s.java?.mode === "old" ? s.previous * 60 : ttl;
  const tests = scenarios(focus, m);
  const record = (id, t, e, got, owner) => ({ id, t, e, got, pass: e === got, owner, lane });
  if (lane === "apiTest") {
    const data = sample(actualTtl / 60);
    return [
      record("TC-20", "服务响应 ttlSec", ttl + " 秒", data.ttlSec + " 秒", "java"),
      record(
        "TC-27",
        "生成时间单位",
        "毫秒",
        Number.isSafeInteger(data.generatedAtMs) && String(data.generatedAtMs).length === 13 ? "毫秒" : "异常",
        "java",
      ),
      record(
        "TC-28",
        "重读缓存的截止时间",
        ttl + " 秒",
        (data.generatedAtMs + 1000 * data.ttlSec - data.generatedAtMs) / 1000 + " 秒",
        "java",
      ),
    ];
  }
  const ages = [ttl - 1, ttl, ttl + 1, null, -30, 0];
  return tests.map(([t, e], i) => {
    const age = ages[i],
      valid = Number.isSafeInteger(age) && age >= 0;
    const shown = valid && (s.ark.mode === "edge" ? age <= ttl : age < ttl);
    const actual = shown ? "显示估时" : "隐藏估时";
    return record("TC-2" + (i + 1), t, e, actual, "ark");
  });
}
/** Current design cases stay independent of passing execution data. */
export function designCases(s, a) {
  if (a !== focus) return fixedChecks(a);
  const cases = [
    ["服务响应 ttlSec", s.minutes * 60 + " 秒"],
    ...scenarios(a, s.minutes),
    ["生成时间单位", "毫秒"],
    ["重读缓存的截止时间", s.minutes * 60 + " 秒"],
  ].map(([t, e], i) => {
    const id = "TC-2" + i;
    return s.report?.cases.find((c) => c.id === id) || { id, t, e };
  });
  return [
    ...cases,
    { id: "TC-29", lane: "mgmt", t: "演练组时限调整", e: `仅目标组更新为 ${s.minutes} 分钟` },
    { id: "TC-30", lane: "mgmt", t: "有效期为空", e: "拒绝保存并提示必填" },
  ];
}
export function failures(s) {
  const bad = [];
  if (s.appTest?.cases.some((c) => c.deviation)) bad.push("ark");
  if (inspectCloud(s).failed && runCases(s, "apiTest").some((c) => !c.pass)) bad.push("java");
  return bad;
}
export function fixedChecks(a) {
  const base = scenarios(a, 5).map(([t, e], i) => ({
    id: "TC-" + a.id.slice(-1) + (i + 1),
    t,
    e,
    archived: true,
  }));
  if (a === items[2])
    base.push(
      {
        id: "TC-41",
        t: "八宫格 6 个填充、5 个达标，点击第 3 项",
        e: "8 个应报实例，按资源位匹配",
        extension: true,
      },
      { id: "TC-42", t: "请求结束后进入 H5", e: "运维字段与链路关联正确", extension: true },
    );
  return base;
}
function simulateApp(s, id) {
  const cases = runCases(s, "appTest").map(({ pass, ...c }) => ({ ...c, deviation: !pass }));
  return { id, key: s.ark.ref, cases, mode: "local-preview" };
}
function aggregate(s) {
  const observed = s.appTest?.cases || [];
  const cloud = s.apiTest
    ? inspectCloud(s).rows.map((x) => {
        const c = runCases(s, "apiTest").find((t) => t.id === x.target.traceId);
        const { pass, got, ...base } = c;
        return {
          ...base,
          got: x.result?.actual || "—",
          ...(x.pass || x.failed ? { pass: x.pass } : { uncertain: true }),
        };
      })
    : [];
  const ids = [s.appTest?.id, s.apiPush?.id, s.apiTest?.taskId].filter(Boolean);
  s.report = ids.length ? { key: pair(s), id: ids.join(" / "), cases: [...observed, ...cloud] } : null;
}
export function initial() {
  const s = {
    version: 1,
    previous: 5,
    minutes: 5,
    se: 1,
    ark: build("ark", 1, 0),
    java: build("java", 1, 0),
    materials: emptySlots(),
    sdd: archivePreview(1),
    ask: { id: 1, minutes: 3, why: "测试发现，断网 4 分钟后仍显示旧估时，可能误导通勤用户。" },
    events: [],
    history: [],
    tracking: [],
  };
  s.appTest = simulateApp(s, "DEMO-01");
  s.apiPush = demoReadback(s, "READ-01", "normal");
  s.apiTest = demoRun(s, "TASK-01", "normal", runCases(s, "apiTest"));
  aggregate(s);
  return s;
}
export function next(s) {
  if (s.ask) return ["resolve"];
  if (s.plan) return ["sync"];
  if (!current(s)) return ["design"];
  const bad = failures(s),
    actions = [];
  if (!s.ark || bad.includes("ark")) actions.push("ark");
  else if (!s.appTest) actions.push("appTest");
  if (!s.java || bad.includes("java")) actions.push("java");
  else if (!inspectCloud(s).contentOK) actions.push("apiPush");
  else if (!scopeOK(s, "java")) actions.push("apiTest");
  return actions;
}
export const titleOf = {
  resolve: "确认缓存时限",
  raise: "提出新变更",
  sync: "核对 PRD 快照",
  design: "确认端云方案",
  ark: "提交端侧构建",
  java: "提交云侧构建",
  appTest: "预演端侧行为",
  apiPush: "校验推送与内容",
  apiTest: "核对执行结果",
  materials: "登记端侧材料",
  sdd: "模拟 DBOX 归档",
  tracking: "记录打点核验",
};
export function pending(s, r) {
  return next(s).filter((a) => needs[a] === r);
}
export function token(s, kind) {
  const v = s.version;
  if (kind === "resolve") return "proposal-" + s.ask?.id;
  if (kind === "raise") return "new-" + v + "-" + s.events.length;
  if (kind === "sync") return "sync-" + s.plan?.id;
  if (kind === "design") return "design-" + v;
  if (kind === "tracking") return [kind, v, s.ark?.ref, s.tracking.length].join("|");
  if (kind === "sdd") return [kind, v, s.sdd.variant, s.sdd.attempt || 0].join("|");
  if (kind === "materials") return [kind, v, s.ark?.ref, ...Object.values(s.materials)].join("|");
  if (kind === "apiPush" || kind === "apiTest")
    return [kind, v, s.java?.ref, s.apiPush?.id, s.apiTest?.taskId].join("|");
  if (kind === "appTest") return [kind, v, s.ark?.ref, s.appTest?.id].join("|");
  if (sides.includes(kind))
    return (
      kind +
      "-" +
      v +
      "-" +
      (s[kind]?.ref || "open") +
      "-" +
      (s[kind] ? s[suiteFor[kind]]?.taskId || s[suiteFor[kind]]?.id : "")
    );
  throw Error("未知演练操作。");
}
function archive(s) {
  const { version, minutes, se, ark, java, report, sdd, tracking, materials, appTest, apiPush, apiTest } = s;
  return { version, minutes, se, ark, java, report, sdd, tracking, materials, appTest, apiPush, apiTest };
}
const trimNote = (t) =>
  typeof t === "string" && t.trim().length >= 2 && t.trim().length <= 100 && !/[\x00-\x1f\x7f]/.test(t)
    ? t.trim()
    : null;
/** Plain commands are shared by the standalone file and the optional local review server. */
export function apply(before, cmd, at) {
  const { role, kind, expected, value, note } = cmd;
  if (!Object.hasOwn(needs, kind) || role !== needs[kind]) throw Error("该操作需要指定角色处理。");
  if (expected !== token(before, kind)) throw Error("内容已更新。请重新打开当前任务。");
  if (
    kind === "materials" || kind === "tracking"
      ? !before.ark || before.ask || before.plan
      : kind !== "raise" && kind !== "sdd" && !next(before).includes(kind)
  )
    throw Error("步骤已处理或前置证据不足。");
  if (!Number.isSafeInteger(at) || at < 1) throw Error("记录时间无效。");
  const s = structuredClone(before),
    serial = timeOf(s),
    ref = String(100 + serial);
  let title, detail;
  const comment = trimNote(note);
  switch (kind) {
    case "raise": {
      if (
        s.ask ||
        s.plan ||
        !comment ||
        !Number.isInteger(value) ||
        value === s.minutes ||
        value < 1 ||
        value > 10
      )
        throw Error("请给出 1 至 10 分钟的新时限和 2 至 100 字的原因。");
      s.ask = { id: serial + 1, minutes: value, why: comment };
      title = "提出变更 · AC-02";
      detail = `${s.minutes} → ${value} 分钟。${comment}`;
      break;
    }
    case "resolve": {
      if (!["accept", "keep"].includes(value) || !comment) throw Error("请填写 2 至 100 字的决策说明。");
      const ask = s.ask;
      if (value === "accept") {
        s.plan = ask;
        title = "采纳体验变更，等待 PRD 对齐";
        detail = `AC-02 拟由 ${before.minutes} 改为 ${ask.minutes} 分钟。${comment}`;
      } else {
        title = "保留当前验收条件";
        detail = `AC-02 仍为 ${s.minutes} 分钟。${comment}`;
      }
      s.ask = null;
      break;
    }
    case "sync": {
      if (value === "unchanged") {
        title = "PRD 快照尚未对齐";
        detail = "原条件继续生效，方案和开发等待新快照。";
        break;
      }
      if (value !== "updated") throw Error("需要可核对的需求单快照。");
      s.history.push(archive(s));
      s.previous = s.minutes;
      s.minutes = s.plan.minutes;
      s.version++;
      s.plan = null;
      s.ark = null;
      s.java = null;
      s.appTest = null;
      s.apiPush = null;
      s.materials = emptySlots();
      s.tracking = [];
      s.sdd = archivePreview(s.version);
      s.apiTest = null;
      s.report = null;

      title = `核对 PRD 本地快照 ${number(s)}`;
      detail = `模拟读取 ${ticket}。AC-02 改为 ${s.minutes} 分钟，未回写平台。`;
      break;
    }
    case "sdd": {
      if (value === "idle") throw Error("请选择归档演练结果。");
      s.sdd = { ...archivePreview(s.version, value), attempt: serial };
      title = "DBOX 归档演练 · " + s.sdd.label;
      detail = "本地 SDD v" + s.version + "，不改变 WiseDevOps 基线或验收结论。";
      break;
    }
    case "design":
      s.se = s.version;
      title = "确认 SE 方案 " + contract(s);
      detail = `有效期 ${s.minutes * 60} 秒，端云可并行开发。`;
      break;
    case "ark":
    case "java": {
      if (value !== "normal" && !(s.version > 1 && value === (kind === "ark" ? "edge" : "old")))
        throw Error("请选择可用的构建样例。");
      if (s.report) s.history.push(archive(s));
      s[kind] = build(kind, s.version, serial, value);
      s[suiteFor[kind]] = null;
      if (kind === "java") s.apiPush = null;
      else {
        s.materials = emptySlots();
        s.tracking = [];
      }
      aggregate(s);

      title = "提交 " + s[kind].ref;
      detail =
        topic(focus, kind) +
        " · " +
        (value === "edge" ? "到期后下一秒隐藏" : value === "old" ? "仍返回旧时限" : "匹配 " + contract(s));
      break;
    }
    case "appTest": {
      s.appTest = simulateApp(s, "DEMO-" + ref);
      aggregate(s);
      const bad = failures(s).includes("ark");
      title = bad ? "端侧预演发现差异" : "端侧预演结束";
      detail = s.appTest.id + " · " + s.ark.ref + "。" + (bad ? "请核对临界秒。" : "自动化通过判据尚未确认。");
      break;
    }
    case "tracking": {
      if (typeof value !== "string" || s.tracking.some((rec) => rec.variant === value))
        throw Error("该样例已经登记或不存在。");
      const entry = trackingSnapshot(s, value);
      s.tracking.push(entry);
      title = "端侧打点 · " + trackLabels[entry.data.verdict];
      detail = `${entry.caseNo} · ${entry.label} · ${entry.arkBuild}。仅为离线样例。`;
      break;
    }
    case "materials": {
      if (!Number.isInteger(value) || value < 0 || value > 7) throw Error("请选择演练材料。");
      s.materials = Object.fromEntries(
        slotNames.map((k, i) => [k, value & (1 << i) ? s.materials[k] || `${s.ark.ref}/${k}/${ref}` : null]),
      );
      title = "更新端侧证据槽位";
      detail =
        s.ark.ref + " · 已登记 " + Object.values(s.materials).filter(Boolean).length + " 项，判据待确认。";
      break;
    }
    case "apiPush": {
      if (s.apiPush || s.apiTest) s.history.push(archive(s));
      s.apiPush = null;
      s.apiTest = null;
      if (value === "unbound") s.apiTest = demoRun(s, "TASK-" + ref, "normal", runCases(s, "apiTest"));
      else s.apiPush = demoReadback(s, "READ-" + ref, value);
      aggregate(s);
      const cloud = inspectCloud(s);
      title = "云龙推送与内容 · " + cloud.pushLabel;
      detail =
        (s.apiPush?.id || "仅收到执行结果") +
        " · " +
        s.java.ref +
        "。" +
        (cloud.contentOK ? "等待核对执行结果。" : cloud.issue);
      break;
    }
    case "apiTest": {
      if (s.apiTest) s.history.push(archive(s));
      s.apiTest = demoRun(s, "TASK-" + ref, value, runCases(s, "apiTest"));
      aggregate(s);
      const cloud = inspectCloud(s);
      title = "云龙执行 · " + cloud.runLabel;
      detail =
        s.apiTest.taskId + " · " + s.java.ref + "。" + (cloud.outcomeOK ? "仅确认本次云侧验证。" : cloud.issue);
      break;
    }
  }
  s.events.push({ serial, role, kind, title, detail, at, version: s.version });
  return s;
}
export function make(s, kind, role, value, note) {
  const c = { role, kind, expected: token(s, kind) };
  if (value !== undefined) c.value = value;
  if (note !== undefined) c.note = note;
  return c;
}
export function replay(rows) {
  return rows.reduce((s, e) => apply(s, e.cmd, e.at), initial());
}
export function status(s) {
  if (s.ask) return "待产品决策";
  if (s.plan) return "待核对 PRD";
  if (!current(s)) return "待 SE 评审";
  if (failures(s).length) return "待修复";
  if (!ready(s)) return "端云开发中";
  const cloud = inspectCloud(s);
  if (!cloud.contentOK) return s.apiPush || s.apiTest ? "待补回读" : "待校验推送";
  if (!cloud.outcomeOK) return cloud.failed ? "执行有异常" : s.apiTest ? "执行待核对" : "待核对执行";
  return "端侧判据待确认";
}
