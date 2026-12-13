/** 交接演示使用受控样例。平台名描述材料来处，阶段决定用途与归档去向。 */
export const inputs = ["DTS", "WiseDevOps", "Wiki", "DBOX", "3ms"];
export const localPlan = ".hyper-sdd/COMMUTE/plan/design.md";
export const testFiles = ["测试方案.md", "测试用例.xlsx", "评审脑图.xmind"];
export const sddParts = ["proposal", "design", "api", "spec"];
export const sddSteps = ["检查登录状态", "定位服务目录", "查重", "核对可选值", "批量上传", "回读校验"];
export const prdRoute = (type, lang = "zh-CN") => {
  if (!["SR", "RR"].includes(type) || !["zh-CN", "en-US"].includes(lang))
    throw Error("请核对 PRD 单据类型和语言。");
  return { type, lang, flags: [...(type === "RR" ? ["--type", "RR"] : []), "--lang", lang], writable: false };
};
export const wiseDesign = {
  tickets: ["SR", "AR"],
  read: ["list", "template", "constraints"],
  operations: ["archive", "batch-archive", "baseline", "unbaseline"],
  formalSlot: "design",
  remoteVersion: null,
};
/** Classify approved references in memory. Never return raw input, open links or run any CLI. */
export function identify(input) {
  const text = String(input || "").trim();
  const no = /^(DTS|SR|AR|RR)([0-9][0-9A-Z]*|-DEMO-\d+)$/i.exec(text);
  if (no) {
    const type = no[1].toUpperCase();
    if (type === "DTS" && !/^DTS\d+$/i.test(text)) return null;
    return { platform: type === "DTS" ? "DTS" : "WiseDevOps", kind: type };
  }
  if (inputs.includes(text)) return { platform: text, kind: "来源样例" };
  let url;
  try {
    url = new URL(text);
  } catch (err) {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol)) return null;
  const name = url.hostname.toLowerCase().split(".")[0];
  if (
    name === "3ms" ||
    (/\/wiki\/detail\/?$/i.test(url.pathname) &&
      url.searchParams.get("groupId") &&
      url.searchParams.get("wikiId"))
  )
    return { platform: "3ms", kind: "知识文档" };
  const platform = inputs.find((p) => p.toLowerCase() === name);
  return platform ? { platform, kind: "链接" } : null;
}
export function archivePreview(revision, variant = "idle") {
  if (!["idle", "duplicate", "missing", "verified"].includes(variant)) throw Error("请选择归档演练结果。");
  const done = variant === "verified",
    duplicate = variant === "duplicate",
    missing = variant === "missing";
  return {
    revision,
    variant,
    label: done ? "回读一致" : duplicate ? "发现重名，暂停" : missing ? "回读缺项" : "尚未归档",
    steps: sddSteps.map((label, i) => ({
      label,
      state:
        variant === "idle"
          ? "未开始"
          : duplicate && i >= 2
            ? i === 2
              ? "重名"
              : "未执行"
            : missing && i === 5
              ? "不一致"
              : "完成",
    })),
    files: sddParts.map((kind) => ({ kind, observed: done || (missing && kind !== "spec") })),
    verified: done,
    externalWrites: false,
  };
}
export function routing(s) {
  return {
    inputs,
    entry: "hysdd-req-get",
    simulation: true,
    prd: {
      source: "WiseDevOps",
      routes: [prdRoute("SR"), prdRoute("RR")],
      languages: ["zh-CN", "en-US"],
      write: false,
    },
    se: {
      reference: { source: "WiseDevOps", ...wiseDesign, confirmedRevision: s.se },
      localArchive: { source: "DBOX", entry: "hysdd-spec-upload", ...s.sdd },
    },
    story: { source: "Git", feature: "COMMUTE", path: localPlan, platformId: null },
    testDesign: { source: "Git", files: testFiles, platformId: null },
    externalWrites: false,
  };
}
