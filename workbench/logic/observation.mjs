/** Synthetic example only. The timeline is not a benchmark or a captured accessibility session. */
export const changes = [
  { at: 0, text: "元服务入口", page: "入口可见", kind: "visible" },
  { at: 70, text: "首次点击", page: "等待打开", kind: "action" },
  { at: 310, text: "出现重试入口", page: "重试可见", kind: "fallback" },
  { at: 690, text: "用户再次点击", page: "等待打开", kind: "action" },
  { at: 880, text: "目标页面出现", page: "目标页可见", kind: "visible" },
];
export const periods = [1000, 500, 200];
export function sampleTimeline(period) {
  if (!periods.includes(period)) throw Error("未知对照区间");
  const samples = [];
  for (let at = 0; at <= 1000; at += period) {
    const visible = changes.findLast((e) => e.at <= at);
    samples.push({ at, page: visible.page });
  }
  return { samples, observed: samples.some((e) => e.page === "重试可见"), verifiedBusinessResult: false };
}
