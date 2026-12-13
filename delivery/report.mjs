/** Shared verdicts and evidence exports. No fields in these examples authorize actual delivery. */
import { inspectCloud, slotNames } from "./evidence.mjs";
export function caseVerdict(c) {
  if (c.archived) return "基线留档";
  if (c.uncertain) return "证据不足";
  if (c.deviation !== undefined) return c.deviation ? "预演差异" : "预演一致";
  if (c.pass === undefined) return "待核对";
  return c.pass ? "通过" : "失败";
}
export function slotMarkdown(s) {
  return (
    "## 端侧自动化 · 判据待确认\n\n" +
    slotNames.map((k) => "- " + k + "　" + (s.materials[k] || "未登记")).join("\n") +
    "\n\n仅记录材料引用，不设通过组合。\n"
  );
}
const literal = (x) => (x === undefined ? "未提供" : JSON.stringify(x));
export function cloudMarkdown(s, only) {
  const cloud = inspectCloud(s);
  const pushing = `## 推送与内容校验报告 · ${cloud.pushLabel}

构建 ${s.java?.ref || "未提交"}　回读 ${s.apiPush?.id || "未提供"}　已核对推送 ${cloud.pushed}/${cloud.count}　内容一致 ${cloud.matched}/${cloud.count}

${cloud.rows
  .map(
    ({ target: t, read: r, readIssue }) => `### ${t.caseNo}（${t.traceId}）　${readIssue || "内容一致"}

- 目标 tcId / number　${t.tcId} / ${t.number}
- v3 回读 tcId / number　${r?.tcId || "缺失"} / ${r?.number || "缺失"}
- 目标 aw_instance　${literal(t.aw_instance)}
- v1 回读节点数　${r?.nodes ?? "未提供"}
- v1 回读 aw_instance　${literal(r?.aw_instance)}
- 目标 check_point_list　${literal(t.check_point_list)}
- 回读 check_point_list　${literal(r?.check_point_list)}`,
  )
  .join("\n\n")}

此报告只证明写入与回读，不证明执行通过。\n`;
  const execution = `## 执行结果报告 · ${cloud.runLabel}

构建 ${s.java?.ref || "未提交"}　taskId ${s.apiTest?.taskId || "未提供"}　任务状态 ${s.apiTest?.taskStatus || "未提供"}　对应回读 ${s.apiTest?.readbackRef || "未提供"}　可确认通过 ${cloud.passed}/${cloud.count}

${cloud.rows
  .map(
    ({ target: t, result: r, reason }) => `### ${t.caseNo}（${t.traceId}）　${reason || "执行通过"}

- 目标 tcId / number　${t.tcId} / ${t.number}
- 实跑 tcId / number　${r?.tcId || "缺失"} / ${r?.number || "缺失"}
- 实跑 aw_instance　${literal(r?.executed?.aw_instance)}
- 实跑 check_point_list　${literal(r?.executed?.check_point_list)}
- caseResults[].result　${literal(r?.result)}
- failureCause　${literal(r?.failureCause)}
- logs　${literal(r?.logs)}`,
  )
  .join("\n\n")}

执行证据需对应已回读的同一组目标。数字 0 和字符串 "0" 仅在归属与断言一致、失败原因为空且日志可核对时才可采信。\n`;
  return only === "push" ? pushing : only === "run" ? execution : pushing + "\n" + execution;
}
