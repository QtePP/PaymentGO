import { tabletView } from "./tablet.mjs";
import { acceptancePanel } from "./acceptance.mjs";
import { distributionPanel } from "./distribution.mjs";
import { topicByCase } from "../logic/hiboard.mjs";
import { rehearsal } from "../logic/distribution.mjs";
import catalog from "../ontology/catalog.json" with { type: "json" };
import report from "../ontology/results.json" with { type: "json" };
import captured from "../fixtures/runtime-replay.json" with { type: "json" };
import { col, row, box, title, txt, tap, btn, ico, tag, field, select, head, empty, check } from "./dsl.mjs";
import { segmented } from "./board.mjs";
import { replayDecision, transferableSteps } from "../logic/knowledge.mjs";
import { recipe, allCases, toolSet } from "../logic/routing.mjs";

const aliases = {
  Claim: "领奖 领券 领取编号 领用",
  Request: "重试 调用 接口",
  Issuance: "发放明细 权益 入账",
  SuccessEvent: "成功打点 上报 采集",
  MethodStep: "核验步骤 工作流",
  ToolReceipt: "回执 调用结果",
};
const className = (key) => catalog.classes.find((c) => c.id === key)?.label || key;
const countsLabels = { requests: "请求次数", issuances: "发券流水", successEvents: "成功事件" };
const captureValid =
  report.iri === catalog.iri &&
  report.version === catalog.version &&
  report.source.sessionId === captured.sessionId;
const knownConditions = {
  Claim: "先确认领取编号和业务窗口。关联键不一致时不合并统计。",
  Request: "每次重试可产生独立请求。请求数无法直接回答发放了几份权益。",
  Issuance: "按发券流水核对实际权益，一次领取对应多笔流水时暂停验收。",
  SuccessEvent: "先判断原始事件，再查汇总去重。采集重复不等于报表重复。",
  CaseVersion: "固定案例版本，带入检查步骤与受管工具。旧结果仅用于追溯。",
  ExpertNode: "每个节点关联一个案例版本或草稿。有本轮证据时，逐级复核后再提交。",
};
function chip(key, active) {
  return tap(
    "onto-chip " + (active ? "on" : ""),
    "onto.class",
    { key },
    ico(active ? "circle-dot" : "circle", 13),
    txt(className(key)),
  );
}
function conceptView(db, s) {
  const selected =
    catalog.classes.find((c) => c.id === s.ontoConcept) ||
    catalog.classes.find((c) => c.id === "Claim") ||
    catalog.classes[0];
  const paths = catalog.relations.filter((edge) => edge.from === selected.id || edge.to === selected.id);
  const entries = allCases(db).filter((e) => transferableSteps(e, recipe(e)).terms.includes(selected.id));
  const q = (s.ontoQuery || "").trim().toLowerCase();
  const visible = catalog.classes.filter((c) =>
    [c.id, c.label, c.description, aliases[c.id] || ""].join(" ").toLowerCase().includes(q),
  );
  return box(
    "onto-main",
    col(
      "onto-nav panel gap12",
      row("between", title("概念", 3), tag(catalog.classes.length)),
      field("onto.query", s.ontoQuery || "", "按概念、别名或 ID 筛选", {
        inputType: "search",
        maxLength: 80,
      }),
      col(
        "onto-class-list gap4",
        visible.length
          ? visible.map((c) =>
              tap(
                "onto-class " + (c.id === selected.id ? "on" : ""),
                "onto.class",
                { key: c.id },
                txt(c.label, "strong"),
                txt(c.id, "mono muted small"),
              ),
            )
          : txt("没有找到对应概念", "small muted"),
      ),
    ),
    col(
      "gap16",
      col(
        "panel gap16",
        row(
          "between wrap",
          row("gap8", ico("network", 18, "blue"), title(selected.label, 2), tag(selected.id, "blue")),
          txt("OWL 2 · v" + catalog.version, "muted mono small"),
        ),
        txt(selected.description || knownConditions[selected.id] || "查看本体中该实体的关系与证据。", "sub"),
        paths.length
          ? col(
              "onto-map gap12",
              paths.map((rel) =>
                row(
                  "onto-route",
                  chip(rel.from, rel.from === selected.id),
                  col(
                    "onto-relation gap0",
                    txt(rel.label || rel.id, "small"),
                    box("edge-line"),
                    txt(rel.id, "mono small muted"),
                  ),
                  chip(rel.to, rel.to === selected.id),
                ),
              ),
            )
          : txt("当前定义未包含直接的对象关系。", "muted small"),
        knownConditions[selected.id] &&
          row("hint start", ico("lightbulb", 17), txt(knownConditions[selected.id])),
        row(
          "wrap",
          btn("用 DSH 轨迹核对", "onto.mode", { key: "proof" }, "btn primary", "route"),
          btn("导出 OWL", "onto.export", {}, "btn", "download"),
        ),
      ),
      col(
        "panel",
        row("between", title("相关专家经验", 3), tag(entries.length)),
        entries.length
          ? entries.map((c) =>
              tap(
                "route-row",
                "case.view",
                { id: c.id },
                tag(c.id, "blue"),
                txt(c.title, "grow"),
                txt(c.history, "mono small muted"),
                ico("chevron-right", 14),
              ),
            )
          : txt("尚无直接关联的已复核方法，可以在专家树中补充。", "sub"),
      ),
    ),
  );
}
function proofs(s) {
  const active = report.runs.find((r) => r.turn === s.ontoTurn) || report.runs[0];
  const source = captured.records.find((r) => r.requestId === active.requestId);
  const tool = source?.trajectory?.find((e) => e.callId === active.callId && e.type === "tool/result");
  const known = source && tool && captureValid && active.seq === tool.seq && active.ok === tool.ok;
  const result = replayDecision(active.counts);
  return col(
    "gap16",
    row(
      "wrap",
      report.runs.map((r) =>
        btn("第 " + r.turn + " 轮 · " + r.decision, "onto.turn", { turn: r.turn }, "btn", "", {
          pressed: r.turn === active.turn,
        }),
      ),
    ),
    !known
      ? empty("轨迹与本体报告不匹配", "请更新验证报告。")
      : box(
          "onto-proof",
          col(
            "panel gap16",
            row("between wrap", title("同一领取编号下的核验", 2), tag("隔离 DSH · 录制回放", "blue")),
            txt(source.text, "sub"),
            box(
              "onto-counts",
              Object.entries(countsLabels).map(([key, label]) =>
                col(
                  "gap4",
                  txt(label, "sub small"),
                  txt(active.counts[key] ?? "未知", "onto-value"),
                  txt(key, "mono muted small"),
                ),
              ),
            ),
            col(
              "onto-verdict " + (result.tone || "amber"),
              row("gap8", ico("circle-alert", 17), title(active.decision, 3)),
              txt(active.reason),
              active.gaps.map((t) => txt(t, "small")),
            ),
            row(
              "wrap",
              btn(
                "查看本轮工具回执",
                "replay.open",
                { mode: "trace", requestId: active.requestId },
                "btn primary",
                "route",
              ),
              btn("查看案例 " + active.caseId, "case.view", { id: active.caseId }, "btn", "book-open"),
            ),
            txt("案例与回放为复核演示关联。原始调用只保留了计数，没有补造流水明细。", "small muted"),
          ),
          col(
            "panel gap16",
            title("证据与规则", 3),
            [
              ["数据来源", "DSH " + report.source.version],
              ["工具调用", tool.tool],
              ["事件序号", String(active.seq)],
              ["SHACL 校验", active.conforms ? "所需字段齐全" : "缺少必要凭证"],
              ["验收", "仍需人工确认"],
            ].map(([k, v]) => row("between", txt(k, "sub"), txt(v, "strong"))),
            txt(active.callId, "mono small muted"),
            title("复核问题", 3),
            report.checks.map((q) =>
              row(
                "start gap8",
                ico(q.passed ? "circle-check" : "circle-alert", 16, q.passed ? "green" : "amber"),
                txt(q.question, "sub small"),
              ),
            ),
            btn("导出验证结果", "onto.report", {}, "btn sm", "download"),
          ),
        ),
  );
}
function sandbox(s) {
  const data = s.exampleCounts ?? { requests: "2", issuances: "1", successEvents: "2" };
  const normalized = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, /^\d+$/.test(v) ? Number(v) : null]),
  );
  const verdict = replayDecision(normalized);
  return col(
    "panel gap16",
    row("between wrap", title("试算一笔领取", 2), tag("本地规则试算 · 不写入证据", "amber")),
    txt(
      "假设同一领取编号、同一业务窗口且来源可信。修改独立流水和事件数量，或清空一个字段模拟回执缺失。",
      "sub",
    ),
    box(
      "onto-counts",
      Object.entries(countsLabels).map(([key, label]) =>
        col("gap8", txt(label, "strong"), field("onto." + key, data[key], "缺失", { maxLength: 6, label })),
      ),
    ),
    row(
      "wrap",
      btn("同次重试", "onto.example", { key: "one" }, "btn"),
      btn("缺少发券回执", "onto.example", { key: "gap" }, "btn"),
      btn("两笔独立流水", "onto.example", { key: "two" }, "btn"),
    ),
    col(
      "onto-verdict " + verdict.tone,
      title(verdict.decision, 2),
      txt("本地试算只解释判定条件。正式核验要取得同轮次目标回执并复核来源。"),
    ),
    btn("对照已验证样例", "onto.mode", { key: "proof" }, "btn left quiet link", "arrow-right"),
  );
}
export function ontologyView(db, s, tabs) {
  const mode = s.ontoPage || "model";
  const corpus = s.ontoScope || "distribution";
  const captions = {
    tablet: ["负一屏 · 平板观察", "对照实际控件结构，区分看见页面、真实到达和业务上报。"],
    distribution: ["负一屏分发与到达", "从展示到落地，按同一轮分发的回执逐项核对。"],
    acceptance: ["通勤卡片端云验收", "从需求口径生成检查方法，用反例验证它能否识别错误。"],
    coupon: ["交付与领券本体", "按概念找关系，用本轮证据验证，再决定是否复用。"],
  };
  const facts = corpus === "distribution" ? rehearsal : catalog;
  const summary =
    corpus === "tablet"
      ? "6 个实测时刻 · 2 条入口路径"
      : corpus === "acceptance"
        ? "6 个概念 · 9 条关系 · v1.0.0"
        : facts.classes.length +
          " 个概念   ·   " +
          facts.relations.length +
          " 条关系   ·   v" +
          facts.version;
  return col(
    "onto-wrap gap20",
    head(...captions[corpus], tabs),
    row(
      "between wrap",
      segmented(
        [
          ["distribution", "负一屏分发", "layers"],
          ["tablet", "平板观察", "tablet"],
          ["acceptance", "通勤验收", "clipboard-check"],
          ["coupon", "领券核验", "ticket"],
        ],
        corpus,
        "onto.scope",
      ),
      txt(summary, "small sub"),
    ),
    corpus === "coupon" &&
      row(
        "between wrap",
        segmented(
          [
            ["model", "概念与关系", "network"],
            ["proof", "证据核验", "badge-check"],
            ["try", "交互试算", "sliders-horizontal"],
          ],
          mode,
          "onto.mode",
        ),
      ),
    corpus === "tablet"
      ? tabletView(s)
      : corpus === "distribution"
        ? distributionPanel(db, s)
        : corpus === "acceptance"
          ? acceptancePanel(db, s)
          : mode === "model"
            ? conceptView(db, s)
            : mode === "proof"
              ? proofs(s)
              : sandbox(s),
  );
}
export function ontologyAction(s, name, c) {
  if (name === "onto.scope") {
    s.ontoScope = c.key;
    s.acceptanceExample = "current";
  }
  if (name === "onto.show-distribution") s.ontoScope = "distribution";
  if (name === "onto.group" || name === "onto.show-distribution") {
    s.hiGroup = c.id;
    s.hiRun = null;
    s.hiRelation = null;
  }
  if (name === "onto.example-run") s.hiRun = c.id;
  if (name === "onto.relation") s.hiRelation = c.id;
  if (name === "onto.class") {
    s.ontoScope = "coupon";
    s.ontoConcept = c.key;
    s.ontoQuery = "";
    s.ontoPage = "model";
  }
  if (name === "onto.mode") s.ontoPage = c.key;
  if (name === "onto.turn") s.ontoTurn = c.turn;
  if (name === "onto.example")
    s.exampleCounts = {
      requests: "2",
      issuances: c.key === "gap" ? "" : c.key === "one" ? "1" : "2",
      successEvents: "2",
    };
  if (name === "onto.field") {
    const key = c.field.split(".")[1];
    if (key === "query") s.ontoQuery = c.value;
    else if (Object.hasOwn(countsLabels, key)) {
      s.exampleCounts ??= { requests: "2", issuances: "1", successEvents: "2" };
      s.exampleCounts[key] = c.value;
    }
  }
}
export function reasoningGuide(entry, method) {
  const result = transferableSteps(entry, method);
  const topic = topicByCase(entry.id);
  const reviewed = report.methods.find((m) => m.caseId === entry.id && m.history === entry.history);
  if (reviewed) {
    result.condition = reviewed.condition;
    result.caveat = reviewed.exception;
  }
  return col(
    "knowledge-method gap12",
    row("between wrap", title("专家经验 · 判断依据", 3), tag(entry.history, "blue")),
    col("gap4", txt("适用条件", "small muted"), txt(result.condition)),
    row(
      "wrap gap6",
      topic
        ? btn(
            "核对" + topic.topic + "分发规则",
            "knowledge.view",
            { ref: "OWL-HIBOARD", reqId: topic.reqId },
            "btn sm",
            "network",
          )
        : /^C(138|152) /.test(entry.id)
          ? btn("核对端云验收规则", "knowledge.view", { ref: "OWL-ACCEPTANCE" }, "btn sm", "network")
          : result.terms.map((key) => btn(className(key), "onto.class", { key }, "btn sm", "network")),
    ),
    ...entry.steps.map((text, i) =>
      row("start gap8", txt(String(i + 1).padStart(2, "0"), "ab-index"), txt(text, "sub")),
    ),
    row("hint warn start", ico("circle-alert", 15), txt(result.caveat, "small")),
    btn("映射为本体实例", "onto.map", { id: entry.id }, "btn left sm", "network"),
  );
}
export const validationSnapshot = report;
export function mappingEditor(d) {
  return col(
    "gap12",
    row("wrap", tag(d.id, "blue"), tag(d.history), txt(d.title, "strong")),
    txt(
      d.suggested
        ? "请核对建议映射。可以选择其他工具，并保留案例原有的适用范围。"
        : "已按本体中的案例版本填入建议工具。每一步都可重新核对。",
      "sub small",
    ),
    col("soft-block gap6", title("适用条件", 4), txt(d.condition), title("例外", 4), txt(d.exception)),
    d.steps.map(({ text, tool }, i) =>
      row(
        "wrap",
        txt(i + 1 + ". " + text, "grow"),
        select(
          "mapping." + i,
          tool,
          [["", "请选择工具"], ...Object.entries(toolSet)],
          "第 " + (i + 1) + " 步工具",
        ),
      ),
    ),
    check("已核对每项映射。仅导出核验方法，不带入本次签收结果。", d.accepted, "bind.consent"),
    row(
      "end",
      btn("取消", "modal.close"),
      btn("导出语义包", "onto.map-save", {}, "btn primary", "download", {
        disabled: !d.accepted || d.steps.some((step) => !step.tool),
      }),
    ),
  );
}
