import { topicByReq, topicByCase } from "./hiboard.mjs";

/** A binding selects reviewed collections. PRD and SE references stay in the artifact model. */
export const caseSources = [
  {
    ref: "KB-PAY",
    label: "支付与权益核验",
    topics: ["C120", "C67", "C19", "C42", "C29", "C20", "C94", "C146", "C86", "C95"],
    summary: "领取、发券、退款与重试，保留历史复核步骤和例外。",
  },
  {
    ref: "KB-QA",
    label: "端云验证与交付",
    topics: ["C138", "C53", "C56", "C34", "C152", "C163", "C67"],
    summary: "真机、缓存、构建对齐与云龙用例核验。",
  },
  {
    ref: "KB-METRICS",
    label: "打点与运营经验",
    topics: ["C86", "C95", "C94", "C19", "C29", "C20"],
    summary: "按实际发生顺序核对曝光、去重、重报、漏报与汇总。",
  },
  {
    ref: "KB-BOTS",
    label: "Bot 调度与送达",
    topics: ["C71", "C53", "C163", "C34"],
    summary: "PC 离线、任务接单、投递、补发与人工确认。",
  },
  {
    ref: "KB-HIBOARD",
    label: "负一屏分发经验",
    topics: ["C171", "C172", "C173"],
    summary: "游戏落地、元服务重试与内容分发。按卡位、展示实例和目标回执复核。",
  },
].map((v) => ({ ...v, version: "1.0", kind: "knowledge", source: "案例库" }));
export const semanticSource = {
  ref: "OWL-DELIVERY",
  iri: "https://paymentgo.example/ontology/delivery",
  version: "1.0.0",
  kind: "knowledge",
  source: "业务本体 · OWL",
  label: "交付与领券语义",
  summary: "区分领取、请求、发券流水、成功事件与核验凭证，限定专家经验的适用边界。",
};
export const acceptanceSource = {
  ref: "OWL-ACCEPTANCE",
  iri: "https://paymentgo.example/ontology/acceptance",
  version: "1.0.0",
  kind: "knowledge",
  source: "业务本体 · OWL",
  label: "负一屏端云验收",
  summary: "按 PRD 修订关联通勤缓存时限、云龙回读、实跑用例与端侧打点。PG-248 可复算。",
};
export const distributionSource = {
  ref: "OWL-HIBOARD",
  iri: "https://paymentgo.example/ontology/hiboard",
  version: "1.0.0",
  kind: "knowledge",
  source: "业务本体 · OWL",
  label: "负一屏分发与到达",
  summary: "将推荐、卡位、曝光、点击、目标与真实到达分别建模。覆盖游戏、元服务和内容分发。",
};
export const knowledgeOptions = [...caseSources, distributionSource, semanticSource, acceptanceSource];
export function recommendedKnowledge(req) {
  if (topicByReq(req.id) || /游戏推荐|元服务|内容分发/.test(req.title))
    return [caseSources[4], distributionSource];
  const billing = ["支付结果", "钱包", "风控"].includes(req.service);
  const library = /打点|曝光|上报/.test(req.title)
    ? caseSources[2]
    : /投递|日报|巡检/.test(req.title)
      ? caseSources[3]
      : billing
        ? caseSources[0]
        : caseSources[1];
  return [library, req.id === "PG-248" ? acceptanceSource : semanticSource];
}
export function boundKnowledge(req) {
  if (!req.assets) return recommendedKnowledge(req);
  return req.assets.items
    .filter((it) => it.kind === "knowledge")
    .map((it) => knowledgeOptions.find((lib) => lib.ref === it.ref && lib.version === it.version))
    .filter(Boolean);
}
export function usesOntology(req, source) {
  return boundKnowledge(req).some((it) => it.iri && (!source || it.iri === source.iri));
}
export function accepts(lib, entry) {
  if (!lib?.topics) return false;
  return entry.library ? entry.library === lib.ref : lib.topics.includes(entry.id.split(" ")[0]);
}
export function scopeCatalog(req, list) {
  if (!req) return [];
  const sources = boundKnowledge(req);
  return list.filter((item) => sources.some((lib) => accepts(lib, item)));
}
export function transferableSteps(entry, method) {
  return {
    condition: entry.condition || method.condition,
    terms: topicByCase(entry.id)
      ? []
      : [
          ...new Set(
            method.tools.flatMap(
              (t) =>
                ({
                  logs: ["Claim", "Request"],
                  ledger: ["Claim", "Issuance"],
                  events: ["SuccessEvent", "CountEvidence"],
                  device: ["Evidence"],
                  report: ["Run", "ToolReceipt"],
                  api: ["Run", "ToolReceipt"],
                  story: ["Requirement"],
                  deploy: ["Requirement", "Run"],
                })[t] || [],
            ),
          ),
        ],
    observations: entry.steps,
    caveat:
      entry.exception ||
      (/发券|领取|权益|上报/.test(entry.title)
        ? "必须关联到同一次领取。缺少流水、关联键或完整窗口时，应先补证。"
        : "本次版本、目标或凭证不符时先补证。历史成功不代替签收。"),
  };
}
/** Closed, reviewed decision on complete observations only. No missing count becomes zero. */
export function replayDecision({ requests, issuances, successEvents } = {}) {
  if (!requests || ![requests, issuances, successEvents].every((n) => Number.isSafeInteger(n) && n >= 0))
    return { code: "EVIDENCE_REQUIRED", decision: "待补证", tone: "amber" };
  if (issuances > 1) return { code: "MULTIPLE_ISSUANCES", decision: "疑似重复发券，阻断验收", tone: "red" };
  if (issuances === 1 && successEvents > 1)
    return { code: "DUPLICATE_EVENT", decision: "重复上报", tone: "amber" };
  if (issuances !== 1 || successEvents !== 1)
    return { code: "EVIDENCE_REQUIRED", decision: "需核对业务范围和证据", tone: "amber" };
  return { code: "COUNTS_ALIGNED", decision: "计数一致，待人工复核", tone: "green" };
}
export function explanationBlocks(req, question, toolResult) {
  if (!usesOntology(req, semanticSource)) return [];
  const direct = /本体|ontology|\bowl\b/i.test(question);
  if (!direct && !/领券|发券|领取编号|重报|成功事件/.test(question)) return [];
  if (!direct && req.service !== "支付结果") return [];
  const outcome = toolResult?.tool === "pg_coupon_check" && toolResult.ok ? toolResult.output : null;
  const verdict = outcome ? replayDecision(outcome) : null;
  return [
    {
      type: "heading",
      title: "本体依据 · 领取与发券",
      body: "一次领取可产生多次请求。按领取编号关联后，分别统计独立流水和事件。",
    },
    {
      type: "steps",
      items: [
        { label: "限定范围", value: "同一次领取", sub: "先确认领取编号与采集窗口。" },
        {
          label: "核对实际权益",
          value: outcome ? outcome.issuances + " 笔" : "待补证",
          sub: "用发券流水核对权益，重试请求数不能替代发券数。",
        },
        {
          label: "核对埋点",
          value: outcome ? outcome.successEvents + " 条" : "待补证",
          sub: "原始事件与汇总数据分开核验。",
        },
      ],
    },
    {
      type: "note",
      tone: verdict?.tone || "amber",
      text: verdict?.decision || "没有本轮完整凭证，当前只提供核验方法。",
    },
  ];
}
