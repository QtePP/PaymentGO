/** A vendor-independent integration example. All values are synthetic and read-only. */
import {
  sides,
  roles,
  roleName,
  storyRef,
  ticket,
  caseLane,
  focus,
  items,
  revision,
  rule,
  pair,
  contract,
  needs,
  next,
  titleOf,
  current,
  failures,
  status,
  number,
  topic,
  sample,
} from "./model.mjs";
import { inspectCloud, evidenceSummary } from "./evidence.mjs";
import { routing } from "./sources.mjs";
import { caseNumber } from "./case-design.mjs";
import { trackingSummary } from "./tracking.mjs";
import { testsFor } from "./export.mjs";
export function handoff(s, who) {
  const target = next(s);
  const slot = target.find((k) => needs[k] === who);
  const draft = {
    pm: "比较两种弱网体验，说明误导风险和刷新入口。不能替产品决定时限。",
    se: "检查有效期单位、过期边界、旧版本兼容和缺失字段。输出端云一致的样例与例外清单。",
    ark: "生成缓存判断和界面状态用例。核对临界秒，不把本地时钟异常当成有效数据。",
    java: "准备服务响应与有效期校验。保留原生成时间，检查灰度配置是否生效。",
    qa: "分别核对云龙回读和任务证据。端侧仅登记材料，暂不自动判定。",
  };
  return [
    `${ticket} / AC-02 r${s.version} / ${sides.map((k) => topic(focus, k)).join(" + ")} · ${roleName(who)}`,
    `目标　${focus.want}`,
    `现行条件　${rule(focus, s.minutes)}`,
    s.plan
      ? `已采纳 ${s.plan.minutes} 分钟，待核对新 PRD。`
      : s.ask
        ? `待决策　建议改为 ${s.ask.minutes} 分钟，暂时不能据此修改实现。`
        : "",
    `方案　${contract(s)} ${current(s) ? "已确认" : "待确认"}。ttlSec = ${s.minutes * 60}，generatedAtMs 单位为毫秒。`,
    `构建　${pair(s)}　报告　${s.report?.id || "暂无"}`,
    `云龙　${inspectCloud(s).pushLabel} · ${inspectCloud(s).runLabel}。端侧判据待确认。`,
    s.report?.cases.some((c) => c.pass === false || c.deviation)
      ? "差异　" +
        s.report.cases
          .filter((c) => c.pass === false || c.deviation)
          .map((c) => c.id + " " + c.t + "，预期 " + c.e + "，实际 " + c.got)
          .join("。")
      : "",
    `任务　${slot ? titleOf[slot] : "当前无本人待办"}。${draft[who]}`,
    "范围　只分析已提供的演示数据。输出结论、依据、待确认项。请勿提交代码、发消息或改动外部平台。",
  ]
    .filter(Boolean)
    .join("\n");
}
export function contractExample(s) {
  const tasks = next(s);
  const owner = needs[tasks[0]];
  const decision = s.ask ? "resolve" : tasks.includes("design") ? "design" : null;
  const occurrence = decision
    ? decision === "resolve"
      ? "proposal-" + s.ask.id
      : "design-" + s.version
    : null;
  const sampleKey = "demo/" + ticket + "/AC-02/" + s.version;
  return {
    schema: "paymentgo.review/3",
    routing: routing(s),
    mode: "simulation",
    source: "fixture",
    scope: { workspace: "demo-harmony", requirement: ticket, acceptance: "AC-02", revision: s.version },
    anchors: items.map((a) => ({
      acceptanceId: a.id,
      revision: revision(s, a),
      prd: {
        source: "WiseDevOps",
        rr: "RR-DEMO-24",
        sr: ticket,
        anchor: a.id,
        localSnapshot: number(s),
        remoteVersion: null,
        write: false,
      },
      se: {
        source: "WiseDevOps",
        ar: "AR-DEMO-38",
        slot: "需求设计说明书",
        anchor: a.id,
        baselineTitle: "v" + (a === focus ? s.se : 1) + ".0",
        localSdd: { source: "DBOX", snapshot: s.sdd.revision, verified: s.sdd.verified },
      },
      stories: sides.map((k) => storyRef(s, a, k)),
      cases: testsFor(s, a).map((c) => ({
        template: "测试用例.xlsx",
        review: "评审脑图.xmind",
        plan: "测试方案.md",
        traceId: c.id,
        caseNo: caseNumber(c.id),
        suite: caseLane(c),
        externalId:
          a === focus
            ? inspectCloud(s).rows.find((r) => r.target.caseNo === caseNumber(c.id) && r.pushed)?.read.tcId ||
              null
            : null,
      })),
    })),
    expectedMinutes: s.plan?.minutes || null,
    proposedServiceResponse: sample(s.minutes),
    work: tasks.map((t) => ({ action: t, assignedTo: "demo-" + needs[t], stage: status(s) })),
    employeeAssistant: decision
      ? {
          decisionKey: sampleKey + "/" + occurrence,
          recipientRef: "demo-" + owner,
          onlyForCurrentRevision: true,
          choices: s.ask ? ["accept", "keep"] : ["design"],
          exampleCallback: {
            eventId: "demo-event-" + occurrence,
            decisionKey: sampleKey + "/" + occurrence,
            verifiedActorRef: "demo-" + owner,
            choice: s.ask ? "accept" : "design",
          },
        }
      : null,
    evidence: {
      contract: contract(s),
      arkBuild: s.ark?.ref ?? null,
      javaBuild: s.java?.ref ?? null,
      ...evidenceSummary(s),
      tracking: trackingSummary(s),
      sampleAccepted: false,
      productionEvidence: false,
    },
    history: s.events.map((e) => ({
      serial: e.serial,
      version: e.version,
      kind: e.kind,
      actorRole: e.role,
      timeMs: e.at,
    })),
    externalWrites: false,
  };
}
