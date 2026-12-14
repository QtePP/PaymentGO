import { knowledgeOptions, recommendedKnowledge } from "./knowledge.mjs";
import { uid, timeNow } from "./domain.mjs";
import { parseInput } from "./scenes.mjs";
import { recordActivity } from "./workspaces.mjs";

export const resourceKinds = { knowledge: "知识库", repo: "代码库", prototype: "原型" };
export const channels = ["端侧 ArkTS", "云侧 Java", "测试自动化", "公共组件"];
export const sources = ["案例库", "业务本体 · OWL"];
const names = {
  支付结果: "payment-result",
  负一屏: "minus-one",
  钱包: "wallet",
  服务分发: "discovery",
  风控: "risk",
  测试平台: "quality",
  公共: "common",
};
function repo(label, channel, branch, path) {
  return { kind: "repo", label, channel, branch, path };
}
export function suggestions(req, kind) {
  const folder = names[req.service] || "common";
  const branch = "feature/" + req.id.toLowerCase();
  if (kind === "repo")
    return [
      repo(folder + "-arkts", channels[0], branch, "entry/src/main/ets"),
      repo(folder + "-service", channels[1], branch, "src/main/java"),
      repo(folder + "-test", channels[2], branch, "cases"),
      repo("cloud-common", channels[3], "main", "shared"),
    ];
  return knowledgeOptions;
}
function baseItems(req) {
  const records = [];
  const planned = [...recommendedKnowledge(req)];
  if (["design", "build", "verify", "release"].includes(req.stage))
    planned.push(...suggestions(req, "repo").slice(0, 2));
  if (req.proto || req.includesPrototype)
    planned.push({ kind: "prototype", label: req.title + " · 交互原型", mode: "native", version: "v1" });
  for (const [i, r] of planned.entries()) records.push({ ...r, id: "seed-" + req.id + "-" + i });
  return records;
}
export function bindings(req) {
  return req.assets || { reqId: req.id, workspaceId: req.workspaceId, rev: 1, items: baseItems(req), history: [] };
}
export function resources(req, kind) {
  return bindings(req).items.filter((item) => !kind || item.kind === kind);
}
function valid(req, ws) {
  const stored = bindings(req);
  if (
    !ws ||
    req.id !== ws.reqId ||
    req.workspaceId !== ws.id ||
    stored.workspaceId !== ws.id ||
    stored.reqId !== req.id
  )
    throw Error("当前需求已切换");
  return stored;
}
export function openEditor(req, ws, kind, id = "") {
  const base = valid(req, ws);
  if (!Object.hasOwn(resourceKinds, kind)) throw Error("请选择资源类型");
  const old = base.items.find((r) => r.id === id && r.kind === kind);
  if (id && !old) throw Error("绑定已变化，请重新选择");
  const initial =
    kind === "knowledge"
      ? { ...(knowledgeOptions.find((v) => !base.items.some((i) => i.ref === v.ref)) || knowledgeOptions[0]) }
      : kind === "repo"
        ? { ...suggestions(req, "repo")[0], label: "", path: "" }
        : { kind, label: "", mode: "native", version: "v1", content: "", ref: "" };
  ws.bindEditor = { reqId: req.id, sourceRev: base.rev, value: { ...initial, ...old }, error: "" };
}
function validate(item) {
  if (!item.label?.trim() || item.label.length > 80) throw Error("请填写 1 到 80 个字的名称。");
  const result = { kind: item.kind, label: item.label.trim(), id: item.id || "asset-" + uid() };
  if (item.kind === "knowledge") {
    const known = knowledgeOptions.find(
      (v) => v.ref === item.ref && v.source === item.source && v.version === item.version,
    );
    if (!known) throw Error("请选择已复核的案例库或已验证的 OWL 本体。");
    return { ...known, id: result.id };
  }
  if (item.kind === "repo") {
    const path = item.path.trim().replaceAll("\\", "/").replace(/\/+$/, "");
    const branch = item.branch.trim();
    if (
      !channels.includes(item.channel) ||
      !branch ||
      !branch.split("/").every((s) => s && /^[\p{L}\p{N}._-]+$/u.test(s) && !s.includes(".."))
    )
      throw Error("请指定用途、分支或标签，如 feature/checkout。");
    if (path && path.split("/").some((s) => !s || s === "." || s === ".." || /[?*"#:%|<>]/.test(s)))
      throw Error("请选择仓内相对目录，例如 entry/src/main/ets。");
    if (!/^[\p{L}\p{N}_.-]+(?:\/[\p{L}\p{N}_.-]+)*$/u.test(result.label) || result.label.includes(".."))
      throw Error("请使用仓库短名或 组织/仓库，不填连接凭据。");
    return { ...result, channel: item.channel, branch, path };
  }
  const version = item.version.trim();
  if (!version) throw Error("请填写引用版本或基线。");
  if (item.kind === "prototype" && item.mode === "native") return { ...result, mode: item.mode, version };
  if (item.kind === "prototype" && item.mode === "blocks") {
    const blocks = parseInput(item.content).blocks;
    if (!blocks.length) throw Error("需要至少一个可预览的区块。");
    return { ...result, mode: item.mode, version, blocks, content: item.content };
  }
  const ref = item.ref.trim();
  if (!ref) throw Error("请填写原型编号或只读地址。");
  if (ref.includes("://")) {
    let url;
    try {
      url = new URL(ref);
    } catch {
      throw Error("资料链接格式不正确。");
    }
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
      throw Error("只支持不含账号、查询参数和片段的 HTTPS 资料地址。");
  } else if (ref && !/^[\p{L}\p{N}_./ -]+$/u.test(ref)) throw Error("请输入文档编号或资料路径。");
  if (item.kind === "prototype") return { ...result, mode: "link", version, ref };
  throw Error("未知绑定类型。");
}
export function commitBinding(req, ws, member, verb = "save") {
  const base = valid(req, ws);
  const ed = ws.bindEditor;
  if (!ed || ed.sourceRev !== base.rev || ed.reqId !== req.id) throw Error("其他成员已更新绑定，请重新打开。");
  const item = ed.value;
  const stored = base.items.find((i) => i.id === item.id);
  let next = base.items.filter((r) => r.id !== item.id);
  if (verb === "remove") {
    if (!stored) throw Error("未找到要解除的绑定");
  } else {
    const candidate = validate(item);
    if (
      next.some(
        (r) =>
          r.kind === item.kind &&
          ((r.label === candidate.label && r.branch === candidate.branch && r.path === candidate.path) ||
            (item.kind === "prototype" && r.mode === "native" && candidate.mode === "native")),
      )
    )
      throw Error("已经有此绑定。可以添加其他仓库、分支、文档或 A2UI 原型。");
    if (next.filter((r) => r.kind === item.kind).length >= 12) throw Error("每类最多 12 项，请先整理已有引用。");
    next.push(candidate);
    if (item.kind === "prototype") ws.selectedDesign = candidate.id;
  }
  const note =
    (verb === "remove" ? "解除" : stored ? "更新" : "绑定") + resourceKinds[item.kind] + " · " + item.label;
  const at = timeNow();
  req.assets = {
    ...base,
    rev: base.rev + 1,
    items: next,
    history: [{ note, member, at, rev: base.rev + 1 }, ...base.history].slice(0, 30),
  };
  ws.bindEditor = null;
  recordActivity(ws, note, "bindings");
  return note;
}
export function bindNative(req, ws, member) {
  if (resources(req, "prototype").some((r) => r.mode === "native")) return;
  openEditor(req, ws, "prototype");
  ws.bindEditor.value.label = req.title.slice(0, 62) + " · 交互原型";
  return commitBinding(req, ws, member);
}
/** Strip paths to local inputs, draft text and URLs from what a DSH turn can see. */
export function assetSnapshot(req) {
  const data = bindings(req);
  return {
    reqId: req.id,
    revision: data.rev,
    items: data.items.map((r) =>
      r.kind === "repo"
        ? { kind: r.kind, name: r.label, branch: r.branch, path: r.path, channel: r.channel }
        : { kind: r.kind, name: r.label, source: r.source || r.mode, version: r.version },
    ),
  };
}
export function knowledgeLookup(req, question) {
  const q = question.toLowerCase();
  const list = resources(req, "knowledge").flatMap((item) => {
    if (!item.summary) return [];
    const tokens = [
      ...new Set(
        (item.label + " " + item.summary).toLowerCase().match(/[a-z0-9_-]{3,}|[\u4e00-\u9fff]{2,}/g) || [],
      ),
    ];
    const words = tokens.flatMap((t) =>
      t.length <= 3 ? [t] : Array.from({ length: t.length - 1 }, (_, i) => t.slice(i, i + 2)),
    );
    const score = words.filter((t) => q.includes(t)).length;
    return score ? [{ item, score }] : [];
  });
  return list
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.item);
}
export function bindingBlocks(req, question) {
  const rows = resources(req);
  if (/绑定|代码[库仓]|知识库|仓库|分支|依赖库|关联资料/.test(question)) {
    if (!rows.length) return [{ type: "note", text: "当前需求还没有绑定资料。请在「需求工作区」添加。" }];
    return [
      {
        type: "table",
        title: "需求工作区 · 已绑定资料",
        columns: ["类型", "名称", "版本或分支"],
        rows: rows.slice(0, 24).map((r) => [resourceKinds[r.kind], r.label, r.version || r.branch]),
      },
    ];
  }
  return [];
}
