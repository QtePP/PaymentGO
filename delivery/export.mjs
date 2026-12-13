/** Markdown and JSON hand-off samples generated from one consistent review state. */
import {
  items,
  designCases,
  roles,
  roleName,
  storyRef,
  ticket,
  caseLane,
  lanes,
  sides,
  focus,
  current,
  ready,
  seText,
  sample,
  revision,
  number,
  rule,
  contract,
  topic,
  fixedChecks,
  status,
  failures,
  pair,
  scenarios,
} from "./model.mjs";
import { caseNumber } from "./case-design.mjs";
import { testPlan } from "./test-plan.mjs";
import { routing } from "./sources.mjs";
import { trackingSummary, trackingMarkdown } from "./tracking.mjs";
import { evidenceSummary } from "./evidence.mjs";
import { caseVerdict, cloudMarkdown, slotMarkdown } from "./report.mjs";
const textOnly = (t) => String(t).replace(/[\\\x60*_[\]<>#|]/g, (c) => "\\" + c);
export const stamp = (at) => new Date(at + 8 * 3600000).toISOString().slice(5, 16).replace("T", " ");
export const heading = (s, name) => `# ${name} ｜ 负一屏通勤卡片

> PaymentGo 交互演练 · 终端云服务 · ${ticket} · PRD 本地快照 ${number(s)} · ${status(s)}。所有人员、数据、设备和平台记录均为虚构样例，不代表正式验收或发布。

`;
export function buildStatus(s, a, side) {
  if (a !== focus) return side === "ark" ? "ARK-1.0" : "SVC-1.0";
  if (!current(s)) return "待 SE 确认";
  if (failures(s).includes(side)) return s[side].ref + " 待修复";
  return s[side]?.ref || "待提交";
}
export function testsFor(s, a) {
  return designCases(s, a);
}
export function pack(s) {
  const prd =
    heading(s, "PRD") +
    "只读来源示例为 WiseDevOps RR-DEMO-24 / SR-DEMO-217。vN 表示本地快照。仓内 svgprd.md 只作为副本。\n\n## 用户目标\n\n用户在负一屏查看去公司的预计用时，弱网时能辨识路况时效。范围仅含通勤卡片，导航规划和个性化推荐暂不涉及。\n\n" +
    items
      .map(
        (a) =>
          `## ${a.id}　${a.title} · r${revision(s, a)}

${a.want}

验收条件为${rule(a, s.minutes)}

关联 ${sides.map((k) => topic(a, k)).join("、")} 与 SE-217 ` +
          "第 " +
          (items.indexOf(a) + 1) +
          " 节",
      )
      .join("\n\n") +
    (s.plan
      ? `\n\n## 产品已同意 ${s.plan.minutes} 分钟，等待核对新快照\n`
      : s.ask
        ? `\n\n## 讨论中，尚未生效\n\n拟调整为 ${s.ask.minutes} 分钟。${textOnly(s.ask.why)}`
        : "") +
    "\n\n## 产品决策\n\n" +
    (s.events
      .filter((e) => e.role === "pm")
      .map((e) => "- " + stamp(e.at) + " " + e.title + "　" + textOnly(e.detail))
      .join("\n") || "沿用基线 5 分钟。") +
    "\n";
  const se =
    heading(s, "SE-217 端云方案") +
    `WiseDevOps 的 AR-DEMO-38 / SR-DEMO-217「需求设计说明书」为模拟来源。基线标题 v${s.se}.0，仅表示平台参考。DBOX 负责本地 proposal、design、api、spec 归档，本轮模拟状态为${s.sdd.label}。\n\n## ${contract(s)} · ${current(s) ? "已确认" : "草案，禁止按此提测"}

${items
  .map(
    (a, i) => `### ${i + 1}. ${a.title} · ${a.id} · C${revision(s, a)}

${a.design}${a === focus ? seText(s.minutes) : ""}`,
  )
  .join("\n\n")}

## 通勤服务响应样例

` +
    "```json\n" +
    JSON.stringify(sample(s.minutes), null, 2) +
    "\n```\n\n" +
    `发布次序建议为先验证端侧对缺字段的降级，再在小流量开启服务响应，观察过期估时误显、空态和曝光次数。回退需要用已验证的端云组合重新执行当前条件，不能沿用旧报告。\n`;
  const stories =
    heading(s, "端云 Story 索引") +
    items
      .map(
        (a) => `## ${a.title} · ${a.id} r${revision(s, a)}

作为通勤用户，${a.want}

${sides.map((r) => `- ${roleName(r)}　${roles[r][1]}　${a[r]}　${buildStatus(s, a, r)}　${storyRef(s, a, r).path}（${a.id}） @ ${storyRef(s, a, r).commit || "待提交"}`).join("\n")}

完成条件为${rule(a, s.minutes)}用例 ${testsFor(s, a)
          .map((t) => caseNumber(t.id))
          .join("、")} 需分别核对。端侧自动化的判据尚未确定。`,
      )
      .join("\n\n") +
    "\n";
  const qa =
    heading(s, "验证与验收记录") +
    `## 结论

本次需求尚未验收。当前环节为${status(s)}。端侧预演和材料登记不能作为通过结论。

${cloudMarkdown(s)}
${slotMarkdown(s)}
${trackingMarkdown(s).replace(/^#/gm, "##")}

${items
  .map(
    (a) => `## ${a.id}　${a.title}

${a === focus ? `${pair(s)} · ${s.report?.id || "未执行"} · 端侧判据待确认` : "沿用 r1 基线样例，未执行新测试。"}

| 用例 | 验证线 | 输入 | 预期 | 样例结果 | 结论 |
| --- | --- | --- | --- | --- | --- |
${testsFor(s, a)
  .map(
    (c) =>
      `| ${caseNumber(c.id)}（${c.id}） | ${lanes[caseLane(c)]} | ${c.t} | ${c.e} | ${c.got || "—"} | ${caseVerdict(c)} |`,
  )
  .join("\n")}

设备验证目标为${a.proof}`,
  )
  .join("\n\n")}

## 历史快照，逐分支比对是否仍可复用

${
  s.history
    .map(
      (h) =>
        `- v${h.version}　${pair(h)}　${h.report?.id || "未执行"}　${
          h.report?.cases
            .filter((c) => c.pass === false || c.deviation)
            .map((c) => c.id + " 差异")
            .join("、") || "已归档"
        }`,
    )
    .join("\n") || "无"
}

## 操作记录 · 北京时间

${s.events.map((e) => `- ${stamp(e.at)}　${roleName(e.role)}　${e.title}　${textOnly(e.detail)}`).join("\n") || "当前为初始样例。"}\n`;
  const manifest = {
    mode: "prototype",
    requirement: ticket,
    routing: routing(s),
    prd: s.version,
    decision: s.ask
      ? { id: s.ask.id, proposedMinutes: s.ask.minutes }
      : s.plan
        ? { acceptedMinutes: s.plan.minutes, awaitingPrd: true }
        : null,
    stage: status(s),
    se: { id: "SE-217", confirmed: s.se, candidate: contract(s), example: sample(s.minutes) },
    scope: items.map((a) => ({
      acceptanceId: a.id,
      revision: revision(s, a),
      condition: rule(a, s.minutes),
      stories: sides.map((k) => ({ ...storyRef(s, a, k), role: k, title: a[k] })),
      tests: testsFor(s, a).map((c) => ({ ...c, caseNo: caseNumber(c.id) })),
    })),
    changedScope: {
      ac: focus.id,
      ark: s.ark,
      java: s.java,
      report: s.report,
      evidence: evidenceSummary(s),
      tracking: trackingSummary(s),
      accepted: false,
    },
    superseded: s.history,
  };
  return {
    "01-PRD.md": prd,
    "02-SE.md": se,
    "03-Story.md": stories,
    "04-验收记录.md": qa,
    "05-关联数据.json": JSON.stringify(manifest, null, 2) + "\n",
    "06-云龙推送与内容.md": heading(s, "云龙 APITest") + cloudMarkdown(s, "push"),
    "07-云龙执行结果.md": heading(s, "云龙 APITest") + cloudMarkdown(s, "run"),
    "测试方案.md": testPlan(s),
    "08-端侧打点核验.md": trackingMarkdown(s),
  };
}
