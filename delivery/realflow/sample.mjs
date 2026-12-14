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
  const items = [
    [
      "SR-DEMO-217",
      "弱网时隐藏过期的通勤路况",
      "test",
      ["commute", "cards"],
      [
        ["proposal", "PRD · r3"],
        ["design", "SE · v2.0"],
        ["api", "通勤卡片响应 · v2"],
        ["spec", "缓存边界 · r3"],
        ["ark", "过期态交互"],
        ["java", "估时有效期"],
        ["apiTest", "目标断言回读不一致", "blocked"],
        ["appTest", "端侧核验材料", "review"],
      ],
    ],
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
