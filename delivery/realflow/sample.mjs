/** Explicitly offline. The service cannot use this packet as company data. */
export function flowSample() {
  const origin = { source: "sample", fetchedAt: "2026-12-14T08:20:00Z" };
  const services = [
    ["commute", "通勤路况服务", "鸿蒙负一屏", "java"],
    ["cards", "负一屏卡片", "鸿蒙负一屏", "ark"],
    ["feed", "卡片分发服务", "服务分发", "java"],
    ["analytics", "事件上报组件", "公共", "shared"],
    ["wallet", "钱包卡包", "钱包", "ark"],
    ["limit", "额度校验服务", "风控", "java"],
    ["pay", "快捷支付服务", "支付业务", "java"],
  ].map(([id, name, area, type]) => ({ id, name, area, type, ...origin }));
  const examples = {
    "AR-DEMO-304": [
      "短时间内多次刷新同一路线时，端侧共用一次查询结果。",
      "连续刷新同一路线只发起一次查询。改变目的地后应独立请求。",
    ],
    "SR-DEMO-226": [
      "早高峰卡片按用户当前时区展示，跨时区后重新计算可见时段。",
      "分别核对起止时刻、切换时区和跨日后的展示。",
    ],
    "AR-DEMO-311": [
      "同一访问中，卡片的每个实例独立计一次有效曝光。",
      "刷新不重复计数，新实例及下一次访问分别计数。",
    ],
    "SR-DEMO-248": [
      "根据用户当前场景确定卡片顺序，保留固定卡片位置。",
      "通勤模式切换时核对卡片顺序，同分项保持稳定。",
    ],
    "SR-DEMO-252": [
      "在卡包显示快捷支付可用额度，额度不可用时给出明确提示。",
      "核对零额度、限额临界值、接口超时与重新加载。",
    ],
    "AR-DEMO-342": [
      "支付失败时区分失败原因，避免重复上报。",
      "按失败码核对事件，关闭并重开页面时不得重复上报同笔失败。",
    ],
    "SR-DEMO-261": ["返回桌面时恢复上次使用的卡片。", "已移除或不可用的卡片不会恢复。"],
  };
  const items = [
    // This ticket uses the original, editable model. Its live stage comes from the exercise.
    ["SR-DEMO-217", "通勤路况卡片", null, ["commute", "cards"], []],
    [
      "AR-DEMO-304",
      "合并同一路线的重复刷新请求",
      "development",
      ["commute", "feed"],
      [
        ["proposal", "刷新策略 · r1"],
        ["design", "请求合并方案 · v1.0"],
        ["java", "路线去重", "working"],
      ],
    ],
    [
      "SR-DEMO-226",
      "调整早高峰路况卡片的展示时段",
      "design",
      ["commute", "cards", "feed"],
      [
        ["proposal", "时段策略 · r2"],
        ["design", "跨时区展示 · v1.1", "review"],
        ["api", "时区字段", "working"],
      ],
    ],
    [
      "AR-DEMO-311",
      "按卡片实例去重曝光事件",
      "test",
      ["analytics", "cards"],
      [
        ["design", "曝光规则 · v1.0"],
        ["ark", "去重逻辑"],
        ["appTest", "八宫格曝光报告", "working"],
      ],
    ],
    [
      "SR-DEMO-248",
      "服务卡片支持按场景调整排序",
      "baseline",
      ["feed", "cards"],
      [
        ["proposal", "排序策略 · r2"],
        ["design", "混排 · v1.0"],
        ["ark", "排序渲染"],
        ["java", "场景排序"],
        ["report", "端云联调报告"],
        ["baseline", "设计基线 · v1.0"],
      ],
    ],
    [
      "SR-DEMO-252",
      "在卡包展示快捷支付限额",
      "development",
      ["wallet", "pay", "limit"],
      [
        ["proposal", "限额提示 · r2"],
        ["design", "限额查询 · v1.0"],
        ["ark", "限额说明", "working"],
        ["java", "额度查询服务超时", "blocked"],
      ],
    ],
    [
      "AR-DEMO-342",
      "支付结果页补充失败原因上报",
      "requirement",
      ["pay", "analytics"],
      [["proposal", "失败码分组 · r1", "review"]],
    ],
    ["SR-DEMO-261", "恢复最近使用的卡片", null, [], []],
  ].map(([id, title, stage, serviceIds, docs]) => ({
    id,
    title,
    stage,
    serviceIds,
    goal: examples[id]?.[0],
    check: examples[id]?.[1],
    ...origin,
    artifacts: docs.map(([kind, ref, status = "ready"], i) => ({
      kind,
      ref,
      status,
      ...origin,
      updatedAt: new Date(Date.UTC(2026, 11, 14, i, 12)).toISOString(),
    })),
  }));
  return { state: "ok", mode: "sample", scope: "department", ...origin, services, items };
}
