import demo from "../ontology/hiboard/results.json" with { type: "json" };
import { usesOntology, distributionSource } from "./knowledge.mjs";
import { topicByReq } from "./hiboard.mjs";

export const rehearsal = demo;
export function groupFor(reqId) {
  return demo.groups.find((g) => g.reqId === reqId);
}
/** Choose a published example for comparison. The observed business result is never inferred from text. */
export function distributionBlocks(req, query) {
  if (!usesOntology(req, distributionSource)) return [];
  const topic = topicByReq(req.id),
    group = groupFor(req.id);
  if (
    !group ||
    !topic ||
    !/游戏|元服务|内容|分发|落地|卡位|曝光|点击|入口|打点|核验|验收|本体|ontology|\bowl\b/i.test(query)
  )
    return [];
  const n = /正常|正确|对照/.test(query)
    ? 1
    : /目标不符|错跳|来源不完整|缺少打开回执|缺少来源/.test(query)
      ? 2
      : 0;
  const sample = group.runs[n];
  return [
    { type: "heading", title: "本体依据 · " + group.label, body: group.rule },
    { type: "pairs", items: sample.evidence.map(({ label, value }) => ({ label, value: String(value) })) },
    {
      type: "note",
      tone: !sample.conforms ? "amber" : "blue",
      text: "对照样例 · " + sample.decision + "。" + sample.reason,
    },
    { type: "note", text: "本次需求仍需取得独立回执。可以打开本体查看反例，或进入真机联调演练。" },
  ];
}
