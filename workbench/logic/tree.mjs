import { caseBook, uid, timeNow } from "./domain.mjs";
import { findCases, recipe, toolSet } from "./routing.mjs";

const reviewExample = [
  [null, "question", "主对话", "重复发生在哪一环？", "C120 v2", "分开核对展示、发券和采集。"],
  [0, "plan", "联调专家", "端云联合核验", "C67 v1", "按领取编号汇总三方回执，分别标注结果。"],
  [
    1,
    "question",
    "客户端专家",
    "成功页显示几次？",
    "C19 v3",
    "检查真机成功页断言。",
    "本次真机记录显示一次成功页。",
  ],
  [
    1,
    "question",
    "云端专家",
    "实际发了几张券？",
    "C42 v2",
    "按领取编号核对真实发券流水。",
    "两次请求对应一笔发券流水。",
  ],
  [1, "question", "运营专家", "成功事件重复了吗？", "C86 v1", "先确认是否为同一次领取，再按事件名计数。"],
  [4, "plan", "运营专家", "埋点交叉核验", null, "分别核对领取编号与采集窗口，避免把多次领取误判成重复。"],
  [
    5,
    "question",
    "链路专家",
    "是同一次领取吗？",
    "C29 v2",
    "对齐两次请求的领取编号。",
    "关联键相同，已排除不同领取。",
  ],
  [
    5,
    "question",
    "采集专家",
    "采集了几条？",
    null,
    "在采集窗口结束后按领取编号和事件名查原始条数，缺回执则报告未知。",
  ],
];
const MAX_VISIBLE = 175;
export const REVIEW_PAGE = 8;
const normalizeLines = (value) =>
  value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
export const nodeOf = (tree, id) => tree.nodes.find((n) => n.id === id);
export const childrenOf = (tree, id) => tree.nodes.filter((n) => n.parent === id);
export const sameWorkspace = (req, tree) =>
  tree?.workspaceId === req.workspaceId && tree.reqId === req.id && tree.version === req.version;
export function pathToRoot(tree, n) {
  const path = [];
  while (n && !path.includes(n)) {
    path.push(n);
    n = nodeOf(tree, n.parent);
  }
  return path;
}

function pickedCase(question, catalog) {
  const explicit = question
    .match(/C\d+\s+v\d+\b/i)?.[0]
    .toLowerCase()
    .replace(/\s+/, " ");
  if (explicit) return catalog.find((c) => c.id.toLowerCase() === explicit) || null;
  const hits = findCases(question, catalog);
  const best = hits[0];
  if (
    !best ||
    best.score < 3 ||
    (hits[1]?.score === best.score && hits[1].entry.id.split(" ")[0] !== best.entry.id.split(" ")[0])
  )
    return null;
  return best.entry;
}
function reference(tree, n, entry, method, tools) {
  const linked = entry?.id && entry.history;
  const flow = linked ? recipe(entry) : null;
  n.reference = linked
    ? { kind: "case", id: entry.id, history: entry.history }
    : { kind: "draft", id: "D-" + tree.key + "-" + n.id.slice(2), history: "" };
  n.plan = {
    condition: flow?.condition || tree.subject + " · " + n.question,
    method: method || flow?.steps.join(" ") || "按本次需求口径核对现场回执，单独标记尚未确认的部分。",
    steps: flow?.steps || ["锁定本次需求版本与核查范围。", method || "核对本次证据，记录差异和待确认项。"],
    tools: tools?.length
      ? [...new Set(tools)]
      : flow
        ? flow.tools.map((id) => toolSet[id])
        : ["需求与 Story 查询", "日志检索"],
  };
}
function appendRecord(n, text) {
  n.records.push({ at: timeNow(), text });
  if (n.records.length > 24) n.records.shift();
}
function createNode(tree, parent, kind, role, question, entry, method, tools) {
  const id = "A-" + String(tree.nodes.length + 1).padStart(2, "0");
  const n = {
    id,
    parent: parent?.id || null,
    kind,
    role,
    question,
    runId: "",
    records: [],
    threadId: tree.key + "-" + id,
    receipt: null,
    stage: "open",
    proposed: false,
    closed: false,
    attempt: 0,
  };
  reference(tree, n, entry, method, tools);
  appendRecord(
    n,
    n.reference.kind === "case" ? "引用已审核方法 " + n.reference.id : "创建本地草稿 " + n.reference.id,
  );
  tree.nodes.push(n);
  return n;
}
function sign(tree, n) {
  n.stage = "verified";
  n.receipt.history = "H-" + tree.key + "-" + n.id.slice(2) + "-" + n.attempt;
  n.receipt.reviewedBy = n.parent || "主对话";
  appendRecord(n, n.receipt.reviewedBy + " 已复核 " + n.receipt.evidenceId);
}
function submit(tree, n, summary) {
  n.attempt++;
  n.receipt = {
    summary,
    history: "",
    reviewedBy: "",
    evidenceId: "E-" + tree.key + "-" + n.id.slice(2) + "-" + n.attempt,
  };
  n.stage = "submitted";
  appendRecord(n, n.receipt.evidenceId + " 提交给 " + (n.parent || "主对话") + " · " + summary);
}
function invalidate(tree, n) {
  for (const item of pathToRoot(tree, n)) {
    if (item.receipt) appendRecord(item, "核验范围有变，原回执已撤销");
    item.stage = "open";
    item.receipt = null;
    item.proposed = false;
  }
}
function initDemo(tree, catalog) {
  for (const [p, kind, role, question, caseId, method, summary] of reviewExample) {
    const entry = catalog.find((c) => c.id === caseId);
    const n = createNode(
      tree,
      tree.nodes[p],
      kind,
      role,
      question,
      entry,
      method,
      caseId ? undefined : ["日志检索", "打点序列比对"],
    );
    if (summary) {
      submit(tree, n, summary);
      sign(tree, n);
    }
  }
  const capture = tree.nodes.at(-1);
  capture.plan.condition = "同一领取编号、同一成功事件，且采集窗口已结束。";
  capture.plan.steps = ["固定采集窗口，以领取编号过滤。", "按事件名统计原始条数，再独立核实汇总表。"];
  tree.selected = "A-08";
}
/** Create a session-local snapshot. A local draft and a frozen team reference are mutually exclusive. */
export function initTree(req, sessionId, catalog = caseBook) {
  if (!req.workspaceId || !sessionId) throw Error("需要绑定的工作区和会话");
  const tree = {
    reqId: req.id,
    workspaceId: req.workspaceId,
    version: req.version,
    sessionId,
    key: uid().slice(0, 10),
    subject: req.title,
    runtime: "main",
    nodes: [],
    selected: "A-01",
    editor: null,
  };
  if (req.id === "PG-242") initDemo(tree, catalog);
  else {
    const root = createNode(
      tree,
      null,
      "question",
      "主对话",
      req.title + " 如何核验？",
      pickedCase(req.title, catalog),
    );
    const plan = createNode(
      tree,
      root,
      "plan",
      "方案专家",
      req.service + " · 验收口径核对",
      pickedCase(req.service + " 核对验收口径", catalog),
      "按本次需求分别核对验收条款，再汇总有证据支持的结论。",
    );
    for (const question of req.acceptance.slice(0, 3)) {
      createNode(tree, plan, "question", "核验专家", question, pickedCase(question, catalog));
    }
    tree.selected = tree.nodes.at(-1).id;
  }
  return tree;
}
/** A retry of the same run must never duplicate a branch or discard a completed receipt. */
export function attachCaseNode(tree, question, entry, tools, runId) {
  if (!runId || !question?.trim()) return null;
  const existing = tree.nodes.find((n) => n.runId === runId);
  if (existing) return existing;
  if (tree.nodes.length >= MAX_VISIBLE) return null;
  const root = tree.nodes[0];
  invalidate(tree, root);
  root.closed = false;
  const n = createNode(tree, root, "question", "任务专家", question.trim().slice(0, 240), entry, "", tools);
  n.runId = runId;
  return n;
}
function useNode(tree, n) {
  tree.selected = n.id;
  tree.editor = null;
  tree.showLog = false;
  tree.receiptOffset = null;
  for (const p of pathToRoot(tree, n).slice(1)) p.closed = false;
}
function summaryExample(tree, n) {
  if (tree.reqId === "PG-242" && n.id === "A-08")
    return "同一领取编号在采集窗口内出现 2 条成功事件。报表是否重复仍待核对。";
  return "演练记录已关联 " + tree.reqId + " " + tree.version + "。复核项为「" + n.question + "」。";
}
function sendForReview(tree, n, summary) {
  const children = childrenOf(tree, n.id);
  if (children.some((c) => c.stage !== "verified")) return "子节点尚未全部复核";
  submit(tree, n, summary);
  useNode(tree, nodeOf(tree, n.parent) || n);
  return n.parent ? "摘要已回传，等待父节点复核" : "等待主对话确认";
}
function aggregate(tree, parent) {
  const children = childrenOf(tree, parent.id);
  if (children.some((c) => c.stage !== "verified")) return "还有其他子题等待回执。";
  let summary = children
    .map((c) => c.receipt.summary)
    .join(" ")
    .slice(0, 360);
  if (summary.length === 360) summary += "…";
  return sendForReview(tree, parent, summary);
}
function edit(tree, n, kind) {
  const values =
    kind === "method"
      ? {
          caseId: n.reference.kind === "case" ? n.reference.id : "",
          method: n.plan.method,
          condition: n.plan.condition,
          tools: n.plan.tools.join("、"),
          steps: n.plan.steps.join("\n"),
        }
      : kind === "result"
        ? { result: "" }
        : { newTitle: "", type: "question" };
  tree.editor = { kind, nodeId: n.id, values };
}
export const fieldKey = (tree, nodeId, key) => "tree." + tree.key + "." + nodeId + "." + key;
function changeValue(tree, n, { field, value }, catalog) {
  const ed = tree.editor;
  if (!ed || ed.nodeId !== n.id || typeof value !== "string") return "当前编辑已结束";
  const key = Object.keys(ed.values).find((k) => fieldKey(tree, n.id, k) === field);
  if (!key) return "当前编辑已切换";
  if (key === "caseId") {
    const linked = catalog.find((c) => c.id === value);
    if (value && !linked) return "当前案例不可用";
    if (linked) {
      const plan = recipe(linked);
      ed.values.condition = plan.condition;
      ed.values.method = plan.steps.join(" ");
      ed.values.tools = plan.tools.map((k) => toolSet[k]).join("、");
      ed.values.steps = plan.steps.join("\n");
    }
  }
  ed.values[key] = value;
}
function save(tree, n, catalog) {
  const ed = tree.editor;
  if (!ed || ed.nodeId !== n.id) return "编辑已结束，请重新打开";
  const data = ed.values;
  if (ed.kind === "add") {
    const question = data.newTitle.trim();
    if (!question) return "请填写子题或方案";
    if (tree.nodes.length >= MAX_VISIBLE) return "这棵树已满，请另开会话";
    if (!["plan", "question"].includes(data.type)) return "请选择问题或方案";
    const hit = pickedCase(question, catalog);
    invalidate(tree, n);
    const child = createNode(tree, n, data.type, data.type === "plan" ? "方案专家" : "调研专家", question, hit);
    useNode(tree, child);
    return hit ? "已匹配 " + hit.id : "未命中，已建立本地草稿";
  }
  if (ed.kind === "method") {
    const steps = normalizeLines(data.steps);
    const tools = data.tools
      .split(/[,、，\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!data.condition.trim() || !data.method.trim() || !steps.length || !tools.length)
      return "请补全适用条件、方法、步骤和工具";
    const plan = {
      condition: data.condition.trim(),
      method: data.method.trim(),
      steps,
      tools: [...new Set(tools)],
    };
    const target = catalog.find((c) => c.id === data.caseId);
    if (data.caseId && !target?.history) return "当前版本不可用，请另选案例或转为本地草稿";
    const current = n.reference.kind === "case" ? n.reference.id : "";
    tree.editor = null;
    if (current === data.caseId && JSON.stringify(plan) === JSON.stringify(n.plan)) return "方法未变更";
    invalidate(tree, n);
    if (current !== data.caseId) reference(tree, n, target);
    n.plan = plan;
    appendRecord(n, "保存方法 " + n.reference.id + "，需重新核验");
    return "已保存本次方法，请重新核对回执";
  }
  if (ed.kind === "result") {
    if (!data.result.trim()) return "请填写回执摘要与依据";
    return sendForReview(tree, n, data.result.trim());
  }
}
export function treeAction(req, tree, name, context = {}, catalog = caseBook) {
  if (!sameWorkspace(req, tree)) return "当前版本或工作区已切换";
  const n = nodeOf(tree, tree.selected);
  if (name === "tree.field") return changeValue(tree, n, context, catalog);
  if (context.treeId !== tree.key) return "当前会话已切换";
  const target = nodeOf(tree, context.nodeId);
  if (!target) return "没有找到对应节点";
  if (name === "tree.pick") {
    useNode(tree, target);
    return;
  }
  if (name === "tree.fold") {
    target.closed = !target.closed;
    if (target.closed && pathToRoot(tree, n).includes(target)) useNode(tree, target);
    return;
  }
  if (target !== n) return "节点已切换";
  switch (name) {
    case "tree.log":
      tree.showLog = !tree.showLog;
      return;
    case "tree.offset": {
      const offset = context.offset;
      const count = childrenOf(tree, childrenOf(tree, n.id).length ? n.id : n.parent).length;
      if (!Number.isInteger(offset) || offset < 0 || offset >= count || offset % REVIEW_PAGE)
        return "请重新打开回执";
      tree.receiptOffset = offset;
      return;
    }
    case "tree.add":
      edit(tree, n, "add");
      return;
    case "tree.method":
      edit(tree, n, "method");
      return;
    case "tree.result":
      edit(tree, n, "result");
      return;
    case "tree.cancel":
      tree.editor = null;
      return;
    case "tree.save":
      return save(tree, n, catalog);
    case "tree.review": {
      const child = nodeOf(tree, context.childId);
      if (child?.parent !== n.id || child.stage !== "submitted" || child.receipt?.evidenceId !== context.receipt)
        return "回执已变化，请重新核对";
      if (!childrenOf(tree, child.id).every((c) => c.stage === "verified")) return "尚有子节点待复核";
      if (context.accept !== true) {
        invalidate(tree, child);
        child.stage = "missing";
        appendRecord(child, n.id + " 退回，需补充本次证据");
        useNode(tree, child);
        return "已退回，请补充本次证据";
      }
      sign(tree, child);
      return aggregate(tree, n);
    }
    case "tree.confirm":
      if (
        n.parent ||
        n.stage !== "submitted" ||
        n.receipt?.evidenceId !== context.receipt ||
        !childrenOf(tree, n.id).every((c) => c.stage === "verified")
      )
        return "摘要尚未完整";
      sign(tree, n);
      return "主对话已确认本次摘要";
    case "tree.missing":
      invalidate(tree, n);
      n.stage = "missing";
      appendRecord(n, "等待本次回执，暂停向上汇总");
      tree.editor = null;
      return "缺少回执，暂停向上汇总";
    case "tree.collect":
      if (n.stage === "submitted" || n.stage === "verified") return "本次已有回执";
      if (childrenOf(tree, n.id).length) return aggregate(tree, n);
      return sendForReview(tree, n, summaryExample(tree, n));
  }
}
/** Queue a new case or revision only after the current receipt is signed off. */
export function treeProposal(tree, nodeId) {
  const n = nodeOf(tree, nodeId);
  if (!n || n.proposed || n.stage !== "verified" || !n.receipt?.history || !n.receipt.reviewedBy) return null;
  return {
    title: n.question,
    lesson: n.plan.method,
    steps: [...n.plan.steps],
    history: n.receipt.history,
    baseId: n.reference.kind === "case" ? n.reference.id : "",
    condition: n.plan.condition,
    tools: [...n.plan.tools],
  };
}
