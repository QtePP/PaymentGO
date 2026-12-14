import { uid } from "./domain.mjs";
import { deviceFixture, feedPlan, isFeedCase } from "./evidence.mjs";
import { cacheLimit, durationLabel } from "./limits.mjs";

// Only synthetic devices and named scenario steps. No CLI, capture or device access.
export const handsets = [
  { id: "LAB-01", title: "直板机", os: "HarmonyOS 6", via: "实验室", usb: false },
  { id: "LAB-02", title: "折叠屏", os: "HarmonyOS 5", via: "实验室", usb: false },
  { id: "USB-01", title: "开发机", os: "HarmonyOS 6", via: "本机 USB", usb: true },
  { id: "LAB-03", title: "横屏平板", os: "HarmonyOS 6", via: "实验室", usb: false, landscape: true },
];
export const plans = { core: "当前需求 · 主流程", grid: "TC-41 · 负一屏宫格", web: "TC-42 · H5 跳转" };
export const scenarios = {
  matched: "正常顺序",
  swapped: "仅交换顺序",
  duplicate: "漏报与重报相抵",
  missing: "漏报一次",
  batch: "合并上报",
  partial: "仅有部分日志",
  wrongGame: "落地游戏不符",
  noLanding: "缺少落地回执",
};
const reviewable = ["matched", "swapped", "duplicate", "missing"];
export function validSamples(mode, reqId) {
  if (mode === "web") return ["matched"];
  const samples = [...reviewable, "partial"];
  if (mode === "grid" || isFeedCase(reqId)) samples.push("batch");
  if (mode === "core" && reqId === "PG-233") samples.push("wrongGame", "noLanding");
  return samples;
}
export const phoneById = (id) => handsets.find((h) => h.id === id);
export const reachable = (id, offline) => !!phoneById(id) && !(phoneById(id).usb && offline);
export function initDevice(req) {
  return {
    reqId: req.id,
    workspaceId: req.workspaceId,
    version: req.version,
    revision: req.revision ?? 1,
    selected: ["LAB-01", "LAB-02"],
    focus: "LAB-01",
    mode: "core",
    scenario: "matched",
    generation: 0,
    count: 0,
    run: null,
  };
}
export function owns(req, state) {
  return !!(
    req?.id &&
    req.workspaceId &&
    state?.reqId === req.id &&
    state.workspaceId === req.workspaceId &&
    state.version === req.version &&
    state.revision === (req.revision ?? 1)
  );
}
export const deviceContext = (s) => ({
  reqId: s.reqId,
  workspaceId: s.workspaceId,
  version: s.version,
  revision: s.revision,
  generation: s.generation,
});
export const requiresExpiry = (req, mode) => mode === "core" && req.id === "PG-248" && !cacheLimit(req);
export function prediction(req, mode) {
  if (mode === "grid") {
    const service = (n) => ["观察服务 " + n, "S003 · 服务 " + n];
    return [
      ["进入负一屏", "S002 · 橱窗"],
      ["定位宫格", "S002 · 宫格"],
      ...[1, 2, 3, 4, 5].map(service),
      ["点击服务 3", "C001 · 服务 3"],
    ];
  }
  if (mode === "web")
    return [
      ["打开落地页", "请求结束"],
      ["进入 H5", "H5 页面曝光"],
    ];
  if (isFeedCase(req.id)) return feedPlan(req.id);
  if (req.id === "PG-248")
    return [
      ["进入负一屏", "通勤卡片曝光"],
      ["切换弱网", "弱网命中缓存"],
      [requiresExpiry(req, mode) ? "等待时限确认" : "等待 " + durationLabel(cacheLimit(req)), "缓存过期"],
      ["恢复网络", "联网刷新"],
    ];
  return [
    ["打开首页", "页面曝光"],
    ["找到目标卡片", "服务入口曝光"],
    ["点击目标卡片", "入口点击"],
    ["查看结果页", "结果页曝光"],
  ];
}

// A replay source is kept apart from the operation plan. Physical packets preserve their occurrence order.
function reports(req, run) {
  if (run.mode === "web") return [["请求结束"]];
  if (run.mode === "core") {
    if (run.scenario === "noLanding") return [["游戏卡片曝光"], ["游戏推荐点击"]];
    if (run.scenario === "wrongGame")
      return [["游戏卡片曝光"], ["游戏推荐点击"], ["游戏 B 详情到达"], ["落地目标不符"]];
    const actual = deviceFixture(req.id, run.scenario === "partial" ? "matched" : run.scenario, req).actual;
    if (run.scenario === "batch") return [actual.slice(0, 2), actual.slice(2)];
    return (run.scenario === "partial" ? actual.slice(0, 2) : actual).map((event) => [event]);
  }
  const stream = [
    "S002 · 橱窗",
    "S002 · 宫格",
    "S003 · 服务 1",
    "S003 · 服务 2",
    "S003 · 服务 3",
    "S003 · 服务 4",
    "S003 · 服务 5",
    "C001 · 服务 3",
  ];
  if (run.scenario === "batch") return [[stream[0]], [stream[1]], stream.slice(2, -1), stream.slice(-1)];
  if (run.scenario === "duplicate") stream[5] = stream[3];
  if (run.scenario === "missing") stream.splice(5, 1);
  if (run.scenario === "swapped") [stream[6], stream[7]] = [stream[7], stream[6]];
  if (run.scenario === "partial") stream.length = 3;
  return stream.map((event) => [event]);
}
function freshRun(req, state) {
  const count = ++state.count;
  const id = `${req.id}-R${state.revision}-D${String(count).padStart(2, "0")}-${uid().slice(0, 6)}`;
  return {
    ...deviceContext(state),
    id,
    mode: state.mode,
    scenario: state.scenario,
    plan: prediction(req, state.mode),
    targets: state.selected.map((phone) => ({
      phone,
      step: 0,
      packets: [],
      cloud: false,
      interrupted: false,
      trace: [{ to: true, text: "下发演练用例" }],
      command: id + "-" + phone,
    })),
  };
}
/** Count raw impressions first. The distinct-content and placement totals answer separate questions. */
export function exposureTotals(actual) {
  const cards = actual.map(({ label }) => /^位置 (\d+) · ([AB]) 曝光$/.exec(label)).filter(Boolean);
  return {
    rawExposureCount: cards.length,
    distinctContentCount: new Set(cards.map((m) => m[2])).size,
    distinctSlotCount: new Set(cards.map((m) => m[1])).size,
  };
}
export function outcome(run, target) {
  const actual = target.packets.flatMap((packet, i) => packet.map((label) => ({ label, packet: i + 1 })));
  if (target.cloud) actual.push({ label: "H5 页面曝光", packet: "云" });
  const expected = run.plan.map(([, event]) => event);
  const result = { actual, issues: [], expected, first: 0 };
  if (target.step < 3) return { ...result, status: "等待回执", tone: "plain" };
  if (run.mode === "web" && !target.cloud)
    return {
      ...result,
      status: "待云端证据",
      tone: "amber",
      issues: ["仅有端侧请求回执。H5 上报需核对云端记录。"],
    };
  if (run.scenario === "noLanding")
    return {
      ...result,
      status: "到达待核实",
      tone: "amber",
      issues: ["仅有曝光与点击。缺少落地回执，暂不计作游戏 A 到达。"],
    };
  if (run.scenario === "wrongGame")
    return {
      ...result,
      status: "目标不符",
      tone: "red",
      first: 3,
      issues: ["推荐游戏 A，实际到达游戏 B。不可计作游戏 A 到达。"],
    };
  if (run.scenario === "partial")
    return { ...result, status: "采集待核实", tone: "amber", issues: ["日志不完整，无法判断漏报或事件顺序。"] };
  const labels = actual.map((item) => item.label);
  for (const label of new Set([...expected, ...labels])) {
    const observed = labels.filter((v) => v === label).length;
    if (!observed) result.issues.push("漏报「" + label + "」");
    else if (!expected.includes(label)) result.issues.push("多报「" + label + "」");
    else if (observed > 1) result.issues.push("重报「" + label + "」");
  }
  const at = expected.findIndex((value, i) => value !== labels[i]);
  if (at >= 0) {
    result.first = at + 1;
    if (!result.issues.length) result.issues.push("第 " + result.first + " 位错序");
  }
  return result.issues.length
    ? { ...result, status: "序列有差异", tone: "red" }
    : { ...result, status: "序列一致", tone: "green" };
}
export const complete = (run) =>
  !!run?.targets.length && run.targets.every((t) => t.step === 3 && (run.mode !== "web" || t.cloud));
export function reviewScenario(req, state) {
  const run = state?.run;
  if (
    !owns(req, state) ||
    !owns(req, run) ||
    !complete(run) ||
    req.stage === "release" ||
    run.mode !== "core" ||
    (!reviewable.includes(run.scenario) && run.scenario !== "batch") ||
    !validSamples("core", req.id).includes(run.scenario) ||
    requiresExpiry(req, run.mode) ||
    JSON.stringify(run.plan) !== JSON.stringify(prediction(req, run.mode)) ||
    run.scenario !== state.scenario ||
    state.mode !== run.mode
  )
    return null;
  if (
    run.targets.length !== state.selected.length ||
    new Set(run.targets.map((t) => t.phone)).size !== run.targets.length
  )
    return null;
  if (
    !run.targets.every(
      (t) =>
        state.selected.includes(t.phone) &&
        phoneById(t.phone) &&
        !t.interrupted &&
        !t.queued &&
        !t.cloud &&
        t.command === run.id + "-" + t.phone &&
        JSON.stringify(t.packets) === JSON.stringify(reports(req, run)),
    )
  )
    return null;
  return run.scenario === "batch" ? "matched" : run.scenario;
}
function advance(req, run, target) {
  if (target.step >= 3) return;
  target.interrupted = false;
  target.step++;
  if (target.step === 3) {
    target.packets = reports(req, run);
    if (run.mode === "core" && req.id === "PG-222" && ["matched", "batch"].includes(run.scenario)) {
      target.attempts = [
        { id: target.command + "-A01", label: "首次打开成功", opened: true },
        { id: target.command + "-A02", label: "再次打开失败", opened: false },
      ];
    }
  }
  target.trace.push({
    to: false,
    text: [
      "",
      phoneById(target.phone)?.landscape ? "平板确认接单" : "手机确认接单",
      "操作执行完毕",
      "应用回执已到",
    ][target.step],
  });
}
const rejected = "页面已变化，请在当前轮次重新操作";
export function deviceAction(req, state, name, ctx = {}, offline = false) {
  if (name === "device.reset" && !owns(req, state)) {
    Object.assign(state, initDevice(req));
    return "已按新修订重建设备演练";
  }
  if (!owns(req, state)) return "需求版本已变化，请重新核对";
  if (name === "device.field") {
    if (state.run) return "先开始新一轮，再切换样例";
    if (ctx.field === "device.mode" && Object.hasOwn(plans, ctx.value)) {
      state.mode = ctx.value;
      state.scenario = "matched";
    } else if (ctx.field === "device.scenario" && validSamples(state.mode, req.id).includes(ctx.value))
      state.scenario = ctx.value;
    else return "未知样例";
    state.generation++;
    return;
  }
  if (!owns(req, ctx) || ctx.generation !== state.generation) return rejected;
  const run = state.run;
  if (run && !owns(req, run)) return rejected;
  const selected = state.selected;
  if (name === "device.pick") {
    if (!selected.includes(ctx.phone)) {
      if (run || !phoneById(ctx.phone)) return rejected;
      state.selected.push(ctx.phone);
    }
    state.focus = ctx.phone;
  } else if (name === "device.toggle" && !run) {
    if (!phoneById(ctx.phone)) return rejected;
    state.selected = selected.includes(ctx.phone)
      ? selected.filter((id) => id !== ctx.phone)
      : [...selected, ctx.phone];
    if (!state.selected.includes(state.focus)) state.focus = state.selected[0] || "";
  } else if (name === "device.send" && !run) {
    if (requiresExpiry(req, state.mode)) return "请先在 PRD 中确认一个过期时限";
    if (!selected.length || !selected.every(phoneById)) return "请选择演练设备";
    if (!selected.some((id) => reachable(id, offline))) return "本机离线，USB 暂不可用";
    if (!validSamples(state.mode, req.id).includes(state.scenario)) return "样例不匹配";
    state.run = freshRun(req, state);
    if (!selected.includes(state.focus) || !reachable(state.focus, offline))
      state.focus = selected.find((id) => reachable(id, offline));
    for (const t of state.run.targets)
      if (!reachable(t.phone, offline)) {
        t.trace = [{ to: true, text: "已排队，等待本机恢复" }];
        t.queued = true;
      }
  } else if (name === "device.clear" && run) state.run = null;
  else if (run) {
    if (ctx.runId !== run.id) return rejected;
    const active = run.targets.find((t) => t.phone === state.focus);
    if (name === "device.finish") {
      for (const t of run.targets)
        if (reachable(t.phone, offline)) {
          if (t.queued) {
            t.trace.push({ to: true, text: "下发演练用例" });
            t.queued = false;
          }
          while (t.step < 3) advance(req, run, t);
        }
    } else {
      if (!active || active.phone !== ctx.phone || (name !== "device.cloud" && !reachable(active.phone, offline)))
        return "请等待本机恢复或切换至在线设备";
      if (name === "device.next" && active.step < 3) {
        if (active.queued) {
          active.trace.push({ to: true, text: "下发演练用例" });
          active.queued = false;
        } else advance(req, run, active);
      } else if (name === "device.drop" && active.step === 2 && !active.interrupted) {
        active.trace.push({ to: false, text: "模拟回执丢失，执行结果待查" });
        active.interrupted = true;
      } else if (
        name === "device.retry" &&
        req.id === "PG-222" &&
        run.mode === "core" &&
        active.step === 3 &&
        active.attempts?.length === 2
      ) {
        active.attempts.push({ id: active.command + "-A03", label: "重试打开成功", opened: true });
        active.trace.push({ to: true, text: "A03 · 发起独立重试" }, { to: false, text: "A03 · 服务 A 已打开" });
      } else if (name === "device.cloud" && run.mode === "web" && active.step === 3 && !active.cloud) {
        active.cloud = true;
        active.trace.push({ to: false, text: "已核对同一指令的 H5 云端样例" });
      } else return rejected;
    }
  } else return rejected;
  state.generation++;
}
