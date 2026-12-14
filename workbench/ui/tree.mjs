import { box, row, col, txt, title, tag, btn, ico, field, select, tap } from "./dsl.mjs";
import { caseBook } from "../logic/domain.mjs";
import { REVIEW_PAGE, childrenOf, fieldKey, nodeOf, pathToRoot, sameWorkspace } from "../logic/tree.mjs";
export { initTree, treeAction, treeProposal, attachCaseNode } from "../logic/tree.mjs";

export const treeIcons = [
  "network",
  "corner-left-up",
  "circle-check",
  "inbox",
  "chevron-right",
  "chevron-down",
  "plus",
  "book-open",
  "messages-square",
  "pencil",
  "arrow-up-right",
  "check",
  "rotate-ccw",
  "circle-alert",
];
const mark = (kind) => txt("", "et-point et-" + kind);
const ctx = (tree, n, more = {}) => ({ treeId: tree.key, nodeId: n.id, ...more });
function lineage(tree, node) {
  return row(
    "et-lineage wrap gap6",
    txt("摘要回传", "muted"),
    pathToRoot(tree, node).map((p, i) => [
      i > 0 ? txt("→", "muted") : null,
      p === node
        ? txt(p.parent ? p.id : "主对话")
        : btn(p.parent ? p.id : "主对话", "tree.pick", ctx(tree, p), "et-link"),
    ]),
  );
}

function nodeList(tree, selected) {
  const active = pathToRoot(tree, selected)
    .slice(1)
    .find((p) => p.kind === "question");
  function visit(n, depth, isLast = true, lines = []) {
    const children = childrenOf(tree, n.id);
    const status =
      n.stage === "submitted"
        ? "待复核"
        : n.stage === "missing"
          ? "缺回执"
          : n.stage === "verified"
            ? "已复核"
            : "";
    const current = selected === n;
    const compactLabel = n.reference.history || "未命中";
    return [
      row(
        "et-item et-depth-" + Math.min(depth, 7) + (isLast ? "" : " et-continues"),
        lines.map((level) => txt("", "et-spine et-depth-" + level)),
        children.length
          ? btn("", "tree.fold", ctx(tree, n), "et-fold", n.closed ? "chevron-right" : "chevron-down", {
              label: (n.closed ? "展开" : "收起") + n.id + " 的分支",
              expanded: !n.closed,
            })
          : null,
        tap(
          "et-pick" + (current ? " et-current" : active === n ? " et-active" : ""),
          "tree.pick",
          ctx(tree, n),
          mark(n.kind),
          txt(n.question, "et-question-text"),
          status
            ? txt(
                status,
                "et-status " + (n.stage === "verified" ? "green" : n.stage === "missing" ? "red" : "blue"),
              )
            : null,
          txt(compactLabel, "et-history " + (n.reference.history ? "sub" : "amber")),
        ),
      ),
      n.closed
        ? null
        : children.map((c, i) =>
            visit(c, depth + 1, i === children.length - 1, !isLast && depth < 7 ? [...lines, depth] : lines),
          ),
    ];
  }
  return col(
    "et-side gap16",
    row(
      "between wrap",
      row("gap8", ico("network", 17), title("层级专家树", 3)),
      txt(
        (tree.runtime === "server" ? "服务器" : "PC A") + " · " + tree.nodes.length + " 个节点",
        "et-badge blue",
      ),
    ),
    row(
      "et-legend sub",
      row("gap6", mark("question"), "决策问题"),
      row("gap6", mark("plan"), "调研方案"),
      txt("历史成功 ID", "et-right"),
    ),
    box("et-list", visit(tree.nodes[0], 0)),
    row(
      "et-foot wrap between",
      txt(tree.reqId + " · " + tree.version, "muted small"),
      txt(tree.nodes.filter((item) => item.stage === "verified").length + " 项已复核", "muted small"),
    ),
  );
}

function nodeEditor(tree, n, catalog) {
  const ed = tree.editor;
  const input = (key, label, rows = 0) =>
    col(
      "gap4 et-field",
      txt(label, "sub small strong"),
      field(fieldKey(tree, n.id, key), ed.values[key], label, {
        label,
        maxLength: key === "newTitle" ? 150 : 500,
        multiline: !!rows,
        ...(rows ? { rows } : {}),
      }),
    );
  const add = ed.kind === "add";
  const method = ed.kind === "method";
  const controls = add
    ? [
        select(
          fieldKey(tree, n.id, "type"),
          ed.values.type,
          [
            ["question", "决策问题"],
            ["plan", "调研方案"],
          ],
          "派生类型",
        ),
        input("newTitle", "子题或方案名称"),
        txt("先查已复核的团队案例，未找到合适方法时会建立本地草稿。", "sub small"),
      ]
    : method
      ? [
          col(
            "gap4 et-field",
            txt("方法来源", "sub small strong"),
            select(
              fieldKey(tree, n.id, "caseId"),
              ed.values.caseId,
              [["", "本地草稿"], ...catalog.filter((c) => c.history).map((c) => [c.id, c.id + " · " + c.title])],
              "方法来源",
            ),
          ),
          input("condition", "适用条件", 2),
          input("method", "本次方法", 2),
          input("steps", "检查步骤，每行一步", 3),
          input("tools", "参考工具，用顿号分隔"),
          txt("修改只保存在此节点，原有复核将失效。", "sub small"),
        ]
      : [
          input("result", "本次回执编号、事实和待确认项", 3),
          txt("只将摘要交给上一级，原始明细保留在子会话。", "sub small"),
        ];
  return col(
    "et-editor gap12",
    title(add ? "派生子题" : method ? "完善本次方法" : "补充本次回执", 3),
    controls,
    row(
      "gap8",
      btn(add ? "派出子题" : method ? "保存修改" : "提交本次摘要", "tree.save", ctx(tree, n), "btn primary"),
      btn("取消", "tree.cancel", ctx(tree, n)),
    ),
  );
}
function siblingSummary(tree, n) {
  const parent = nodeOf(tree, n.parent);
  const nodes = childrenOf(tree, n.id);
  const group = nodes.length ? n : parent;
  const entries = childrenOf(tree, group?.id);
  if (!entries.length || (entries.length === 1 && !nodes.length)) return null;
  const label =
    tree.reqId === "PG-242" && group.id === "A-06" && entries.length === 2
      ? "运营专家核对两份回执"
      : group.role + "核对 " + entries.length + " 份回执";
  const focus = group === n ? entries.findIndex((c) => c.stage === "submitted") : entries.indexOf(n);
  const offset = tree.receiptOffset ?? Math.floor(Math.max(0, focus) / REVIEW_PAGE) * REVIEW_PAGE;
  const paging =
    entries.length > REVIEW_PAGE
      ? row(
          "wrap gap6",
          btn("上一组", "tree.offset", ctx(tree, n, { offset: offset - REVIEW_PAGE }), "btn quiet sm", "", {
            disabled: offset === 0,
          }),
          txt(
            1 + offset + "–" + Math.min(offset + REVIEW_PAGE, entries.length) + " / " + entries.length,
            "small sub",
          ),
          btn("下一组", "tree.offset", ctx(tree, n, { offset: offset + REVIEW_PAGE }), "btn quiet sm", "", {
            disabled: offset + REVIEW_PAGE >= entries.length,
          }),
        )
      : null;
  return col(
    "et-section gap16",
    title(label, 3),
    paging,
    entries.slice(offset, offset + REVIEW_PAGE).map((c) => {
      const accepted = c.stage === "verified";
      const missing = c.stage === "missing";
      const ready = c.stage === "submitted";
      const text =
        c.receipt?.summary ||
        (missing
          ? "缺少当前回执，需补证。"
          : tree.reqId === "PG-242" && c.id === "A-08"
            ? "等待采集窗口结束，按同一编号和事件名查证。"
            : c.question);
      const review = (accept) => ctx(tree, group, { childId: c.id, receipt: c.receipt.evidenceId, accept });
      return col(
        "gap8",
        tap(
          "et-receipt",
          "tree.pick",
          ctx(tree, c),
          ico(accepted ? "circle-check" : missing ? "circle-alert" : "inbox", 17, missing ? "amber" : "blue"),
          col(
            "gap4 grow",
            row("wrap gap6", txt(c.role + " · " + c.id, "sub"), ready ? tag("待复核", "blue") : null),
            txt(text),
          ),
          ico("chevron-right", 14, "muted"),
        ),
        ready && group === n
          ? row(
              "et-review wrap gap6",
              btn("复核并回传", "tree.review", review(true), "btn primary sm", "check"),
              btn("退回补证", "tree.review", review(false), "btn sm"),
            )
          : null,
      );
    }),
  );
}

function receipt(tree, n) {
  if (!n.receipt) return null;
  const parent = nodeOf(tree, n.parent);
  const verified = n.stage === "verified";
  return col(
    "et-section gap8",
    row("wrap gap8", title("本次摘要", 3), tag(verified ? "已复核" : "待复核", verified ? "green" : "blue")),
    txt(n.receipt.summary),
    txt("演练记录 " + n.receipt.evidenceId, "small muted"),
    verified
      ? txt("本次成功 ID " + n.receipt.history + " · " + n.receipt.reviewedBy + " 已复核", "small green")
      : null,
    verified
      ? null
      : parent
        ? btn("交给 " + parent.id + " 复核", "tree.pick", ctx(tree, parent), "btn primary", "corner-left-up")
        : btn(
            "主对话确认摘要",
            "tree.confirm",
            ctx(tree, n, { receipt: n.receipt.evidenceId }),
            "btn primary",
            "check",
          ),
  );
}

function nodeActions(tree, n) {
  const pending = childrenOf(tree, n.id).filter((c) => c.stage !== "verified");
  const missing = n.stage === "missing";
  const example = tree.reqId === "PG-242" && n.id === "A-08";
  const next = pending.find((c) => c.stage === "submitted") || pending[0];
  const proposed = n.proposed;
  return col(
    "gap12",
    n.stage === "verified"
      ? row(
          "wrap gap8",
          proposed
            ? tag("已提交团队复核", "green")
            : btn(
                n.reference.kind === "case" ? "提交案例修订" : "提交新案例",
                "case.propose",
                { nodeId: n.id },
                "btn primary",
                "arrow-up-right",
              ),
          btn("重新核验", "tree.missing", ctx(tree, n), "btn", "rotate-ccw"),
        )
      : n.stage === "submitted"
        ? null
        : pending.length
          ? next.stage === "submitted"
            ? null
            : btn("查看待核对的 " + next.id, "tree.pick", ctx(tree, next), "btn", "chevron-right")
          : col(
              "gap12",
              row(
                "et-hint start gap8",
                ico(missing ? "circle-alert" : "corner-left-up", 16),
                txt(
                  missing
                    ? "本次回执缺失，补齐后才能由上一级复核。"
                    : example
                      ? "明细留在子会话。采集专家交给运营专家复核，再由联调任务汇总。"
                      : "本次只提交核验摘要，须经上一级复核后才能沉淀案例。",
                ),
              ),
              row(
                "wrap gap8",
                btn(
                  example
                    ? "核对回执并逐级回传"
                    : childrenOf(tree, n.id).length
                      ? "汇总已复核回执"
                      : "模拟核对回执",
                  "tree.collect",
                  ctx(tree, n),
                  "btn primary",
                ),
                !missing ? btn("模拟回执缺失", "tree.missing", ctx(tree, n)) : null,
                !childrenOf(tree, n.id).length
                  ? btn("填写回执", "tree.result", ctx(tree, n), "btn quiet sm")
                  : null,
              ),
            ),
  );
}

function detail(req, tree, n, catalog) {
  const linked = n.reference.kind === "case";
  const unavailable = linked && !catalog.some((c) => c.id === n.reference.id);
  const editing = tree.editor?.nodeId === n.id;
  return col(
    "et-detail gap16",
    col(
      "gap8",
      row(
        "between gap8 wrap",
        row("gap6", mark(n.kind), txt(n.role + " · " + n.id, "sub")),
        btn("派子题", "tree.add", ctx(tree, n), "btn sm", "plus"),
      ),
      title(n.question, 2, "et-subject"),
      linked
        ? row(
            "gap8 wrap",
            btn(n.reference.id, "case.view", { id: n.reference.id }, "btn sm", "book-open", {
              disabled: unavailable,
            }),
            txt("历史成功 " + n.reference.history, "sub small"),
            unavailable ? tag("已下架", "amber") : null,
          )
        : row("wrap gap8", txt("未命中历史案例", "amber"), txt("本机草稿 " + n.reference.id, "small muted")),
      n.runId ? txt("运行 " + n.runId, "sub small") : null,
      box("et-method", txt("本次方法", "strong"), txt(n.plan.method)),
      lineage(tree, n),
    ),
    editing ? nodeEditor(tree, n, catalog) : [receipt(tree, n), siblingSummary(tree, n), nodeActions(tree, n)],
    !editing
      ? col(
          "et-section gap12",
          row(
            "between wrap",
            title("方法与工具", 3),
            btn("完善方法", "tree.method", ctx(tree, n), "btn quiet sm", "pencil"),
          ),
          txt(n.plan.condition, "sub"),
          col(
            "gap6",
            n.plan.steps.map((step, i) => txt(i + 1 + ". " + step)),
          ),
          row(
            "gap6 wrap",
            n.plan.tools.map((tool) => tag(tool)),
          ),
          row(
            "wrap",
            btn(
              "查看会话",
              "tab.open",
              { id: req.id, kind: "session", key: tree.runtime === "server" ? "server" : "main" },
              "btn sm",
              "messages-square",
            ),
            n.parent
              ? btn("返回上一级", "tree.pick", ctx(tree, nodeOf(tree, n.parent)), "btn quiet sm", "corner-left-up")
              : null,
            btn(
              "节点记录",
              "tree.log",
              ctx(tree, n),
              "btn quiet sm",
              tree.showLog ? "chevron-down" : "chevron-right",
              { expanded: !!tree.showLog },
            ),
          ),
          tree.showLog
            ? col(
                "et-logs gap6",
                txt("演练分支 " + n.threadId, "small muted"),
                n.records.map((r) => row("start", txt(r.at, "small muted"), txt(r.text, "sub small"))),
              )
            : null,
        )
      : null,
  );
}

/** All expansion, delegation, review and evidence controls emit catalog actions. */
export function treeView(req, tree, catalog = caseBook) {
  if (!sameWorkspace(req, tree)) return txt("树与当前工作区或版本不匹配，请重新打开会话。", "red");
  const selected = nodeOf(tree, tree.selected);
  return box("expert-tree", box("et-layout", nodeList(tree, selected), detail(req, tree, selected, catalog)));
}
