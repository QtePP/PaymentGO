/** Illustrative cases. Neither the steps nor the IDs come from a corporate platform. */
import {
  designCases,
  caseLane,
  lanes,
  roleName,
  suiteFor,
  rule,
  revision,
  storyRef,
  ticket,
  focus,
  items,
} from "./model.mjs";
import { trackCases } from "./harmony-fixtures.mjs";
import { caseNumber, templateRow } from "./case-design.mjs";

const caseText = {
  "TC-29": [
    "时限调整仅作用于目标分组",
    "准备两个测试分组，记下各自原值。",
    "对目标演练组保存方案时限并重新读取。",
  ],
  "TC-30": ["拒绝空时限并保留原配置", "存在一份已生效的演练配置。", "清空有效期后尝试保存。"],
  "TC-11": ["有效行程的通勤卡片", "配置一个有效行程和近期估时。", "进入负一屏，观察去公司卡片的预计用时。"],
  "TC-12": ["无行程不占位", "准备无行程用户。", "进入负一屏，检查邻近卡片的位置。"],
  "TC-13": ["通勤查询返回预计用时", "准备有效行程查询样例。", "请求通勤服务，检查响应中行程与预计分钟数。"],
  "TC-20": ["服务返回当前有效期", "本轮有效期配置已生效。", "读取通勤估时响应，核对 ttlSec。"],
  "TC-21": ["到期前一秒仍可见", "注入约定响应后断网。", "把缓存年龄调至到期前一秒，查看估时和更新时间。"],
  "TC-22": ["到期临界秒隐藏估时", "注入约定响应后断网。", "将缓存年龄调至有效期，检查数字与刷新入口。"],
  "TC-23": ["过期后一秒仍隐藏", "注入约定响应后断网。", "把缓存年龄调至到期后一秒，再次进入负一屏。"],
  "TC-24": ["缺失生成时间时不展示", "响应未带 generatedAtMs。", "载入缺字段的缓存并断网，检查卡片。"],
  "TC-25": [
    "设备时间早于生成时间",
    "生成时间在当前时刻之后 30 秒。",
    "进入负一屏，检查是否误显未来时间的估时。",
  ],
  "TC-26": ["重连刷新路况", "过期态已出现。", "恢复网络，接收新估时，检查旧状态被替换。"],
  "TC-27": ["服务时间戳的单位", "准备有效路况数据。", "检查 generatedAtMs 的样例值和约定单位。"],
  "TC-28": [
    "重读不延长有效期",
    "保留一次原始生成时间。",
    "再次获取相同缓存，核对到期时间距首次生成时间的间隔。",
  ],
  "TC-41": [
    "八宫格与橱窗曝光逐实例核对",
    "准备六个服务与一张橱窗样例卡。",
    "记录达标曝光，点击第三项并核对目标页。",
  ],
  "TC-42": ["运维与 H5 分链路核验", "准备请求结束与 H5 打开独立事实。", "比对运维请求标识、事务和结果字段。"],
  "TC-31": ["同次进入刷新去重", "开启样例事件计数。", "本次访问内刷新三次，核对有效曝光计数。"],
  "TC-32": ["退出重入重新计数", "保留首次曝光记录。", "退出负一屏后再次进入，检查第二次曝光。"],
  "TC-33": ["云侧对重复上报去重", "样例数据集中无该事件。", "对同一曝光事件重复投递，查询去重后的计数。"],
};
export function caseRows(s) {
  return items.flatMap((a) =>
    designCases(s, a).map((c) => {
      const [title, pre, step] = caseText[c.id];
      const suite = caseLane(c);
      const ref =
        suite === "mgmt"
          ? null
          : a === focus
            ? (suite === "apiTest" ? s.apiTest?.taskId : s.appTest?.id) || null
            : "BASE-" + a.id;
      return {
        id: c.id,
        tracking: trackCases.includes(c.id),
        caseNo: caseNumber(c.id),
        requirement: ticket,
        ac: a.id,
        acTitle: a.title,
        title,
        pre,
        step,
        input: c.t,
        expected: c.e,
        suite,
        track: lanes[suite],
        ref: trackCases.includes(c.id)
          ? s.tracking
              .filter((item) => item.traceId === c.id)
              .map((item) => item.label)
              .join("、") || null
          : ref,
      };
    }),
  );
}
export function storyDocument(s, a, k) {
  const ref = storyRef(s, a, k);
  const tests = caseRows(s).filter(
    (c) => c.ac === a.id && (c.suite === suiteFor[k] || (k === "java" && c.suite === "mgmt")),
  );
  return `# ${a[k]}

> PaymentGo 演练样例，以下编号与提交均为模拟。

${ticket}　${a.id} r${revision(s, a)}　${roleName(k)}　${ref.repo}/${ref.path}　${ref.anchor}　${ref.commit || "等待提交"}

## 用户目标

${a.want}

## 设计依据

${a.design}

${rule(a, s.minutes)}

## 交付与复验

${tests
  .map(
    (c) =>
      `- ${c.caseNo}（${c.id}）　${c.title}\n${templateRow(c)
        .pairs.map(([action, result], i) => `  ${i + 1}. ${action}预期为${result}`)
        .join("\n")}`,
  )
  .join("\n")}

${k === "java" ? "云龙 APITest 先核对平台身份、步骤和断言，再核对实跑目标、结果、失败原因和日志。" : "端侧行为预演仅供定位。自动化证据的通过判据待确认。"}
`;
}
