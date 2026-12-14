import { phoneProfile, topicOf } from "./phone-catalog.mjs";
import { cleanBlocks, parsePanel, blockSurface, isPanelText } from "./panels.mjs";
import { inferBlocks } from "./auto-blocks.mjs";
import { cacheLimit, durationLabel } from "./limits.mjs";
import { stages } from "./domain.mjs";

const concepts = {
  price: ["支付结果页", "优惠与结果表达", "−¥20", "优惠到手", ["券后价口径", "失败重试", "状态反馈"], "green"],
  risk: [
    "风控确认",
    "风险分级与打扰平衡",
    "中风险",
    "登录保护",
    ["分级提醒", "高风险强确认", "通知时机"],
    "amber",
  ],
  commute: ["通勤卡片", "弱网与缓存时效", "32 分钟", "通勤预计", ["时限提示", "到期降级", "恢复刷新"], "blue"],
  coupon: ["领券重试", "重试与实际权益", "1 笔", "发券流水", ["弱网重试", "成功页", "事件去重"], "green"],
  wallet: ["钱包乘车码", "离线与弱网可用", "离线", "乘车场景", ["弱网可用", "离线补登", "流水核对"], "blue"],
  service: ["服务分发", "服务入口与触达", "直达", "服务卡片", ["跳转完整", "曝光去重", "服务可达"], "purple"],
  metrics: ["端云核验", "端云证据核对", "逐项", "核对序列", ["对应关系", "去重规则", "差异复核"], "amber"],
};
export const phase = { discover: "澄清", design: "方案", build: "实现", verify: "验证", release: "交付" };
export const sceneKey = (req) => [req.stage, req.revision ?? 1].join("-");
export const modelId = (req) => "scene-" + req.id.toLowerCase() + "-" + sceneKey(req);
export function currentScene(ws, req) {
  ws.scenes ??= {};
  return (ws.scenes[sceneKey(req)] ??= { interaction: {}, work: {}, preview: {}, custom: null });
}
export function metadata(req, ws) {
  const spec = phoneProfile(req, ws.proto);
  const [name, headline, value, caption, tags, tone] = concepts[spec.key] || [
    spec.name,
    topicOf(req),
    spec.variants[spec.index],
    "当前场景",
    spec.variants.slice(0, 3),
    ["blue", "teal", "amber", "purple", "green"][Object.keys(stages).indexOf(req.stage)],
  ];
  return { spec, name, headline, value, caption, tags, tone };
}
function stageTool(req, ws, db) {
  const n = req.acceptance.length,
    reviewed = db.reviews[req.id],
    story = req.baseline?.storyDone || [];
  const issueCount = db.issues.filter((i) => i.reqId === req.id && i.status !== "done").length;
  const active = ws.proto,
    profile = phoneProfile(req, active);
  const overview = {
    discover: [
      "原型与需求澄清",
      "挑选方案并调整预览，再把决定写回需求。",
      "prototype",
      [
        ["方案", profile.variants.join(" / "), profile.variants.length + " 个方向"],
        ["验收口径", n + " 条", active ? "草稿已保存" : "待确认"],
      ],
    ],
    design: [
      "SE · 测试方案",
      "把验收口径拆成检查点、测试范围与端云分工。",
      "artifacts",
      [
        ["验收口径", n + " 条 → " + (n + 2) + " 个检查点", "已映射"],
        ["测试范围", "主流程 / 边界条件 / 回滚", "已列出"],
        ["端云分工", "端侧 · 云侧 · 测试", "已分配"],
      ],
    ],
    build: [
      "端云实现进度",
      "保留各自的提交记录，并行核对依赖。",
      "artifacts",
      [
        ["ArkTS", "端侧 Story", story.filter((k) => k.startsWith("client")).length + " / 3"],
        ["Java", "云侧 Story", story.filter((k) => k.startsWith("server")).length + " / 3"],
        ["外部依赖", req.signal, req.health === "blocked" ? "待协作" : "跟进中"],
      ],
    ],
    verify: [
      "端云测试验收",
      "分别确认端侧操作、打点、云侧用例回读和实跑目标。",
      "evidence",
      [
        ["真机回执", reviewed?.deviceRun || "待核验", reviewed?.deviceRun ? "已回传" : "可预演"],
        [
          "云龙 APITest",
          reviewed?.stale ? "口径已变更" : "推送内容 / 执行结果",
          reviewed?.confirmed ? "已复核" : "待核验",
        ],
        ["测试签收", reviewed?.confirmedBy || "等待人工复核", reviewed?.confirmed ? "已确认" : "未签收"],
      ],
    ],
    release: [
      "交付回看",
      "核对版本变化、遗留事项与可复用方法。",
      "trace",
      [
        ["需求版本", req.version, "R" + (req.revision ?? 1)],
        ["待跟踪", issueCount + " 个 Issue", req.signal],
        ["归档", ws.history.length + " 条工作区记录", "可回看"],
      ],
    ],
  };
  const [label, body, target, items] = overview[req.stage];
  return {
    type: "tool",
    title: label,
    body,
    target,
    items: items.map(([label, value, sub]) => ({ label, value, sub })),
  };
}
function hero(req, ws) {
  const m = metadata(req, ws);
  return {
    type: "hero",
    tone: m.tone,
    badge: "模板 · " + m.name,
    title: m.headline,
    value: m.value,
    caption: m.caption,
    tags: m.tags,
    body: phase[req.stage] + "布局 · " + req.version + " · " + req.owner,
  };
}
function activity(req, ws) {
  const revisions = req.baseline?.revisions;
  const entries = revisions
    ? revisions.map((rev, i) => ({ label: "R" + (i + 1), value: req.version, sub: rev[0] })).reverse()
    : req.versions?.map((row) => ({ label: row.v, value: row.time, sub: row.note })) || [
        { label: req.version, value: req.updated, sub: req.signal },
      ];
  return { type: "versions", title: "版本记录", items: entries.slice(0, 5) };
}
function owners(req) {
  return {
    type: "people",
    title: "端云分工",
    items: [
      { label: "端侧", value: "李沐", sub: req.stage === "design" ? "页面状态、打点与反馈" : "ArkTS · 真机联调" },
      { label: "云侧", value: "顾川", sub: req.stage === "design" ? "接口与分支约束" : "Java · 服务回执" },
      { label: "复核", value: "沈越", sub: "核对本轮测试凭证" },
    ],
  };
}
const checkItems = (req) => ({
  type: "checklist",
  title: "验收口径 · " + req.acceptance.length + " 条",
  items: req.acceptance,
  checked: [],
});
const compare = (req) => ({
  type: "choice",
  title: "候选方向",
  items: phoneProfile(req).variants.map((label) => ({ label, detail: "查看当前方案" })),
});
const evidence = (req) => ({
  type: "steps",
  title: "证据进度",
  items: ["产品需求与验收口径", "SE 方案", "端侧提交", "云侧回执", "测试复核记录"].map((label, i) => ({
    label,
    value: i < req.evidenceDone ? "样例已收" : "待补充",
  })),
});
/** Recombine modules when facts, revision, explicit overrides or delivery phase change. */
export function overviewBlocks(db, req, ws) {
  const state = currentScene(ws, req);
  if (state.custom) return state.custom;
  const parts = [hero(req, ws), stageTool(req, ws, db)];
  const checks = checkItems(req),
    team = owners(req);
  if (req.health === "blocked")
    parts.push({ type: "note", tone: "amber", title: "外部依赖", text: req.next?.desc || req.signal });
  if (req.stage === "build")
    parts.push({
      type: "metrics",
      items: [
        {
          label: "待处理",
          value: db.issues.filter((i) => i.reqId === req.id && i.status === "todo").length + " 项",
        },
        { label: "Story", value: (req.baseline?.storyDone?.length || 0) + " / 6" },
        { label: "测试设计", value: (req.baseline?.checks?.length || 0) + " / 4" },
      ],
    });
  if (req.stage === "verify") {
    const ev = db.reviews[req.id];
    parts.push({
      type: "table",
      title: "验收条件与本轮结果",
      columns: ["核对项", "当前修订", "状态"],
      rows: [
        [
          "端侧",
          ev?.deviceRun || "独立操作序列",
          ev?.device && ev.device !== "matched" ? "有差异" : ev?.confirmed ? "已复核" : "待核验",
        ],
        [
          "云侧",
          "目标用例与断言",
          ev?.stale ? "需重跑" : ev?.cloud && ev.cloud !== "passed" ? "待查" : ev?.confirmed ? "已复核" : "待核验",
        ],
        ["人工签收", "R" + (req.revision || 1), ev?.confirmedBy || "待签收"],
      ],
    });
  }
  if (req.stage === "release") parts.push(activity(req, ws));
  parts.push({ type: "split", cols: [[checks], [team]] });
  if (req.stage === "discover" && !req.next && !req.proto) parts.push(compare(req));
  parts.push({
    type: "split",
    cols: [
      [{ type: "heading", title: "需求摘要", body: req.summary }],
      [req.stage === "release" ? evidence(req) : activity(req, ws)],
    ],
  });
  return cleanBlocks(parts);
}
export function workBlocks(req, ws) {
  const profile = phoneProfile(req, ws.proto);
  if (req.stage === "design") {
    const scopes = ["主流程", "边界条件", "回滚与异常"];
    const planned = checkItems(req);
    planned.title = "检查点清单";
    const ready = req.baseline?.checks;
    planned.checked = ready?.length === 4 ? planned.items.map((_, i) => i) : [];
    return cleanBlocks([
      { type: "heading", title: "SE · 测试方案", body: "勾选检查点并调整测试范围。确认前可以在对话里补充条件。" },
      planned,
      { type: "checklist", title: "测试范围", items: scopes, checked: [0, 1, 2] },
      owners(req),
    ]);
  }
  if (req.stage === "discover")
    return cleanBlocks([
      {
        type: "choice",
        title: "选择一个原型方向",
        items: profile.variants.map((label) => ({ label, detail: profile.name })),
        selected: profile.index,
      },
      checkItems(req),
    ]);
  if (req.stage === "build")
    return cleanBlocks([owners(req), stageTool(req, ws, { issues: [], reviews: {} }), checkItems(req)]);
  if (req.stage === "verify")
    return cleanBlocks([
      checkItems(req),
      evidence(req),
      { type: "note", text: "是否通过以当前需求下的测试验收与人工签收为准。" },
    ]);
  return cleanBlocks([activity(req, ws), evidence(req)]);
}
export function evidenceBlocks(req, db) {
  const review = db.reviews[req.id];
  const e = evidence(req);
  if (review?.stale) e.items.slice(2).forEach((item) => (item.value = "需重新复测"));
  if (review?.confirmed) e.items.at(-1).value = "已确认 · " + review.confirmedBy;
  return cleanBlocks([
    e,
    { type: "note", tone: "blue", text: "计数只记录材料进度。通过状态需同时核对本版证据和人工确认。" },
  ]);
}
export function parseInput(input, prior) {
  const text = typeof input === "string" ? input.trim() : JSON.stringify(input);
  if (!text || text.length > 48000) throw Error("请输入 1 到 48,000 个字符");
  const likelyWire = /["'](?:createSurface|updateDataModel|updateComponents|deleteSurface)["']\s*:/.test(text);
  const model = /^\s*\{\s*"blocks"\s*:\s*\[/.test(text);
  if (likelyWire || model) return parsePanel(input, /["']createSurface["']\s*:/.test(text) ? undefined : prior);
  if (/^\s*[[{]/.test(text)) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw Error("数据不是有效 JSON，请检查引号、括号或逗号。");
    }
    if (
      Array.isArray(parsed) &&
      parsed.length &&
      parsed.every(
        (b) =>
          b &&
          typeof b.type === "string" &&
          [
            "choice",
            "note",
            "metrics",
            "table",
            "heading",
            "chart",
            "checklist",
            "steps",
            "bullets",
            "pairs",
            "split",
            "hero",
          ].includes(b.type),
      )
    )
      return { blocks: cleanBlocks(parsed) };
  }
  return { blocks: cleanBlocks(inferBlocks(input)) };
}
export function generateReply(query, req, method, prior) {
  if (isPanelText(query) || /^(?:# |\* |\d+\. |生成看板[\s：:])/.test(query)) {
    const source = query.replace(/^生成看板[\s：:]+/, "");
    return parseInput(source, prior);
  }
  if (/验收|口径|检查点|核验清单/.test(query)) {
    return {
      blocks: cleanBlocks([
        checkItems(req),
        ...(req.service === "负一屏" && req.title.includes("通勤")
          ? [
              {
                type: "metrics",
                items: [
                  { label: "过期时限", value: durationLabel(cacheLimit(req)) },
                  { label: "当前基线", value: "R" + (req.revision || 1) },
                ],
              },
            ]
          : []),
      ]),
    };
  }
  if (method)
    return {
      blocks: cleanBlocks([
        {
          type: "steps",
          title: "建议调用的只读工具",
          items: method.steps.map((t, i) => ({ label: t, value: "待执行", sub: method.tools[i] || "" })),
        },
      ]),
    };
  return { blocks: [] };
}
export { blockSurface };
