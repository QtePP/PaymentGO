/** Explicit checkpoints let reviewers reproduce branches without editing the state. */
import { make, apply, needs, initial } from "./model.mjs";
export const scenes = {
  memory: ["工作记忆", "模拟需求变更、承诺、延期与定向暂停。", "pm", "memory"],
  tracking: ["端侧打点核验", "逐实例对比漏重相抵、批次展开和证据不足。", "qa", "tracking"],
  cases: ["用例设计与三件套", "按四个分支查看测试点、风险和双语表头。", "qa", "cases"],
  archive: ["SDD 归档缺项", "平台基线已确认，DBOX 的 spec 仍缺回读。", "se", "sources"],
  clone: ["参考用例返回 0", "目标身份不一致，不能采信这份执行记录。", "qa", "qa"],
  copied: ["实跑参考步骤", "编号一样，步骤不同。检查回读与实跑差异。", "qa", "qa"],
  changed: ["实跑断言不符", "目标为等于，任务却执行了大于等于。", "qa", "qa"],
  noId: ["推送缺少 tcId", "已有 number、步骤和断言，推送仍未确认。", "qa", "qa"],
  unbound: ["只有执行结果", "只有 taskId 和 0，没有平台回读，不能通过。", "qa", "qa"],
  pushed: ["只有推送与回读", "内容一致，仍需执行结果。", "qa", "qa"],
  cause: ["返回 0 但有失败原因", "检查 failureCause 和 logs。", "qa", "qa"],
  intro: ["产品决策", "比较 5 分钟和 3 分钟的体验，预览员工助手卡片。", "pm", "home"],
  sync: ["需求尚未同步", "产品已同意，核对 WiseDevOps 来源快照后再评审。", "se", "prd"],
  design: ["SE 评审", "查看更新后的字段示例、端云分工与边界值。", "se", "se"],
  parallel: ["端云并行", "端侧可先用模拟响应开发，云侧独立交付。", "ark", "stories"],
  joint: ["分支验证", "端侧自动化与云侧 APITest 可分开运行。", "qa", "qa"],
  edge: ["端侧临界秒失败", "卡片在第 180 秒仍展示估时，只退回 ArkTS。", "ark", "qa"],
  old: ["云侧配置未生效", "服务仍返回 300 秒，查看失败归因与修复入口。", "java", "qa"],
  proof: ["端侧判据待确认", "云侧两段都完整。端侧三个槽位全部有材料仍不判通过。", "qa", "qa"],
  closed: ["复盘交付", "保留云侧报告，复核端侧差异并导出待确认记录。", "qa", "log"],
};
export function fixture(id) {
  if (!Object.hasOwn(scenes, id)) throw Error("没有这个演练场景。");
  let s = initial();
  const seq = [];
  function add(kind, value, note) {
    const cmd = make(s, kind, needs[kind], value, note);
    const at = Date.UTC(2026, 11, 14, 1, seq.length * 4);
    s = apply(s, cmd, at);
    seq.push({ cmd, at });
  }
  if (id === "intro" || id === "memory") return seq;
  add("resolve", "accept", "缩短旧路况的可见时间，保留刷新入口。");
  if (id === "sync") return seq;
  add("sync", "updated");
  if (id === "design") return seq;
  add("design");
  if (id === "archive") {
    add("sdd", "missing");
    return seq;
  }
  if (id === "parallel") return seq;
  add("java", id === "old" ? "old" : "normal");
  add("ark", ["edge", "closed"].includes(id) ? "edge" : "normal");
  if (id === "joint") return seq;
  add("apiPush", ["noId", "unbound"].includes(id) ? id : "normal");
  if (!["noId", "unbound", "pushed"].includes(id))
    add("apiTest", ["clone", "copied", "changed", "cause"].includes(id) ? id : "normal");
  add("appTest");
  if (id === "closed") {
    add("ark", "normal");
    add("appTest");
  }
  if (["proof", "closed"].includes(id)) add("materials", 7);
  if (id === "closed") for (const key of ["refresh", "reenter", "equal", "batch", "h5"]) add("tracking", key);
  return seq;
}
