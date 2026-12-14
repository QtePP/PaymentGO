import { runtimeName, stages } from "../logic/domain.mjs";
import { allCases, findCases, recipe, toolSet } from "../logic/routing.mjs";
import { sessionById } from "../logic/workspaces.mjs";
import {
  col,
  row,
  box,
  title,
  txt,
  btn,
  ico,
  tag,
  select,
  empty,
  head,
  meter,
  node,
  action,
} from "./dsl.mjs";

// Only visible, allowlisted activity contributes to the presentation. No raw model stream is rendered.
const safeEvents = new Set([
  "资料版本",
  "确定工作区",
  "案例匹配",
  "更新会话",
  "员工助手演练回复",
  "等待确认",
  "本机任务入队",
  "DSH 运行回执",
  "运行结果待确认",
  "待调研",
  "本机自动推进",
  "人工引导",
  "DSH · agent/inbox/spliced",
  "DSH · turn/start",
  "DSH · assistant/message",
  "DSH · turn/end",
]);
const routes = {
  discover: "澄清目标与体验",
  design: "确认 SE 方案",
  build: "核对端云实现",
  verify: "按证据验收",
  release: "回看交付",
};
const routePanes = {
  discover: "prototype",
  design: "artifacts",
  build: "artifacts",
  verify: "evidence",
  release: "overview",
};
const short = (id) => (id.startsWith("req-") ? id.slice(-8) : id);
const bound = (req, ws, thread) =>
  thread &&
  req.id === ws.reqId &&
  req.workspaceId === ws.id &&
  req.version === ws.version &&
  sessionById(ws, thread.runtime, thread.id) === thread;

const upstream = {
  "agent/inbox/spliced": "已收取输入",
  "turn/start": "本轮开始",
  "step/start": "步骤开始",
  "assistant/message": "助手已响应",
  "tool/call": "调用工具",
  "tool/result": "工具返回",
  "step/end": "步骤结束",
  "turn/end": "本轮结束",
};
const names = {
  pg_requirement: "读取需求",
  pg_coupon_check: "核对领券结果",
  pg_coverage_check: "检查证据覆盖",
  pg_tablet_layout: "核对平板布局快照",
};
const toolName = (k) => (Object.hasOwn(names, k) ? names[k] : k || "未知工具");
const exposed = {
  reqId: "需求",
  title: "标题",
  stage: "所处阶段",
  version: "版本",
  evidenceDone: "已备证据",
  evidenceTotal: "证据总数",
  scenario: "场景",
  requests: "请求次数",
  issuances: "实际发券",
  successEvents: "成功事件",
  duplicateIssuance: "重复发券",
  duplicateEvent: "重复上报",
  frames: "快照数量",
  partialFrames: "截断的快照",
  shortcuts: "快捷入口",
  rows: "服务行数",
  columns: "服务列数",
  serviceSlots: "可见服务位",
  actionColumns: "列表操作列",
  headerBefore: "原始上边界 · px",
  headerAfter: "滚动后上边界 · px",
  headerDelta: "位置变化 · px",
  sameMarket: "两个入口到达相同市场布局",
  partial: "含不完整取样",
  accepted: "已签收",
  telemetry: "打点核验状态",
  verdict: "检查结论",
  completed: "已完成",
  total: "总项数",
  missing: "缺少项",
  code: "错误码",
};
const printable = (value) =>
  typeof value === "string"
    ? value.slice(0, 220)
    : typeof value === "number" && Number.isFinite(value)
      ? String(value)
      : typeof value === "boolean"
        ? value
          ? "是"
          : "否"
        : "";
const labelsFor = (data, inputs = false) => {
  const rows = [];
  for (const [k, title] of Object.entries(exposed)) {
    if ((inputs && !["reqId", "scenario"].includes(k)) || !Object.hasOwn(data ?? {}, k)) continue;
    const raw = data[k];
    const value = Array.isArray(raw)
      ? raw.slice(0, 12).map(printable).filter(Boolean).join("、")
      : printable(raw);
    if (value)
      rows.push({ k, title, value: k === "stage" && Object.hasOwn(stages, value) ? stages[value] : value });
  }
  return rows;
};
const pad = (n) => String(n).padStart(2, "0");
function timeOf(at) {
  const d = new Date(at);
  return Number.isFinite(d.getTime())
    ? [d.getHours(), d.getMinutes(), d.getSeconds()].map(pad).join(":")
    : "—";
}
const ms = (n) =>
  Number.isFinite(n) && n >= 0
    ? n < 1000
      ? Math.round(n) + " ms"
      : (n / 1000).toFixed(2) + " 秒"
    : "未记录";
const traceLimit = 10;
function bindRecords(t, add) {
  const taken = new Set();
  for (const e of [...(t.trajectory || [])]
    .filter(
      (e) =>
        e?.workspaceId === t.scope &&
        e.sessionId === t.id &&
        typeof e.requestId === "string" &&
        e.requestId &&
        (!e.input?.reqId || e.input.reqId === t.reqId) &&
        (!e.output?.reqId || e.output.reqId === t.reqId) &&
        Object.hasOwn(upstream, e.type) &&
        Number.isSafeInteger(e.seq) &&
        e.seq >= 0 &&
        Number.isFinite(e.at),
    )
    .sort((a, b) => a.seq - b.seq)) {
    const token = JSON.stringify([e.requestId, e.seq]);
    if (taken.has(token)) continue;
    taken.add(token);
    add(e.requestId).push(e);
  }
}
function pairEvents(t, record) {
  const data = record.wire || [];
  if (!data.length) return null;
  const entries = new Map(),
    calls = [],
    steps = [],
    timeline = [];
  const replay = t.replay && (!t.replay.requestId || t.replay.requestId === record.id) ? t.replay : null;
  let step = "";
  for (const e of data) {
    if (e.type === "step/start") {
      step = printable(e.step) || String(steps.length + 1);
      steps.push(step);
    }
    const where = printable(e.step) || step;
    if (e.type === "tool/call" || e.type === "tool/result") {
      const callId = printable(e.callId);
      const isCall = e.type === "tool/call";
      let item = callId && entries.get(callId);
      if (!item) {
        item = { id: e.seq, step: where, callId, tool: printable(e.tool) };
        calls.push(item);
        if (callId) entries.set(callId, item);
      }
      if (
        (isCall && item.request) ||
        (!isCall && item.result) ||
        (isCall && item.result) ||
        (e.tool && item.tool && item.tool !== e.tool)
      )
        item.conflict = true;
      if (isCall) item.request = e;
      else item.result = e;
    }
    timeline.push({
      seq: e.seq,
      type: e.type,
      at: timeOf(e.at),
      step: where,
      summary: printable(e.summary),
      tool: printable(e.tool),
      ok: e.ok,
    });
    if (e.type === "step/end") step = "";
  }
  for (const c of calls) {
    c.duration = ms(c.result?.durationMs ?? c.result?.at - c.request?.at);
    c.unknown = !c.callId || c.conflict || !c.request || !c.result || typeof c.result.ok !== "boolean";
    c.state =
      !c.callId || c.conflict
        ? "关联待核对"
        : !c.request
          ? "缺少调用"
          : !c.result
            ? "未返回"
            : c.unknown
              ? "状态待核对"
              : c.result.ok
                ? "调用成功"
                : "调用失败";
    c.tone = c.unknown ? "amber" : c.result.ok ? "green" : "red";
  }
  const start = data.find((e) => e.type === "turn/start"),
    end = data.findLast((e) => e.type === "turn/end");
  const count = calls.filter((c) => c.request).length;
  const failed = calls.filter((c) => c.tone === "red").length;
  const waiting = calls.filter((c) => c.unknown).length;
  const status = failed
    ? "工具失败"
    : waiting
      ? "调用待核对"
      : !end
        ? "等待结束回执"
        : end.ok === false
          ? "执行异常"
          : "本轮已结束";
  const runtime = replay ? "DSH 录制回放" : "DSH 本轮实测";
  const summary = [count + " 次调用", failed && failed + " 项失败", waiting && waiting + " 项待核对"]
    .filter(Boolean)
    .join(" · ");
  return {
    timeline,
    calls,
    replay,
    runtime,
    summary,
    status,
    count,
    failed,
    waiting,
    steps: steps.length,
    end,
    elapsed: ms(end?.durationMs ?? end?.at - start?.at),
  };
}

function displayCall(call) {
  const inputs = labelsFor(call.request?.input, true);
  const results = call.conflict || !call.request || !call.callId ? [] : labelsFor(call.result?.output);
  const numbers = results.filter((r) =>
    ["requests", "issuances", "successEvents", "total", "completed"].includes(r.k),
  );
  const rows = results.filter((r) => !numbers.includes(r));
  return col(
    "tr-receipt gap12",
    row(
      "between wrap gap6",
      row("gap6 wrap", title(toolName(call.tool), 3), tag(call.state, call.tone)),
      txt(call.duration, "mono small sub"),
    ),
    row(
      "gap6 wrap",
      txt(call.tool, "mono tr-tool-name"),
      txt("调用 ID", "tr-label"),
      txt(call.callId || "缺失", "mono small"),
    ),
    row(
      "gap6 wrap",
      txt("输入摘要", "tr-label strong"),
      inputs.length ? inputs.map((r) => tag(r.title + " · " + r.value, "blue")) : txt("未记录", "small sub"),
    ),
    row(
      "between wrap gap6",
      txt("工具结果", "tr-label strong"),
      call.result && txt("序号 " + call.result.seq + " · " + timeOf(call.result.at), "mono small sub"),
    ),
    numbers.length > 0 &&
      box(
        "tr-numbers",
        numbers.map((n) => col("gap4", txt(n.title, "tr-label"), txt(n.value, "tr-value"))),
      ),
    rows.map((r) =>
      row(
        "start gap8",
        txt(r.title, "tr-label tr-result-key"),
        txt(r.value, r.k === "verdict" || r.k === "code" ? "strong grow" : "grow"),
      ),
    ),
    !results.length &&
      txt(
        call.conflict || !call.request || !call.callId
          ? "记录无法唯一配对。"
          : !call.result
            ? "尚未收到这次调用的回执。"
            : printable(call.result.summary) || "无可展示字段。",
        "sub",
      ),
  );
}
function liveBlock(b) {
  const { detail, context, selected } = b;
  if (!detail.calls.length) return block(note("本轮暂未记录工具调用。可在下方核对步骤和回执。"));
  const current =
    detail.calls.find((c) => c.id === selected) ||
    detail.calls.find((c) => c.tone === "red") ||
    detail.calls.find((c) => c.unknown) ||
    detail.calls.at(-1);
  const idx = detail.calls.indexOf(current);
  const from = Math.max(0, Math.min(idx - 2, detail.calls.length - 6));
  return col(
    "tr-calls gap12",
    detail.calls.length > 6 &&
      row(
        "between wrap gap4",
        btn(
          "上一项",
          "trace.inspect",
          { ...context, seq: detail.calls[idx - 1]?.id ?? 0 },
          "btn sm quiet",
          "chevron-left",
          { disabled: !idx },
        ),
        txt(idx + 1 + " / " + detail.calls.length, "tr-label"),
        btn(
          "下一项",
          "trace.inspect",
          { ...context, seq: detail.calls[idx + 1]?.id ?? 0 },
          "btn sm quiet",
          "chevron-right",
          { disabled: idx + 1 === detail.calls.length },
        ),
      ),
    col(
      "tr-calls-list gap4",
      detail.calls.slice(from, from + 6).map((call) =>
        node(
          "Button",
          {
            cls: "tr-pair" + (call === current ? " selected" : ""),
            pressed: call === current,
            action: action("trace.inspect", { ...context, seq: call.id }),
          },
          txt(call.step ? "步骤 " + call.step : "序号 " + call.id, "mono tr-label"),
          txt(toolName(call.tool), "strong grow"),
          tag(call.state, call.tone),
          txt(call.duration, "mono small sub"),
        ),
      ),
    ),
    displayCall(current),
    txt("调用成功仅表示收到了工具结果，仍需核对本次业务证据。", "tr-label"),
  );
}

function publicTimeline(t, detail, context) {
  const pages = Math.ceil(detail.timeline.length / traceLimit);
  const page = t.trace?.run === context.run ? Math.min(pages - 1, t.trace.page || 0) : 0;
  return col(
    "tr-ledger gap12",
    row(
      "between wrap gap8",
      title("DSH 事件顺序", 3),
      txt(detail.timeline.length + " 项 · 按会话序号排列", "tr-label"),
    ),
    col(
      "tr-wire gap0",
      detail.timeline
        .slice(page * traceLimit, (page + 1) * traceLimit)
        .map((e) =>
          row(
            "tr-wire-row",
            txt("#" + e.seq, "mono tr-index"),
            txt(e.at, "mono small muted"),
            col("gap0 grow", txt("DSH · " + e.type, "mono strong"), e.summary && txt(e.summary, "tr-label")),
            e.step && tag("步骤 " + e.step),
            e.ok === false && tag("失败", "red"),
          ),
        ),
    ),
    pages > 1 &&
      row(
        "between wrap",
        btn("较早记录", "trace.page", { ...context, page: page - 1 }, "btn sm quiet", "chevron-left", {
          disabled: page === 0,
        }),
        txt(page + 1 + " / " + pages, "mono small sub"),
        btn("后续记录", "trace.page", { ...context, page: page + 1 }, "btn sm quiet", "chevron-right", {
          disabled: page + 1 >= pages,
        }),
      ),
  );
}

function groups(db, req, ws, t) {
  const runs = new Map();
  const add = (id) => {
    if (!runs.has(id)) runs.set(id, { id, events: [] });
    return runs.get(id);
  };
  for (const i of db.issues) {
    if (i.reqId !== req.id) continue;
    for (const run of [...(i.prior || []), i.run]) {
      if (run?.sessionId === t.id && run.actor === ws.actor && run.workspaceId === ws.id)
        Object.assign(add(run.id), { run, item: i });
    }
  }
  bindRecords(t, (id) => {
    const group = add(id);
    group.wire ??= [];
    return group.wire;
  });
  for (const e of t.events) {
    if (!safeEvents.has(e.name) || !e.requestId) continue;
    const record = add(e.requestId);
    record.events.push(e);
    runs.delete(e.requestId);
    runs.set(e.requestId, record);
  }
  const list = [...runs.values()].reverse();
  if (!list.length) return [{ id: "preview", events: [], preview: true }];
  // Show a newly-started local task immediately even before it has attached to an expert node.
  return list.sort((a, b) => Number(!!b.run?.running) - Number(!!a.run?.running));
}
function localEvents(run) {
  if (!run) return [];
  const names = {
    match: "开始匹配",
    fetch: "读取方法",
    tools: "检查工具",
    read: "只读核验",
    review: "提交人工复核",
    manual: "等待补充",
  };
  return run.log
    .filter((l) => Object.hasOwn(names, l.code))
    .slice(-40)
    .map((l) => ({
      name: l.text.startsWith("成员补充")
        ? "补充本轮指导"
        : l.text.startsWith("已暂停")
          ? "暂停检查"
          : names[l.code],
      at: l.at,
    }));
}
const outputLabel = (key) => (Object.hasOwn(toolSet, key) ? toolSet[key] : "未登记工具");
const facts = (...items) => ({ type: "facts", items: items.filter(Boolean) });
const bullets = (items) => ({ type: "bullets", items });
const note = (text) => ({ type: "note", text });
function project(db, req, ws, t) {
  const list = groups(db, req, ws, t);
  const selected = list.find((r) => r.id === t.trace?.focus) || list[0];
  const { run, item, id, preview } = selected;
  const detail = pairEvents(t, selected);
  const events = [...selected.events, ...localEvents(run)];
  if (detail)
    for (const e of detail.timeline) {
      const name = "DSH · " + e.type;
      if (safeEvents.has(name) && !events.some((previous) => previous.name === name))
        events.push({ name, at: e.at, note: "序号 " + e.seq });
    }
  const event = (name) => events.find((e) => e.name === name);
  const position = t.messages.findIndex((m) => m.role === "assistant" && m.requestId === id);
  const reply = t.messages[position];
  const input = position > 0 && t.messages[position - 1].role === "user" ? t.messages[position - 1] : null;
  const sdk = events.filter((e) => e.name.startsWith("DSH · "));
  const pending = t.pending?.id === id || run?.awaiting;
  const unresolved = event("等待确认") || event("运行结果待确认");
  const node = t.tree?.nodes.find((n) => n.runId === id);
  const catalog = allCases(db);
  const reference =
    run?.caseId ||
    reply?.caseId ||
    (node?.reference.kind === "case" ? node.reference.id : "") ||
    (selected === list[0] && !preview && event("案例匹配") ? t.lastCase : "");
  const historical = catalog.find((c) => c.id === reference);
  const method = run?.method || (historical && recipe(historical));
  const query = item?.title || input?.text || req.title;
  const hits = findCases(query, catalog).slice(0, 4);
  const end = event("DSH · turn/end");
  const runSource = run?.source || (historical ? "团队案例库" : "");
  const modelName =
    (event("更新会话") || event("员工助手演练回复"))?.note ||
    (sdk.length || event("DSH 运行回执") ? "本地固定回复" : "");
  const status = detail
    ? detail.status
    : preview
      ? "方法预览"
      : unresolved
        ? "结果待核对"
        : pending
          ? "等待回执"
          : run
            ? run.running
              ? "检查中"
              : run.stage === "review"
                ? "待人工复核"
                : "已暂停"
            : reply
              ? "会话已更新"
              : end
                ? "运行已结束"
                : "记录待核对";
  const guidance = run?.hints || [];
  const outputs = run?.outputs || [];
  const tools = method?.tools || [];
  const context = { session: t.id, workspace: ws.id, run: id };
  const sections = [];
  const step = (key, label, summary, blocks, aside = "") =>
    sections.push({ key, label, summary, blocks, aside });
  const workspaceSource = event("确定工作区")?.note;
  const channel =
    reply?.via === "welink" ? "WeLink 员工助手" : run ? "本机任务" : reply ? "工作台" : "当前工作区";
  const methodTip = preview
    ? "按需求标题预览候选"
    : reference
      ? reference + " · " + (method?.history || "来源待核对")
      : "未绑定案例版本";
  const activeMethod = method || (preview && hits.length ? recipe(hits[0].entry) : null);
  const current = !run || (run.version === req.version && run.revision === (req.revision ?? 1));
  const eventCount = events.length;
  const explanation = event("案例匹配")?.note;
  const matchedWords =
    reference && explanation?.endsWith(" · " + reference + " · " + historical?.history)
      ? explanation.split(" · ")[0]
      : "";
  const recordedAt = new Date(detail?.replay?.recordedAt ?? NaN);
  const recordedTime = Number.isFinite(recordedAt.getTime())
    ? recordedAt.toLocaleString("zh-CN", { hour12: false })
    : "时间未记录";
  const statusNote = detail
    ? detail.replay
      ? "DSH " + (detail.replay.version || "") + " · 录制于 " + recordedTime + "。当前仅回放。"
      : "本次隔离运行时的事件，工具使用演练数据。"
    : unresolved
      ? "请先核对结果，避免重复执行。"
      : preview
        ? "本会话尚未运行。下面按当前需求预览可用方法。"
        : pending
          ? "正在等待当前会话的结束回执。"
          : run
            ? "只读检查与最终验收分开记录。"
            : "仅展示当前对话的可见事件。";
  if (detail)
    step(
      "actions",
      "DSH 工具调用",
      detail.summary,
      [{ type: "actions", detail, context, selected: t.trace?.run === id ? t.trace?.inspect : null }],
      detail.elapsed,
    );
  step(
    "context",
    "工作范围",
    workspaceSource || req.id + " · " + req.service,
    [
      facts(
        ["需求", req.title],
        ["当前修订", req.version + " · R" + (req.revision ?? 1)],
        ["运行位置", runtimeName[t.runtime]],
        ["来源", req.rr || req.source],
      ),
      bullets(req.acceptance),
      note("验收口径取自当前修订。旧记录需要按所选轮次复核。"),
    ],
    event("确定工作区")?.at,
  );
  step("route", "问题分派", channel + " · " + (node ? node.id : routes[req.stage]), [
    facts(["入口", channel], ["当前阶段", stages[req.stage]], item && ["任务", item.title], [
      "关联节点",
      node?.id || "尚无关联节点",
    ]),
    ...(node ? [{ type: "expert", node }] : []),
    {
      type: "go",
      label: routes[req.stage],
      name: "tab.open",
      args: { id: req.id, kind: routePanes[req.stage], section: req.stage === "build" ? "story" : "se" },
    },
  ]);
  step(
    "match",
    "案例检索与匹配",
    methodTip,
    [
      ...(activeMethod
        ? [
            {
              type: "method",
              method: activeMethod,
              source: preview ? "候选 · 未采用" : runSource,
              available: !!historical || preview,
              preview,
              matchedWords,
            },
          ]
        : [
            note(
              reference
                ? "该版本已不可用，原始引用保留。"
                : "没有可直接采用的已复核案例，可在专家树中完善草稿。",
            ),
          ]),
      { type: "candidates", hits, reference },
    ],
    event("案例匹配")?.at,
  );
  if (!preview && (sdk.length || modelName || pending || unresolved)) {
    step(
      "model",
      "运行回执",
      modelName || "尚无模型回执",
      [
        facts(
          ["模型", modelName || "未记录"],
          [
            "运行时",
            detail?.replay ? "DSH 录制回放" : sdk.length || event("DSH 运行回执") ? "隔离 DSH" : "页面演练",
          ],
          ["Token / 费用", "未采集"],
          ["真实企业模型", "未接入"],
        ),
        ...(sdk.length ? [{ type: "events", events: sdk }] : []),
        note(pending ? "等待当前请求的回执。" : "回执只说明这一轮的运行状态，测试签收需另行核对。"),
      ],
      end?.at,
    );
  }
  if (guidance.length)
    step("guidance", "人工引导", guidance.length + " 条本轮补充", [
      bullets(guidance.map((h) => h.text)),
      note("补充仅作用于当次任务，团队案例保留原版。"),
    ]);
  step(
    "tools",
    detail ? "案例工具清单" : "工具与核验",
    tools.length
      ? outputs.length + " / " + tools.length + " 个只读结果"
      : activeMethod
        ? "预览所需工具"
        : "等候核验方法",
    [
      { type: "tools", steps: activeMethod?.tools || [], outputs, preview: !run || !run.method },
      ...(activeMethod ? [bullets(activeMethod.steps)] : []),
      note("工具来自本地登记清单。演练不会访问真实门户或设备。"),
    ],
  );
  step(
    "result",
    "结果与复核",
    status,
    [
      facts(
        ["所选轮次", preview ? "未执行" : short(id)],
        ["结果", status],
        ["节点", node ? node.id : "无"],
        ["输出", outputs.length + " 项"],
      ),
      ...(outputs.length ? [bullets(outputs.map((o) => o.result))] : []),
      note(current ? statusNote : "已切换验收口径，旧回执只供参考。"),
      ...(item ? [{ type: "go", label: "打开关联任务", name: "issue.open", args: { id: item.id } }] : []),
    ],
    events.at(-1)?.at,
  );
  const fallback = detail
    ? "actions"
    : unresolved
      ? "result"
      : run?.running && run.method
        ? "tools"
        : preview && !hits.length
          ? "context"
          : "match";
  const active =
    sections.find((s) => s.key === t.trace?.step && t.trace?.run === id) ||
    sections.find((s) => s.key === fallback);
  const metrics = detail
    ? [
        ["运行", short(id), channel],
        ["步骤", detail.steps + " 步", detail.timeline.length + " 项事件"],
        ["工具调用", detail.count + " 次", detail.failed + " 项失败 · " + detail.waiting + " 项待核对"],
        ["本轮耗时", detail.elapsed, reference || "无案例引用"],
      ]
    : [
        ["运行", preview ? "暂无运行" : short(id), preview ? "按需求预览" : channel],
        [
          run ? "核验工具" : "模型",
          run ? outputs.length + " / " + tools.length : modelName || "未记录",
          run ? "本轮只读结果" : sdk.length ? "本地固定回复" : "未调用企业模型",
        ],
        [
          "案例来源",
          runSource || (preview ? "团队案例库" : "未命中"),
          reference || (preview ? "仅供预览" : "无版本引用"),
        ],
        run && run.stage === "review" && run.lastProgress >= run.started
          ? [
              "本轮耗时",
              ((run.lastProgress - run.started) / 1000).toFixed(1) + " 秒",
              eventCount + " 项运行记录 · 含等待",
            ]
          : [
              "活动记录",
              eventCount + " 项",
              events.at(-1)?.at ? "最近更新 " + events.at(-1).at : "尚无时间记录",
            ],
      ];
  return {
    list,
    active,
    sections,
    context,
    metrics,
    status,
    statusNote,
    events,
    preview,
    unresolved,
    detail,
  };
}

function block(b) {
  switch (b.type) {
    case "actions":
      return liveBlock(b);
    case "facts":
      return box(
        "tr-facts",
        b.items.map(([label, value]) => col("gap4", txt(label, "tr-label"), txt(value, "strong"))),
      );
    case "note":
      return row("tr-note gap8 start", ico("info", 14), txt(b.text));
    case "bullets":
      return col(
        "tr-lines gap8",
        b.items.map((line, i) => row("start gap8", txt(i + 1 + ".", "tr-index"), txt(line, "grow"))),
      );
    case "go":
      return btn(b.label, b.name, b.args, "btn sm tr-left", "arrow-up-right");
    case "expert":
      return col(
        "tr-expert gap6",
        row("between", txt(b.node.role, "strong"), tag(b.node.id, "blue")),
        txt(b.node.question),
        txt(
          b.node.receipt?.reviewedBy ? "已由 " + b.node.receipt.reviewedBy + " 复核" : "等待本轮复核",
          "sub small",
        ),
      );
    case "method":
      return col(
        "tr-plan gap12",
        b.preview &&
          row(
            "between wrap",
            row("gap6", txt(b.method.id, "tr-method-id"), txt(b.source, "tr-label")),
            txt(b.method.history, "mono small sub"),
          ),
        title(b.method.title, 3),
        txt("适用条件 · " + b.method.condition, "sub"),
        b.matchedWords && txt("匹配依据 · " + b.matchedWords, "tr-label"),
        block(bullets(b.method.steps)),
        row(
          "wrap gap6",
          b.method.tools.map((k) => tag(outputLabel(k), "blue")),
        ),
        b.available &&
          btn("查看案例版本", "case.view", { id: b.method.id }, "btn quiet sm tr-left", "book-open"),
      );
    case "tools":
      return b.steps.length
        ? col(
            "gap12",
            b.steps.map((key, i) => {
              const output = b.outputs[i]?.tool === key ? b.outputs[i] : null;
              return col(
                "tr-tool gap6",
                row(
                  "wrap between",
                  txt(outputLabel(key), "strong"),
                  tag(output ? "已取得样例" : b.preview ? "未执行" : "等待结果", output ? "green" : "plain"),
                ),
                output && txt(output.result, "sub"),
              );
            }),
          )
        : txt("没有需要展示的调用。", "sub");
    case "candidates":
      return col(
        "tr-candidates gap8",
        row(
          "between wrap gap6",
          txt("候选方法", "strong"),
          txt("按当前目录重算 · " + b.hits.length + " 条", "tr-label"),
        ),
        b.hits.length
          ? b.hits.map(({ entry, matches, score }, i) =>
              btnRow(entry, matches, score, b.reference, i, b.hits[0].score),
            )
          : txt("当前目录没有匹配条目。", "sub small"),
        b.hits.length > 0 &&
          txt("按关键词规则排序。分值只用于比较候选，历史采用版本不随排名改变。", "tr-label"),
      );
    case "events":
      return col(
        "tr-events gap0",
        b.events.map((e) =>
          row(
            "tr-event",
            txt(e.at || "—", "mono small muted"),
            txt(e.name, "strong grow"),
            e.name.startsWith("DSH · ") && /^序号 \d+$/.test(e.note) && txt(e.note, "sub small"),
          ),
        ),
      );
  }
}
function btnRow(entry, matches, score, reference, i, max) {
  return col(
    "tr-candidate gap6" + (reference === entry.id ? " picked" : ""),
    row(
      "gap6 wrap",
      txt("#" + (i + 1), "tr-label"),
      txt(entry.id, "mono strong"),
      reference === entry.id && tag("本轮采用", "green"),
      txt(score + " 分", "tr-rank"),
    ),
    txt(entry.title, "strong"),
    meter(Math.round((score * 100) / max)),
    row(
      "wrap between gap4",
      txt(matches.join("、") || "编号或标题匹配", "small sub"),
      btn("查看", "case.view", { id: entry.id }, "btn quiet sm", "arrow-up-right"),
    ),
  );
}

function label(run) {
  if (run.preview) return "预览当前需求";
  return [run.events.at(-1)?.at, run.item?.id || "会话", short(run.id)].filter(Boolean).join(" · ");
}
export function traceView(db, req, ws, thread) {
  if (!bound(req, ws, thread)) return empty("会话已切换", "请返回当前需求，重新打开本次运行。");
  const {
    list,
    active,
    sections,
    context,
    metrics,
    status,
    statusNote,
    events,
    preview,
    unresolved,
    detail,
  } = project(db, req, ws, thread);
  const controls = { id: req.id, key: thread.runtime, sessionId: thread.id };
  const showAll = thread.trace?.history;
  const marked = events.filter((e) => e.name.startsWith("DSH · "));
  const recent = events.slice(-5);
  const compact = events.filter((e) => marked.includes(e) || recent.includes(e));
  const visible = showAll ? events : compact;
  return col(
    "tr-page gap16",
    head(
      "运行轨迹",
      req.id + " · " + runtimeName[thread.runtime] + " · " + req.title,
      btn("层级专家树", "tab.open", { ...controls, kind: "tree" }, "btn", "network"),
      btn("查看 DSH 会话", "tab.open", { ...controls, kind: "session" }, "btn primary", "messages-square"),
    ),
    row(
      "between wrap",
      row(
        "gap8 wrap",
        detail && tag(detail.runtime, detail.replay ? "amber" : "blue"),
        tag(status, detail?.failed ? "red" : preview || unresolved || detail?.waiting ? "amber" : "blue"),
        txt(statusNote, "tr-label"),
      ),
      list.length > 1 &&
        select(
          "trace.run." + thread.id,
          list.some((r) => r.id === thread.trace?.focus) ? thread.trace.focus : "",
          [["", "跟随最近一轮"], ...list.map((r) => [r.id, label(r)])],
          "选择运行",
          { cls: "tr-select" },
        ),
    ),
    box(
      "tr-metrics",
      metrics.map(([k, v, s], i) =>
        col(
          "tr-metric gap4" + (i === 2 ? " highlight" : ""),
          txt(k, "tr-label"),
          txt(v, "tr-value"),
          txt(s, "tr-label"),
        ),
      ),
    ),
    box(
      "tr-split",
      col(
        "tr-steps gap6",
        sections.map((step, i) => btnStep(step, active, context, i)),
      ),
      col(
        "tr-panel gap16",
        row("wrap between", txt(active.label, "tr-label strong"), active.aside && tag(active.aside)),
        active.key !== "actions" && title(active.summary, 2),
        active.blocks.map(block),
      ),
    ),
    detail && publicTimeline(thread, detail, context),
    col(
      "tr-ledger gap12",
      row(
        "between wrap",
        title("本轮记录", 3),
        events.length > compact.length &&
          btn(
            showAll ? "收起记录" : "展开全部记录",
            "trace.history",
            context,
            "btn quiet sm",
            showAll ? "chevron-up" : "chevron-down",
          ),
      ),
      visible.length ? block({ type: "events", events: visible }) : txt("暂无运行记录。", "muted"),
      row(
        "wrap gap8",
        txt("会话", "tr-label"),
        txt(thread.id, "mono small muted"),
        !preview && txt(context.run, "mono small muted"),
      ),
    ),
  );
}
function btnStep(step, active, context, index) {
  const chosen = step === active;
  return {
    component: "Button",
    cls: "tr-step" + (chosen ? " chosen" : ""),
    pressed: chosen,
    action: { event: { name: "trace.step", context: { ...context, key: step.key } } },
    children: [
      txt(String(index + 1).padStart(2, "0"), "tr-index"),
      col(
        "gap4 grow",
        row("between wrap gap4", txt(step.label, "strong"), step.aside && txt(step.aside, "tr-label")),
        txt(step.summary, "tr-label"),
      ),
    ],
  };
}
export function traceAction(db, req, ws, thread, name, ctx = {}) {
  if (!bound(req, ws, thread)) return "会话已切换，请重新选择。";
  const { list, context, sections, detail } = project(db, req, ws, thread);
  if (name === "trace.field") {
    if (ctx.field !== "trace.run." + thread.id || !(ctx.value === "" || list.some((x) => x.id === ctx.value)))
      return "未找到这轮记录。";
    thread.trace = { focus: ctx.value };
    return;
  }
  if (!Object.entries(context).every(([key, value]) => ctx[key] === value))
    return "当前轮次已变化，请重新选择。";
  if (name === "trace.inspect" && detail?.calls.some((c) => c.id === ctx.seq))
    thread.trace = { ...thread.trace, run: ctx.run, step: "actions", inspect: ctx.seq };
  if (
    name === "trace.page" &&
    detail &&
    Number.isInteger(ctx.page) &&
    ctx.page >= 0 &&
    ctx.page * traceLimit < detail.timeline.length
  )
    thread.trace = { ...thread.trace, run: ctx.run, page: ctx.page };
  if (name === "trace.step" && sections.some((s) => s.key === ctx.key))
    thread.trace = { ...thread.trace, step: ctx.key, run: ctx.run };
  if (name === "trace.history") thread.trace = { ...thread.trace, history: !thread.trace?.history };
}
