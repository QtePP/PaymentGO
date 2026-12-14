import {
  scopeCatalog,
  explanationBlocks,
  acceptanceSource,
  semanticSource,
  distributionSource,
} from "./knowledge.mjs";
import { acceptanceBlocks } from "./acceptance.mjs";
import { distributionBlocks } from "./distribution.mjs";
import { assetSnapshot, knowledgeLookup, bindingBlocks } from "./bindings.mjs";
import { generateReply } from "./scenes.mjs";
import { isPanelText, cleanBlocks } from "./panels.mjs";
import { turnCard } from "./turn-card.mjs";
import { uid, timeNow, runtimeName } from "./domain.mjs";
import { recipe, toolSet, allCases } from "./routing.mjs";
import { ensureSession, sessionById, packEnvelope, isEventFor, recordActivity } from "./workspaces.mjs";
import { initTree, attachCaseNode } from "./tree.mjs";

export function sessionTree(db, req, session) {
  if (!session.tree) {
    session.tree = initTree(req, session.id, scopeCatalog(req, allCases(db)));
    session.tree.runtime = session.runtime;
  }
  if (session.tree.sessionId !== session.id || session.tree.workspaceId !== req.workspaceId)
    throw Error("专家树不在本次会话内");
  return session.tree;
}
export function logEvent(session, name, note, requestId) {
  session.events.push({ name, note, at: timeNow(), requestId });
  session.events = session.events.slice(-100);
}
export async function receipt(sdk, envelope, feed) {
  if (!sdk)
    return {
      workspaceId: envelope.workspaceId,
      sessionId: envelope.sessionId,
      requestId: envelope.requestId,
      events: [],
    };
  const res = await fetch("/runtime/run", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-PaymentGo": "workbench",
      Accept: feed ? "application/x-ndjson" : "application/json",
    },
    body: JSON.stringify(envelope),
    signal: AbortSignal.timeout(55000),
  });
  if (!res.ok) throw Error("未收到运行时确认");
  let result;
  if (feed && res.headers.get("Content-Type")?.startsWith("application/x-ndjson")) {
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let line = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      line += value;
      if (line.length > 1048576) throw Error("回执超长");
      const complete = line.split("\n");
      line = complete.pop();
      for (const row of complete) {
        const frame = JSON.parse(row);
        if (frame.type === "trace") {
          const e = frame.event;
          if (
            e.sessionId !== envelope.sessionId ||
            e.workspaceId !== envelope.workspaceId ||
            e.requestId !== envelope.requestId
          )
            throw Error("事件归属不符");
          feed(e);
        } else if (frame.type === "result" && !result) result = frame.value;
        else throw Error("无法确认本轮运行状态");
      }
    }
    if (!result || line.trim()) throw Error("运行已中断");
  } else result = await res.json();
  const same = (e) =>
    e.sessionId === envelope.sessionId &&
    e.workspaceId === envelope.workspaceId &&
    e.requestId === envelope.requestId;
  if (
    !same(result) ||
    typeof result.text !== "string" ||
    !result.text ||
    !result.events?.length ||
    !result.events.every(same) ||
    (result.trajectory && !result.trajectory.every(same)) ||
    result.events.at(-1).type !== "turn/end"
  )
    throw Error("回执不匹配");
  return result;
}
export function launchIssue(db, req, ws, issue, member, sdk, refresh) {
  const run = issue.run;
  run.sessionId = ensureSession(ws, req).id;
  if (!sdk) return;
  run.awaiting = true;
  const session = ensureSession(ws, req);
  const id = "req-" + uid();
  logEvent(session, "本机任务入队", issue.id + " · " + issue.title, id);
  receipt(
    true,
    packEnvelope(member, ws, session, id, issue.id + " · " + issue.title + "。仅返回本地任务回执。"),
  )
    .then((res) => {
      if (issue.run !== run || run.revision !== (req.revision ?? 1)) return;
      run.awaiting = false;
      storeTrajectory(session, res);
      if (res.trajectory?.some((e) => e.type === "tool/result" && !e.ok)) {
        run.running = false;
        run.stage = "manual";
        issue.status = "todo";
        issue.hint = "工具未完成";
        run.log.push({ at: timeNow(), text: "真实演练工具未返回证据，停止自动核验。" });
        return;
      }
      logEvent(session, "DSH 运行回执", res.text, id);
      run.log.push({ at: timeNow(), text: "DSH " + res.version + " · 隔离运行已完成，开始本次演练核验。" });
    })
    .catch(() => {
      if (issue.run !== run) return;
      run.awaiting = false;
      run.running = false;
      run.stage = "manual";
      issue.status = "todo";
      issue.hint = "未收到回执";
      logEvent(session, "运行结果待确认", "本次核验停止，未自动重试。", id);
    })
    .finally(refresh);
}
export function connectIssue(db, ws, req, issue) {
  const run = issue.run;
  if (!run || run.attached || (!run.method && run.stage !== "manual")) return;
  const thread = run.sessionId ? sessionById(ws, "main", run.sessionId) : ensureSession(ws, req);
  if (!thread) return;
  const entry = allCases(db).find((c) => c.id === run.caseId);
  const tree = sessionTree(db, req, thread);
  if (!entry) {
    const draft = attachCaseNode(tree, issue.title, null, [], run.id);
    if (draft) run.node = draft.id;
    run.attached = true;
    logEvent(thread, "待调研", issue.id + " · 尚无适用案例", run.id);
    return;
  }
  const node = attachCaseNode(
    tree,
    issue.title,
    entry,
    run.method.tools.map((k) => toolSet[k]),
    run.id,
  );
  if (node) {
    run.node = node.id;
    node.plan.steps = [...run.method.steps];
    node.plan.method = run.method.steps.join(" ");
  }
  thread.lastCase = entry.id;
  logEvent(thread, "本机自动推进", issue.id + " · " + run.source + " · " + entry.id, run.id);
  thread.messages.push({
    id: uid(),
    role: "assistant",
    text: issue.id + " 正在按 " + entry.id + " 复核「" + issue.title + "」，可以从任务查看本轮回执。",
    issue: issue.id,
    time: timeNow(),
  });
  run.attached = true;
}
function suggestion(query) {
  if (/(?:打开|查看|搜索|进入|查一下)(?:我的)?/.test(query)) {
    const choice = [
      ["日志平台", "logs"],
      ["日志", "logs"],
      ["WiseDevOps", "wise"],
      ["需求平台", "wise"],
      ["代码仓", "code"],
      ["运营埋点", "events"],
      ["云服务", "cloud"],
      ["WiseDBA", "dba"],
      ["测试用例平台", "tests"],
    ].find(([word]) => query.toLowerCase().includes(word.toLowerCase()));
    if (choice) return { kind: "portal", key: choice[1], label: "打开" + choice[0] };
  }
  if (/测试方案|Story|PRD|SE 方案/i.test(query))
    return {
      kind: "artifacts",
      section: /测试方案/.test(query)
        ? "plan"
        : /story/i.test(query)
          ? "story"
          : /se 方案/i.test(query)
            ? "se"
            : "prd",
      label: "查看交付物",
    };
  if (/体验例外|协作决策|协同决策|找产品/.test(query)) return { kind: "decision", label: "发起协同决策" };
  if (/真机|鸿蒙|手势|点按|错序|手机/.test(query)) return { kind: "device", label: "进入真机联调" };
  if (/验收|断言|打点|APITest/.test(query)) return { kind: "evidence", label: "核对验收凭证" };
  if (/原型/.test(query)) return { kind: "prototype", label: "打开原型" };
  return null;
}
function draftReply(req, query, method) {
  const link = suggestion(query);
  if (link?.kind === "portal")
    return "可以在 " + req.id + " 当前工作区内" + link.label + "。打开后由你选择手工操作或交给助手。";
  if (method)
    return (
      "匹配到 " +
      method.id +
      "「" +
      method.title +
      "」。建议先按这次需求核验以下内容。\n" +
      method.steps.map((t, i) => i + 1 + ". " + t).join("\n") +
      "\n历史记录只用于选择方法，本次结果仍待核验。"
    );
  if (/按钮|切换到|改为|文案|切到|原型/.test(query))
    return "可以把这条建议带入当前原型。应用后请检查预览，再保存为新版本。";
  if (/验收|口径|规则|条件|核验/.test(query))
    return (
      "当前版本 " +
      req.version +
      " 的验收口径为\n" +
      req.acceptance.map((t, i) => i + 1 + ". " + t).join("\n")
    );
  return (
    "已记录在 " +
    req.id +
    " 的当前对话。没有唯一匹配的团队案例，已在专家树中留下一条待调研问题。可继续补充条件，或从任务开始核对。"
  );
}
function storeTrajectory(thread, result) {
  if (!result.trajectory?.length) return;
  thread.trajectory = [
    ...(thread.trajectory || []).filter((e) => e.requestId !== result.requestId),
    ...result.trajectory,
  ].slice(-480);
  thread.trace = { focus: result.requestId };
}
function outputBlocks(result) {
  const rows = (result.trajectory || []).filter((e) => e.type === "tool/result");
  const last = rows.at(-1);
  if (!last) return [];
  const out = last.output || {};
  const blocks = [];
  if (!last.ok)
    blocks.push({
      type: "note",
      title: "核验尚未完成",
      tone: "amber",
      text: "本次缺少工具回执，请补充样例后重新核验。",
    });
  else if (last.tool === "pg_coupon_check")
    blocks.push(
      {
        type: "metrics",
        items: [
          { label: "请求次数", value: out.requests + " 次" },
          { label: "实际发券", value: out.issuances + " 笔" },
          { label: "成功事件", value: out.successEvents + " 条" },
        ],
      },
      { type: "note", tone: out.duplicateIssuance ? "red" : "amber", text: out.verdict },
    );
  else if (last.tool === "pg_tablet_layout")
    blocks.push(
      {
        type: "heading",
        title: "平板结构 · DSH 读取随包观测",
        body: "读取 " + out.frames + " 个布局时刻，其中 " + out.partialFrames + " 份取样不完整。",
      },
      {
        type: "metrics",
        items: [
          { label: "快捷入口", value: out.shortcuts + " 个" },
          { label: "服务宫格", value: out.rows + " 行 × " + out.columns + " 列" },
          { label: "服务市场", value: out.actionColumns + " 列" },
        ],
      },
      { type: "note", tone: "amber", text: out.verdict },
    );
  else if (last.tool === "pg_coverage_check")
    blocks.push(
      {
        type: "progress",
        title: "已取回的需求快照 · " + out.completed + "/" + out.total,
        value: Math.round((out.completed * 100) / (out.total || 1)),
      },
      { type: "note", text: out.verdict },
    );
  return cleanBlocks(blocks.length ? blocks : [{ type: "note", text: last.summary }]);
}
export function startTurn({
  db,
  p,
  member,
  req,
  ws,
  key,
  query,
  caseId,
  via,
  why,
  sdk,
  refresh,
  clearDraft = false,
}) {
  const t = ensureSession(ws, req, key);
  if (t.pending) throw Error("这条会话正在处理上一条输入");
  const fromWe = via === "welink";
  if (
    fromWe &&
    (!p.binding || p.binding.member !== member.id || (p.binding.scope && p.binding.scope !== req.id))
  )
    throw Error("请先确认员工助手与工作区的绑定");
  const id = "req-" + uid();
  const reqRevision = req.revision ?? 1;
  const bindId = p.binding?.id;
  const selected = scopeCatalog(req, allCases(db)).find((c) => c.id === caseId);
  const method = selected && recipe(selected);
  if (method && !p.brain.cache.some((c) => c.id === method.id)) {
    if (!p.brain.serverOnline) throw Error("团队库暂不可用，请改选已缓存的案例。");
    p.brain.cache.push(structuredClone(method));
  }
  const structured = isPanelText(query) || query.startsWith("生成看板");
  const generated = generateReply(query, req, method, t.panel);
  const references = assetSnapshot(req);
  const attached = structured ? [] : bindingBlocks(req, query);
  const hits = structured ? [] : knowledgeLookup(req, query);
  const material = structured || attached.length ? [] : acceptanceBlocks(req, db.reviews[req.id], query);
  const example = structured || attached.length ? [] : distributionBlocks(req, query);
  t.model = sdk ? "本机固定回复 · 隔离演练" : p.ops.defaultModel + " · 模拟";
  t.lastCase = caseId;
  t.pending = { id };
  t.failed = "";
  const firstTitle = generated.blocks?.find(
    (b) => b.type === "heading" || b.type === "chart" || b.type === "choice",
  )?.title;
  const readable = structured
    ? "生成看板 · " + (firstTitle || "业务数据") + "（" + query.length + " 字符）"
    : query;
  t.messages.push({
    id: uid(),
    role: "user",
    name: member.name,
    text: readable,
    source: structured ? query : undefined,
    via,
    time: timeNow(),
    requestId: id,
  });
  if (clearDraft) t.draft = "";
  const sendBack = fromWe
    ? {
        id,
        member: member.id,
        reqId: req.id,
        sessionId: t.id,
        runtime: key,
        time: timeNow(),
        question: query,
        status: "处理中",
        binding: bindId,
      }
    : null;
  if (fromWe) p.inbox.push(sendBack);
  logEvent(t, "确定工作区", req.id + " · " + req.version + " · " + runtimeName[key], id);
  const summary = references.items
    .map((it) => [it.name, it.version || it.branch].join("@"))
    .join("、")
    .slice(0, 900);
  logEvent(t, "资料版本", "B" + references.revision + " · " + (summary || "未绑定资源"), id);
  const envelope = packEnvelope(
    member,
    ws,
    t,
    id,
    req.id + " · " + req.title + "\n绑定快照 B" + references.revision + " · " + summary + "\n" + query,
  );
  const run = async () => {
    try {
      let redraw = 0;
      const result = await receipt(sdk, envelope, (event) => {
        if (t.pending?.id !== id) return;
        (t.trajectory ??= []).push(event);
        t.pending.step = event.step || t.pending.step;
        t.pending.summary = event.summary;
        if (!redraw)
          redraw = requestAnimationFrame(() => {
            redraw = 0;
            if (t.pending?.id === id) refresh();
          });
      });
      if (!isEventFor(t, result)) return;
      if (reqRevision !== (req.revision ?? 1)) throw Error("执行期间需求口径已变化");
      if (references.revision !== (req.assets?.rev ?? 1)) {
        t.failed = "工作区绑定已变化，原工具轨迹仅供回看。请按最新绑定核对。";
        logEvent(t, "原资料版本已变更", t.failed, id);
        if (sendBack) sendBack.status = "未确认";
        if (clearDraft && !t.draft) t.draft = query;
        return;
      }
      storeTrajectory(t, result);
      for (const e of result.events) logEvent(t, "DSH · " + e.type, "序号 " + e.seq, id);
      logEvent(
        t,
        "案例匹配",
        selected ? why + " · " + selected.id + " · " + selected.history : "未唯一命中，保留本地草稿",
        id,
      );
      if (result.surface) turnCard(result.surface, req.id, key, id);
      const tree = sessionTree(db, req, t);
      attachCaseNode(tree, readable, selected, method?.tools.map((k) => toolSet[k]) || [], id);
      const runtimeBlocks = outputBlocks(result);
      const decisionBlocks =
        structured || attached.length
          ? []
          : material.length
            ? material
            : example.length
              ? example
              : explanationBlocks(
                  req,
                  query,
                  result.trajectory?.filter((e) => e.type === "tool/result").at(-1),
                );
      const blocks = structured
        ? generated.blocks
        : attached.length
          ? attached
          : [...(runtimeBlocks.length ? runtimeBlocks : generated.blocks), ...decisionBlocks];
      const failedTool = result.trajectory?.some((e) => e.type === "tool/result" && e.ok === false);
      if (failedTool) t.failed = "本轮工具没有返回可用证据。请查看运行轨迹。";
      const reply = attached.length
        ? "使用 " + req.id + " 的 B" + references.revision + " 绑定快照。下面只列出当前需求的引用。"
        : structured
          ? generated.deleted
            ? "已移除本轮界面。"
            : "已根据本次数据生成 " + blocks.length + " 个区块。"
          : failedTool
            ? "所需工具返回失败，核验暂停。"
            : draftReply(req, query, method);
      if (structured) t.panel = generated.id ? generated : null;
      t.messages.push({
        id: uid(),
        role: "assistant",
        via,
        time: timeNow(),
        text: reply,
        blocks,
        decisionBasis: decisionBlocks.length > 0,
        ontologyRef: decisionBlocks.length
          ? material.length
            ? acceptanceSource.ref
            : example.length
              ? distributionSource.ref
              : semanticSource.ref
          : "",
        interaction: {},
        references,
        hits: hits.map((x) => ({ label: x.label, version: x.version, quote: x.summary.slice(0, 160) })),
        tools: result.trajectory?.filter((e) => e.type === "tool/result").length || 0,
        next: structured ? null : suggestion(query),
        caseId: method?.id || "",
        sdk: result.text || "",
        surface: result.surface || null,
        requestId: id,
        hint: !structured && /按钮|切换到|改为|文案|切到/.test(query) ? query : "",
      });
      if (sendBack && p.binding?.id === bindId)
        Object.assign(sendBack, { status: "已回复", answer: reply, caseId: method?.id || "" });
      logEvent(t, fromWe ? "员工助手演练回复" : "更新会话", t.model, id);
      recordActivity(ws, "更新" + runtimeName[key] + "会话" + (selected ? " · " + selected.id : ""), "chat");
    } catch {
      if (t.pending?.id !== id) return;
      t.failed = "未收到完整回执，结果待核实。草稿已保留，不会再次自动发送。";
      if (clearDraft && !t.draft) t.draft = query;
      logEvent(t, "等待确认", t.failed, id);
      if (sendBack) sendBack.status = "未确认";
    } finally {
      if (t.pending?.id === id) t.pending = null;
      refresh();
    }
  };
  void run();
}
