/** 测试方案、用例清单和评审树共用分支及检查点。 */
import { branchNames, featureNumber, templateRow } from "./case-design.mjs";
import { caseRows } from "./cases.mjs";
import { ticket, number, contract, current } from "./model.mjs";
const branchControls = {
  MGMT: {
    goal: "确认时限只作用于指定分组，拒绝无效配置。",
    risk: "配置误扩散，或把空值覆盖到生效版本。",
    evidence: "记录两组配置前后的值、变更范围与拒绝原因。仅在演练环境操作。",
    points: [
      ["配置生效范围", ["TC-29"]],
      ["无效配置回退", ["TC-30"]],
    ],
  },
  SCHD: {
    goal: "确认从生成时间起计龄，退到后台再返回也按原截止时间显示。",
    risk: "边界条件写错一秒，或重新进入时又开始计时。",
    evidence: "对照生成时间、观察时刻和卡片可见状态。端侧证据组合待确认。",
    points: [
      ["到期前仍可用", ["TC-21"]],
      ["到期与过期后的收起行为", ["TC-22", "TC-23"]],
    ],
  },
  ASYNC: {
    goal: "核对异步响应、异常时间、重连刷新与曝光事件的处理。",
    risk: "旧响应覆盖空态、无效缓存误显或刷新导致重复曝光。",
    evidence: "比对状态变化和脱敏的事件计数。端侧自动化判定尚未确定。",
    points: [
      ["行程响应与空态", ["TC-11", "TC-12"]],
      ["异常时间与重连", ["TC-24", "TC-25", "TC-26"]],
      ["访问内去重与重入", ["TC-31", "TC-32"]],
      ["端侧打点专项对照", ["TC-41", "TC-42"]],
    ],
  },
  API: {
    goal: "核对通勤服务响应、缓存截止时间和上报去重。",
    risk: "时间单位不一致、重读延长缓存，或执行了参考用例。",
    evidence: "云龙先核对推送与内容，再独立核对目标任务、断言、结果、失败原因及日志。",
    points: [
      ["行程与估时字段", ["TC-13"]],
      ["时限、时间单位与截止时间", ["TC-20", "TC-27", "TC-28"]],
      ["重复上报去重", ["TC-33"]],
    ],
  },
};
export function planData(s) {
  const cases = caseRows(s),
    remaining = new Map(cases.map((c) => [c.id, c]));
  const branches = Object.entries(branchControls).map(([code, b]) => {
    const points = b.points.map(([name, ids]) => ({
      name,
      cases: ids.map((id) => {
        const c = remaining.get(id);
        if (!c || templateRow(c).branch !== code) throw Error("测试点分支重复或与用例编号不符。");
        remaining.delete(id);
        return { ...c, pairs: templateRow(c).pairs };
      }),
    }));
    return {
      code,
      title: branchNames[code],
      goal: b.goal,
      risk: b.risk,
      evidence: b.evidence,
      points,
      count: points.flatMap((p) => p.cases).length,
    };
  });
  if (remaining.size) throw Error("有用例未纳入测试方案。");
  const limit = s.minutes * 60;
  return {
    count: cases.length,
    branches,
    feature: featureNumber,
    goal: `验证负一屏通勤估时在断网 ${limit} 秒时准时隐藏，重连可刷新，同一访问不重复计算曝光。`,
    scope: `本轮重点验证 AC-02 的分组配置、${limit - 1}、${limit} 和 ${limit + 1} 秒的显示差异、异常时间及重连。AC-01 和 AC-03 保留基线，若公共接口或曝光定义改变则扩大回归。`,
    exclusion: "不覆盖路径规划、个性化推荐、生产配置变更及正式发布。管理台分组和手测步骤仅为演练设计。",
    risk: "优先排查灰度范围错误、过期仍显示、重连误用旧数据、重复计数和云龙实跑目标错配。",
  };
}
export function testPlan(s) {
  const p = planData(s);
  return `# 负一屏通勤路况卡片测试方案

${ticket}　特性 ${p.feature}　PRD 本地快照 ${number(s)}　SE ${contract(s)}（${current(s) ? "已确认" : "草案"}）

本文件为测试设计演练，使用虚构配置、单号与用例。用例条数表示设计范围，不代表执行通过数。

## 测试目标

${p.goal}

## 范围与准备

${p.scope}

${p.exclusion}

准备两组可隔离的测试配置、可控时钟、可切换联网状态的设备环境、有效与空行程样例和隔离的曝光计数。记录端包、服务构建、当前配置、测试数据版本与设备环境。单次验证结束后恢复测试配置并清理样例计数。

## 主要风险

${p.risk}

| 分支 | 测试点数 | 主要风险 | 检查依据 |
| --- | --- | --- | --- |
${p.branches.map((b) => `| ${b.code} ${b.title} | ${b.count} | ${b.risk} | ${b.evidence} |`).join("\n")}

## 分支检查点与测试点

共 ${p.count} 条用例。工作台短号用于追溯，正式样表编号按特性和分支独立编排。端侧 UI 暂无专用缩写，本例按定时失效和异步处理等实际行为归类。

${p.branches
  .map(
    (b) => `### ${b.code}　${b.title}

${b.goal}

${b.points
  .map(
    (point) => `#### 检查点　${point.name}

${point.cases
  .map(
    (c) => `**${c.caseNo}　${c.title}**（${c.id}，${c.ac}）

前提条件为${c.pre}输入场景为${c.input}。

| 序号 | 测试步骤 | 预期结果 |
| --- | --- | --- |
${c.pairs.map(([step, expected], i) => `| ${i + 1} | ${step} | ${expected} |`).join("\n")}`,
  )
  .join("\n\n")}`,
  )
  .join("\n\n")}`,
  )
  .join("\n\n")}

## 端侧打点专项

TC-31 和 TC-32 依靠独立访问轨迹区分同次刷新和退出后重入。另在 AC-03 下增加两个跨模块对照场景，不能以它们代替通勤卡或其他业务的验收。

- TC-41 对比橱窗与宫格的 S003。在演练规则下，露出至少 50% 且连续 500 毫秒才计曝光。8 个位置填充 6 个服务，5 个达标。加上橱窗、宫格模块和一次点击，应报 8 个逻辑实例。阈值及上报粒度仍需业务方确认。
- TC-42 分开查看运维请求结束与 H5 打开事件。HiLog 仅是线索，缺少 H5 云端记录时不得判漏报。调试回执不证明后台入库。
- 使用 Harmony Device 的 check 对独立操作事实和归一化报告逐实例比对。命令成功、总数吻合或匹配率 100% 都不能单独证明通过。

## 准入、复测与结论

- 开始联调前核对需求快照、SE 基线和端云各自的 Git 提交。仅核对设计时可使用样例响应。
- 运营管理台由测试记录分组前后对照及异常反馈。失败时恢复原配置，确认影响范围后再测。
- 端侧预留 taskReport、screenshotEvidence、deviceLogEvidence 三个材料槽位。未确认通过规则前，任何材料组合都不能产生自动验收结论。
- 云龙用例先核对 tcId、number、非空步骤回读和断言。随后核对目标任务终态与逐项执行结果，保留失败原因和日志。参考用例返回 0 时不能算目标通过。
- 本轮 AC-02 的三项云侧验证只覆盖时效接口。两项基线接口为回归设计。用例文档、脑图和本方案本身均不作为执行凭证。
- 修改构建后复核受影响分支及联合场景，保留原始报告。仅体验改变或例外回到产品，其余由测试确认。当前端侧判据未定，整条需求保持待确认。
`;
}
