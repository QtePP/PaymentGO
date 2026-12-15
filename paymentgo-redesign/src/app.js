(() => {
  "use strict";

  const app = document.getElementById("app");
  const overlay = document.getElementById("overlay");
  const drawerEl = document.getElementById("drawer");
  const modalRoot = document.getElementById("modal-root");
  const toastEl = document.getElementById("toast");
  const legacyView = document.getElementById("legacy-view");
  const legacyTitle = document.getElementById("legacy-title");
  const legacyDesc = document.getElementById("legacy-desc");
  const legacyFrame = document.getElementById("legacy-frame");
  const toolViewEl = document.getElementById("tool-view");

  /* ---------- tiny helpers ---------- */
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const ICONS = {
    board: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="10" rx="1.5"/><path d="M14 18h7"/>',
    todo: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.4 2.4 4.8-5"/>',
    spark: '<path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z"/><path d="M19 15.5l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/>',
    pulse: '<path d="M3 12h4l2.3-6 4.2 12 2.4-6H21"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.7-3.7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    import: '<path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a9 9 0 0 1 9-9 9 9 0 0 1 9 9z"/><path d="M8 11h8M8 15h5"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M12 3 2.8 19a1 1 0 0 0 .9 1.5h16.6a1 1 0 0 0 .9-1.5z"/><path d="M12 9v5M12 17.2v.3"/>',
    laptop: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 20h20"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    retry: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.7"/><path d="M4 4v5h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.4v.3"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.6 3.2 8 7.5 9 4.3-1 7.5-4.4 7.5-9V6z"/><path d="m8.7 12 2.3 2.3 4.3-4.6"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    code: '<path d="m8 6-5 6 5 6M16 6l5 6-5 6M14 4l-4 16"/>',
    cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
  };

  const icon = (name, size = 16, cls = "") =>
    `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;

  const OWNERS = {
    林芮: { color: "#2c6b8f", initial: "林", role: "产品" },
    高远: { color: "#7b5a3a", initial: "高", role: "SE" },
    李沐: { color: "#2f6d5b", initial: "李", role: "端侧" },
    顾川: { color: "#4a5b91", initial: "顾", role: "云侧" },
    沈越: { color: "#86537a", initial: "沈", role: "测试" },
    赵晴: { color: "#826c2d", initial: "赵", role: "测试" },
    宋宁: { color: "#5d6674", initial: "宋", role: "管理员" },
  };

  const STAGES = [
    { key: "discover", label: "澄清 · 原型", short: "澄清", hint: "把问题说清", color: "#6f7fb3" },
    { key: "design", label: "方案", short: "方案", hint: "定分工与口径", color: "#8a6bb5" },
    { key: "build", label: "实现", short: "实现", hint: "端云并行", color: "#3a7fa4" },
    { key: "verify", label: "验证", short: "验证", hint: "用证据收口", color: "#b07d28" },
    { key: "release", label: "交付", short: "交付", hint: "上线与回看", color: "#2e8a70" },
  ];
  const stageOf = (key) => STAGES.find((s) => s.key === key) || STAGES[0];
  const stageIndex = (key) => STAGES.findIndex((s) => s.key === key);

  /* ---------- sample data: 24 requirements across 5 stages and many versions ---------- */
  const RAW = [
    {
      id: "PG-243", title: "风控 · 异地登录二次确认", version: "v2.0", stage: "discover", business: "风控",
      source: "新建", owner: "高远", updated: "12 分钟前", health: "attention", signal: "待你决定 · 选择原型方向",
      evidenceDone: 1, summary: "异地登录后直接弹出强提醒，高频出差用户反馈打断感强。想用更轻的确认方式，但高风险场景的风控要求不可弱化。",
      acceptance: ["高风险场景必须强确认，不可被弱化", "中低风险场景可用分级提醒或延迟确认", "每次确认结果可追溯，且不重复打扰"],
      next: { label: "待你决定", title: "选择原型方向", desc: "高远在原型工作台里做了 3 个分级方案，需要你选定一个继续打磨。", primary: "选定「分级提醒」", secondary: "和原型助手对话" },
      proto: {
        variants: ["强提醒", "分级提醒", "延迟确认"],
        messages: [
          { who: "高远", role: "user", text: "先按二次确认弹窗做一版，把风险提示放到最前面。", time: "今天 10:02" },
          { who: "原型助手", role: "assistant", text: "已生成 v1：强提醒弹窗，包含设备、地点和两个操作按钮。", time: "10:02" },
          { who: "高远", role: "user", text: "强提醒对高频出差用户太重了，能不能按风险分级？", time: "10:08" },
          { who: "原型助手", role: "assistant", text: "已补两个方向：分级提醒（中风险轻提示）与延迟确认（先通知、可撤销）。三个方案可在右侧切换对比。", time: "10:09" },
        ],
      },
    },
    {
      id: "PG-242", title: "支付结果页 · 领券失败重试引导", version: "v1.9", stage: "discover", business: "支付业务",
      source: "WiseDevOps", owner: "沈越", updated: "6 分钟前", health: "ok", signal: "原型对话进行中 · v3",
      evidenceDone: 1, proto: {
        variants: ["弹窗重试", "内联重试"],
        messages: [
          { who: "沈越", role: "user", text: "领券失败时现在只给一句「请稍后再试」，能不能在结果页给一个明确的重试入口？", time: "今天 09:54" },
          { who: "原型助手", role: "assistant", text: "已生成 v3：把重试入口内联到失败券位，避免打断结果页主流程。可切换查看弹窗与内联两种方案。", time: "09:56" },
        ],
      },
    },
    {
      id: "PG-238", title: "公共 · 设计态组件跨项目同步", version: "v0.9", stage: "discover", business: "公共",
      source: "新建", owner: "宋宁", updated: "22 分钟前", health: "ok", signal: "产品需求助手起草中",
      evidenceDone: 1, summary: "多个项目的设计态组件各自维护，更新不同步。希望把组件发布与引用关系说清楚。",
    },
    {
      id: "PG-233", title: "负一屏 · 卡片文案语气统一", version: "v1.4", stage: "discover", business: "支付业务",
      source: "WiseDevOps", owner: "林芮", updated: "1 小时前", health: "ok", signal: "等你补充两句原始反馈",
      evidenceDone: 2,
    },
    {
      id: "PG-205", title: "公共 · 多端主题跟随", version: "v0.5", stage: "discover", business: "公共",
      source: "WiseDevOps", owner: "赵晴", updated: "今天 09:12", health: "ok", signal: "刚导入 · 等待分诊",
      evidenceDone: 0,
    },
    {
      id: "PG-247", title: "支付结果页 · 券后价展示", version: "v1.8", stage: "design", business: "支付业务",
      source: "WiseDevOps", owner: "顾川", updated: "25 分钟前", health: "attention", signal: "待你拍板 · 券后价方案",
      evidenceDone: 3, summary: "结果页同时出现「预估到手价」和支付横幅的「实付价」，用户误以为优惠没有生效。需要统一展示层级，并确定券多时的折叠方式。",
      acceptance: ["列表、结果页、支付横幅的券后价口径一致", "多张券默认折叠，但一眼能看出优惠总额", "任何展示不改变实际支付金额与优惠计算"],
      next: { label: "待你拍板", title: "券后价默认方案", desc: "顾川给出「券包折叠」与「单券展开」两版方案；你的选择决定端侧与云侧本周排期。", primary: "采用「券包折叠」", secondary: "和 SE 助手对话" },
      proto: {
        variants: ["单券展开", "券包折叠", "金额明细优先"],
        messages: [
          { who: "顾川", role: "user", text: "把券后价直接放在支付金额下面，多张券的时候展开还是折叠？", time: "今天 09:40" },
          { who: "原型助手", role: "assistant", text: "已生成两版：单券展开保持明细完整；券包折叠突出优惠总额，点开再看明细。右侧可切换。", time: "09:42" },
          { who: "顾川", role: "user", text: "再加一个把金额明细放最前面的版本，给财务同学看。", time: "09:48" },
          { who: "原型助手", role: "assistant", text: "已加入「金额明细优先」版本。三个方案等待产品拍板。", time: "09:49" },
        ],
      },
    },
    {
      id: "PG-227", title: "风控 · 交易限额提示升级", version: "v2.0", stage: "design", business: "风控",
      source: "WiseDevOps", owner: "高远", updated: "1 小时前", health: "blocked", signal: "外部依赖 · 等待规则评审",
      evidenceDone: 2, summary: "交易限额触发后的提示不够具体，用户不知道还能不能用、怎么提额。新提示依赖风控规则团队的评审结论。",
      next: { label: "外部依赖", title: "等待规则评审", desc: "规则团队本周四评审后才有确定的分档口径。回执到达后会自动给出新提示方案。", primary: "提醒规则评审人", secondary: "查看关联证据" },
    },
    {
      id: "PG-223", title: "服务分发 · 新户首绑引导", version: "v1.0", stage: "design", business: "服务分发",
      source: "WiseDevOps", owner: "林芮", updated: "2 小时前", health: "ok", signal: "端云分工已对齐",
      evidenceDone: 3,
    },
    {
      id: "PG-209", title: "服务分发 · 搜索词直达卡片", version: "v1.4", stage: "design", business: "服务分发",
      source: "WiseDevOps", owner: "李沐", updated: "3 小时前", health: "ok", signal: "方案评审中",
      evidenceDone: 2,
    },
    {
      id: "PG-197", title: "钱包 · 余额变动通知合并", version: "v1.3", stage: "design", business: "钱包",
      source: "新建", owner: "宋宁", updated: "4 小时前", health: "ok", signal: "方案评审中 · 待排期",
      evidenceDone: 2,
    },
    {
      id: "PG-245", title: "钱包 · 余额变动通知去重", version: "v1.3", stage: "build", business: "钱包",
      source: "WiseDevOps", owner: "顾川", updated: "34 分钟前", health: "blocked", signal: "外部依赖 · 等待云侧回执",
      evidenceDone: 3, summary: "同一笔余额变动在 3 个渠道产生重复通知。端侧已完成去重，云侧幂等回执还没有返回，暂不能进入验证。",
      next: { label: "外部依赖", title: "等待云侧幂等回执", desc: "顾川的云侧分支已提交，流水线回执后会自动进入验证，不需要你盯着。", primary: "提醒顾川", secondary: "查看关联证据" },
    },
    {
      id: "PG-241", title: "服务分发 · 负一屏卡片跳转补齐", version: "v1.7", stage: "build", business: "服务分发",
      source: "WiseDevOps", owner: "李沐", updated: "48 分钟前", health: "ok", signal: "端侧 4/4 提交已推",
      evidenceDone: 4,
    },
    {
      id: "PG-232", title: "端侧核验 · 打点序列顺序告警", version: "v0.7", stage: "build", business: "支付业务",
      source: "新建", owner: "李沐", updated: "1 小时前", health: "ok", signal: "分支预估已生成",
      evidenceDone: 3, proto: {
        variants: ["正常序列", "错序告警"],
        messages: [
          { who: "李沐", role: "user", text: "给我一个错序告警的卡片样式，要能一眼看出是哪一步错了。", time: "今天 08:52" },
          { who: "原型助手", role: "assistant", text: "已生成打点序列对比卡：步骤按时间对齐，错序处标红并给出预期位置。", time: "08:54" },
        ],
      },
    },
    {
      id: "PG-229", title: "测试设计 · 53 列用例导入", version: "v1.1", stage: "build", business: "公共",
      source: "WiseDevOps", owner: "沈越", updated: "2 小时前", health: "ok", signal: "解析器完成 70%",
      evidenceDone: 2,
    },
    {
      id: "PG-214", title: "风控 · 设备指纹补充", version: "v1.1", stage: "build", business: "风控",
      source: "WiseDevOps", owner: "顾川", updated: "2 小时前", health: "blocked", signal: "外部依赖 · 等待端侧回执",
      evidenceDone: 4, next: { label: "外部依赖", title: "等待端侧回执", desc: "端侧已合入设备指纹采集，等待测试包回执后自动进入验证。", primary: "提醒端侧值班", secondary: "查看关联证据" },
    },
    {
      id: "PG-248", title: "负一屏通勤卡片 · 弱网缓存策略", version: "v2.2", stage: "verify", business: "支付业务",
      source: "WiseDevOps", owner: "林芮", updated: "8 分钟前", health: "attention", signal: "待你验收 · 3 条口径",
      evidenceDone: 4, summary: "通勤卡片在弱网或断网时仍展示上次的预计通勤时长，但缺少时效提示，用户可能误以为数据仍然有效。此次补齐缓存时限提示与到期后的降级展示。",
      acceptance: ["断网 4 分钟内保留预计时长，并明确标注「缓存 · 4 分钟前」", "超过 10 分钟不再展示预计时长，仅提示联网刷新", "恢复网络后，首次刷新完成前不闪回旧值"],
      next: { label: "待你验收", title: "验收弱网缓存口径", desc: "沈越已提交真机回归 12/12；3 条验收口径等待你确认，确认后进入发布队列。", primary: "确认验收通过", secondary: "和原型助手对话" },
      versions: [
        { v: "v2.2", note: "补充到期降级与 3 条验收口径", time: "今天 10:24", current: true },
        { v: "v2.1", note: "加入弱网缓存态", time: "昨天 16:10" },
        { v: "v2.0", note: "从通勤卡片拆分出缓存策略", time: "12-12" },
      ],
      proto: {
        variants: ["正常", "缓存 4 分钟", "刚好到期"],
        messages: [
          { who: "林芮", role: "user", text: "弱网时预计时长超过 4 分钟要标灰，先做一下这个状态。", time: "今天 09:12" },
          { who: "原型助手", role: "assistant", text: "已更新 v3 预览：正常、缓存 4 分钟、刚好到期三种状态可在右侧切换。", time: "09:13" },
          { who: "沈越", role: "user", text: "刚好到期时不要显示旧时长，只提示刷新。", time: "10:02" },
          { who: "原型助手", role: "assistant", text: "已调整为「需要刷新」空态，并把 3 条口径放入验收清单。", time: "10:03" },
        ],
      },
    },
    {
      id: "PG-239", title: "支付结果页 · 失败重试引导", version: "v1.5", stage: "verify", business: "支付业务",
      source: "WiseDevOps", owner: "沈越", updated: "20 分钟前", health: "ok", signal: "真机回归 12/12",
      evidenceDone: 5, proto: {
        variants: ["支付失败", "重试中"],
        messages: [
          { who: "沈越", role: "user", text: "支付失败时只给重试按钮太生硬了，加一个失败原因说明吧。", time: "今天 09:20" },
          { who: "原型助手", role: "assistant", text: "已生成失败原因 + 重试引导的结构；重试中保留状态反馈，避免重复点击。", time: "09:22" },
        ],
      },
    },
    {
      id: "PG-234", title: "云龙 APITest · 参考用例回读", version: "v1.2", stage: "verify", business: "支付业务",
      source: "WiseDevOps", owner: "赵晴", updated: "1 小时前", health: "ok", signal: "平台回读一致 9/9",
      evidenceDone: 5,
    },
    {
      id: "PG-218", title: "钱包 · 乘车码低峰提醒", version: "v1.3", stage: "verify", business: "钱包",
      source: "WiseDevOps", owner: "高远", updated: "3 小时前", health: "ok", signal: "2 条异常用例复核中",
      evidenceDone: 4,
    },
    {
      id: "PG-236", title: "钱包 · 乘车码离线补登", version: "v2.1", stage: "release", business: "钱包",
      source: "WiseDevOps", owner: "李沐", updated: "30 分钟前", health: "ok", signal: "待发布窗口 18:00",
      evidenceDone: 5,
    },
    {
      id: "PG-225", title: "支付结果页 · 营销位组件化", version: "v1.6", stage: "release", business: "支付业务",
      source: "WiseDevOps", owner: "顾川", updated: "今天 08:40", health: "ok", signal: "已灰度 10%",
      evidenceDone: 5,
    },
    {
      id: "PG-220", title: "公共 · 门户标签页可关闭", version: "v1.2", stage: "release", business: "公共",
      source: "WiseDevOps", owner: "宋宁", updated: "昨天", health: "ok", signal: "已上线",
      evidenceDone: 5,
    },
    {
      id: "PG-212", title: "支付结果页 · 票据抬头自动填充", version: "v1.0", stage: "release", business: "支付业务",
      source: "WiseDevOps", owner: "赵晴", updated: "昨天", health: "ok", signal: "已上线",
      evidenceDone: 5,
    },
    {
      id: "PG-216", title: "负一屏 · 卡片位置可配置", version: "v2.0", stage: "release", business: "支付业务",
      source: "WiseDevOps", owner: "林芮", updated: "昨天", health: "ok", signal: "已发布 · 回看 3 条",
      evidenceDone: 5,
    },
    // —— 补充到 48 条：让规模、版本和阶段的分布更接近真实交付队列 ——
    { id: "PG-244", title: "支付结果页 · 积分抵扣说明", version: "v1.2", stage: "discover", business: "支付业务", source: "WiseDevOps", owner: "林芮", updated: "14 分钟前", health: "ok", signal: "产品需求助手补口径中", evidenceDone: 1 },
    { id: "PG-235", title: "钱包 · 公交卡充值失败提示", version: "v0.8", stage: "discover", business: "钱包", source: "新建", owner: "宋宁", updated: "40 分钟前", health: "ok", signal: "原型 v2 已生成", evidenceDone: 1 },
    { id: "PG-228", title: "服务分发 · 卡片曝光去重", version: "v0.6", stage: "discover", business: "服务分发", source: "WiseDevOps", owner: "赵晴", updated: "2 小时前", health: "ok", signal: "待分诊 · 刚导入", evidenceDone: 0 },
    { id: "PG-211", title: "公共 · 弹窗关闭按钮可点区", version: "v0.4", stage: "discover", business: "公共", source: "WiseDevOps", owner: "沈越", updated: "3 小时前", health: "ok", signal: "等设计同学补图", evidenceDone: 1 },
    { id: "PG-198", title: "风控 · 风险等级解释文案", version: "v3.0", stage: "discover", business: "风控", source: "新建", owner: "高远", updated: "今天 09:05", health: "ok", signal: "v3 规划 · 需求草稿", evidenceDone: 0 },
    { id: "PG-240", title: "支付结果页 · 优惠失败原因", version: "v1.4", stage: "design", business: "支付业务", source: "WiseDevOps", owner: "顾川", updated: "35 分钟前", health: "ok", signal: "方案待评审", evidenceDone: 2 },
    { id: "PG-222", title: "负一屏 · 地铁拥挤度提示", version: "v2.0", stage: "design", business: "支付业务", source: "WiseDevOps", owner: "林芮", updated: "2 小时前", health: "ok", signal: "端云分工对齐中", evidenceDone: 2 },
    { id: "PG-213", title: "钱包 · 乘车码亮度自适应", version: "v1.0", stage: "design", business: "钱包", source: "新建", owner: "李沐", updated: "3 小时前", health: "ok", signal: "原型对话已归档", evidenceDone: 2 },
    { id: "PG-196", title: "服务分发 · 服务卡片 A/B 实验", version: "v3.0", stage: "design", business: "服务分发", source: "WiseDevOps", owner: "宋宁", updated: "昨天", health: "ok", signal: "v3 规划 · 方案草稿", evidenceDone: 1 },
    { id: "PG-219", title: "公共 · 组件库暗色适配", version: "v1.2", stage: "build", business: "公共", source: "WiseDevOps", owner: "李沐", updated: "26 分钟前", health: "ok", signal: "端侧 2/3 提交已推", evidenceDone: 3 },
    { id: "PG-217", title: "支付结果页 · 立减标签对齐", version: "v1.5", stage: "build", business: "支付业务", source: "WiseDevOps", owner: "顾川", updated: "1 小时前", health: "ok", signal: "云侧实现中", evidenceDone: 3 },
    { id: "PG-210", title: "风控 · 设备切换提醒去抖", version: "v1.1", stage: "build", business: "风控", source: "WiseDevOps", owner: "高远", updated: "2 小时前", health: "ok", signal: "方案已冻结 · 编码中", evidenceDone: 3 },
    { id: "PG-203", title: "钱包 · 余额页加载骨架屏", version: "v0.9", stage: "build", business: "钱包", source: "新建", owner: "赵晴", updated: "3 小时前", health: "ok", signal: "原型转实现中", evidenceDone: 3 },
    { id: "PG-194", title: "负一屏 · 卡片尺寸自适应", version: "v3.0", stage: "build", business: "支付业务", source: "新建", owner: "李沐", updated: "今天 08:50", health: "ok", signal: "v3 规划 · 技术预研", evidenceDone: 2 },
    { id: "PG-221", title: "支付结果页 · 发票抬头记忆", version: "v1.3", stage: "verify", business: "支付业务", source: "WiseDevOps", owner: "沈越", updated: "15 分钟前", health: "ok", signal: "真机回归 8/8", evidenceDone: 5 },
    { id: "PG-215", title: "钱包 · 乘车码弱网重试", version: "v1.1", stage: "verify", business: "钱包", source: "WiseDevOps", owner: "赵晴", updated: "1 小时前", health: "ok", signal: "平台回读一致 6/6", evidenceDone: 5 },
    { id: "PG-208", title: "服务分发 · 负一屏卡片点击热区", version: "v1.2", stage: "verify", business: "服务分发", source: "WiseDevOps", owner: "李沐", updated: "2 小时前", health: "ok", signal: "端侧用例通过 5/5", evidenceDone: 4 },
    { id: "PG-204", title: "公共 · 帮助中心埋点补齐", version: "v1.0", stage: "verify", business: "公共", source: "WiseDevOps", owner: "沈越", updated: "3 小时前", health: "ok", signal: "等待发布复核", evidenceDone: 5 },
    { id: "PG-199", title: "风控 · 大额交易提示样式", version: "v3.0", stage: "verify", business: "风控", source: "WiseDevOps", owner: "高远", updated: "今天 09:40", health: "ok", signal: "v3 规划 · 验收口径预审", evidenceDone: 4 },
    { id: "PG-201", title: "支付结果页 · 支付成功动效", version: "v1.4", stage: "release", business: "支付业务", source: "WiseDevOps", owner: "顾川", updated: "30 分钟前", health: "ok", signal: "已灰度 20%", evidenceDone: 5 },
    { id: "PG-202", title: "钱包 · 乘车码入口图标更新", version: "v1.2", stage: "release", business: "钱包", source: "WiseDevOps", owner: "李沐", updated: "1 小时前", health: "ok", signal: "已上线", evidenceDone: 5 },
    { id: "PG-207", title: "公共 · 通知中心折叠", version: "v1.0", stage: "release", business: "公共", source: "WiseDevOps", owner: "宋宁", updated: "2 小时前", health: "ok", signal: "已上线", evidenceDone: 5 },
    { id: "PG-206", title: "服务分发 · 服务页搜索建议", version: "v1.1", stage: "release", business: "服务分发", source: "WiseDevOps", owner: "林芮", updated: "今天 08:20", health: "ok", signal: "待发布窗口 15:00", evidenceDone: 5 },
    { id: "PG-195", title: "支付结果页 · 优惠券过期提示", version: "v3.0", stage: "release", business: "支付业务", source: "WiseDevOps", owner: "赵晴", updated: "昨天", health: "ok", signal: "v3 规划 · 已排期", evidenceDone: 5 },
  ];

  const IMPORT_POOL = [
    { id: "PG-250", title: "支付结果页 · 发票入口优化", version: "v1.2", stage: "design", business: "支付业务", owner: "顾川", updated: "今天 10:32", evidenceDone: 1, priority: "中" },
    { id: "PG-249", title: "负一屏 · 停车缴费卡片", version: "v1.0", stage: "discover", business: "服务分发", owner: "林芮", updated: "今天 10:18", evidenceDone: 0, priority: "高" },
    { id: "PG-246", title: "钱包 · 乘车码刷新失败重试", version: "v1.1", stage: "build", business: "钱包", owner: "李沐", updated: "今天 09:50", evidenceDone: 2, priority: "中" },
    { id: "PG-237", title: "风控 · 大额交易人工复核", version: "v2.0", stage: "design", business: "风控", owner: "高远", updated: "今天 09:24", evidenceDone: 1, priority: "高" },
    { id: "PG-230", title: "支付结果页 · 无障碍读屏适配", version: "v1.0", stage: "discover", business: "公共", owner: "赵晴", updated: "昨天 18:40", evidenceDone: 0, priority: "低" },
    { id: "PG-226", title: "服务分发 · 服务卡片排序实验", version: "v0.6", stage: "design", business: "服务分发", owner: "宋宁", updated: "昨天 16:05", evidenceDone: 1, priority: "中" },
  ];

  const PERSONAL_TODOS = [
    { id: "t1", title: "确认 v2.2 的发布窗口", meta: "今天 18:00 前 · 与发布同学对齐", tag: "我负责" },
    { id: "t2", title: "回复高远关于分级提醒的原型问题", meta: "PG-243 · 原型对话里已 @ 你", tag: "产品" },
    { id: "t3", title: "补充通勤卡片弱网验收口径", meta: "PG-248 · 验收前最后一条", tag: "验收" },
  ];
  const DONE_TODOS = [
    { title: "确认 v1.6 灰度范围", meta: "PG-225 · 今天 09:10" },
    { title: "回复 SE 关于限额提示的方案疑问", meta: "PG-227 · 今天 08:55" },
  ];

  const BOT_RUNS = {
    local: [
      { id: "l1", title: "原型对话 · 通勤卡片弱网状态", bot: "原型助手", req: "PG-248", status: "running", time: "01:12", meta: "本机模型 · 上下文 3 轮" },
      { id: "l2", title: "截图采集 · 失败态回归", bot: "视觉 Bot", req: "PG-239", status: "failed", time: "00:52", meta: "失败 1 次 · 可重试" },
      { id: "l3", title: "需求分诊 · WiseDevOps 新导入", bot: "分诊 Bot", req: "PG-205", status: "done", time: "00:24", meta: "归入「澄清 · 原型」" },
      { id: "l4", title: "文档整理 · 测试方案 53 列", bot: "文档 Bot", req: "PG-229", status: "done", time: "02:10", meta: "生成 1 份 Markdown" },
      { id: "l5", title: "历史原型索引 · 断网校验", bot: "检查 Bot", req: "—", status: "done", time: "01:41", meta: "109 / 109 通过" },
    ],
    server: [
      { id: "s1", title: "全量回归 · 支付结果页 v1.5", bot: "CI Bot", req: "PG-239", status: "running", time: "03:20", meta: "128 / 160 用例" },
      { id: "s2", title: "云侧回执等待 · 余额通知去重", bot: "回执 Bot", req: "PG-245", status: "running", time: "00:48", meta: "等待幂等回执" },
      { id: "s3", title: "端侧测试 · 打点序列 v0.7", bot: "Device Bot", req: "PG-232", status: "running", time: "06:12", meta: "真机 · 2 台" },
      { id: "s4", title: "模型路由巡检", bot: "路由 Bot", req: "—", status: "running", time: "00:31", meta: "4 个模型正常" },
      { id: "s5", title: "用例同步 · 53 列模板", bot: "同步 Bot", req: "PG-229", status: "done", time: "00:19", meta: "同步 48 条" },
      { id: "s6", title: "回归检查 · 风控限额", bot: "CI Bot", req: "PG-227", status: "queued", time: "—", meta: "排队第 2 位" },
    ],
  };

  // 演练用：Bot 运行就是 SuperAgent Bot；WeLink 助手只是 Bot 多出来的一个渠道身份。
  const BOT_SUPERAGENT_LINKS = {
    l1: { channel: "welink", weLinkAssistant: "通勤助手", superagentSessionId: "session-821d9f63-395a-460c-8e12-4d3f0309f526" },
    l2: { channel: "welink", weLinkAssistant: "截图回归助手", superagentSessionId: "session-b4f63a37-d132-4e56-a8c5-b121fac86e12" },
    l3: { channel: "bot", superagentSessionId: "session-3d57e819-d23c-44c6-95bc-ad0075a303f7" },
    l4: { channel: "bot", superagentSessionId: "session-e29fdaad-93db-41c9-bf13-2cecfd619a28" },
    l5: { channel: "bot", superagentSessionId: "session-e8080181-5555-4444-86b5-ef37922bd929" },
    s1: { channel: "bot", superagentSessionId: "session-f76d10e2-3ecf-439b-b972-d1e7f310be2c" },
    s2: { channel: "welink", weLinkAssistant: "回执值班助手", superagentSessionId: "session-52edf865-2de5-4135-9c74-47cda65f3d58" },
    s3: { channel: "bot", superagentSessionId: "session-11ff5cae-5c41-463c-9ca5-74e69f5a2db1" },
    s4: { channel: "bot", superagentSessionId: "session-65def843-d1af-4ee4-b3cc-310dc44e2722" },
    s5: { channel: "bot", superagentSessionId: "session-4258d31d-3caf-4a31-9346-a3204767bf11" },
    s6: { channel: "bot", superagentSessionId: "session-f9be4235-8a43-488d-b6d9-bf4088beff4c" },
  };
  for (const scope of ["local", "server"]) {
    for (const run of BOT_RUNS[scope]) Object.assign(run, BOT_SUPERAGENT_LINKS[run.id] || { channel: "bot", superagentSessionId: "" });
  }
  const SA_SOURCE_LABELS = { all: "全部", dsh: "DSH", bot: "SuperAgent Bot", welink: "WeLink 助手" };
  function saSourceMeta(sessionId) {
    for (const scope of ["local", "server"]) {
      for (const run of BOT_RUNS[scope]) {
        if (!run.superagentSessionId || run.superagentSessionId !== sessionId) continue;
        const welink = run.channel === "welink";
        return { type: welink ? "welink" : "bot", label: welink ? "WeLink 助手" : "SuperAgent Bot", bot: run.bot, runId: run.id, weLinkAssistant: run.weLinkAssistant || "" };
      }
    }
    return { type: "dsh", label: "DSH", bot: "", runId: "", weLinkAssistant: "" };
  }

  // WeLink 消息：把 WeLink 当微信。WeLinkCLI 是接口边界；演示用静态线程 + 待同步队列。
  // 真实接入只需把 listThreads/listMessages/pullSince/sendMessage 换成 welinkcli 的实现。
  const WELINK_THREADS = [
    { id: "wl-gaoyuan", name: "高远", subtitle: "SE · 测试方案", avatar: "高", color: "#3f6fd8", unread: 1, draft: "收到，我下午确认 PG-243 的分级提醒方向和口径。" },
    { id: "wl-shenyue", name: "沈越 · 测试验收", subtitle: "测试验收 · 回归回执", avatar: "沈", color: "#2d9160", unread: 1, draft: "收到，我看一下 PG-248 的 12/12 回归回执。" },
    { id: "wl-gu-chuan", name: "顾川 · 云侧", subtitle: "云侧 · 幂等回执", avatar: "顾", color: "#6b57c9", unread: 0, draft: "收到，幂等回执到了告诉我，先不进入验证。" },
    { id: "wl-group", name: "支付交付群", subtitle: "群聊 · 6 人", avatar: "群", color: "#b4802f", unread: 2, draft: "收到，今天下班前更新 PRD 和验收结论，并和顾川对一下 PG-247 券后价。" },
  ];
  const WELINK_MESSAGES = [
    { id: "wl-m1", seq: 1, threadId: "wl-gaoyuan", role: "them", author: "高远", time: "15:02", text: "PG-243 我按「分级提醒」方向出了第二版测试方案，你确认下这个方向？" },
    { id: "wl-m2", seq: 2, threadId: "wl-gaoyuan", role: "me", author: "我", time: "15:03", text: "可以，先把强提醒和延迟确认两条验收口径列出来。" },
    { id: "wl-m3", seq: 3, threadId: "wl-gaoyuan", role: "them", author: "高远", time: "15:04", text: "好，我 18:00 前把口径和检查点补齐。" },
    { id: "wl-m4", seq: 4, threadId: "wl-shenyue", role: "them", author: "沈越", time: "14:41", text: "PG-248 弱网缓存回归 12/12 通过，回执已经传到测试记录。" },
    { id: "wl-m5", seq: 5, threadId: "wl-shenyue", role: "me", author: "我", time: "14:52", text: "好，我下午看一眼三条验收口径。" },
    { id: "wl-m6", seq: 6, threadId: "wl-shenyue", role: "them", author: "沈越", time: "14:53", text: "收到；弱网缓存超过 10 分钟要提示刷新这条也覆盖了。" },
    { id: "wl-m7", seq: 7, threadId: "wl-gu-chuan", role: "them", author: "顾川", time: "13:57", text: "余额通知去重的幂等回执还在跑，云侧流水线跑完我回你。" },
    { id: "wl-m8", seq: 8, threadId: "wl-gu-chuan", role: "me", author: "我", time: "14:10", text: "好，先别进验证。" },
    { id: "wl-m9", seq: 9, threadId: "wl-group", role: "them", author: "王敏", time: "15:10", text: "明天 10:30 评审支付结果页和负一屏，请大家把 PRD 的验收结论更新一下。" },
    { id: "wl-m10", seq: 10, threadId: "wl-group", role: "me", author: "林芮", time: "15:12", text: "收到，我今天下班前更新。" },
    { id: "wl-m11", seq: 11, threadId: "wl-group", role: "them", author: "王敏", time: "15:13", text: "另外 @林芮 PG-247 券后价展示的版本还要跟顾川对一下。" },
  ];
  const WELINK_PENDING = [
    { id: "wl-m12", seq: 12, threadId: "wl-gaoyuan", role: "them", author: "高远", time: "15:32", text: "补充：PG-243 的检查点我补到 4 条了，你确认时看一下。" },
    { id: "wl-m13", seq: 13, threadId: "wl-shenyue", role: "them", author: "沈越", time: "15:34", text: "回执补传了一条 14:55 的云侧确认。" },
  ];
  const WELINK_ONTOLOGY_CANDIDATES = [
    { id: "wo1", threadId: "wl-gaoyuan", predicate: "decision.style", value: "PG-243 原型方向选「分级提醒」：先小范围灰度", source: "高远 · 15:02", confidence: "高" },
    { id: "wo2", threadId: "wl-shenyue", predicate: "decision.style", value: "PG-248 弱网缓存超过 10 分钟必须提示刷新", source: "沈越 · 14:53", confidence: "中" },
    { id: "wo3", threadId: "wl-gu-chuan", predicate: "risk.boundary", value: "云侧幂等回执未到，余额通知去重不进入验证", source: "顾川 · 13:57", confidence: "高" },
    { id: "wo4", threadId: "wl-group", predicate: "pref.comm", value: "评审前先更新 PRD 的验收结论", source: "王敏 · 15:10", confidence: "中" },
    { id: "wo5", threadId: "wl-gaoyuan", predicate: "risk.boundary", value: "PG-243 未确认前不进入发布", source: "高远 · 15:32", confidence: "中", needsMessage: "wl-m12" },
  ];
  const WELINK_TODO_CANDIDATES = [
    { id: "wt1", threadId: "wl-gaoyuan", title: "确认 PG-243 分级提醒方向与测试口径", meta: "高远 · WeLink · 今天 18:00 前", tag: "WeLink", req: "PG-243" },
    { id: "wt2", threadId: "wl-shenyue", title: "验收 PG-248 弱网缓存三条口径", meta: "沈越 · WeLink · 回归 12/12 通过", tag: "WeLink", req: "PG-248" },
    { id: "wt3", threadId: "wl-gu-chuan", title: "跟进云侧幂等回执（等待中）", meta: "顾川 · WeLink · 回执未到，不催", tag: "WeLink", req: "PG-245" },
    { id: "wt4", threadId: "wl-group", title: "明天 10:30 前更新 PRD 的验收结论", meta: "支付交付群 · WeLink · PG-247 券后价同步顾川", tag: "WeLink", req: "PG-247" },
    { id: "wt5", threadId: "wl-gaoyuan", title: "确认 PG-243 新增的第 4 个检查点", meta: "高远 · WeLink · 恢复同步后新消息", tag: "WeLink", req: "PG-243", needsMessage: "wl-m12" },
  ];
  const WeLinkCLI = {
    listThreads() { return WELINK_THREADS.map((t) => ({ ...t })); },
    listMessages({ threadId, sinceSeq = 0 } = {}) {
      return WELINK_MESSAGES.filter((m) => (!threadId || m.threadId === threadId) && (m.seq == null || m.seq > sinceSeq)).map((m) => ({ ...m }));
    },
    pullSince(cursor) { return WELINK_PENDING.filter((m) => m.seq > cursor).map((m) => ({ ...m })); },
    sendMessage({ threadId, text }) {
      const msg = { id: `wl-out-${Date.now()}`, threadId, role: "me", author: "我（用户分身）", time: "刚刚", text: String(text || "").trim() };
      WELINK_MESSAGES.push(msg);
      return { ...msg };
    },
  };
  if (typeof window !== "undefined") window.WeLinkCLI = WeLinkCLI;

  const MODELS = [
    { id: "deepseek-v3.2", name: "DeepSeek V3.2", by: "DeepSeek · 主力", calls: 6210, success: "99.6%", p95: "1.1s", tokens: "4.2M", trend: [8, 9, 7, 9, 8, 10, 9, 9, 10, 8, 9, 10] },
    { id: "deepseek-r1", name: "DeepSeek R1", by: "DeepSeek · 深度推理", calls: 3120, success: "99.1%", p95: "2.6s", tokens: "2.1M", trend: [5, 6, 6, 7, 6, 5, 7, 8, 7, 6, 7, 7] },
    { id: "qwen3-coder", name: "Qwen3 Coder", by: "网关 · 代码生成", calls: 1840, success: "99.3%", p95: "0.9s", tokens: "1.3M", trend: [4, 4, 5, 4, 5, 6, 5, 5, 6, 5, 6, 5] },
    { id: "glm-4.6", name: "GLM-4.6", by: "备选 · 通用", calls: 980, success: "98.7%", p95: "1.3s", tokens: "610K", trend: [2, 3, 2, 3, 3, 2, 3, 4, 3, 3, 2, 3] },
    { id: "kimi-k2", name: "Kimi K2", by: "长上下文", calls: 480, success: "99.0%", p95: "2.1s", tokens: "840K", trend: [1, 2, 1, 1, 2, 2, 1, 2, 2, 1, 2, 2] },
    { id: "local-qwen", name: "Qwen2.5 14B", by: "本机 Bot", calls: 210, success: "100%", p95: "0.4s", tokens: "90K", trend: [1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2] },
  ];

  const OWNER_ORDER = ["林芮", "高远", "李沐", "顾川", "沈越", "赵晴", "宋宁"];
  const EVIDENCE_NAMES = ["PRD 与验收口径", "SE 方案", "端侧提交", "云侧回执", "测试记录"];
  const EVIDENCE_DEFAULT_OWNERS = ["林芮", "高远", "李沐", "顾川", "沈越"];

  // Each requirement picks a content template. The template decides the hero copy
  // and, together with the current stage, which A2UI layout is generated.
  const TEMPLATES = {
    commute: { name: "通勤卡片", short: "通勤", accent: "#2f67b9", tagline: "弱网与缓存时效", focus: ["缓存时限", "到期降级", "刷新不闪回"], art: ["32 分钟", "通勤预计"] },
    payment: { name: "支付结果页", short: "支付", accent: "#1f8a70", tagline: "优惠与结果表达", focus: ["券后价口径", "失败重试", "状态反馈"], art: ["−¥20", "优惠到手"] },
    risk: { name: "风控确认", short: "风控", accent: "#bb6526", tagline: "风险分级与打扰平衡", focus: ["高风险强确认", "中低风险分级", "结果可追溯"], art: ["中风险", "登录保护"] },
    wallet: { name: "钱包乘车码", short: "钱包", accent: "#3c6e8f", tagline: "离线与弱网可用", focus: ["幂等去重", "离线补登", "弱网重试"], art: ["离线", "仍可通行"] },
    service: { name: "服务分发", short: "服务", accent: "#7658a8", tagline: "入口与触达", focus: ["跳转完整", "曝光去重", "首绑引导"], art: ["直达", "服务卡片"] },
    public: { name: "公共组件", short: "公共", accent: "#5b6b82", tagline: "共用能力与体验一致", focus: ["组件复用", "多端一致", "可访问性"], art: ["共用", "能力底座"] },
    ops: { name: "交付专项", short: "专项", accent: "#8a6b3f", tagline: "证据与测试", focus: ["证据齐全", "口径一致", "逐条可回查"], art: ["5/5", "证据收口"] },
    generic: { name: "通用需求", short: "通用", accent: "#4d6178", tagline: "需求到交付", focus: ["验收口径", "端云协同", "证据回查"], art: ["→", "交付链路"] },
  };

  function templateIdFor(r) {
    const title = r.title || "";
    if (title.includes("通勤") || title.startsWith("负一屏")) return "commute";
    if (title.includes("支付结果页")) return "payment";
    if (title.startsWith("风控")) return "risk";
    if (title.startsWith("钱包")) return "wallet";
    if (title.startsWith("服务分发")) return "service";
    if (title.startsWith("公共")) return "public";
    if (/端侧核验|测试设计|云龙/.test(title)) return "ops";
    return "generic";
  }
  const templateOf = (r) => TEMPLATES[r.templateId] || TEMPLATES.generic;

  function defaultsFor(r) {
    const done = r.evidenceDone ?? 2;
    const evidence = EVIDENCE_NAMES.map((name, i) => ({
      name,
      owner: EVIDENCE_DEFAULT_OWNERS[i],
      done: i < done,
      note: i < done ? "已就绪" : r.health === "blocked" && i === done ? "等待外部回执" : i === done && r.health === "attention" ? "待你确认" : "待推进",
    }));
    return {
      total: 5,
      evidence,
      summary: r.summary || `围绕「${r.title}」，由${r.owner}牵头推进，当前在「${stageOf(r.stage).label}」阶段。${r.source === "WiseDevOps" ? "需求来自 WiseDevOps，版本与验收口径随平台同步。" : "需求由助手协助新建，草稿仍待团队确认。"}`,
      acceptance: r.acceptance || [
        "实现结果与 WiseDevOps 上的最新验收口径一致",
        "端侧、云侧各自证据齐全，可逐条回查",
        "产品确认后自动流转到下一阶段",
      ],
      versions: r.versions || [
        { v: r.version, note: "当前版本", time: "最近更新", current: true },
        { v: prevVersion(r.version), note: "上一版：补充边界与异常场景", time: "更早" },
      ],
      proto: r.proto || null,
      versionsCount: (r.versions || [r.version, prevVersion(r.version)]).length,
      templateId: r.templateId || templateIdFor(r),
    };
  }

  function prevVersion(v) {
    const m = /^v(\d+)\.(\d+)$/.exec(v || "v1.0");
    if (!m) return "v1.0";
    let major = +m[1], minor = +m[2];
    if (minor > 0) minor -= 1;
    else if (major > 0) { major -= 1; minor = 3; }
    return `v${major}.${minor}`;
  }

  const requirements = RAW.map((r) => Object.assign({}, r, defaultsFor(r)));

  const PORTAL_SEED = [
    { id: "wisedevops", name: "WiseDevOps", category: "研发", desc: "需求 · 看板 · 流水线", fav: true, accent: "#3f6fd8", icon: "layers", url: "wisedevops.local/workspace" },
    { id: "code", name: "代码仓", category: "研发", desc: "代码仓库", fav: false, accent: "#7b61c9", icon: "code", url: "code.local/repos" },
    { id: "testcases", name: "测试用例平台", category: "测试", desc: "测试管理", fav: true, accent: "#2d9160", icon: "check", url: "testcase.local/plan" },
    { id: "logs", name: "日志平台", category: "运维", desc: "服务日志", fav: true, accent: "#b4802f", icon: "doc", url: "logs.local/search" },
    { id: "wisedba", name: "WiseDBA", category: "运维", desc: "数据库工单", fav: false, accent: "#3d7a9c", icon: "server", url: "wisedba.local/tickets" },
    { id: "harmony", name: "鸿蒙真机", category: "测试", desc: "真机 · 安装 · 日志", fav: false, accent: "#2d9160", icon: "laptop", url: "harmony.local/devices" },
    { id: "cloud", name: "云服务", category: "运维", desc: "设备云 / 测试资源", fav: false, accent: "#7b61c9", icon: "server", url: "cloud.local/console" },
    { id: "analytics", name: "埋点", category: "运营", desc: "事件 / 回执 / 查询", fav: false, accent: "#b4802f", icon: "pulse", url: "analytics.local/streams" },
    { id: "bot", name: "Bot 平台", category: "团队", desc: "本机与服务器", fav: false, accent: "#3f6fd8", icon: "cpu", url: "bot.local/agents" },
    { id: "welink", name: "WeLink 消息", category: "团队", desc: "微信式消息 · 本体 / 待办 / 回复", fav: true, accent: "#2d9160", icon: "chat", url: "welink.local/messages", welink: true },
    { id: "plugin-market", name: "内部精选插件市场", category: "内部精选", desc: "团队评审过 · 有明确场景", fav: true, accent: "#7357c9", icon: "grid", url: "market.local/curated", market: true },
    { id: "dsh-host", name: "DSH 宿主", category: "宿主", desc: "新会话 · 插件 · 自动化任务 · 更多", fav: false, accent: "#5b6b82", icon: "layers", url: "dsh://host", host: true },
    { id: "google", name: "Google", category: "外部", desc: "外部网站", fav: false, accent: "#4d7cff", icon: "search", url: "https://www.google.com", external: true },
    { id: "bilibili", name: "Bilibili", category: "外部", desc: "外部网站", fav: false, accent: "#c25788", icon: "play", url: "https://www.bilibili.com", external: true },
  ];
  const PORTAL_CATEGORIES = ["全部", "收藏", "内部精选", "研发", "测试", "运维", "运营", "团队", "宿主", "外部", "自定义"];
  const PORTAL_IMPORTABLE = [
    { name: "WeLink 协作评审版", category: "团队", desc: "浏览器标签 · 已打开", icon: "chat", accent: "#3f6fd8", url: "welink.local/review" },
    { name: "接口调试台", category: "研发", desc: "浏览器书签", icon: "code", accent: "#7b61c9", url: "api.local/debug" },
    { name: "埋点实时流", category: "运营", desc: "浏览器标签", icon: "pulse", accent: "#b4802f", url: "analytics.local/live" },
    { name: "内网发布单", category: "运维", desc: "浏览器书签", icon: "doc", accent: "#2d9160", url: "release.local/orders" },
  ];

  // 内部精选插件市场：只收录团队评审过、有明确使用场景的插件；离线演示安装状态。
  const MARKET_PLUGINS = [
    { id: "sqlite-search", name: "SQLite 会话搜索", author: "DSH 平台组", version: "0.3.0-rc.2", category: "数据", icon: "layers", accent: "#3f6fd8", installed: true, weeklyPick: true, fresh: true, uses: "2,219 个会话", tags: ["SQLite", "FTS5", "历史会话"], desc: "用 FTS5 搜全部历史 SuperAgent 对话，返回 snippet，点开就能回到原会话。", solves: "不再全量扫 JSONL；只读派生索引，可删可重建。", guard: "只读派生索引；不改原始会话；索引可删可重建。" },
    { id: "welink-inbox", name: "WeLink 消息接入", author: "支付交付组", version: "v0.2", category: "协作", icon: "chat", accent: "#2d9160", installed: true, uses: "4 个线程", tags: ["WeLink", "回执"], desc: "把 WeLink 当微信：线程、未读、回复、cursor 恢复，统一进网关。", solves: "外部消息 → 候选本体 / 候选待办；消息有来源可回查。", guard: "只读拉取消息；回复经确认才外发；不自动替本人确认验收。" },
    { id: "ontology-chat", name: "用户分身 · 本体对话", author: "用户分身组", version: "v0.1", category: "协作", icon: "spark", accent: "#7b61c9", installed: true, uses: "8 组 15 个事实", tags: ["本体", "对话"], desc: "直接问本体，带来源；说「记住：pref.comm = …」先列候选，确认才写入。", solves: "回答只引用已确认本体事实；写入有确认，不编造。", guard: "只引用已确认事实；新事实先列候选，确认才写入。" },
    { id: "twin-actions", name: "本体代办", author: "用户分身组", version: "v0.1", category: "效率", icon: "shield", accent: "#b4802f", installed: true, uses: "已接 2 类动作", tags: ["代回", "SuperAgent"], desc: "本体对话里直接代回 WeLink、新建 SuperAgent；动作先确认，边界自动拦截。", solves: "把「问」推进到「做」；不改变验收边界。", guard: "代回 / 新建都先确认；验收确认与发布确认被拦截。" },
    { id: "delivery-preset", name: "交付优先 · 全局预设", author: "交付体验组", version: "v0.3", category: "效率", icon: "board", accent: "#2d9160", installed: true, uses: "3 个局部入口", tags: ["预设", "例外驱动"], desc: "唯一全局预设：先看例外；创造 / 极简作为局部入口，不做全局模式切换。", solves: "不增加模式选择负担；例外先浮出。", guard: "唯一全局预设；不能覆盖风险边界。" },
    { id: "acceptance-guard", name: "验收边界守卫", author: "质量工程组", version: "v0.1", category: "质量", icon: "lock", accent: "#b4533a", installed: true, uses: "红线 2 条", tags: ["验收", "权限"], desc: "拦截「确认验收 / 验收通过 / 批准发布」的代发动作，要求本人确认。", solves: "本体再能干，也不越过确认权。", guard: "拦截代确认验收 / 发布；必须本人确认。" },
    { id: "subagent-actions", name: "SubAgent 编排", author: "DSH 平台组", version: "0.3.0", category: "协作", icon: "cpu", accent: "#4d6aca", installed: false, fresh: true, uses: "0.3.0 特性", tags: ["Agent Teams", "subagent"], desc: "把一个目标拆给多个子代理：接单、依赖、回执、收敛。", solves: "总管从「逐个派」变成「看板式并行」。", guard: "子代理新建 / 派单需总管确认；不代替验收。" },
    { id: "session-fork", name: "会话分叉 / Sidechat", author: "DSH 平台组", version: "0.3.0", category: "效率", icon: "code", accent: "#7b61c9", installed: false, fresh: true, uses: "0.3.0 特性", tags: ["fork", "sidechat"], desc: "从当前方案分叉一条 Sidechat，原会话不动；带回结论再合并。", solves: "探索不污染主会话，方案可并行比较。", guard: "只读原会话；新分支独立，不自动合并。" },
    { id: "agent-preset", name: "Agent 预设切换", author: "DSH 平台组", version: "0.3.0", category: "效率", icon: "grid", accent: "#5b7a8c", installed: false, fresh: true, uses: "0.3.0 特性", tags: ["preset", "chat mode"], desc: "新建 SuperAgent 时选标准 / 研发 / 分析等预设，而不是继承一个模子。", solves: "每个 SuperAgent 从合适的起点开始。", guard: "预设不能绕过本体边界。" },
    { id: "weekly-pulse", name: "周报摘要", author: "交付体验组", version: "v0.2", category: "数据", icon: "doc", accent: "#2f6d5b", installed: false, uses: "待验证", tags: ["周报", "证据"], desc: "从会话和需求里拼一周进展：先结论，再证据，附来源。", solves: "周报不再手工回忆；事实有链接。", guard: "只读会话 / 需求；不自动外发。" },
    { id: "session-export", name: "会话证据导出", author: "DSH 平台组", version: "v0.1", category: "数据", icon: "import", accent: "#3d7a9c", installed: false, uses: "只读", tags: ["导出", "证据"], desc: "把一段会话导出为 Markdown 证据，保留 messageId 与时间线。", solves: "评审材料可回查，不靠截图。", guard: "导出只读；附 messageId 来源。" },
    { id: "harmony-inspect", name: "鸿蒙真机巡检", author: "终端质量组", version: "v0.3", category: "质量", icon: "laptop", accent: "#2d9160", installed: false, uses: "HDC 可控", tags: ["鸿蒙", "真机"], desc: "读取真机日志与设备状态，失败自动收集证据包。", solves: "真机问题先有证据再找人。", guard: "只读日志；不自动改设备。" },
  ];
  const MARKET_CATEGORIES = ["全部", "已安装", "数据", "协作", "效率", "质量"];

  // 浏览器工作台门户：Agent 正在操作时的任务摘要；输入权在用户接管后必须显式交还。
  const PORTAL_AGENT_TASKS = {
    wisedevops: "读取需求列表 · 定位 PG-243",
    code: "查看 PG-243 的变更记录",
    testcases: "拉取 PG-248 的回归用例",
    logs: "筛选支付结果页近 1 小时日志",
    wisedba: "只读查看 PG-245 的数据库工单",
    harmony: "安装 PG-248 到真机并读取日志",
    cloud: "查看测试资源占用",
    analytics: "查询通勤卡片埋点事件",
    bot: "查看本机 Bot 运行状态",
  };

  const state = {
    page: "board",
    view: "stage",
    filters: { q: "", business: "all", version: "all" },
    focus: false,
    drawer: null,
    drawerTab: "overview",
    variant: {},
    typing: {},
    modal: null,
    newFlow: null,
    selectedImport: new Set(),
    modalError: "",
    resolved: new Set(),
    nudged: new Set(),
    checkedTodos: new Set(),
    opsTab: "bots",
    botScope: "local",
    defaultModel: "deepseek-v3.2",
    modelRange: "24h",
    legacy: null,
    dslOverride: {},
    stageToolFlip: {},
    toolView: null,
    toolCase: {},
    traceStep: "fewshot",
    chatFor: null,
    dshSessions: [],
    dshConnected: false,
    dshFocusInitialized: false,
    hostRail: false,
    amQuadrant: "attn",
    amReq: "",
    wsPickerFor: "",
    saSelected: new Set(),
    saSourceFilter: "all",
    welinkThreadId: "wl-gaoyuan",
    welinkCursor: 11,
    welinkDraft: "",
    welinkOntologyDone: {},
    welinkTodoDone: {},
    ontologyChat: [],
    ontologyChatPending: "",
    ontologyPendingAction: null,
    saSearchQuery: "",
    saSearchResults: [],
    saSearchError: "",
    saSearchLoading: false,
    saSearchRequestId: 0,
    portals: PORTAL_SEED.map((p) => ({ ...p })),
    portalTab: "library",
    portalTabs: ["wisedevops", "harmony", "cloud", "analytics"],
    portalFilter: "全部",
    portalQuery: "",
    marketQuery: "",
    marketFilter: "全部",
    portalInputOwner: {},
    portalDemoValue: {},
    marketInstalled: new Set(MARKET_PLUGINS.filter((p) => p.installed).map((p) => p.id)),
    marketDetailId: null,
    saActiveHidden: new Set(),
    planChecks: {},
    planScopes: {},
    protoKnobs: {},
    caseFlow: { stage: 0, guide: false, localOnly: false, skipped: false, syncedAll: false },
    caseDetail: null,
    nextId: 251,
  };

  const getReq = (id) => requirements.find((r) => r.id === id);
  function ownerBadge(name, size = "sm") {
    const o = OWNERS[name] || { color: "#667085", initial: name ? name[0] : "?" };
    return `<span class="av av-${size}" style="background:${o.color}" title="${esc(name)}">${esc(o.initial)}</span>`;
  }

  function attentionReqs() {
    return requirements.filter((r) => r.health === "attention");
  }
  function blockedReqs() {
    return requirements.filter((r) => r.health === "blocked");
  }

  function filteredReqs() {
    const q = state.filters.q.trim().toLowerCase();
    return requirements.filter((r) => {
      if (state.focus && r.health !== "attention") return false;
      if (state.filters.business !== "all" && r.business !== state.filters.business) return false;
      if (state.filters.version !== "all" && !r.version.startsWith(state.filters.version)) return false;
      if (q && !`${r.id} ${r.title} ${r.business} ${r.owner} ${r.version}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function hasActiveFilters() {
    return state.filters.q.trim() !== "" || state.filters.business !== "all" || state.filters.version !== "all" || state.focus;
  }

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  /* ---------- shell + navigation ---------- */
  function railHTML() {
    const todoCount = attentionReqs().length;
    const nav = (page, ic, label, badge) => `
      <button type="button" class="nav-btn ${state.page === page ? "active" : ""}" data-action="nav" data-page="${page}" ${state.page === page ? 'aria-current="page"' : ""}>
        ${icon(ic, 18)}<span>${label}</span>${badge ? `<span class="nav-badge">${badge}</span>` : ""}
      </button>`;
    return `
      <aside class="rail" aria-label="主导航">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#ffffff"/><path d="M9 24V8h9.2a6.2 6.2 0 0 1 0 12.4H13v-5h4.6a1.5 1.5 0 1 0 0-3H13V24Z" fill="#13233c"/><circle cx="23.2" cy="23.2" r="2.6" fill="#ff9a5c"/></svg></span>
          <span><span class="brand-name">PaymentGo</span><span class="brand-sub">交付工作台</span></span>
        </div>
        <div class="rail-section">每天看</div>
        <nav class="rail-nav">
          ${nav("dsh", "chat", "SuperAgent", state.dshSessions.length ? String(state.dshSessions.length) : "")}
          ${nav("board", "board", "交付概览")}
          ${nav("todos", "todo", "我的待办", todoCount)}
        </nav>
        <div class="rail-section">按需进入</div>
        <nav class="rail-nav">
          ${nav("portals", "grid", "快捷入口")}
          ${nav("studio", "spark", "原型工坊")}
          ${nav("reflow", "repeat", "案例回流")}
          ${nav("ops", "pulse", "运行中心")}
        </nav>
        <div class="rail-spacer"></div>
        <div class="rail-foot">
          <button type="button" class="rail-link" data-action="open-about">${icon("info", 15)}<span>设计说明</span></button>
          <div class="rail-user">
            ${ownerBadge("林芮", "md")}
            <span class="rail-user-text"><strong>林芮</strong><small>产品 · 支付业务</small></span>
          </div>
          <div class="rail-note">演练数据 · 全部为模拟</div>
        </div>
      </aside>`;
  }

  function pageHead(title, subtitle, actions = "", eyebrow = "") {
    return `
      <header class="page-head">
        <div class="page-head-title">
          ${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ""}
          <h1>${title}</h1>
          <p class="subtitle">${subtitle}</p>
        </div>
        ${actions ? `<div class="head-actions">${actions}</div>` : ""}
      </header>`;
  }

  /* ---------- board ---------- */
  const ATTENTION_QUADRANTS = [
    { key: "attn", label: "需你决定", spot: "右上 · 现在 × 你决定", desc: "待拍板 / 待验收，进入焦点条。", cls: "attn" },
    { key: "blocked", label: "外部等待", spot: "左上 · 现在 × 等回执", desc: "不用你操作，但会标明卡在哪。", cls: "blocked" },
    { key: "ok", label: "安静推进", spot: "左下 · 自动推进", desc: "助手 / 团队会自动继续，不用盯，也不会出现在焦点条。", cls: "ok" },
    { key: "later", label: "稍后处理", spot: "右下 · 稍后", desc: "可以晚点再看，但不代表不用你确认。", cls: "later" },
  ];

  function attentionMapGroups() {
    return {
      attn: attentionReqs(),
      blocked: blockedReqs(),
      ok: requirements.filter((r) => r.health !== "attention" && r.health !== "blocked"),
      later: [],
    };
  }

  function attentionGroupsFromIds(ids) {
    const out = { attn: [], blocked: [], ok: [], later: [] };
    for (const key of Object.keys(out)) {
      for (const id of (ids && ids[key]) || []) { const r = getReq(id); if (r) out[key].push(r); }
    }
    return out;
  }

  function attentionQuadrant(key) {
    return ATTENTION_QUADRANTS.find((q) => q.key === key) || ATTENTION_QUADRANTS[0];
  }

  function attentionDotBox(key) {
    return ({
      attn: { x: 118, y: 27, w: 58, h: 26, cols: 3 },
      blocked: { x: 39, y: 31, w: 56, h: 23, cols: 3 },
      ok: { x: 38, y: 68, w: 64, h: 27, cols: 7 },
      later: { x: 118, y: 68, w: 58, h: 26, cols: 3 },
    })[key];
  }

  function attentionQuadrantRect(key) {
    if (key === "attn") return { x: 104, y: 10, w: 80, h: 48 };
    if (key === "blocked") return { x: 30, y: 10, w: 74, h: 48 };
    if (key === "ok") return { x: 30, y: 58, w: 74, h: 46 };
    return { x: 104, y: 58, w: 80, h: 46 };
  }

  function attentionMapDots(key, items, selectedReq) {
    const box = attentionDotBox(key);
    const n = items.length;
    if (!n) return "";
    const cols = Math.min(box.cols, Math.max(1, n));
    const rows = Math.ceil(n / cols);
    const radius = key === "attn" ? 2.5 : key === "blocked" ? 2.2 : key === "ok" ? 1.7 : 1.8;
    return items.map((req, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = box.x + (col + 0.5) * (box.w / cols) + (((i * 37) % 5) - 2) * 0.3;
      const y = box.y + (row + 0.5) * (box.h / rows) + (((i * 53) % 5) - 2) * 0.2;
      return `<circle class="am-dot ${key}${selectedReq === req.id ? " selected" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" data-action="am-select-req" data-quadrant="${key}" data-id="${esc(req.id)}"><title>${esc(req.id)} · ${esc(req.title)}</title></circle>`;
    }).join("");
  }

  function attentionMapSVG(attn, blocked, ok, opts = {}) {
    const attnCount = Math.max(0, Number(attn) || 0);
    const blockedCount = Math.max(0, Number(blocked) || 0);
    const okCount = Math.max(0, Number(ok) || 0);
    const groups = opts.groups || attentionMapGroups();
    const selected = opts.selectedQuadrant || state.amQuadrant || "attn";
    const selectedReq = opts.selectedReq || "";
    const quads = ATTENTION_QUADRANTS.map((q) => {
      const r = attentionQuadrantRect(q.key);
      return `<rect class="am-quadrant ${q.cls}${selected === q.key ? " selected" : ""}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" data-action="am-select-quadrant" data-quadrant="${q.key}"><title>${esc(q.label)} · ${groups[q.key].length} 条</title></rect>`;
    }).join("");
    const dots = ATTENTION_QUADRANTS.map((q) => attentionMapDots(q.key, groups[q.key], selectedReq)).join("");
    return `<svg class="attention-map-svg" viewBox="0 0 190 126" role="img" aria-label="注意力坐标：横轴从自动推进到你决定，纵轴从现在到稍后；${attnCount} 件需要你决定，${blockedCount} 件等回执，${okCount} 条安静推进。点击点或象限，列出该区域的对话。">
      ${quads}
      <path class="am-axis" d="M30 104V10M30 104H184"/>
      <text x="2" y="22" class="am-axis-label">现在</text>
      <text x="2" y="96" class="am-axis-label">稍后</text>
      <text x="32" y="121" class="am-axis-label">自动推进</text>
      <text x="182" y="121" text-anchor="end" class="am-axis-label">你决定</text>
      <text x="180" y="22" text-anchor="end" class="am-hint">先看右上</text>
      <text x="180" y="101" text-anchor="end" class="am-later-label">稍后处理</text>
      ${dots}
    </svg>`;
  }

  function focusCountHTML(attnCount, blocked, ok) {
    const map = `<button type="button" class="focus-map" data-action="open-attention-map" aria-label="注意力坐标：横轴从自动推进到你决定，纵轴从现在到稍后；需要你决定 ${attnCount} 件，等回执 ${blocked} 件，安静推进 ${ok} 条。点击点或象限查看对应对话">
      <span class="focus-map-top"><span class="focus-map-title">注意力坐标 <em>?</em></span><span class="focus-map-key"><i class="attn"></i>你决定 <i class="blocked"></i>等回执 <i class="ok"></i>自动</span></span>
      ${attentionMapSVG(attnCount, blocked, ok)}
    </button>`;
    return `<div class="focus-count">
      <div class="focus-copy">
        <div class="focus-num">${attnCount}</div>
        <div class="focus-label">件需要你决定</div>
        <div class="focus-sub">${blocked} 条外部等待 · ${ok} 条安静推进${attnCount ? "，不用盯" : ""}</div>
      </div>
      ${map}
    </div>`;
  }

  function focusBandData() {
    const attn = attentionReqs();
    const blocked = blockedReqs().length;
    const ok = requirements.length - attn.length - blocked;
    return {
      total: requirements.length, attnCount: attn.length, blockedCount: blocked, okCount: ok,
      items: attn.slice(0, 4).map((r) => ({
        id: r.id, label: r.next ? r.next.label : "待你处理", title: r.title,
        meta: `${r.next ? r.next.title : r.signal} · ${r.owner} 等你`,
      })),
    };
  }

  function focusBandFromData(d) {
    const attnCount = Number(d.attnCount) || 0;
    const blocked = Number(d.blockedCount) || 0;
    const ok = Number(d.okCount) || 0;
    const focusBlock = focusCountHTML(attnCount, blocked, ok);
    const items = Array.isArray(d.items) ? d.items : [];
    if (!attnCount || !items.length) {
      return `<section class="focus-band focus-clear" aria-label="今日焦点">${focusBlock}<div class="focus-empty">${icon("check", 18)}<span>现在没有需要你介入的事。助手和团队会继续推进，有变化会浮到这里。</span></div></section>`;
    }
    const list = items.map((it) => `<button type="button" class="focus-item" data-action="open-req" data-id="${esc(it.id)}">
      <span class="focus-top"><span class="f-id">${esc(it.id)}</span><span class="f-action">${esc(it.label || "待你处理")}${icon("arrow", 13)}</span></span>
      <span class="f-title">${esc(it.title || "")}</span>
      <span class="f-meta">${esc(it.meta || "")}</span>
    </button>`).join("");
    return `<section class="focus-band" aria-label="今日焦点">${focusBlock}<div class="focus-list">${list}</div></section>`;
  }

  // 焦点条是独立的 A2UI surface：组件树固定为 1 个 FocusBand 根组件，数字 / 点 / 列表来自 / 数据。
  function buildFocusBandMessages() {
    const sid = "pg-board-focus";
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: focusBandData() } },
      { updateComponents: { surfaceId: sid, components: [{ id: "root", component: "FocusBand", data: { path: "/" } }] } },
    ];
  }

  function buildAttentionMapMessages(attn, blocked, ok) {
    const sid = "pg-attention-map";
    const groups = attentionMapGroups();
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: {
        attnCount: Number(attn) || 0, blockedCount: Number(blocked) || 0, okCount: Number(ok) || 0, laterCount: groups.later.length,
        selectedQuadrant: state.amQuadrant || "attn", selectedReq: state.amReq || "",
        groups: Object.fromEntries(Object.entries(groups).map(([key, list]) => [key, list.map((r) => r.id)])),
      } } },
      { updateComponents: { surfaceId: sid, components: [{ id: "root", component: "AttentionMap", data: { path: "/" } }] } },
    ];
  }

  function focusBandHTML() {
    try {
      return renderA2UISurface(buildFocusBandMessages());
    } catch (err) {
      console.error("A2UI focus band render failed", err);
      return focusBandFromData(focusBandData());
    }
  }

  function pipsHTML(done, total = 5) {
    let s = "";
    for (let i = 0; i < total; i++) s += `<i class="pip ${i < done ? "on" : ""}"></i>`;
    return `<span class="evidence" aria-label="证据 ${done}/${total}" title="证据 ${done}/${total}">${s}</span>`;
  }

  // The board itself is an A2UI surface: columns / version lanes / cards are all
  // generated from updateComponents messages, and each requirement chooses a
  // card component by its content template + health.
  const CARD_COMPONENT_BY_TEMPLATE = {
    commute: "CommuteCard", payment: "PaymentCard", risk: "RiskCard", wallet: "WalletCard",
    service: "ServiceCard", public: "PublicCard", ops: "OpsCard", generic: "GenericCard",
  };

  function cardModelFor(r, showStage) {
    const st = stageOf(r.stage);
    const t = templateOf(r);
    const o = OWNERS[r.owner] || { color: "#667085", initial: (r.owner || "?")[0] };
    return {
      id: r.id, title: r.title, version: r.version, source: r.source, updated: r.updated, fresh: !!r.fresh,
      srcNew: r.source === "新建", health: r.health, signal: r.signal, evidenceDone: r.evidenceDone ?? 0, total: r.total,
      showStage: !!showStage, stageShort: st.short, stageColor: st.color, templateShort: t.short, templateColor: t.accent,
      owner: r.owner, ownerInitial: o.initial, ownerColor: o.color,
    };
  }

  function renderReqCardModel(m) {
    const isA = m.health === "attention";
    const isB = m.health === "blocked";
    return `<button type="button" class="req-card ${isA ? "is-attention" : ""} ${isB ? "is-blocked" : ""}" data-action="open-req" data-id="${esc(m.id)}" aria-label="打开 ${esc(m.id)} ${esc(m.title)}">
      <span class="card-top">
        <span class="card-id">${esc(m.id)}</span>
        <span class="src-tag ${m.srcNew ? "new" : ""}">${esc(m.source)}</span>
        ${m.fresh ? '<span class="fresh-tag">新导入</span>' : ""}
        <span class="card-time">${esc(m.updated)}</span>
      </span>
      <span class="card-title">${esc(m.title)}</span>
      <span class="card-meta">
        <span class="ver">${esc(m.version)}</span>
        ${m.showStage ? `<span class="stage-tag"><i style="background:${esc(m.stageColor)}"></i>${esc(m.stageShort)}</span>` : ""}
        <span class="tpl-chip" style="color:${esc(m.templateColor)};border-color:${esc(m.templateColor)}55;background:${esc(m.templateColor)}12" title="需求模板">${esc(m.templateShort)}</span>
        <span class="owner"><span class="av av-xs" style="background:${esc(m.ownerColor)}">${esc(m.ownerInitial)}</span>${esc(m.owner)}</span>
      </span>
      <span class="card-bottom">
        <span class="card-signal"><i class="dot" style="background:${isA ? "var(--amber)" : isB ? "var(--red)" : "#a8b3c2"}"></i>${esc(m.signal)}</span>
        ${pipsHTML(m.evidenceDone, m.total)}
      </span>
    </button>`;
  }

  function buildCardMessages(r, showStage = false) {
    const sid = `pg-${r.id}-card`;
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: cardModelFor(r, showStage) } },
      { updateComponents: { surfaceId: sid, components: [{ id: "root", component: CARD_COMPONENT_BY_TEMPLATE[r.templateId] || "GenericCard", card: { path: "/" } }] } },
    ];
  }

  function buildBoardMessages() {
    const items = filteredReqs();
    const cards = {};
    for (const r of items) cards[r.id] = cardModelFor(r, state.view === "version");
    const components = [];
    const add = (c) => components.push(c);
    const addCard = (r) => {
      const cid = `card-${r.id}`;
      add({ id: cid, component: CARD_COMPONENT_BY_TEMPLATE[r.templateId] || "GenericCard", card: { path: `/cards/${r.id}` } });
      return cid;
    };
    if (state.view === "version") {
      const lanes = [
        { key: "v3", title: "v3.x · 规划", desc: "下一版本，还在澄清与预研" },
        { key: "v2", title: "v2.x · 新版", desc: "正在打磨下一版能力" },
        { key: "v1", title: "v1.x · 在途", desc: "当前主版本交付" },
        { key: "v0", title: "v0.x · 试验", desc: "小范围原型与验证" },
      ];
      const rootChildren = [];
      for (const lane of lanes) {
        const list = items.filter((r) => r.version.startsWith(lane.key));
        if (!list.length) continue;
        const id = `lane-${lane.key}`;
        add({ id, component: "VersionLane", title: lane.title, desc: lane.desc, count: list.length, children: list.map(addCard) });
        rootChildren.push(id);
      }
      add({ id: "root", component: "BoardVersion", children: rootChildren });
    } else {
      const shownStages = state.focus ? STAGES.filter((s) => items.some((r) => r.stage === s.key)) : STAGES;
      const rootChildren = [];
      for (const s of shownStages) {
        const list = items.filter((r) => r.stage === s.key);
        const id = `col-${s.key}`;
        add({ id, component: "StageColumn", label: s.label, hint: s.hint, color: s.color, count: list.length, children: list.map(addCard) });
        rootChildren.push(id);
      }
      add({ id: "root", component: "BoardColumns", children: rootChildren });
    }
    const sid = `pg-board-${state.view}`;
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: { view: state.view, focus: state.focus, count: items.length, cards } } },
      { updateComponents: { surfaceId: sid, components } },
    ];
  }

  function boardHostHTML() {
    const items = filteredReqs();
    if (!items.length) {
      return `<div class="empty-state">${icon("search", 22)}<h3>没有符合条件的需求</h3><p>换一个业务、版本或搜索词试试。</p><button type="button" class="btn btn-ghost btn-sm" data-action="reset-filters">清空筛选</button></div>`;
    }
    try {
      return renderA2UISurface(buildBoardMessages());
    } catch (err) {
      console.error("A2UI board render failed", err);
      return `<div class="empty-state">${icon("alert", 22)}<h3>A2UI 看板渲染失败</h3><p>${esc(err.message || String(err))}</p></div>`;
    }
  }

  function boardPageHTML() {
    const total = requirements.length;
    const shown = filteredReqs().length;
    const businesses = ["全部业务", "支付业务", "钱包", "风控", "服务分发", "公共"];
    const versions = [
      ["all", "全部版本"], ["v3", "v3.x 规划"], ["v2", "v2.x 新版"], ["v1", "v1.x 在途"], ["v0", "v0.x 试验"],
    ];
    const actions = `
      <button type="button" class="btn btn-primary" data-action="open-import">${icon("import", 16)}导入需求</button>
      <button type="button" class="btn btn-ghost" data-action="open-new">${icon("plus", 16)}新建需求</button>`;
    return `${pageHead("交付概览", "所有需求，一条交付链路。先看需要你介入的。", actions)}
      ${focusBandHTML()}
      <div class="board-tools">
        <label class="search">${icon("search", 16)}<input id="search-input" type="search" value="${esc(state.filters.q)}" placeholder="搜索需求、编号或负责人…" aria-label="搜索需求" autocomplete="off"><kbd>/</kbd></label>
        <div class="seg" role="group" aria-label="视图切换">
          <button type="button" class="${state.view === "stage" ? "active" : ""}" data-action="set-view" data-view="stage" aria-pressed="${state.view === "stage"}">按阶段</button>
          <button type="button" class="${state.view === "version" ? "active" : ""}" data-action="set-view" data-view="version" aria-pressed="${state.view === "version"}">按版本</button>
        </div>
        <select class="select" id="business-select" aria-label="按业务筛选" data-filter="business">
          ${businesses.map((b) => `<option value="${b === "全部业务" ? "all" : b}" ${state.filters.business === (b === "全部业务" ? "all" : b) ? "selected" : ""}>${b}</option>`).join("")}
        </select>
        <select class="select" id="version-select" aria-label="按版本筛选" data-filter="version">
          ${versions.map(([v, label]) => `<option value="${v}" ${state.filters.version === v ? "selected" : ""}>${label}</option>`).join("")}
        </select>
        <label class="toggle"><input type="checkbox" id="focus-toggle" data-filter="focus" ${state.focus ? "checked" : ""}><span class="switch"></span>只看需我处理 <span class="toggle-count">${attentionReqs().length}</span></label>
        <button type="button" class="btn-reset" id="reset-filters" data-action="reset-filters" ${hasActiveFilters() ? "" : "hidden"}>重置</button>
        <button type="button" class="btn-dsl" data-action="open-board-dsl" title="查看看板的 A2UI DSL">${icon("layers", 12)}A2UI 看板</button>
        <span class="result-count" id="result-count">${shown} / ${total}</span>
      </div>
      <div id="board-host">${boardHostHTML()}</div>`;
  }

  function refreshBoardOnly() {
    const host = document.getElementById("board-host");
    if (host) host.innerHTML = boardHostHTML();
    const reset = document.getElementById("reset-filters");
    if (reset) reset.hidden = !hasActiveFilters();
    const count = document.getElementById("result-count");
    if (count) count.textContent = `${filteredReqs().length} / ${requirements.length}`;
  }

  /* ---------- todos ---------- */
  function todoRowHTML(r) {
    return `<button type="button" class="todo-req" data-action="open-req" data-id="${r.id}">
      <span class="todo-req-id">${r.id}</span>
      <span class="todo-req-main"><strong>${esc(r.title)}</strong><small>${r.next ? esc(r.next.title) : esc(r.signal)} · ${esc(r.owner)} 在等</small></span>
      <span class="todo-req-cta">${r.next ? esc(r.next.label) : "查看"}${icon("arrow", 14)}</span>
    </button>`;
  }

  function todosPageHTML() {
    const attn = attentionReqs();
    const undone = PERSONAL_TODOS.filter((t) => !state.checkedTodos.has(t.id));
    return `${pageHead("我的待办", "只有需要你出手的事会来到这里。其余的，交给流程。")}
      <div class="todo-wrap">
        <section class="todo-group">
          <div class="todo-group-head"><h2>需要你决定</h2><span class="pill-count">${attn.length}</span><span class="tg-sub">不处理，需求会停在这里</span></div>
          ${attn.length ? `<div class="todo-req-list">${attn.map(todoRowHTML).join("")}</div>` : `<div class="todo-empty">${icon("check", 17)}今天没有需要你决定的事。</div>`}
        </section>
        <section class="todo-group">
          <div class="todo-group-head"><h2>我在跟进</h2><span class="pill-count muted">${undone.length}</span><span class="tg-sub">只是提醒，不催你</span></div>
          <div class="todo-check-list">
            ${PERSONAL_TODOS.map((t) => {
              const checked = state.checkedTodos.has(t.id);
              return `<label class="todo-check ${checked ? "done" : ""}">
                <input type="checkbox" data-todo-check="${t.id}" ${checked ? "checked" : ""}>
                <span class="tick" aria-hidden="true">${icon("check", 13)}</span>
                <span class="todo-check-body"><strong>${esc(t.title)}</strong><small>${esc(t.meta)}</small></span>
                <span class="todo-tag">${t.tag}</span>
              </label>`;
            }).join("")}
          </div>
        </section>
        <section class="todo-group">
          <div class="todo-group-head"><h2>今天已完成</h2><span class="pill-count muted">${DONE_TODOS.length}</span></div>
          <div class="done-list">
            ${DONE_TODOS.map((t) => `<div class="done-row">${icon("check", 14)}<span class="done-body"><strong>${esc(t.title)}</strong><small>${esc(t.meta)}</small></span></div>`).join("")}
          </div>
        </section>
      </div>`;
  }

  /* ---------- 快捷入口：tab 化的常用门户入口；每张门户卡由 A2UI PortalCard 生成 ---------- */
  function portalById(id) {
    return state.portals.find((p) => p.id === id);
  }

  function filteredPortals() {
    const q = state.portalQuery.trim().toLowerCase();
    return state.portals.filter((p) => {
      if (state.portalFilter === "收藏" && !p.fav) return false;
      if (state.portalFilter !== "全部" && state.portalFilter !== "收藏" && p.category !== state.portalFilter) return false;
      if (q && !`${p.name} ${p.desc} ${p.category} ${p.url}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function portalCardHTML(m) {
    return `<div class="portal-card ${m.fav ? "is-fav" : ""}" role="button" tabindex="0" data-action="portal-open" data-id="${esc(m.id)}" aria-label="打开门户 ${esc(m.name)}">
      <span class="portal-ic" style="--pc-accent:${esc(m.accent)}">${icon(m.icon || "grid", 22)}</span>
      <span class="portal-main"><b class="portal-name">${esc(m.name)}</b><small>${esc(m.subtitle)}</small></span>
      <button type="button" class="portal-star ${m.fav ? "on" : ""}" data-action="portal-star" data-id="${esc(m.id)}" aria-label="${m.fav ? "取消收藏" : "收藏"} ${esc(m.name)}" aria-pressed="${!!m.fav}">${m.fav ? "★" : "☆"}</button>
    </div>`;
  }

  function buildPortalCardMessages(p) {
    const sid = `portal-card-${String(p.id).replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    const data = {
      id: p.id, name: p.name, category: p.category, accent: p.accent, icon: p.icon || "grid",
      subtitle: state.portalTabs.includes(p.id) ? "已打开 1 页" : p.desc, fav: !!p.fav,
    };
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: data } },
      { updateComponents: { surfaceId: sid, components: [{ id: "root", component: "PortalCard", portal: { path: "/" } }] } },
    ];
  }

  function portalGridHTML() {
    const list = filteredPortals();
    if (!list.length) {
      return `<div class="empty-state">${icon("search", 22)}<h3>没有符合条件的门户</h3><p>换一个分类或搜索词，或者从浏览器导入新的门户。</p><button type="button" class="btn btn-ghost btn-sm" data-action="portal-clear-filters">清空筛选</button></div>`;
    }
    return `<div class="portal-grid">${list.map((p) => renderA2UISurface(buildPortalCardMessages(p))).join("")}</div>`;
  }

  function refreshPortalGridOnly() {
    const host = document.getElementById("portal-grid-host");
    if (host) host.innerHTML = portalGridHTML();
    const count = document.getElementById("portal-count");
    if (count) count.textContent = `${filteredPortals().length} 个门户`;
  }

  function activeConversationSessions() {
    const sessions = Array.isArray(state.dshSessions) ? state.dshSessions : [];
    return [...sessions]
      .filter((s) => !state.saActiveHidden.has(s.id))
      .sort((a, b) => Number(!!b.running) - Number(!!a.running) || (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 4);
  }

  function portalTabStripHTML() {
    const items = state.portalTabs.map(portalById).filter(Boolean);
    const active = activeConversationSessions();
    return `<div class="portal-tabs" role="tablist" aria-label="快捷入口标签">
      <button type="button" role="tab" class="ptab ${state.portalTab === "library" ? "active" : ""}" data-action="portal-tab" data-id="library" aria-selected="${state.portalTab === "library"}">${icon("grid", 15)}快捷入口</button>
      ${items.map((p) => { const owner = portalInputOwner(p.id); return `<div class="ptab-item ${state.portalTab === p.id ? "active" : ""}">
        <button type="button" role="tab" class="ptab" data-action="portal-tab" data-id="${esc(p.id)}" aria-selected="${state.portalTab === p.id}"><span class="ptab-ic" style="--pc-accent:${esc(p.accent)}">${icon(p.icon || "grid", 14)}</span><span>${esc(p.name)}</span>${owner === "user" ? `<span class="ptab-takeover-dot" title="你已接管此门户" aria-label="你已接管此门户"></span>` : ""}</button>
        <button type="button" class="ptab-x" data-action="portal-close" data-id="${esc(p.id)}" aria-label="关闭 ${esc(p.name)}">×</button>
      </div>`; }).join("")}
      ${active.length ? `<span class="ptab-sep" aria-hidden="true"></span><span class="ptab-group-label">${icon("spark", 13)}活跃对话</span>${active.map((s) => { const m = dshSessionModel(s); return `<div class="ptab-item ptab-session-item${m.running ? " running" : ""}">
        <button type="button" role="tab" class="ptab ptab-session" data-action="open-dsh-session" data-session-id="${esc(s.id)}" aria-selected="false" title="${esc(m.title)} · ${esc(m.sessionId)} · 打开 SuperAgent"><span class="ptab-ic" style="--pc-accent:${m.running ? "var(--blue)" : "var(--muted)"}">${icon("chat", 14)}</span><span class="ptab-session-title">${esc(m.title)}</span><span class="ptab-session-tail">#${esc(String(s.id).slice(-4))}</span><i class="ptab-live-dot" aria-hidden="true"></i></button>
        <button type="button" class="ptab-x" data-action="sa-active-hide" data-session-id="${esc(s.id)}" aria-label="从活跃对话中移除 ${esc(m.title)}（会话保留）">×</button>
      </div>`; }).join("")}` : ""}
      <span class="ptab-count">${icon("grid", 13)}门户 ${items.length}${active.length ? ` · 活跃对话 ${active.length}` : ""}</span>
    </div>`;
  }

  function portalLibraryHTML() {
    const cats = PORTAL_CATEGORIES;
    const active = activeConversationSessions();
    const activeHTML = active.length ? `<section class="portal-active" aria-label="活跃对话">
      <div class="portal-active-head"><div><div class="section-label">活跃对话</div><b>运行中 / 最近活跃的 SuperAgent</b></div><button type="button" class="link-btn" data-action="nav" data-page="dsh">全部 ${state.dshSessions.length} 个 SuperAgent ${icon("arrow", 13)}</button></div>
      <div class="portal-active-grid">${active.map((s) => { const m = dshSessionModel(s); return `<button type="button" class="portal-active-card" data-action="open-dsh-session" data-session-id="${esc(s.id)}" aria-label="打开 SuperAgent ${esc(m.title)}">
        <span class="portal-active-ico">${icon(m.running ? "pulse" : "chat", 16)}</span>
        <span class="portal-active-main"><b>${esc(m.title)} <em>#${esc(String(s.id).slice(-4))}</em></b><small>${esc(m.workspace)} · ${esc(m.updatedLabel)}${m.sourceType === "welink" ? ` · WeLink 助手${m.sourceDetail ? ` · ${esc(m.sourceDetail)}` : ""}` : m.sourceType === "bot" ? ` · SuperAgent Bot${m.sourceDetail ? ` · ${esc(m.sourceDetail)}` : ""}` : ""}</small></span>
        <span class="portal-active-state${m.running ? " on" : ""}">${esc(m.stateLabel)}</span>
        <span class="portal-active-go">${icon("arrow", 14)}</span>
      </button>`; }).join("")}</div>
    </section>` : "";
    const wlUnread = welinkUnreadTotal();
    return `${pageHead("快捷入口", "常用门户和活跃对话收在一处；需要时直接点标签。门户只提供入口，真正的判断和对话仍在 DSH。", `<button type="button" class="btn btn-ghost btn-sm" data-action="portal-open" data-id="welink">${icon("chat", 14)}WeLink 消息${wlUnread ? `<span class="wl-unread">${wlUnread}</span>` : ""}</button><button type="button" class="btn btn-ghost btn-sm" data-action="portal-import-open">${icon("import", 14)}从浏览器导入</button><button type="button" class="btn btn-primary btn-sm" data-action="portal-add-open">${icon("plus", 14)}添加门户</button>`)}
      ${activeHTML}
      ${portalMarketBannerHTML()}
      <div class="portal-toolbar">
        <label class="portal-search">${icon("search", 16)}<input id="portal-search-input" type="search" value="${esc(state.portalQuery)}" placeholder="搜索门户名称、网址或别名" aria-label="搜索门户" autocomplete="off"></label>
        <span class="portal-open-count">${icon("grid", 14)}已打开 ${state.portalTabs.length}</span>
      </div>
      <div class="portal-cats" role="group" aria-label="门户分类">
        ${cats.map((c) => `<button type="button" class="portal-cat ${state.portalFilter === c ? "active" : ""}" data-action="portal-filter" data-cat="${esc(c)}" aria-pressed="${state.portalFilter === c}">${c === "收藏" ? "★ " : ""}${esc(c)}</button>`).join("")}
      </div>
      <div id="portal-grid-host">${portalGridHTML()}</div>
      <div class="portal-foot"><span id="portal-count">${filteredPortals().length} 个门户</span><button type="button" class="link-btn" data-action="portal-group-open">${icon("spark", 14)}打开研发联调组 ${icon("arrow", 13)}</button></div>`;
  }

  function filteredMarketPlugins() {
    const q = state.marketQuery.trim().toLowerCase();
    return MARKET_PLUGINS.filter((p) => {
      if (state.marketFilter === "已安装") {
        if (!state.marketInstalled.has(p.id)) return false;
      } else if (state.marketFilter !== "全部" && p.category !== state.marketFilter) return false;
      if (q && !`${p.name} ${p.desc} ${p.solves} ${p.author} ${p.tags.join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function marketCardHTML(p) {
    const on = state.marketInstalled.has(p.id);
    return `<article class="pm-card${on ? " is-installed" : ""}${p.weeklyPick ? " is-pick" : ""}">
      <div class="pm-card-head"><span class="pm-icon" style="--pc-accent:${esc(p.accent)}">${icon(p.icon, 20)}</span><div class="pm-title"><div class="pm-title-line"><b>${esc(p.name)}</b>${p.weeklyPick ? `<span class="pm-pick-badge">${icon("spark", 10)} 本周编辑精选</span>` : ""}${p.fresh ? `<span class="pm-fresh-badge">0.3.0</span>` : ""}</div><small>${esc(p.author)} · ${esc(p.version)}</small></div><span class="pm-verified">${icon("shield", 11)} 内部审核</span></div>
      <p class="pm-desc">${esc(p.desc)}</p>
      <p class="pm-solves"><span>解决</span>${esc(p.solves)}</p>
      <div class="pm-tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      <div class="pm-card-foot"><span class="pm-uses">${icon("pulse", 12)} ${esc(p.uses)}</span><div class="pm-card-actions"><button type="button" class="btn btn-quiet btn-xs" data-action="market-detail" data-id="${esc(p.id)}">详情</button><button type="button" class="btn ${on ? "btn-ghost" : "btn-primary"} btn-xs" data-action="market-toggle" data-id="${esc(p.id)}" title="${on ? "点击卸载（离线演示）" : "安装（离线演示）"}">${on ? `${icon("check", 12)} 已安装` : "安装"}</button></div></div>
    </article>`;
  }

  function marketGridHTML() {
    const list = filteredMarketPlugins();
    if (!list.length) {
      return `<div class="empty-state">${icon("search", 22)}<h3>没有符合条件的插件</h3><p>换个分类或搜索词试试；也可以回到「全部」看所有内部精选。</p><button type="button" class="btn btn-ghost btn-sm" data-action="market-clear-filters">清空筛选</button></div>`;
    }
    return `<div class="pm-grid">${list.map(marketCardHTML).join("")}</div>`;
  }

  function refreshMarketGridOnly() {
    const host = document.getElementById("market-grid-host");
    if (host) host.innerHTML = marketGridHTML();
    const count = document.getElementById("market-count");
    if (count) count.textContent = `${filteredMarketPlugins().length} 个插件`;
  }

  function marketDetailModalHTML() {
    const p = MARKET_PLUGINS.find((x) => x.id === state.marketDetailId) || MARKET_PLUGINS[0];
    const on = state.marketInstalled.has(p.id);
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">内部精选插件市场 · ${esc(p.category)}</div><h2>${esc(p.name)}</h2><p class="modal-sub">${esc(p.desc)}</p></div></div>
      <div class="modal-body pm-detail">
        <div class="pm-detail-meta"><span class="pm-icon" style="--pc-accent:${esc(p.accent)}">${icon(p.icon, 22)}</span><div><b>${esc(p.author)}</b><small>${esc(p.version)} · 内部审核通过 · ${esc(p.uses)}</small></div><span class="pm-detail-state${on ? " on" : ""}">${on ? "已安装" : "未安装"}</span></div>
        <section class="pm-detail-section"><h3>解决什么</h3><p>${esc(p.solves)}</p></section>
        <section class="pm-detail-section"><h3>边界 / 权限</h3><p>${esc(p.guard)}</p></section>
        <div class="pm-tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 离线演示：安装状态只在本页变化，不会真的执行 DSH 插件安装。</span><div class="foot-actions"><button type="button" class="btn ${on ? "btn-ghost" : "btn-primary"} btn-sm" data-action="market-toggle" data-id="${esc(p.id)}">${on ? "卸载" : "安装"}</button><button type="button" class="btn btn-quiet btn-sm" data-action="close-modal">关闭</button></div></div>
      </div>`, { label: p.name, wide: true });
  }

  function portalMarketBannerHTML() {
    return `<button type="button" class="portal-market-banner" data-action="portal-open" data-id="plugin-market">
      <span class="pm-banner-kicker">${icon("spark", 13)}内部精选插件市场</span>
      <span class="pm-banner-copy"><b>团队评审过的插件，集中在这里</b><small>${MARKET_PLUGINS.length} 个插件 · 已安装 ${state.marketInstalled.size} · SQLite 搜索 / WeLink 接入 / 本体代办</small></span>
      <span class="pm-banner-go">进入市场 ${icon("arrow", 13)}</span>
    </button>`;
  }

  function pluginMarketHTML() {
    const total = MARKET_PLUGINS.length;
    const installed = state.marketInstalled.size;
    const fresh = MARKET_PLUGINS.filter((p) => p.fresh).length;
    const chips = MARKET_CATEGORIES.map((c) => {
      const n = c === "全部" ? total : c === "已安装" ? installed : MARKET_PLUGINS.filter((p) => p.category === c).length;
      return `<button type="button" class="pm-cat${state.marketFilter === c ? " active" : ""}" data-action="market-filter" data-cat="${esc(c)}" aria-pressed="${state.marketFilter === c}">${esc(c)} <em>${n}</em></button>`;
    }).join("");
    return `${pageHead("内部精选插件市场", "只收录团队评审过、解决明确问题的插件。离线原型：安装状态只在本页演练，不执行真实安装；真的接之前先小范围 dry-run。", `<button type="button" class="btn btn-ghost btn-sm" data-action="portal-tab" data-id="library">${icon("grid", 14)}返回快捷入口</button>`)}
      <div class="pm-stats">
        <div><span>内部精选</span><b>${total}</b><small>团队评审过</small></div>
        <div><span>已安装</span><b>${installed}</b><small>本页模拟状态</small></div>
        <div><span>内部审核</span><b>${total}/${total}</b><small>有明确使用场景</small></div>
        <div><span>0.3.0 新特性</span><b>${fresh}</b><small>可直接试运行</small></div>
      </div>
      <div class="pm-toolbar">
        <label class="pm-search">${icon("search", 16)}<input id="market-search-input" type="search" value="${esc(state.marketQuery)}" placeholder="搜索插件名、用途、团队或标签" aria-label="搜索内部精选插件" autocomplete="off"></label>
        <div class="pm-cats" role="group" aria-label="插件分类">${chips}</div>
        <span class="pm-count" id="market-count">${filteredMarketPlugins().length} 个插件</span>
      </div>
      <div id="market-grid-host">${marketGridHTML()}</div>
      <p class="pm-footnote">${icon("info", 13)}「已安装」只是本页离线演示；真的安装要走 DSH 插件管理，并且先小范围 dry-run。所有插件都必须过内部评审、写清解决什么问题才收录。</p>`;
  }

  function welinkThread(id) {
    return WELINK_THREADS.find((t) => t.id === id) || WELINK_THREADS[0];
  }
  function welinkMessagesFor(threadId) {
    return WELINK_MESSAGES.filter((m) => m.threadId === threadId);
  }
  function welinkUnreadTotal() {
    return WELINK_THREADS.reduce((n, t) => n + (t.unread || 0), 0);
  }
  function welinkCandidateVisible(c) {
    return !c.needsMessage || WELINK_MESSAGES.some((m) => m.id === c.needsMessage);
  }
  function addOntologyFactFromWeLink(c) {
    const key = String(c.predicate || "").split(".")[0];
    const group = SUPERAGENT_ONTOLOGY.groups.find((g) => g.key === key);
    if (!group) return;
    if (group.facts.some((f) => f.p === c.predicate && f.v === c.value)) return;
    group.facts.push({ p: c.predicate, v: c.value, src: `WeLink · ${c.source}` });
  }

  function welinkPageHTML() {
    const thread = welinkThread(state.welinkThreadId);
    state.welinkThreadId = thread.id;
    if (thread.unread) thread.unread = 0;
    const msgs = welinkMessagesFor(thread.id);
    const unread = welinkUnreadTotal();
    const ontology = WELINK_ONTOLOGY_CANDIDATES.filter((c) => c.threadId === thread.id && welinkCandidateVisible(c));
    const todos = WELINK_TODO_CANDIDATES.filter((c) => c.threadId === thread.id && welinkCandidateVisible(c));
    return `${pageHead("WeLink 消息", "把 WeLink 当微信：消息从 WeLinkCLI 进来 → 候选本体 / 候选待办 → 回复与断线恢复。", `<button type="button" class="btn btn-ghost btn-sm" data-action="welink-sync">${icon("retry", 14)}同步新消息 · cursor #${state.welinkCursor}</button><button type="button" class="btn btn-quiet btn-sm" data-action="portal-tab" data-id="library">${icon("grid", 14)}返回快捷入口</button>`)}
      <div class="wl-meta"><span>${icon("chat", 13)}WeLinkCLI 已连接 · ${WELINK_THREADS.length} 个会话 · ${unread} 条未读</span><span>同步游标 <b>#${state.welinkCursor}</b></span><span>把 WeLink 当成微信：线程 / 消息 / 未读 / 回复</span></div>
      <div class="wl-layout">
        <aside class="wl-threads" aria-label="WeLink 会话">
          <div class="wl-threads-head"><div class="section-label">WeLink 会话</div><span>${WELINK_THREADS.length} 个</span></div>
          ${WELINK_THREADS.map((t) => { const tm = welinkMessagesFor(t.id); const last = tm[tm.length - 1]; return `<button type="button" class="wl-thread${t.id === thread.id ? " active" : ""}" data-action="welink-thread" data-id="${esc(t.id)}" aria-pressed="${t.id === thread.id}">
            <span class="wl-avatar" style="background:${esc(t.color)}">${esc(t.avatar)}</span>
            <span class="wl-thread-main"><span class="wl-thread-top"><b>${esc(t.name)}</b><em>${esc(last ? last.time : "")}</em></span><small>${esc(t.subtitle)}</small><span class="wl-thread-last">${esc(last ? last.text : "暂无消息")}</span></span>
            ${t.unread ? `<span class="wl-unread">${t.unread}</span>` : ""}
          </button>`; }).join("")}
        </aside>
        <section class="wl-chat" aria-label="WeLink 对话内容">
          <div class="wl-chat-head"><span class="wl-avatar" style="background:${esc(thread.color)}">${esc(thread.avatar)}</span><div><b>${esc(thread.name)}</b><small>${esc(thread.subtitle)} · WeLink 会话</small></div><span class="wl-chat-tag">${icon("lock", 12)}WeLinkCLI</span></div>
          <div class="wl-messages" id="welink-messages">
            ${msgs.map((m) => `<div class="wl-msg ${m.role === "me" ? "me" : "them"}">
              ${m.role === "me" ? "" : `<span class="wl-msg-av" style="background:${esc(thread.color)}">${esc(thread.avatar)}</span>`}
              <div class="wl-bubble"><small>${esc(m.author)} · ${esc(m.time)}</small><p>${esc(m.text)}</p></div>
            </div>`).join("")}
          </div>
          <div class="wl-composer">
            <label class="wl-label" for="welink-input">通过 WeLink 助手回复「${esc(thread.name)}」</label>
            <textarea id="welink-input" class="wl-input" rows="2" placeholder="写回复，或点「分身起草」按本体填一句…">${esc(state.welinkDraft)}</textarea>
            <div class="wl-compose-foot"><span>${icon("info", 12)}发送前由你确认；总管不自动外发</span><div><button type="button" class="btn btn-ghost btn-sm" data-action="welink-twin-reply" title="按本体和当前对话直接代你回复；验收确认不代发">${icon("spark", 13)}分身代回</button><button type="button" class="btn btn-ghost btn-sm" data-action="welink-draft">${icon("doc", 13)}分身起草</button><button type="button" class="btn btn-primary btn-sm" data-action="welink-send">${icon("arrow", 13)}发送回复</button></div></div>
          </div>
        </section>
        <aside class="wl-extract" aria-label="从 WeLink 消息提炼">
          <section class="wl-panel">
            <div class="wl-panel-head"><div><div class="section-label">本体候选</div><h3>补进用户分身本体</h3></div><span class="wl-panel-count">${ontology.length}</span></div>
            ${ontology.length ? ontology.map((c) => { const done = state.welinkOntologyDone[c.id]; return `<div class="wl-cand${done === "accepted" ? " done" : ""}">
              <code>${esc(c.predicate)}</code><p>${esc(c.value)}</p><small>来自 ${esc(c.source)} · 置信度 ${esc(c.confidence)}</small>
              ${done === "accepted" ? `<span class="wl-cand-done">${icon("check", 12)} 已写入本体</span>` : done === "ignored" ? `<span class="wl-cand-done muted">已忽略</span>` : `<div class="wl-cand-actions"><button type="button" class="btn btn-ghost btn-xs" data-action="welink-onto-accept" data-id="${esc(c.id)}">采纳</button><button type="button" class="btn btn-quiet btn-xs" data-action="welink-onto-ignore" data-id="${esc(c.id)}">忽略</button></div>`}
            </div>`; }).join("") : `<p class="wl-empty-small">当前对话没有待确认的本体候选。</p>`}
          </section>
          <section class="wl-panel">
            <div class="wl-panel-head"><div><div class="section-label">待办候选</div><h3>加入我的待办</h3></div><span class="wl-panel-count">${todos.length}</span></div>
            ${todos.length ? todos.map((c) => `<div class="wl-cand${state.welinkTodoDone[c.id] ? " done" : ""}">
              <p class="wl-todo-title">${esc(c.title)}</p><small>${esc(c.meta)}</small>
              ${state.welinkTodoDone[c.id] ? `<span class="wl-cand-done">${icon("check", 12)} 已加入我的待办</span>` : `<div class="wl-cand-actions"><button type="button" class="btn btn-primary btn-xs" data-action="welink-todo-add" data-id="${esc(c.id)}">＋ 加入待办</button></div>`}
            </div>`).join("") : `<p class="wl-empty-small">当前对话没有待办候选。</p>`}
          </section>
          <p class="wl-extract-note">${icon("info", 13)}本体事实与待办都先给候选，点采纳 / 加入才写入；WeLink 是微信式外部消息，不是另一个 agent。</p>
        </aside>
      </div>`;
  }

  function portalInputOwner(id) {
    return state.portalInputOwner[id] === "user" ? "user" : "agent";
  }

  function portalTakeoverBlockHTML(p) {
    const owner = portalInputOwner(p.id);
    const task = p.agentTask || PORTAL_AGENT_TASKS[p.id] || "读取这个门户并整理需要你决定的事";
    const value = state.portalDemoValue[p.id] || "";
    return `<div class="ptake-bar ${owner}">
      <div class="ptake-main">
        <span class="ptake-icon">${icon(owner === "agent" ? "cpu" : "user", 15)}</span>
        <div class="ptake-copy">
          <div class="ptake-title"><b>${owner === "agent" ? "Agent 正在操作这个门户" : "你已接管这个门户"}</b><span class="ptake-badge">${owner === "agent" ? "Agent" : "你"}</span></div>
          <small>${owner === "agent" ? `输入权：Agent · ${esc(task)} · 点「我来接管」或直接在下面输入就会接管` : "输入权：你 · Agent 已暂停输入，不会抢回焦点；改完点「交还给 Agent」恢复它的输入权"}</small>
        </div>
      </div>
      <div class="ptake-actions">
        ${owner === "agent"
          ? `<button type="button" class="btn btn-ghost btn-sm" data-action="portal-takeover" data-id="${esc(p.id)}">${icon("user", 14)}我来接管</button>`
          : `<button type="button" class="btn btn-primary btn-sm" data-action="portal-handback" data-id="${esc(p.id)}">${icon("cpu", 14)}交还给 Agent</button>`}
      </div>
    </div>
    <label class="ptake-input${owner === "user" ? " is-user" : ""}">
      <span>${icon(owner === "agent" ? "cpu" : "user", 13)}${owner === "agent" ? "Agent 的页面输入" : "你的页面输入"}</span>
      <input type="text" data-portal-demo-input="${esc(p.id)}" value="${esc(value)}" placeholder="${owner === "agent" ? "在这里输入会立即接管输入权…" : "你现在拥有输入权，输入不会被打断…"}" aria-label="浏览器工作台页面输入">
      <em>${owner === "agent" ? "Agent 持有输入权" : "Agent 已暂停"}</em>
    </label>`;
  }

  function portalOpenHTML(p) {
    if (p.market) return pluginMarketHTML();
    if (p.welink) return welinkPageHTML();
    if (p.host) return portalHostHTML(p);
    const owner = portalInputOwner(p.id);
    return `${pageHead(p.name, `${p.category} · ${p.external ? "外部网站" : "内部门户"} · ${p.url}`, `<button type="button" class="btn btn-ghost btn-sm" data-action="portal-tab" data-id="library">${icon("grid", 14)}返回快捷入口</button><button type="button" class="btn btn-quiet btn-sm" data-action="portal-close" data-id="${esc(p.id)}">关闭此页</button>`)}
      <div class="portal-frame${owner === "user" ? " is-user-owned" : ""}">
        <div class="portal-frame-bar">${icon(p.icon || "grid", 16)}<span class="portal-url">${esc(p.external ? p.url : "portal://" + p.id)}</span><span class="portal-frame-type">${p.external ? "外部网站" : "内部门户"}</span></div>
        ${portalTakeoverBlockHTML(p)}
        <div class="portal-frame-body">
          <div class="portal-placeholder-art" style="--pc-accent:${esc(p.accent)}">${icon(p.icon || "grid", 44)}</div>
          <h2>${esc(p.name)} 已打开</h2>
          <p>${p.external ? "这是外部网站标签；离线原型不会发起真实网络请求。接入宿主后，这个标签会显示对应门户的原生页面。" : "这是内部门户标签；此处是离线占位。实际插件中会在这里挂载对应门户页面与当前业务上下文。"}</p>
          <div class="portal-placeholder-grid"><span>${esc(p.category)}</span><span>${esc(p.desc)}</span><span>${esc(p.url)}</span></div>
          <div class="portal-placeholder-actions">
            ${p.external ? `<a class="btn btn-ghost btn-sm" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${icon("arrow", 14)}在新窗口打开地址</a>` : `<span class="portal-url-chip">${icon("lock", 13)}门户内容由宿主提供</span>`}
            <button type="button" class="btn btn-quiet btn-sm" data-action="portal-tab" data-id="library">${icon("grid", 14)}回快捷入口</button>
          </div>
        </div>
      </div>`;
  }

  function portalHostHTML(p) {
    const actions = [
      { command: "new-session", label: "新会话", desc: "在 DSH 里开始一段新的对话。", ic: "plus" },
      { command: "panel:插件", label: "插件", desc: "打开 DSH 的插件管理面板。", ic: "grid" },
      { command: "panel:自动化任务", label: "自动化任务", desc: "打开 DSH 的宿主任务 / 排程面板。", ic: "clock" },
      { command: "panel:更多", label: "更多", desc: "打开 DSH 的其他全局面板入口。", ic: "layers" },
    ];
    return `${pageHead("DSH 宿主", "原 DSH 宿主侧栏的功能收进快捷入口：用下面的入口按需打开宿主弹窗 / 面板；PaymentGo 的常驻左栏不受影响。", `<button type="button" class="btn btn-ghost btn-sm" data-action="portal-tab" data-id="library">${icon("grid", 14)}返回快捷入口</button><button type="button" class="btn btn-quiet btn-sm" data-action="portal-close" data-id="${esc(p.id)}">关闭此页</button>`)}
      <div class="portal-host-panel">
        <div class="portal-host-head"><span class="portal-ic" style="--pc-accent:${esc(p.accent)}">${icon(p.icon || "layers", 22)}</span><div><b>DSH 宿主入口</b><small>原宿主不再占左侧栏；这些功能保持可调用。</small></div></div>
        <div class="portal-host-grid">
          ${actions.map((a) => `<button type="button" class="portal-host-action" data-action="portal-host-command" data-command="${esc(a.command)}" data-label="${esc(a.label)}">
            <span class="portal-ic" style="--pc-accent:${esc(p.accent)}">${icon(a.ic, 20)}</span>
            <span class="portal-host-text"><b>${esc(a.label)}</b><small>${esc(a.desc)}</small></span>
            <span class="portal-host-go">${icon("arrow", 14)}</span>
          </button>`).join("")}
        </div>
        <p class="studio-note">${icon("info", 14)} 独立 HTML 里这些入口只提示；在 DSH 插件里点击由宿主执行（例如打开真实插件面板 / 新对话）。</p>
      </div>`;
  }

  function portalPageHTML() {
    const p = state.portalTab !== "library" ? portalById(state.portalTab) : null;
    return `<div class="portal-page">${portalTabStripHTML()}${p ? portalOpenHTML(p) : portalLibraryHTML()}</div>`;
  }

  function portalAddModalHTML() {
    const cats = PORTAL_CATEGORIES.filter((c) => c !== "全部" && c !== "收藏" && c !== "内部精选");
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">快捷入口</div><h2>添加门户</h2><p class="modal-sub">给常用系统留一个固定入口。离线原型只保存标题、地址和分类，不会发起网络请求。</p></div></div>
      <div class="modal-body portal-form">
        <label>名称<input id="portal-add-name" type="text" placeholder="例如：接口调试台" autocomplete="off"></label>
        <label>网址 / 别名<input id="portal-add-url" type="text" placeholder="例如：api.local/debug" autocomplete="off"></label>
        <label>分类<select id="portal-add-cat">${cats.map((c) => `<option ${c === "研发" ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
        <p class="portal-form-error" id="portal-add-error" hidden></p>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 保存后出现在快捷入口，可收藏、搜索、关闭。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="close-modal">取消</button><button type="button" class="btn btn-primary btn-sm" data-action="portal-add-save">添加门户</button></div></div>
      </div>`, { label: "添加门户" });
  }

  function portalImportModalHTML() {
    const rows = PORTAL_IMPORTABLE.map((d) => {
      const exists = state.portals.some((p) => p.name === d.name);
      return `<div class="portal-import-row">
        <span class="portal-ic" style="--pc-accent:${esc(d.accent)}">${icon(d.icon, 20)}</span>
        <div><b>${esc(d.name)}</b><small>${esc(d.category)} · ${esc(d.desc)}</small></div>
        ${exists ? `<span class="portal-imported">已在快捷入口</span>` : `<button type="button" class="btn btn-ghost btn-sm" data-action="portal-import-one" data-name="${esc(d.name)}">导入</button>`}
      </div>`;
    }).join("");
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">快捷入口</div><h2>从浏览器导入</h2><p class="modal-sub">模拟当前浏览器里发现的书签与已打开标签；逐条导入到快捷入口。</p></div></div>
      <div class="modal-body portal-import-list">${rows}
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 离线原型只读取本地模拟清单。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="close-modal">关闭</button></div></div>
      </div>`, { label: "从浏览器导入门户" });
  }

  /* ---------- DSH 对话看板：宿主 session list 的只读 A2UI 摘要 ---------- */
  function dshTimeLabel(ts) {
    if (!ts) return "时间未知";
    const diff = Math.max(0, Date.now() - Number(ts));
    if (diff < 60 * 1000) return "刚刚";
    if (diff < 60 * 60 * 1000) return `${Math.max(1, Math.round(diff / 60000))} 分钟前`;
    if (diff < 24 * 60 * 60 * 1000) return `${Math.max(1, Math.round(diff / 3600000))} 小时前`;
    const d = new Date(Number(ts));
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function dshWorkspaceLabel(cwd) {
    if (!cwd) return "未绑定工作区";
    const parts = String(cwd).replace(/[\\/]+$/, "").split(/[\\/]/);
    return parts[parts.length - 1] || cwd;
  }

  // 用户分身本体（离线演练数据）：总管做判断 / 派任务时只引用这里已确认的事实。
  // 谓词沿用本体建模的 predicate 记法（identity.* / goal.* / pref.* / ...）。
  const SUPERAGENT_ONTOLOGY = {
    version: "v0.1",
    updated: "2026-12-15 11:20",
    groups: [
      { key: "identity", label: "身份", icon: "user", facts: [
        { p: "identity.role", v: "产品 · 支付业务 · 林芮（演练用户）", src: "演练画像" },
        { p: "identity.owns", v: "PG-243 / PG-247 / PG-248 的验收与拍板", src: "交付看板" },
      ] },
      { key: "goal", label: "目标", icon: "pulse", facts: [
        { p: "goal.active", v: "每条需求从澄清到交付可追溯；先处理需要我决定的事", src: "当前焦点" },
      ] },
      { key: "value", label: "价值 / 判断", icon: "shield", facts: [
        { p: "value.core", v: "没有证据不拍板", src: "决策记录" },
        { p: "value.core", v: "自动推进不打扰，只在需要时出现", src: "看板设计" },
      ] },
      { key: "pref", label: "偏好", icon: "spark", facts: [
        { p: "pref.comm", v: "先结论后证据；可点击、可回查，不写长文", src: "历史对话" },
        { p: "pref.attention", v: "一次只看几件需要我决定的事", src: "焦点条" },
      ] },
      { key: "decision", label: "决策风格", icon: "board", facts: [
        { p: "decision.style", v: "待验收必须本人确认；外部等待只需提醒", src: "验收流程" },
        { p: "decision.style", v: "高风险优先；没把握就先列选项再问", src: "历史决定" },
      ] },
      { key: "relation", label: "关系", icon: "layers", facts: [
        { p: "relation.se", v: "高远 · SE 测试方案", src: "协作记录" },
        { p: "relation.cloud", v: "顾川 · 云侧", src: "协作记录" },
        { p: "relation.test", v: "沈越 · 测试验收", src: "协作记录" },
      ] },
      { key: "risk", label: "边界 / 禁区", icon: "lock", facts: [
        { p: "risk.boundary", v: "不代替本人确认验收", src: "权限规则" },
        { p: "risk.boundary", v: "不伪造回执、不越过权限", src: "红线" },
      ] },
      { key: "habit", label: "习惯", icon: "clock", facts: [
        { p: "habit.morning", v: "早上先看焦点条，再看需我验收的事", src: "日常" },
      ] },
    ],
  };
  const SA_ONTOLOGY_BRIEF = "按用户本体：先给结论，再给可回查证据；不要替用户确认验收；需要用户拍板时先列选项。";

  function dshSessionModel(s) {
    const id = String(s.id || "");
    const source = saSourceMeta(id);
    return {
      id, sessionId: id, title: s.title || s.displayTitle || id || "未命名对话",
      workspace: dshWorkspaceLabel(s.cwd), cwd: s.cwd || "",
      running: !!s.running, stateLabel: s.running ? "运行中" : "空闲", stateClass: s.running ? "running" : "idle",
      updatedLabel: dshTimeLabel(s.updatedAt),
      originLabel: s.origin === "subagent" ? "子代理对话" : s.parentId ? "子对话" : "主对话",
      sourceType: source.type, sourceLabel: source.label,
      sourceDetail: source.type === "welink" ? source.weLinkAssistant : source.type === "bot" ? source.bot : "",
      botName: source.bot || "",
    };
  }

  function dshSessionCardHTML(m) {
    return `<button type="button" class="dsh-session-card ${esc(m.stateClass)}" data-action="open-dsh-session" data-session-id="${esc(m.sessionId)}" aria-label="打开 SuperAgent ${esc(m.title)}">
      <span class="dsc-head">
        <span class="dsc-tag">SuperAgent</span>
        <span class="dsc-source ${esc(m.sourceType)}" title="${m.sourceType === "welink" ? "WeLink 助手是 Bot 的外部渠道身份" : m.sourceType === "bot" ? "由 Bot 配置跑起来的 SuperAgent" : "普通 DSH 对话产生的 SuperAgent"}">${icon(m.sourceType === "welink" ? "chat" : m.sourceType === "bot" ? "cpu" : "layers", 11)}${esc(m.sourceLabel)}${m.sourceDetail ? ` · ${esc(m.sourceDetail)}` : ""}</span>
        <span class="dsc-state">${icon(m.running ? "pulse" : "clock", 12)}${esc(m.stateLabel)}</span>
        <span class="dsc-origin">${esc(m.originLabel)}</span>
      </span>
      <span class="dsc-title">${esc(m.title)}</span>
      <span class="dsc-meta">${icon("layers", 12)}<span>${esc(m.workspace)}</span><span>·</span><span>${esc(m.updatedLabel)}</span></span>
      <span class="dsc-id">${esc(m.sessionId)}</span>
      <span class="dsc-foot"><span>A2UI 摘要 · 一行 sessionId 就是一个 SuperAgent</span><span class="dsc-cta">打开 SuperAgent ${icon("arrow", 13)}</span></span>
    </button>`;
  }

  function buildDshSessionMessages(s) {
    const sid = `dsh-sess-${String(s.id || "unknown").replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: dshSessionModel(s) } },
      { updateComponents: { surfaceId: sid, components: [{ id: "root", component: "DshSessionCard", session: { path: "/" } }] } },
    ];
  }

  function superAgentManagerPanelHTML(sessions) {
    const running = sessions.filter((s) => s.running).length;
    const workspaces = new Set(sessions.map((s) => s.cwd || "").filter(Boolean)).size;
    const factCount = SUPERAGENT_ONTOLOGY.groups.reduce((n, g) => n + g.facts.length, 0);
    return `<section class="sa-manager" aria-label="DSH SuperAgent 总管 · 用户分身">
      <div class="sa-manager-main">
        <span class="sa-manager-avatar">${icon("spark", 22)}</span>
        <div class="sa-manager-copy">
          <div class="eyebrow">DSH SuperAgent · 用户分身</div>
          <h2>总管所有 ${sessions.length} 个 SuperAgent</h2>
          <p>${running} 个运行中 · ${workspaces} 个工作区 · 本体 ${SUPERAGENT_ONTOLOGY.version}：${SUPERAGENT_ONTOLOGY.groups.length} 组 ${factCount} 个事实</p>
          <button type="button" class="sa-preset-pill" data-action="open-preset-info" title="查看唯一的全局预设和局部入口">
            ${icon("shield", 12)}<span>预设：<b>交付优先 · 例外驱动</b></span><em>唯一全局预设</em>${icon("chevron", 12)}
          </button>
        </div>
        <div class="sa-manager-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="ontology-chat-open">${icon("chat", 14)}和本体对话</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="open-sa-ontology">${icon("layers", 14)}用户分身本体</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="sa-manager-open">${icon("spark", 14)}派任务 / 控制</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="sa-new-open">${icon("plus", 14)}新建 SuperAgent</button>
        </div>
      </div>
      <div class="sa-manager-chips"><span>分身口径</span><i>先结论后证据</i><i>不代替本人确认验收</i><i>需你拍板先列选项</i></div>
    </section>`;
  }

  function saWorkspaceGroups(sessions) {
    const groups = new Map();
    for (const s of sessions) {
      const key = String(s.cwd || "");
      if (!groups.has(key)) groups.set(key, {
        key, label: key ? dshWorkspaceLabel(key) : "未分组", cwd: key, items: [], running: 0,
      });
      const g = groups.get(key);
      g.items.push(s);
      if (s.running) g.running++;
    }
    return [...groups.values()].sort((a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label, "zh-Hans-CN"));
  }

  function runSaHistorySearch(explicitQuery) {
    const q = String(explicitQuery ?? state.saSearchQuery ?? "").trim();
    if (!q) { toast("输入要搜索的历史关键词"); return; }
    if (!(window.parent && window.parent !== window)) { toast("独立 HTML 没有宿主 SQLite FTS5 索引；请在 DSH 插件里搜索"); return; }
    state.saSearchQuery = q;
    state.saSearchLoading = true;
    state.saSearchError = "";
    state.saSearchResults = [];
    state.saSearchRequestId = Number(state.saSearchRequestId || 0) + 1;
    renderApp();
    window.parent.postMessage({ type: "paymentgo:search-sessions", source: "paymentgo-redesign", requestId: state.saSearchRequestId, query: q }, "*");
    requestAnimationFrame(() => document.getElementById("sa-history-search")?.focus());
  }

  function saSearchMeta(sessionId) {
    const s = (state.dshSessions || []).find((x) => x.id === sessionId);
    if (!s) return { title: sessionId, meta: "历史会话 · 不在当前 36 条列表内" };
    const m = dshSessionModel(s);
    return { title: m.title, meta: `${m.workspace} · ${m.updatedLabel}` };
  }

  function saSearchHTML() {
    const q = state.saSearchQuery.trim();
    const items = Array.isArray(state.saSearchResults) ? state.saSearchResults : [];
    return `<div class="sa-search-box">
      <label class="sa-search-input">${icon("search", 16)}<input id="sa-history-search" type="search" value="${esc(state.saSearchQuery)}" placeholder="搜索全部历史 SuperAgent 对话内容（SQLite FTS5）…" autocomplete="off" aria-label="搜索历史 SuperAgent 会话"><kbd>Enter</kbd></label>
      <button type="button" class="btn btn-primary btn-sm" data-action="sa-search-run">${icon("search", 14)}搜索历史</button>
      ${q ? `<button type="button" class="btn btn-quiet btn-sm" data-action="sa-search-clear">清空</button>` : ""}
      <span class="sa-search-eng">${icon("layers", 13)}SQLite FTS5 · 0.3.0-rc.2</span>
    </div>
    ${q ? `<div class="sa-search-results" aria-live="polite">
      <div class="sa-search-results-head"><div><div class="section-label">SQLite 历史会话搜索</div><b>「${esc(q)}」${state.saSearchLoading ? " · 搜索中…" : state.saSearchError ? "" : ` · ${items.length} 条命中`}</b></div>${state.saSearchError ? "" : `<span>${icon("lock", 12)}只读 FTS5 索引 · 不改会话</span>`}</div>
      ${state.saSearchError ? `<div class="sa-search-error">${icon("alert", 15)}<span>${esc(state.saSearchError)}</span></div>` : state.saSearchLoading ? `<div class="sa-search-loading">${icon("clock", 15)}正在通过 SQLite FTS5 查历史会话…</div>` : items.length ? `<div class="sa-search-hit-list">${items.map((it) => { const meta = saSearchMeta(it.sessionId); return `<button type="button" class="sa-search-hit" data-action="open-dsh-session" data-session-id="${esc(it.sessionId)}">
        <span class="sa-hit-main"><b>${esc(meta.title)}</b><small>${esc(meta.meta)}</small><span class="sa-hit-snippet">${esc(it.snippet || "")}</span></span>
        <span class="sa-hit-cta">打开 SuperAgent ${icon("arrow", 13)}</span>
      </button>`; }).join("")}</div>` : `<div class="sa-search-loading">${icon("search", 15)}没有命中。换一个短语试试；SQLite FTS5 按 token / 短语匹配。</div>`}
    </div>` : ""}`;
  }

  function dshPageHTML() {
    const allSessions = Array.isArray(state.dshSessions) ? state.dshSessions : [];
    const manager = superAgentManagerPanelHTML(allSessions);
    const pageTitle = "SuperAgent 总管";
    const pageSub = "一个 DSH 对话 = 一个 SuperAgent（sessionId 即它的身份）。Bot 也是 SuperAgent Bot；WeLink 助手只是它多出来的渠道身份。总管是你的用户分身：先按本体建模读懂你，再管理所有 SuperAgent。";
    if (!allSessions.length) {
      return `${pageHead(pageTitle, pageSub)}
        ${manager}
        <div class="dsh-empty-state">
          ${icon("chat", 26)}
          <h3>${state.dshConnected ? "当前 DSH 实例没有非空 SuperAgent" : "尚未连接 DSH 对话列表"}</h3>
          <p>${state.dshConnected ? "开始一段 DSH 对话后，它就会成为一个 SuperAgent；总管会把它纳入管理。" : "独立 HTML 预览里没有宿主数据。装进 DSH 插件后，这里会读取当前 DSH 实例的真实 session list；每个 Session 就是一个 SuperAgent，总管可派任务 / 新建 / 停止。"}</p>
          <div class="dsh-empty-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-action="sa-new-open">${icon("plus", 14)}新建 SuperAgent</button>
            <button type="button" class="btn btn-quiet btn-sm" data-action="open-about">为什么是「用户分身 + SuperAgent」？</button>
          </div>
        </div>`;
    }
    const filter = state.saSourceFilter || "all";
    const counts = { all: allSessions.length, dsh: 0, bot: 0, welink: 0 };
    for (const s of allSessions) { const t = saSourceMeta(s.id).type; counts[t] = (counts[t] || 0) + 1; }
    const sessions = filter === "all" ? allSessions : allSessions.filter((s) => saSourceMeta(s.id).type === filter);
    const sourceFilterHTML = `<div class="sa-source-filter" role="tablist" aria-label="SuperAgent 来源">
      <span class="sa-source-kicker">来源</span>
      ${["all", "dsh", "bot", "welink"].map((key) => `<button type="button" role="tab" aria-selected="${filter === key}" class="sa-source-tab ${key}${filter === key ? " active" : ""}" data-action="sa-source-filter" data-source="${key}">${SA_SOURCE_LABELS[key]}<em>${counts[key] || 0}</em></button>`).join("")}
      <span class="sa-source-hint">Bot = SuperAgent Bot · WeLink 助手 = 多一个渠道</span>
    </div>`;
    if (!sessions.length) {
      return `${pageHead(pageTitle, pageSub)}${manager}${sourceFilterHTML}
        <div class="dsh-empty-state">${icon("filter", 26)}<h3>「${esc(SA_SOURCE_LABELS[filter] || "这个来源")}」下暂时没有 SuperAgent</h3><p>换一个来源筛选看看；或者让总管新建一个 SuperAgent。</p><div class="dsh-empty-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="sa-source-filter" data-source="all">查看全部 ${allSessions.length} 个</button><button type="button" class="btn btn-quiet btn-sm" data-action="sa-new-open">新建 SuperAgent</button></div></div>`;
    }
    return `${pageHead(pageTitle, pageSub)}
      ${manager}
      ${sourceFilterHTML}
      ${saSearchHTML()}
      <div class="dsh-board-head">
        <div><div class="section-label">SuperAgent 列表 · 宿主已连接</div><h2>${sessions.length} 个 SuperAgent${filter !== "all" ? ` · ${esc(SA_SOURCE_LABELS[filter])}` : ""}</h2></div>
        <span class="dsh-live-tag">${icon("check", 13)} 真实 session list</span>
      </div>
      <div class="sa-workspace-groups">
        ${saWorkspaceGroups(sessions).map((g) => `<details class="sa-ws-group" open>
          <summary class="sa-ws-head">
            <span class="sa-ws-chevron">${icon("chevron", 14)}</span>
            <span class="sa-ws-ico">${icon("folder", 18)}</span>
            <span class="sa-ws-name"><b>${esc(g.label)}</b><small>${esc(g.cwd || "未绑定工作区")}</small></span>
            <span class="sa-ws-count">${g.items.length} 个 SuperAgent${g.running ? ` · ${g.running} 运行中` : ""}</span>
          </summary>
          <div class="dsh-session-grid">${g.items.map((s) => renderA2UISurface(buildDshSessionMessages(s))).join("")}</div>
        </details>`).join("")}
      </div>
      <p class="studio-note">${icon("info", 14)} 每个卡片就是一个 SuperAgent（真实 DSH Session）；点卡片进入它自己的工作区会话。Bot 只是 SuperAgent Bot，WeLink 助手是 Bot 多出来的渠道身份。总管是用户分身——所有 SuperAgent 都归它协调，但它不替你确认验收。</p>`;
  }

  /* ---------- studio (prototype assistants) ---------- */
  const THREAD_IDS = ["PG-243", "PG-247", "PG-248", "PG-242", "PG-239", "PG-232"];

  function studioPageHTML() {
    const threads = THREAD_IDS.map((id) => getReq(id)).filter(Boolean).map((r) => ({ r, chat: chatFor(r) })).filter((x) => x.chat);
    const assist = (kind, ic, title, desc, bullets) => `
      <button type="button" class="assist-card" data-action="open-assistant" data-kind="${kind}">
        <span class="assist-icon ${kind}">${icon(ic, 20)}</span>
        <span class="assist-body">
          <span class="assist-kicker">${kind === "prd" ? "新建需求 · 产品" : "新建需求 · 原型"}</span>
          <span class="assist-title">${title}</span>
          <span class="assist-desc">${desc}</span>
          <span class="assist-points">${bullets.map((b) => `<span>${b}</span>`).join("")}</span>
        </span>
        <span class="assist-go">开始${icon("arrow", 15)}</span>
      </button>`;
    return `${pageHead("原型工坊", "两个助手，都从需求出发；默认在 A2UI 工作台直接调整，需要细聊时再进对话。")}
      <div class="assist-grid">
        ${assist("prd", "doc", "产品需求助手", "一句话起草 PRD：目标、范围、验收口径一次写清。", ["自动补全验收口径", "生成草稿后可继续编辑", "保存后落在「澄清 · 原型」"])}
        ${assist("proto", "layers", "原型助手", "先生成能点的原型，再在 A2UI 工作台里直接选择方案、切换调整项。", ["直接切换方案与状态", "调整项即时作用到预览", "需要细聊再进对话"])}
      </div>
      <section class="threads-section" aria-label="对话进度看板">
        <div class="section-head">
          <div><h2>对话进度看板</h2><p>每个对话一张 A2UI <code>ConversationProgress</code>：实际阶段、当前进度、下一步都在同一张看板里；点击任意一张跳到对应的详细对话 Tab。</p></div>
          <span class="section-note">${threads.length} 个对话 · 固定模板 <button type="button" class="link-btn" data-action="open-dsl-kit">DSL 封装库 ${icon("arrow", 12)}</button></span>
        </div>
        <div class="conv-progress-grid">
          ${threads.map(({ r }) => renderA2UISurface(buildConversationProgressMessages(r))).join("")}
        </div>
        <p class="studio-note">${icon("info", 14)} 看板从对话里派生，只承载阶段 / 进度 / 下一步等可枚举的确定事项；开放式讨论、判断和跨需求修改仍回到对应 DSH 对话完成。点看板会打开真实 DSH 会话（独立 HTML 预览退回模拟对话）。</p>
      </section>`;
  }

  /* ---------- 案例回流（native, replaces old B09 study view） ---------- */
  function localCaseEntries() {
    const flow = state.caseFlow;
    const stage = flow.stage;
    const entries = [
      { id: "C119", name: "乘车码离线补登", version: "v2", scope: "钱包测试组", savedAt: "今天 09:18" },
      { id: "C117", name: "异地登录二次确认", version: "v2", scope: "风控测试组", savedAt: "昨天 18:10" },
      { id: "C121", name: "服务卡片直达", version: "v1", scope: "支付测试组", savedAt: "昨天 16:45" },
      { id: "C118", name: "支付结果页券后价", version: "v1", scope: "支付测试组", savedAt: "昨天 14:20" },
    ];
    if (stage >= 1) {
      entries.unshift({ id: "C120", name: "弱网领券核验", version: stage >= 4 && !flow.skipped ? "v4" : stage >= 2 ? "v3" : "v2", scope: "支付测试组", savedAt: "刚刚" });
    }
    return entries.map((e) => ({ ...e, synced: flow.syncedAll || (e.id === "C120" && stage >= 2) }));
  }

  const CASE_DETAILS = {
    C120: {
      owner: "林芮", scenario: "弱网领券核验",
      summary: "同一领取编号在弱网重试下，成功页 1 次、实际发券 1 次、原始事件 2 条；埋点异常，但核心权益未重复。",
      scope: ["支付测试组", "单次领券", "重试沿用领取编号", "采集窗口已结束"],
      extraction: ["请求、实际权益、原始事件、最终报表分开核对。", "缺失的证据标为未知，不推断。"],
      iot: {
        device: "HM-07 · HarmonyOS 5.0", network: "5G → 弱网 RTT 1.2s → Wi-Fi 恢复", runtime: "端侧缓存 4 分钟 · 重试沿用领取编号",
        sensors: ["设备姿态", "前台应用", "网络质量", "缓存年龄"],
        signals: [["网络 RTT", "1.2s", "10:02:31"], ["前台页面", "成功页", "10:02:33"], ["重试次数", "2 次", "10:02:35"], ["缓存年龄", "4 分钟", "10:02:39"]],
        raw: "iot/hm07/2026-12-14T10-02-30Z.json",
      },
      tools: [
        ["case.context", "读取案例上下文", "42ms", "case=C120 · ticket=ST-482", "需求 / 证据 / 版本快照"],
        ["iot.device.snapshot", "读取端侧 IoT 快照", "126ms", "device=HM-07", "系统 / 网络 / 前台应用"],
        ["hilog.pull", "拉取 HiLog 事件流", "480ms", "window=10:02:30–10:02:45", "原始事件 2 条"],
        ["apiTest.readback", "平台回读与断言", "210ms", "领取编号=R218", "实际发券 1 次 · 目标一致"],
        ["evidence.attach", "关联三份证据", "60ms", "HM-07 / R218 / EV-52", "证据 3 份已归档"],
        ["brain.shareCase", "提交团队大脑提炼", "340ms", "C120 v2 → v3", "候选案例与 few-shot"],
      ],
      evidence: ["真机 HM-07", "发券回执 R218", "采集回执 EV-52"],
      fewShot: { id: "fs-weaknet-coupon-031", server: "srv-gz-02", score: 0.89 },
    },
    C119: {
      owner: "李沐", scenario: "乘车码离线补登",
      summary: "无网络时乘车码生成离线补登队列，恢复网络后补传 2 条；端侧只读缓存，不重复扣款。",
      scope: ["钱包测试组", "离线补登", "恢复网络自动补传"],
      extraction: ["离线队列与云端回执分开核对。", "补传前检查设备时间与乘车码有效期。"],
      iot: {
        device: "HM-03 · HarmonyOS 5.0", network: "离线 → Wi-Fi", runtime: "离线缓存 12 分钟 · 补登队列 2 条",
        sensors: ["网络状态", "乘车码页面", "设备时间"],
        signals: [["网络状态", "离线", "08:12:04"], ["补登队列", "2 条", "08:12:08"], ["恢复网络", "Wi-Fi", "08:24:11"]],
        raw: "iot/hm03/2026-12-14T08-12-04Z.json",
      },
      tools: [
        ["case.context", "读取案例上下文", "38ms", "case=C119", "钱包离线补登上下文"],
        ["iot.device.snapshot", "读取端侧 IoT 快照", "118ms", "device=HM-03", "网络 / 时间 / 页面状态"],
        ["wallet.offlineLedger", "读取离线补登队列", "260ms", "queue=offline-19", "2 条待补传记录"],
        ["apiTest.readback", "平台回读与断言", "190ms", "补登编号=Q221", "补传成功 2 条 · 无重复扣款"],
        ["evidence.attach", "关联三份证据", "55ms", "HM-03 / Q221 / log-19", "证据 3 份已归档"],
        ["brain.shareCase", "提交团队大脑提炼", "300ms", "C119 v1 → v2", "候选案例与 few-shot"],
      ],
      evidence: ["真机 HM-03", "补登队列 log-19", "云侧回执 Q221"],
      fewShot: { id: "fs-wallet-offline-0134", server: "srv-bj-04", score: 0.88 },
    },
    C117: {
      owner: "高远", scenario: "异地登录二次确认",
      summary: "异地新设备登录触发二次确认；强提醒会打断高频出差用户，需按风险分级。",
      scope: ["风控测试组", "异地登录", "新设备", "高风险强确认"],
      extraction: ["高风险场景必须强确认，不可弱化。", "中低风险可用分级提醒或延迟确认。"],
      iot: {
        device: "HM-05 · HarmonyOS 5.0", network: "4G · 上海", runtime: "登录 SDK 3.2 · 新设备标识",
        sensors: ["设备指纹", "定位城市", "登录时间"],
        signals: [["定位城市", "上海", "21:14:02"], ["设备指纹", "新设备", "21:14:03"], ["风险等级", "中风险", "21:14:05"]],
        raw: "iot/hm05/2026-12-14T21-14-02Z.json",
      },
      tools: [
        ["case.context", "读取案例上下文", "40ms", "case=C117", "风控登录上下文"],
        ["iot.deviceFingerprint", "读取端侧设备指纹", "132ms", "device=HM-05", "新设备标识 · 上海"],
        ["risk.rule.evaluate", "评估风险等级", "220ms", "账号 + 设备 + 城市", "中风险 · 可分级提醒"],
        ["hilog.pull", "拉取端侧安全日志", "300ms", "window=21:14:00–21:14:10", "登录事件 3 条"],
        ["evidence.attach", "关联证据", "58ms", "设备指纹 / 风控规则 / 安全日志", "证据 3 份已归档"],
        ["brain.shareCase", "提交团队大脑提炼", "310ms", "C117 v1 → v2", "候选案例与 few-shot"],
      ],
      evidence: ["设备指纹 DF-05", "风控规则 R-117", "安全日志 SE-14"],
      fewShot: { id: "fs-risk-login-0087", server: "srv-gz-01", score: 0.86 },
    },
    C121: {
      owner: "林芮", scenario: "服务卡片直达",
      summary: "搜索词直达服务卡片后，用户可一次点击进入目标服务；曝光去重后重复率下降。",
      scope: ["支付测试组", "服务分发", "搜索词直达"],
      extraction: ["直达入口必须保留可回退路径。", "曝光去重按用户单日去重。"],
      iot: {
        device: "HM-09 · HarmonyOS 5.0", network: "5G", runtime: "服务卡片 SDK 1.4",
        sensors: ["搜索词", "卡片曝光", "点击热区"],
        signals: [["搜索词", "乘车码", "10:21:08"], ["卡片曝光", "1 次", "10:21:09"], ["首击耗时", "180ms", "10:21:10"]],
        raw: "iot/hm09/2026-12-14T10-21-08Z.json",
      },
      tools: [
        ["case.context", "读取案例上下文", "36ms", "case=C121", "服务分发上下文"],
        ["service.card.resolve", "解析搜索词直达卡片", "140ms", "query=乘车码", "命中服务卡片 1 张"],
        ["deeplink.verify", "校验跳转路径", "96ms", "target=wallet/ride-code", "直达成功且可回退"],
        ["hilog.pull", "拉取曝光与点击日志", "330ms", "window=10:21:05–10:21:15", "曝光 1 次 · 点击 1 次"],
        ["evidence.attach", "关联证据", "50ms", "卡片快照 / 跳转回执 / 日志", "证据 3 份已归档"],
        ["brain.shareCase", "提交团队大脑提炼", "290ms", "C121 v1", "候选案例与 few-shot"],
      ],
      evidence: ["搜索词快照", "跳转回执 DL-21", "曝光日志 EV-09"],
      fewShot: { id: "fs-service-entry-0042", server: "srv-sh-01", score: 0.83 },
    },
    C118: {
      owner: "顾川", scenario: "支付结果页券后价",
      summary: "列表预估到手价与结果页横幅实付价口径不一致；统一为「券后价」，多张券默认折叠。",
      scope: ["支付测试组", "支付结果页", "券后价"],
      extraction: ["券后价在列表 / 结果页 / 横幅使用同一口径。", "多张券折叠时仍要能一眼看到优惠总额。"],
      iot: {
        device: "HM-02 · HarmonyOS 5.0", network: "Wi-Fi", runtime: "支付 SDK 6.8 · 结果页",
        sensors: ["页面来源", "优惠券数量", "金额口径"],
        signals: [["优惠券数量", "2 张", "14:20:02"], ["列表价", "¥101", "14:20:02"], ["实付价", "¥81", "14:20:04"]],
        raw: "iot/hm02/2026-12-14T14-20-01Z.json",
      },
      tools: [
        ["case.context", "读取案例上下文", "41ms", "case=C118", "支付结果页上下文"],
        ["payment.result.snapshot", "读取结果页渲染快照", "150ms", "页面=支付结果页", "列表 / 横幅 / 明细三处金额"],
        ["pricing.replay", "回放优惠计算", "185ms", "订单=O-118", "原价 101 · 优惠 20 · 实付 81"],
        ["apiTest.readback", "平台回读与断言", "205ms", "订单=O-118", "实付金额一致 · 优惠口径通过"],
        ["evidence.attach", "关联证据", "54ms", "渲染快照 / 计价回放 / 回执", "证据 3 份已归档"],
        ["brain.shareCase", "提交团队大脑提炼", "305ms", "C118 v1", "候选案例与 few-shot"],
      ],
      evidence: ["结果页快照 UI-118", "计价回放 O-118", "平台回读 R-118"],
      fewShot: { id: "fs-payment-coupon-0217", server: "srv-sh-02", score: 0.88 },
    },
  };

  function caseDetailFor(entry) {
    const d = CASE_DETAILS[entry.id] || CASE_DETAILS.C119;
    const tools = d.tools.map(([tool, label, ms, input, output]) => ({
      tool, label, ms, input, output,
      status: tool === "brain.shareCase" ? (entry.synced ? "ok" : "local") : "ok",
    }));
    return { ...d, ...entry, scopeTags: d.scope, tools };
  }

  function buildCaseDetailMessages(d) {
    const blocks = [
      { type: "heading", eyebrow: `案例详情 · ${d.id} · ${d.synced ? "已同步" : "仅本机"}`, title: `${d.name} · ${d.version}`, body: d.summary },
      { type: "chips", items: [...d.scopeTags, ...(d.fewShot ? [`few-shot ${d.fewShot.id} @ ${d.fewShot.server} · ${d.fewShot.score}`] : [])] },
      { type: "split", columns: "1fr 1.1fr", cols: [
        [ { type: "sectionTitle", icon: "layers", title: "IoT 上下文" },
          { type: "keyValueGrid", items: [{ label: "设备", value: d.iot.device }, { label: "网络", value: d.iot.network }, { label: "端侧运行时", value: d.iot.runtime }] },
          { type: "dataTable", columns: ["传感器 / 信号", "值", "时间"], rows: d.iot.signals },
          { type: "rawLine", label: "原始采样", value: d.iot.raw } ],
        [ { type: "sectionTitle", icon: "pulse", title: "工具调用链", meta: `${d.tools.length} 步` },
          { type: "toolChain", items: d.tools } ],
      ] },
      { type: "split", columns: "1fr 1fr", cols: [
        [ { type: "bullets", title: "提炼要点", items: d.extraction } ],
        [ { type: "chips", title: "证据", tone: "evidence", items: d.evidence } ],
      ] },
    ];
    return buildBlocksSurface(`pg-case-${d.id}`, blocks);
  }

  function caseDetailHTML(d) {
    return renderA2UISurface(buildCaseDetailMessages(d));
  }

  function reflowPageHTML() {
    const flow = state.caseFlow;
    const stage = flow.stage;
    const localEntries = localCaseEntries();
    const pendingLocal = localEntries.filter((e) => !e.synced).length;
    const selectedId = localEntries.some((e) => e.id === state.caseDetail) ? state.caseDetail : localEntries[0].id;
    const selectedEntry = localEntries.find((e) => e.id === selectedId);
    const selectedDetail = caseDetailFor(selectedEntry);
    const stepNow = stage === 0 ? 0 : stage === 1 ? 1 : stage === 2 ? 2 : 3;
    const steps = ["调研取证", "沉淀本机", "审核发布", "团队复用"];
    const guideText = "按领取编号关联：成功页、实际权益与原始事件分开核对；缺失的证据标为未知。";
    const caseVersion = stage === 2 ? "C120 v2 → v3" : stage === 3 ? "C120 v3（已发布）" : stage === 4 ? (flow.skipped ? "C120 v3（已发布）" : "C120 v3 → v4") : "C120 v2";
    const stepper = `<div class="reflow-steps" aria-label="案例回流步骤">
      ${steps.map((s, i) => `<div class="reflow-step ${i < stepNow ? "done" : ""} ${i === stepNow ? "current" : ""}">
        <span class="reflow-step-num">${i < stepNow ? icon("check", 13) : i + 1}</span>
        <span class="reflow-step-name">${s}</span>
        ${i < steps.length - 1 ? '<span class="reflow-step-line"></span>' : ""}
      </div>`).join("")}
    </div>`;
    let main = "";
    if (stage === 0) {
      main = `<div class="reflow-kicker">同事 A · 调研完成，等待确认</div>
        <h2>弱网领券核验 <span class="fw-sub">ST-482</span></h2>
        <p class="reflow-lead">同一次领取，端侧成功页展示 1 次，原始事件却有 2 条，实际发券 1 次。各分支已经逐级回传摘要，确认后为每个通过核验的节点记一条成功记录。</p>
        <div class="reflow-evidence">
          <div class="reflow-ev"><span class="reflow-ev-ic">${icon("layers", 15)}</span><div><b>真机 HM-07</b><small>成功页 1 次 · 重连后无重复展示</small></div><em>已核对</em></div>
          <div class="reflow-ev"><span class="reflow-ev-ic">${icon("doc", 15)}</span><div><b>发券回执 R218</b><small>实际发券 1 次 · 领取编号已绑定</small></div><em>已核对</em></div>
          <div class="reflow-ev"><span class="reflow-ev-ic">${icon("pulse", 15)}</span><div><b>采集回执 EV-52</b><small>原始事件 2 条 · 埋点用例仍失败</small></div><em>异常</em></div>
        </div>
        <div class="reflow-note amber">${icon("alert", 15)}<div><b>调研结论：埋点异常，但调研任务成立</b><span>确认调研成功后保存到本机；埋点用例的失败结论保留不变。</span></div></div>
        <div class="reflow-actions"><button type="button" class="btn btn-primary" data-action="reflow-confirm">${icon("check", 15)}确认调研成功，保存到本机</button><button type="button" class="btn btn-quiet btn-sm" data-action="reflow-recheck">退回采集复核</button></div>`;
    } else if (stage === 1) {
      main = `<div class="reflow-kicker">本机 · 已保存 8 条成功记录</div>
        <h2>沉淀为可复用的案例</h2>
        <p class="reflow-lead">把本次成功核验脱敏成案例，再交给团队大脑。完整会话、设备标识和日志明细留在本地。</p>
        <div class="reflow-stats"><div><b>5</b><span>个新案例</span></div><div><b>2</b><span>个修订</span></div><div><b>1</b><span>个补证</span></div></div>
        <label class="reflow-guide-check"><input type="checkbox" data-reflow-guide ${flow.guide ? "checked" : ""}><span>附上用户纠正的摘要</span></label>
        ${flow.guide ? `<div class="reflow-note blue">${icon("info", 15)}<div><b>用户纠正摘要</b><span>${guideText}</span></div></div>` : ""}
        <div class="reflow-share">分享预览 · 仅支付测试组 · 附带核验步骤和脱敏记录编号</div>
        ${flow.localOnly ? `<div class="reflow-note">${icon("lock", 15)}<div><b>已仅存本机</b><span>其他成员暂时无法检索这次修订；仍可再次提交团队大脑提炼。</span></div></div>` : ""}
        <div class="reflow-actions"><button type="button" class="btn btn-primary" data-action="reflow-submit">${icon("spark", 15)}提交团队大脑提炼</button><button type="button" class="btn btn-ghost btn-sm" data-action="reflow-local">${icon("lock", 14)}仅存本机</button></div>`;
    } else if (stage === 2) {
      main = `<div class="reflow-kicker">服务器 DSH · 案例审核</div>
        <h2>审核候选案例 <span class="reflow-ver">${caseVersion}</span></h2>
        <div class="reflow-rules">
          <div class="reflow-rule"><span>适用范围</span><p>支付测试组 · 单次领券 · 重试沿用领取编号 · 采集窗口已结束。</p></div>
          <div class="reflow-rule"><span>提炼要点</span><p>请求、实际权益、原始事件、最终报表分开核对。缺失的证据标为未知。</p></div>
          ${flow.guide ? `<div class="reflow-rule"><span>采纳的用户纠正</span><p>${guideText}</p></div>` : ""}
          <div class="reflow-rule"><span>候选工作流</span><p>核对领取编号 → 对照真机与实际权益 → 核对事件 → 单列报表影响。</p></div>
        </div>
        <div class="reflow-note blue">${icon("shield", 15)}<div><b>发布后成为团队 few-shot</b><span>只在权限、单次领券和重试关联条件都匹配时下发；不匹配时不下发。</span></div></div>
        <div class="reflow-actions"><button type="button" class="btn btn-primary" data-action="reflow-publish">${icon("check", 15)}审核通过并发布 v3</button><button type="button" class="btn btn-quiet btn-sm" data-action="reflow-withdraw">撤回候选</button></div>`;
    } else if (stage === 3) {
      main = `<div class="reflow-kicker">团队大脑 · 按题检索</div>
        <h2>找到可复用的方式</h2>
        <div class="reflow-match-list">
          <div class="reflow-match">${icon("check", 14)}<span>项目授权</span><b>支付测试组 · 匹配</b></div>
          <div class="reflow-match">${icon("check", 14)}<span>场景条件</span><b>单次领券 · 匹配</b></div>
          <div class="reflow-match">${icon("check", 14)}<span>关联条件</span><b>重试沿用领取编号 · 匹配</b></div>
        </div>
        <div class="reflow-fewshot">
          <div class="reflow-fs-head">${icon("repeat", 14)}<b>团队示例 · Few-shot · C120 v3</b><span class="reflow-fs-server">srv-gz-02</span></div>
          <p>${flow.guide ? guideText : "按同一领取编号复核真机、发券和采集结果。缺少统计回执时保留疑问。"}</p>
          <div class="reflow-fs-meta">匹配度 0.89 · 复用来源：支付测试组 · 未发送真实请求</div>
        </div>
        ${flow.skipped ? `<div class="reflow-note">${icon("info", 15)}<div><b>已跳过示例</b><span>本次没有插入示例，成功记录数不变。</span></div></div>` : ""}
        <div class="reflow-actions">
          <button type="button" class="btn btn-primary" data-action="reflow-adopt">${icon("play", 14)}采用方法，复核新数据</button>
          ${flow.skipped ? `<button type="button" class="btn btn-ghost btn-sm" data-action="reflow-reopen">重新查看建议</button>` : `<button type="button" class="btn btn-ghost btn-sm" data-action="reflow-skip">跳过示例</button>`}
        </div>`;
    } else if (flow.skipped) {
      main = `<div class="reflow-kicker">同事 B · 独立调研</div>
        <h2>已跳过示例</h2>
        <p class="reflow-lead">本次没有使用 few-shot 示例，继续独立调研；成功记录数不变。</p>
        <div class="reflow-actions"><button type="button" class="btn btn-primary btn-sm" data-action="reflow-reopen">重新查看建议</button><button type="button" class="btn btn-quiet btn-sm" data-action="reflow-reset">重新演练</button></div>`;
    } else {
      main = `<div class="reflow-kicker">同事 B · 新任务复用</div>
        <h2>案例回流完成 <span class="reflow-ver">C120 v3 → v4</span></h2>
        <p class="reflow-lead">新证据与上次不同：同一次领取，本次成功页 1 次、实际发券 2 次、原始事件 2 条。采用案例的方法仍然有效，但要把结论标为「待复核」，并把新证据回流为 v4。</p>
        <div class="reflow-compare">
          <div class="reflow-compare-card"><span>上次案例 · C120 v3</span><b>实际发券 1 次</b><small>原始事件 2 条 · 已确认异常</small></div>
          <div class="reflow-compare-arrow">${icon("arrow", 18)}</div>
          <div class="reflow-compare-card new"><span>本次新证据 · B-01</span><b>实际发券 2 次</b><small>成功页 1 次 · 原始事件 2 条</small></div>
        </div>
        <div class="reflow-note green">${icon("check", 15)}<div><b>已回流为团队案例 v4</b><span>few-shot C120 v4 · 来源 srv-gz-02 · 后续同类任务会带上这次修正。</span></div></div>
        <div class="reflow-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="reflow-reset">重新演练</button></div>`;
    }
    return `${pageHead("案例回流", "把一次成功核验，变成团队下一次可复用的 few-shot 案例。")}
      <div class="reflow-wrap">
        ${stepper}
        <div class="reflow-syncbar">
          <div class="reflow-sync-copy">${icon("server", 16)}<div><b>本地案例库 · ${localEntries.length} 个案例</b><span>${pendingLocal ? `${pendingLocal} 个仅存本机，尚未同步到服务器` : "全部已同步到服务器 · 团队大脑可检索"}</span></div></div>
          <button type="button" class="btn btn-primary btn-sm" data-action="reflow-sync-all" ${pendingLocal ? "" : "disabled"}>${icon("server", 14)}${pendingLocal ? `一键同步到服务器（${pendingLocal}）` : "全部已同步"}</button>
        </div>
        <div class="reflow-grid">
          <section class="reflow-main" aria-label="案例回流主流程">${main}</section>
          <aside class="reflow-side">
            <div class="reflow-side-card">
              <span class="section-label">本次案例</span>
              <div class="reflow-case-title"><span class="reflow-case-ic">${icon("repeat", 16)}</span><div><b>弱网领券核验</b><small>ST-482 · 支付测试组</small></div></div>
              <div class="reflow-case-meta"><span>关联键</span><b>领取编号</b></div>
              <div class="reflow-case-meta"><span>场景</span><b>单次领券</b></div>
              <div class="reflow-case-meta"><span>当前版本</span><b>${esc(caseVersion)}</b></div>
              <div class="reflow-case-meta"><span>证据</span><b>3 份 · 真机 / 发券 / 采集</b></div>
            </div>
            <div class="reflow-side-card">
              <span class="section-label">已发布案例</span>
              <div class="reflow-lib-row"><b>C120</b><span>弱网领券核验</span><em>v3</em></div>
              <div class="reflow-lib-row"><b>C119</b><span>乘车码离线补登</span><em>v2</em></div>
              <div class="reflow-lib-row"><b>C117</b><span>异地登录二次确认</span><em>v2</em></div>
              <p class="reflow-side-note">${icon("info", 13)} 案例只在权限、场景和关联条件都匹配时才下发为 few-shot；不匹配时不下发。</p>
            </div>
          </aside>
        </div>
        <section class="reflow-library" aria-label="本地案例库">
          <div class="reflow-library-head">
            <div><div class="reflow-kicker">本地案例库</div><h2>保存到本机的案例 <span class="reflow-lib-count">${localEntries.length}</span></h2><p>保存在这台电脑上的案例；一键同步后团队大脑才能检索到，未同步时只在本机可见。</p></div>
            <span class="reflow-pending-note ${pendingLocal ? "" : "ok"}">${pendingLocal ? `${pendingLocal} 个待同步` : "已全部同步"}</span>
          </div>
          <div class="reflow-library-body">
            <div class="reflow-lib-list" role="list">
              ${localEntries.map((e) => `<button type="button" role="listitem" class="reflow-lib-item ${e.synced ? "synced" : ""} ${e.id === selectedId ? "selected" : ""}" data-action="reflow-case-open" data-case="${e.id}" aria-pressed="${e.id === selectedId}">
                <span class="reflow-lib-id">${e.id}</span>
                <div class="reflow-lib-main"><b>${esc(e.name)}</b><small>${esc(e.version)} · ${esc(e.scope)} · 保存于 ${esc(e.savedAt)}</small></div>
                <em class="reflow-lib-status ${e.synced ? "ok" : "local"}">${e.synced ? `${icon("check", 11)} 已同步` : "仅本机"}</em>
              </button>`).join("")}
            </div>
            <div class="reflow-case-detail" id="case-detail" aria-label="案例详情">${caseDetailHTML(selectedDetail)}</div>
          </div>
        </section>
      </div>`;
  }

  /* ---------- ops: bots + Agent2 API models ---------- */
  const BOT_STATUS = {
    running: { label: "运行中", cls: "running" },
    queued: { label: "排队中", cls: "queued" },
    done: { label: "已完成", cls: "done" },
    failed: { label: "失败", cls: "failed" },
    paused: { label: "已暂停", cls: "paused" },
  };

  function botStats(scope) {
    const list = BOT_RUNS[scope];
    const count = (s) => list.filter((x) => x.status === s).length;
    return { running: count("running"), queued: count("queued"), done: count("done"), failed: count("failed") };
  }

  function opsBotsHTML() {
    const scope = state.botScope;
    const stats = botStats(scope);
    const list = BOT_RUNS[scope];
    const stat = (label, value, sub, tone) => `<div class="stat-card ${tone || ""}"><span class="stat-label">${label}</span><span class="stat-value">${value}</span><span class="stat-sub">${sub}</span></div>`;
    return `
      <div class="scope-row">
        <div class="scope-switch" role="group" aria-label="Bot 运行位置">
          <button type="button" class="${scope === "local" ? "active" : ""}" data-action="bot-scope" data-scope="local" aria-pressed="${scope === "local"}">${icon("laptop", 16)}本机 Bot</button>
          <button type="button" class="${scope === "server" ? "active" : ""}" data-action="bot-scope" data-scope="server" aria-pressed="${scope === "server"}">${icon("server", 16)}服务器 Bot</button>
        </div>
        <span class="scope-hint">${scope === "local" ? "本机 Bot 只在这台电脑上运行；合上电脑就停。" : "服务器 Bot 在团队环境里持续运行，不依赖你的电脑。"}</span>
      </div>
      <div class="stats-grid">
        ${stat("运行中", stats.running, scope === "local" ? "在这台电脑上" : "团队运行环境")}
        ${stat("排队", stats.queued, stats.queued ? "等待空闲槽位" : "没有排队")}
        ${stat("今日完成", stats.done, "不需要盯进度")}
        ${stat(stats.failed ? "需要留意" : "状态", stats.failed || "正常", stats.failed ? "有失败任务，可重试" : "没有失败", stats.failed ? "warn" : "calm")}
      </div>
      <div class="runs-card">
        <div class="runs-head"><h2>${scope === "local" ? "本机运行" : "服务器运行"}</h2><span class="runs-sub">${list.length} 个 SuperAgent Bot 运行 · 点 SuperAgent 链接打开对应会话${scope === "server" ? " · WeLink 助手是额外渠道" : ""}</span></div>
        <div class="runs-list">
          ${list.map((run) => {
            const st = BOT_STATUS[run.status];
            const canToggle = run.status === "running" || run.status === "paused" || run.status === "failed";
            const actionLabel = run.status === "running" ? "暂停" : run.status === "paused" ? "继续" : run.status === "failed" ? "重试" : "—";
            const actIcon = run.status === "running" ? "pause" : run.status === "failed" ? "retry" : "play";
            const superLink = run.superagentSessionId ? `<button type="button" class="run-superlink" data-action="open-dsh-session" data-session-id="${esc(run.superagentSessionId)}" title="打开这个 Bot 对应的 SuperAgent 会话">${icon("spark", 12)}<span class="run-chip bot">${icon("cpu", 11)}SuperAgent Bot</span>${run.channel === "welink" ? `<span class="run-chip welink">${icon("chat", 11)}WeLink 助手 · ${esc(run.weLinkAssistant || "WeLink")}</span>` : ""}<span class="run-super-id">#${esc(String(run.superagentSessionId).slice(-8))}${icon("arrow", 12)}</span></button>` : "";
            return `<div class="run-row">
              <div class="run-main">
                <span class="run-title">${esc(run.title)}</span>
                <span class="run-meta">${run.bot}${run.req !== "—" ? ` · <button type="button" class="link-inline" data-action="open-req" data-id="${run.req}">${run.req}</button>` : " · 无关联需求"} · ${esc(run.meta)}</span>
                <span class="run-superline">${superLink}</span>
              </div>
              <div class="run-status ${st.cls}"><i></i>${st.label}</div>
              <div class="run-time">${run.time}</div>
              <div class="run-action">${canToggle ? `<button type="button" class="run-btn" data-action="bot-toggle" data-run="${run.id}">${icon(actIcon, 13)}${actionLabel}</button>` : `<span class="run-dash">—</span>`}</div>
            </div>`;
          }).join("")}
        </div>
      </div>
      <p class="ops-footnote">${icon("info", 14)} 运行状态只是让你安心：需要你决定的事已经浮到交付概览和待办里。</p>`;
  }

  function sparkline(points) {
    const max = Math.max(...points), min = Math.min(...points);
    const pts = points.map((v, i) => `${(i / (points.length - 1)) * 58 + 1},${17 - ((v - min) / (max - min || 1)) * 13}`).join(" ");
    return `<svg class="spark" viewBox="0 0 60 18" width="60" height="18" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function opsModelsHTML() {
    const ranges = {
      "24h": { label: "近 24 小时", factor: 1, success: "99.2%", avg: "1.2s", p95: "1.8s", cost: 86.4, delta: "较昨日 +0.3%" },
      "7d": { label: "近 7 天", factor: 6.8, success: "99.3%", avg: "1.25s", p95: "1.9s", cost: 586.2, delta: "较上周 +1.1%" },
      "30d": { label: "近 30 天", factor: 28.6, success: "99.1%", avg: "1.3s", p95: "2.0s", cost: 2418.6, delta: "较上月 +4.2%" },
    };
    const range = ranges[state.modelRange] || ranges["24h"];
    const totalCalls = Math.round(MODELS.reduce((a, m) => a + m.calls, 0) * range.factor).toLocaleString("en-US");
    const tokensFor = (str) => {
      const match = /([\d.]+)([KM])?/.exec(str);
      if (!match) return str;
      const inK = parseFloat(match[1]) * (match[2] === "M" ? 1000 : 1) * range.factor;
      return inK >= 1000 ? `${(inK / 1000).toFixed(1)}M` : `${Math.round(inK)}K`;
    };
    const stat = (label, value, sub) => `<div class="stat-card"><span class="stat-label">${label}</span><span class="stat-value">${value}</span><span class="stat-sub">${sub}</span></div>`;
    return `
      <div class="model-source"><span class="source-dot"></span><b>Agent2 API</b><span>模型看板 · 请求、质量与默认模型</span><span class="model-default">当前默认：${esc(MODELS.find((m) => m.id === state.defaultModel).name)}</span></div>
      <div class="range-row">
        <span class="range-label">统计周期</span>
        <div class="model-range" role="group" aria-label="模型统计周期">
          ${Object.entries(ranges).map(([k, r]) => `<button type="button" class="${state.modelRange === k ? "active" : ""}" data-action="model-range" data-range="${k}" aria-pressed="${state.modelRange === k}">${r.label}</button>`).join("")}
        </div>
        <span class="range-hint">模拟数据 · 仅本页记录默认模型</span>
      </div>
      <div class="stats-grid">
        ${stat("调用量", totalCalls, `${range.label} · 全部 Bot`)}
        ${stat("成功率", range.success, range.delta)}
        ${stat("平均延迟", range.avg, `P95 ${range.p95}`)}
        ${stat("估算用量", `¥${range.cost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, "含本机模型 · 模拟")}
      </div>
      <div class="models-card">
        <div class="models-head">
          <div><h2>模型</h2><span class="runs-sub">可用性、请求量、质量与延迟；默认模型用于所有新请求。</span></div>
          <span class="models-route">${icon("shield", 14)} 失败自动切换备选</span>
        </div>
        <div class="model-row model-row-head"><span>模型</span><span>状态</span><span>周期请求</span><span>成功率</span><span>P95</span><span></span></div>
        <div class="models-list">
          ${MODELS.map((m) => {
            const isDefault = m.id === state.defaultModel;
            return `<div class="model-row ${isDefault ? "is-default" : ""}">
              <div class="model-name"><span class="model-avatar">${icon("cpu", 16)}</span><span class="model-name-text"><strong>${m.name} ${isDefault ? '<span class="default-badge">默认</span>' : ""}</strong><small>${m.by} · ${tokensFor(m.tokens)} tokens</small></span><span class="model-spark">${sparkline(m.trend)}</span></div>
              <div class="model-status"><i></i>可用</div>
              <div class="model-num">${Math.round(m.calls * range.factor).toLocaleString("en-US")}</div>
              <div class="model-num">${m.success}</div>
              <div class="model-num">${m.p95}</div>
              <div class="model-action">${isDefault ? `<span class="current-tag">${icon("check", 13)}使用中</span>` : `<button type="button" class="link-btn" data-action="set-default-model" data-model="${m.id}">设为默认</button>`}</div>
            </div>`;
          }).join("")}
        </div>
      </div>
      <p class="ops-footnote">${icon("info", 14)} 切换默认模型只影响之后的新请求；正在运行的 Bot 会继续用启动时的模型。</p>`;
  }

  function opsPageHTML() {
    const tab = (key, ic, label) => `<button type="button" class="page-tab ${state.opsTab === key ? "active" : ""}" data-action="ops-tab" data-tab="${key}" aria-pressed="${state.opsTab === key}">${icon(ic, 16)}${label}</button>`;
    return `${pageHead("运行中心", "安静地看它跑。只有异常才需要你。")}
      <div class="page-tabs">${tab("bots", "pulse", "Bot 运行")}${tab("models", "cpu", "Agent2 API · 模型")}</div>
      ${state.opsTab === "models" ? opsModelsHTML() : opsBotsHTML()}`;
  }

  /* ---------- more tools: original workbenches stay reachable, unmodified ---------- */
  const B09_TOOLS = [
    ["decisions", "打开完整工作台"], ["super", "SuperAgent"], ["issues", "交付看板"],
    ["decisions", "协同决策"], ["pcview", "本地工作台"], ["serverview", "服务器 DSH"],
    ["lab", "运行中心"], ["brain", "端侧大脑"], ["bots", "Bot 平台"],
    ["team", "专家讨论"], ["expertview", "会话专家树"], ["library", "案例库"], ["study", "案例回流"],
  ];
  const C16_TOOLS = [
    ["home", "负一屏工作台"], ["mine", "交付概览"], ["log", "决策与记录"],
    ["helper", "协作助手 · 完整对话原型"], ["tools", "工具选择"], ["memory", "工作记忆"],
    ["prd", "PRD 需求"], ["se", "SE 方案"], ["stories", "Story 看板"],
    ["cases", "测试设计 · 53 列"], ["tracking", "端侧核验"], ["qa", "云龙 APITest · 测试验收"], ["sources", "来源与适配"],
  ];

  function toolButton(key, target, label) {
    return `<button type="button" class="tool-btn" data-action="open-legacy" data-key="${key}" data-target="${target}" data-title="${esc(label)}">${esc(label)}${icon("arrow", 13)}</button>`;
  }

  function moreToolsPageHTML() {
    return `${pageHead("全部原版工具", "备用清单：日常不用从这里找工具，阶段工具会自动出现。", `<button type="button" class="btn btn-ghost" data-action="nav" data-page="board">${icon("arrow", 15)}返回交付概览</button>`)}
      <div class="tools-note">${icon("layers", 17)}<div><b>原版能力都还在，但它们不再占导航。</b><span>打开需求时，系统会按「需求模板 × 当前阶段」自动带出需要用的工具界面。本页只作为完整清单和手动回退入口；旧工具在独立 <code>iframe</code> 里演练，不和新版看板互相改写。</span></div></div>
      <section class="tool-section" aria-label="B09 综合工作台">
        <div class="tool-section-head">
          <div><span class="tool-kicker">基线原版 · 13 个入口</span><h2>B09 · WeLink 协作评审版</h2><p>你确认的设计基线，原样保留：SuperAgent、协同决策、本地与服务器工作台、端侧大脑、Bot 平台、专家树、案例库等。打开时自动以宋宁（管理员）模拟登录，可在原版右上角切换成员。</p></div>
          <button type="button" class="btn btn-primary" data-action="open-legacy" data-key="b09" data-target="decisions" data-title="B09 · WeLink 协作评审版">${icon("layers", 15)}打开完整工作台</button>
        </div>
        <div class="tool-buttons">${B09_TOOLS.slice(1).map(([t, l]) => toolButton("b09", t, l)).join("")}</div>
      </section>
      <section class="tool-section" aria-label="C16 交付专项工具">
        <div class="tool-section-head">
          <div><span class="tool-kicker">交付专项 · 13 个入口</span><h2>C16 · 交付工作台全量工具</h2><p>负一屏、云龙 APITest、测试设计、端侧核验、工作记忆、完整对话原型、工具选择、PRD / SE / Story / 决策与记录，全部原样保留。</p></div>
          <button type="button" class="btn btn-ghost" data-action="open-legacy" data-key="c16" data-target="home" data-title="C16 · 交付工作台">${icon("arrow", 15)}打开交付工作台</button>
        </div>
        <div class="tool-buttons">${C16_TOOLS.map(([t, l]) => toolButton("c16", t, l)).join("")}</div>
      </section>
      <section class="tool-section archive-section" aria-label="历史与对照">
        <div class="tool-section-head">
          <div><span class="tool-kicker">历史与对照</span><h2>完整档案和另两版设计</h2><p>历史原型合集、B09 原文件与「协作工作台」对照版都在下载目录，保留不动。</p></div>
        </div>
        <div class="archive-links">
          <a class="archive-link" href="PaymentGo-历史原型.html" target="_blank" rel="noopener"><b>历史原型合集</b><span>41 版 · 108 个可运行入口</span></a>
          <a class="archive-link" href="PaymentGo-WeLink协作评审版.html" target="_blank" rel="noopener"><b>B09 原文件</b><span>WeLink 协作评审版 · 设计基线</span></a>
          <a class="archive-link" href="PaymentGo-协作工作台.html" target="_blank" rel="noopener"><b>协作工作台对照版</b><span>另一条重设计路径 · 4 版本 48 需求</span></a>
        </div>
      </section>`;
  }

  function renderCurrentPage() {
    if (state.page === "dsh") return dshPageHTML();
    if (state.page === "portals") return portalPageHTML();
    if (state.page === "todos") return todosPageHTML();
    if (state.page === "studio") return studioPageHTML();
    if (state.page === "ops") return opsPageHTML();
    if (state.page === "reflow") return reflowPageHTML();
    if (state.page === "tools") return moreToolsPageHTML();
    return boardPageHTML();
  }

  function notifyHostPage() {
    if (!(window.parent && window.parent !== window) || !state.hostRail) return;
    try {
      window.parent.postMessage({
        type: "paymentgo:page-changed",
        source: "paymentgo-redesign",
        page: state.page,
        badges: { dsh: state.dshSessions.length || 0, todos: attentionReqs().length },
      }, "*");
    } catch (err) { /* no host bridge */ }
  }

  function renderApp() {
    const y = window.scrollY;
    app.innerHTML = `<div class="app">${railHTML()}<main class="main">${renderCurrentPage()}</main></div>`;
    window.scrollTo(0, y);
    syncChrome();
    notifyHostPage();
  }

  function syncBodyLock() {
    document.body.classList.toggle("no-scroll", !!(state.drawer || state.modal || state.legacy || state.toolView));
  }

  function syncChrome() {
    syncBodyLock();
  }

  /* ---------- drawer: requirement detail ---------- */
  function phoneHTML(req, idx) {
    const variants = (req.proto && req.proto.variants) || ["初版"];
    const v = variants[idx % variants.length];
    const title = esc(req.title);
    const status = `<div class="ph-status"><span>8:26</span><span>5G&nbsp;·&nbsp;82%</span></div>`;
    if (req.id === "PG-248") {
      const expired = v === "刚好到期", cached = v === "缓存 4 分钟";
      const big = expired ? "需要刷新" : cached ? "32 分钟" : "32 分钟";
      const tag = expired ? "缓存已过期" : cached ? "缓存 · 4 分钟前" : "实时 · 通畅";
      const foot = expired ? "缓存超过 10 分钟，无法估计通勤时长" : cached ? "网络较弱，数据可能已过期" : "建议 09:12 出发 · 路况正常";
      return `<div class="phone"><div class="phone-notch"></div><div class="phone-screen commute-screen">${status}
        <div class="ph-greet"><b>早上好</b><span>12 月 14 日 · 周一 · 14°</span></div>
        <div class="ph-commute-card ${expired ? "expired" : cached ? "cached" : ""}">
          <div class="ph-route"><span class="ph-dot"></span>家 → 公司</div>
          <div class="ph-big">${big}</div>
          <div class="ph-tag ${expired ? "warn" : ""}">${tag}</div>
          <div class="ph-foot">${foot}</div>
          ${expired ? '<div class="ph-btn">重新联网刷新</div>' : ""}
        </div>
        <div class="ph-mini-card"><span>下一班地铁</span><b>09:12</b><span>还有 18 分钟</span></div>
      </div></div>`;
    }
    if (req.id === "PG-243") {
      const strong = v === "强提醒", delayed = v === "延迟确认";
      const label = strong ? "新设备登录" : delayed ? "异地登录 · 已发送通知" : "异地登录 · 中风险";
      const body = strong ? "上海 · 新设备 · 21:14\n如果不是你本人，请立即拒绝。" : delayed ? "我们已向你的设备发送确认通知。\n2 分钟内可撤销这次通知。" : "上海 · 常用设备以外\n你可以确认是本人，或拒绝这次登录。";
      return `<div class="phone"><div class="phone-notch"></div><div class="phone-screen risk-screen">${status}
        <div class="ph-risk-top"><span class="ph-lock">${icon("shield", 22)}</span><span class="ph-overline">${label}</span><h4>${strong ? "本次登录需要确认" : "是你本人在登录吗？"}</h4><p>${body.replace(/\n/g, "<br>")}</p></div>
        <div class="ph-risk-actions"><div class="ph-btn">是本人${strong ? "，继续" : ""}</div><div class="ph-btn ghost">不是我，拒绝</div></div>
      </div></div>`;
    }
    if (req.id === "PG-247") {
      let detail = "";
      if (v === "单券展开") detail = `<div class="ph-coupon"><span>满 100 减 15</span><b>−¥15</b></div><div class="ph-coupon"><span>支付立减</span><b>−¥5</b></div>`;
      else if (v === "券包折叠") detail = `<div class="ph-coupon-group"><div class="ph-coupon-head"><span>已用 2 张券</span><b>−¥20 ${icon("chevron", 12)}</b></div><small>展开查看明细</small></div>`;
      else detail = `<div class="ph-breakdown"><div><span>原价</span><span>¥101</span></div><div><span>优惠</span><span>−¥20</span></div><div><span>实付</span><span>¥81</span></div></div>`;
      return `<div class="phone"><div class="phone-notch"></div><div class="phone-screen result-screen">${status}
        <div class="ph-result-head"><span class="ph-ok">${icon("check", 18)}</span><div><b>支付成功</b><small>¥81.00</small></div></div>
        ${detail}
        <div class="ph-final"><span>券后价</span><b>¥81</b></div>
        <div class="ph-btn">完成</div>
      </div></div>`;
    }
    const accent = idx % 2 === 0 ? "默认方案" : "备选方案";
    return `<div class="phone"><div class="phone-notch"></div><div class="phone-screen generic-screen">${status}
      <div class="ph-overline">${accent} · ${esc(v)}</div>
      <div class="ph-generic-title">${title}</div>
      <div class="ph-line long"></div><div class="ph-line"></div><div class="ph-line short"></div>
      <div class="ph-generic-card"><span></span><span></span><span class="wide"></span></div>
      <div class="ph-btn">继续</div>
    </div></div>`;
  }

  function ensureSeChat(req) {
    if (!req.seChat) {
      const checks = Math.max(req.acceptance.length + 2, 3);
      req.seChat = {
        variants: ["检查点清单", "测试范围", "端云分工"],
        messages: [
          { who: "高远 · SE", role: "user", text: `把「${req.title}」的 ${req.acceptance.length} 条验收口径拆成测试方案；端侧和云侧的回执都要能回查。`, time: "今天 10:20" },
          { who: "SE 测试方案助手", role: "assistant", text: `已生成测试方案草稿：${req.acceptance.length} 条验收口径映射为 ${checks} 个检查点，覆盖主流程、边界条件与回滚。右侧可切换「检查点清单 / 测试范围 / 端云分工」。`, time: "10:21" },
        ],
      };
    }
    return req.seChat;
  }

  // 方案阶段的主对话是 SE 测试方案对话；其他阶段仍是原型对话。
  function chatFor(req) {
    if (req.stage === "design") {
      const se = ensureSeChat(req);
      return {
        kind: "se", chat: se, messages: se.messages, variants: se.variants || ["检查点清单", "测试范围", "端云分工"],
        assistant: "SE 测试方案助手", iconName: "layers", title: "SE · 测试方案对话",
        placeholder: "补充边界用例、回滚或端云分工…", aria: "继续 SE 测试方案对话",
        chips: ["补一条回滚用例", "再加上弱网场景", "把端云职责拆细"],
      };
    }
    if (!req.proto) return null;
    return {
      kind: "proto", chat: req.proto, messages: req.proto.messages, variants: req.proto.variants || ["初版"],
      assistant: "原型助手", iconName: "spark", title: "原型对话",
      placeholder: "继续描述你想改的地方…", aria: "继续原型对话",
      chips: ["把主按钮再突出一点", "补一个空状态", "文案再短一些"],
    };
  }

  function sePlanPreviewHTML(req, vi, variants) {
    const variant = variants[vi % variants.length];
    const fs = fewShotFor(req);
    let body;
    if (variant === "测试范围") {
      body = `<div class="se-scope-row"><b>主流程</b><span>${req.acceptance.length} 条验收口径全部覆盖</span></div>
        <div class="se-scope-row"><b>边界条件</b><span>弱网 / 超时 / 重复回执</span></div>
        <div class="se-scope-row"><b>回滚</b><span>版本不一致或回执缺失时回到当前阶段</span></div>`;
    } else if (variant === "端云分工") {
      body = `<div class="se-role-row"><span class="av av-xs" style="background:${OWNERS["李沐"].color}">李</span><div><b>端侧 · 李沐</b><small>页面状态、弱网与空态、打点上报</small></div></div>
        <div class="se-role-row"><span class="av av-xs" style="background:${OWNERS["顾川"].color}">顾</span><div><b>云侧 · 顾川</b><small>接口口径、幂等回执与版本核对</small></div></div>
        <div class="se-role-row"><span class="av av-xs" style="background:${OWNERS["沈越"].color}">沈</span><div><b>测试 · 沈越</b><small>逐条断言、真机回归与证据归档</small></div></div>`;
    } else {
      body = `<div class="se-check-list">${req.acceptance.map((a, i) => `<div class="se-check"><span class="se-check-id">TC-0${i + 1}</span><span>${esc(a)}</span><i>${icon("check", 12)}</i></div>`).join("")}
        <div class="se-check extra"><span class="se-check-id">TC-0${req.acceptance.length + 1}</span><span>异常 / 回滚：回执缺失时保持当前阶段</span><i>${icon("check", 12)}</i></div></div>`;
    }
    return `<div class="se-preview">
      <div class="se-preview-head"><span>测试方案 · ${esc(req.version)}</span><em>${req.acceptance.length} 条口径</em></div>
      <div class="se-preview-title">${esc(variant)}</div>
      ${body}
      <div class="se-preview-foot">SE 测试方案助手 · few-shot ${esc(fs.id)} @ ${esc(fs.server)}</div>
    </div>`;
  }

  function drawerTabProto(req) {
    const ctx = chatFor(req);
    if (!ctx) {
      return `<div class="proto-empty">
        <span class="proto-empty-icon">${icon("chat", 26)}</span>
        <h3>这条需求还没有原型对话</h3>
        <p>让原型助手先出一版可点的界面，再在对话里直接说哪里要改。</p>
        <button type="button" class="btn btn-primary" data-action="start-proto" data-id="${req.id}">${icon("spark", 15)}开始原型对话</button>
      </div>`;
    }
    const { chat, messages, variants, assistant, iconName, title, placeholder, aria, chips, kind } = ctx;
    const isSe = kind === "se";
    const vi = (state.variant[req.id] || 0) % variants.length;
    const typing = state.typing[req.id];
    const fs = fewShotFor(req);
    return `<div class="chat-back-row"><button type="button" class="link-btn" data-action="close-chat">← 返回 A2UI 工作台</button><span>A2UI 工作台负责清单 / 进度等确定事项；更开放的事继续在对话里做</span></div>
      <div class="proto-trace-bar">
        <span class="proto-fs"><i class="fs-dot"></i>本次 few-shot <b>${esc(fs.id)}</b><em>@ ${esc(fs.server)}</em> · 相似度 ${fs.score}</span>
        <button type="button" class="link-btn" data-action="open-trace" data-id="${req.id}" data-step="model">查看对话轨迹 ${icon("arrow", 12)}</button>
      </div>
      <div class="proto-grid">
      <div class="proto-left">
        <div class="thread" id="proto-thread" aria-live="polite">
          ${messages.map((m) => `<div class="msg ${m.role === "assistant" ? "assistant" : "user"}">
            <span class="msg-av">${m.role === "assistant" ? icon(iconName, 14) : esc((m.who || "我")[0])}</span>
            <div class="msg-body"><div class="msg-meta"><b>${esc(m.who || (m.role === "assistant" ? assistant : "我"))}</b><span>${esc(m.time || "刚刚")}</span></div><div class="bubble">${esc(m.text)}</div></div>
          </div>`).join("")}
          ${typing ? `<div class="msg assistant"><span class="msg-av">${icon(iconName, 14)}</span><div class="msg-body"><div class="msg-meta"><b>${esc(assistant)}</b><span>正在修改</span></div><div class="bubble typing-bubble"><i></i><i></i><i></i></div></div></div>` : ""}
        </div>
        <div class="proto-compose">
          <div class="chips">
            ${chips.map((c) => `<button type="button" class="chip" data-action="proto-quick" data-text="${esc(c)}">${esc(c)}</button>`).join("")}
          </div>
          <div class="proto-form">
            <input id="proto-input" type="text" placeholder="${esc(placeholder)}" aria-label="${esc(aria)}" autocomplete="off">
            <button type="button" class="send-btn" data-action="send-proto" data-id="${req.id}" aria-label="发送对话修改要求">${icon("arrow", 16)}</button>
          </div>
          <p class="compose-hint">演示：对话只保留在当前页，刷新即重置。</p>
        </div>
      </div>
      <div class="proto-right">
        <div class="preview-label"><span>${isSe ? "测试方案预览" : "实时预览"} · ${esc(req.version)}</span><span class="preview-dot"></span></div>
        <div class="variant-btns" role="group" aria-label="切换${isSe ? "测试方案视图" : "原型方案"}">
          ${variants.map((v, i) => `<button type="button" class="variant ${i === vi ? "active" : ""}" data-action="set-variant" data-id="${req.id}" data-index="${i}" aria-pressed="${i === vi}">${esc(v)}</button>`).join("")}
        </div>
        ${isSe ? sePlanPreviewHTML(req, vi, variants) : phoneHTML(req, vi)}
        <p class="preview-cap">${isSe ? "SE 测试方案助手生成的结构预览，可在左侧继续用对话补充。" : "原型助手生成的可点预览，可在左侧继续用对话修改。"}</p>
      </div>
    </div>`;
  }

  function drawerTabOverview(req) {
    const st = stageOf(req.stage);
    const side = [
      { role: "端侧", owner: "李沐", note: req.stage === "release" ? "已合入 · 待发布" : req.evidence.some((e) => e.name === "端侧提交" && e.done) ? "提交已就绪" : "待排期" },
      { role: "云侧", owner: "顾川", note: req.evidence.some((e) => e.name === "云侧回执" && e.done) ? "回执已就绪" : "待排期 / 等待回执" },
    ];
    return `<div class="drawer-grid">
      <div class="overview-main">
        <div class="section-label">需求摘要</div>
        <p class="summary">${esc(req.summary)}</p>
        <div class="section-label" style="margin-top:22px">验收口径 <span class="label-count">${req.acceptance.length}</span></div>
        <ul class="acc-list">
          ${req.acceptance.map((a) => `<li>${icon("check", 15)}<span>${esc(a)}</span></li>`).join("")}
        </ul>
        <div class="split-roles">
          ${side.map((s) => `<div class="role-card"><span class="role-kicker">${s.role}</span><div class="role-person">${ownerBadge(s.owner, "sm")}<span><b>${s.owner}</b><small>${esc(OWNERS[s.owner].role)} · ${s.note}</small></span></div></div>`).join("")}
        </div>
      </div>
      <aside class="overview-side">
        <div class="section-label">版本记录</div>
        <ol class="version-list">
          ${req.versions.map((v) => `<li class="${v.current ? "current" : ""}"><span class="v-dot"></span><div><div class="v-line"><b>${esc(v.v)}</b>${v.current ? '<span class="v-current">当前</span>' : ""}<span class="v-time">${esc(v.time)}</span></div><p>${esc(v.note)}</p></div></li>`).join("")}
        </ol>
        <div class="side-box">
          <span class="side-kicker">${icon("shield", 13)} 来源</span>
          <p>${req.source === "WiseDevOps" ? "WiseDevOps 已同步，版本与验收口径以平台为准。" : "通过助手新建，团队确认后可与 WiseDevOps 关联。"}</p>
        </div>
      </aside>
    </div>`;
  }

  function drawerTabEvidence(req) {
    const done = req.evidence.filter((e) => e.done).length;
    return `<div class="evidence-head"><div><span class="section-label">证据清单</span><p class="summary small">${done} / ${req.total} 已就绪。${req.health === "attention" ? "最后一项待你确认。" : req.health === "blocked" ? "有一项在等外部回执。" : "所有证据都已齐备。"}</p></div><span class="evidence-big">${done}<small>/${req.total}</small></span></div>
      <div class="ev-list">
        ${req.evidence.map((e, i) => `<div class="ev ${e.done ? "" : "pending"}">
          <span class="ev-state">${e.done ? icon("check", 13) : icon(e.note.includes("回执") ? "clock" : e.note.includes("你") ? "user" : "clock", 13)}</span>
          <div class="ev-body"><div class="ev-title">${esc(e.name)}</div><div class="ev-meta">${esc(e.owner)} · ${e.done ? "已就绪" : esc(e.note)}</div></div>
          ${i === 4 && req.stage === "release" ? '<span class="ev-pass">通过</span>' : ""}
        </div>`).join("")}
      </div>`;
  }

  /* ---------- A2UI: requirement views are rendered from JSONL surfaces ---------- */
  // The shell asks for a surface per (requirement, tab). Each requirement carries
  // a content template (commute / payment / risk / wallet / service / ops / generic)
  // and the surface builder composes a different A2UI layout for each stage.
  // Messages follow the A2UI 0.9 shape: createSurface / updateDataModel /
  // updateComponents; bindings use { path: "/..." } and children templates use
  // { componentId, path }. No expressions are evaluated.

  function a2uiReadPointer(value, path) {
    if (path === "/" || path === "") return value;
    let cur = value;
    for (const part of path.slice(1).split("/").map((p) => p.replace(/~1/g, "/").replace(/~0/g, "~"))) {
      if (cur == null || typeof cur !== "object" || !(part in cur)) return undefined;
      cur = cur[part];
    }
    return cur;
  }

  function a2uiValue(raw, scope, root) {
    if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
      const p = typeof raw.path === "string" ? raw.path : typeof raw["@path"] === "string" ? raw["@path"] : typeof raw.$bind === "string" ? raw.$bind : null;
      if (p !== null) {
        let v = a2uiReadPointer(scope, p);
        if (v === undefined && scope !== root) v = a2uiReadPointer(root, p);
        if (v === undefined) throw new Error(`A2UI 绑定缺失：${p}`);
        return v;
      }
      return raw;
    }
    if (typeof raw === "string" && raw.length > 2 && raw.startsWith("{/") && raw.endsWith("}")) {
      const p = raw.slice(1, -1);
      let v = a2uiReadPointer(scope, p);
      if (v === undefined && scope !== root) v = a2uiReadPointer(root, p);
      if (v === undefined) throw new Error(`A2UI 绑定缺失：${p}`);
      return v;
    }
    return raw;
  }

  function heroCardHTML(req) {
    const t = templateOf(req);
    const st = stageOf(req.stage);
    const healthLabel = req.health === "attention" ? (req.next ? req.next.label : "待你处理") : req.health === "blocked" ? "外部等待" : req.stage === "release" ? "已交付" : "正常推进";
    return `<div class="a2ui-hero" style="--tpl:${t.accent}">
      <div class="a2ui-hero-main">
        <div class="a2ui-hero-eyebrow"><span class="template-tag">模板 · ${esc(t.name)}</span><span class="a2ui-hero-stage">${st.label}布局</span><span class="a2ui-hero-health ${req.health}">${esc(healthLabel)}</span></div>
        <div class="a2ui-hero-tagline">${esc(t.tagline)}</div>
        <div class="a2ui-hero-focus">${t.focus.map((x) => `<span>${esc(x)}</span>`).join("")}</div>
        <div class="a2ui-hero-foot">${esc(req.version)} · ${esc(req.owner)} · 更新于 ${esc(req.updated)}</div>
      </div>
      <div class="a2ui-hero-art"><b>${esc(t.art[0])}</b><span>${esc(t.art[1])}</span></div>
    </div>`;
  }

  function deliverableLinksHTML(req) {
    const links = [["prd", "PRD 需求"], ["se", "SE 方案"], ["stories", "Story 看板"], ["cases", "测试设计"], ["tracking", "端侧核验"], ["qa", "云龙 APITest"]];
    return `<div class="a2ui-deliverables">
      <span class="a2ui-deliverables-label">交付物</span>
      ${links.map(([t, l]) => `<button type="button" class="a2ui-link" data-action="open-tool" data-id="${req.id}" data-kind="${t === "tracking" || t === "qa" ? t : "deliverable"}" data-doc="${t}">${l}</button>`).join("")}
      <span class="a2ui-deliverables-spacer"></span>
      <button type="button" class="a2ui-link strong" data-action="open-trace" data-id="${req.id}" data-step="fewshot">对话轨迹${icon("arrow", 12)}</button>
    </div>`;
  }

  // Stage playbook: what kind of interface this requirement needs right now.
  // The resulting tool surface is inserted automatically by the A2UI builder —
  // there is no "More tools" navigation to hunt through.
  function stageToolFor(req) {
    const tpl = req.templateId;
    const st = req.stage;
    if (st === "discover") {
      if (req.proto) return { type: "proto", name: "原型工作台", reason: "澄清阶段直接选择和调整原型方案，再回填验收口径", cta: "打开原型工作台" };
      return { type: "assistant", name: "产品需求助手", reason: "澄清阶段需要补齐目标、范围与验收口径", cta: "打开需求澄清稿" };
    }
    if (st === "design") {
      return { type: "se", name: "SE · 测试方案", reason: "方案阶段由 SE 把验收口径拆成检查点、测试范围与端云分工，可直接在 A2UI 工作台调整", cta: "打开测试方案" };
    }
    if (st === "build") {
      return { type: "handoff", name: "端云实现进度", reason: "实现阶段两端并行，外部依赖会自动浮出", cta: "展开端云实现" };
    }
    if (st === "verify") {
      if (["commute", "wallet", "public", "ops"].includes(tpl)) {
        return { type: "tracking", name: "端侧核验", reason: "验证阶段先核对端侧事件序列与操作步骤", cta: "展开完整端侧核验" };
      }
      return { type: "qa", name: "云龙 APITest", reason: "验证阶段对照目标断言、平台回读与实跑结果", cta: "展开完整云龙 APITest" };
    }
    return { type: "release", name: "交付回看 · 工作记忆", reason: "交付后回看上线状态与证据，异常再回到运行中心", cta: "打开交付回看" };
  }

  function stageToolHTML(req, tool) {
    const flipped = !!state.stageToolFlip[req.id];
    let body = "";
    if (tool.type === "tracking") {
      const expected = ["曝光", "点击", "领券", "权益发放", "支付成功"];
      const actual = flipped ? expected : ["曝光", "点击", "权益发放", "领券", "支付成功"];
      const bad = !flipped;
      const seq = (arr, hot) => arr.map((x) => `<span class="seq-step ${hot && (x === "权益发放" || x === "领券") ? "hot" : ""}">${x}</span>`).join('<i class="seq-arrow">→</i>');
      body = `<div class="seq-head"><span>预期序列</span><span class="seq-badge ${bad ? "warn" : "ok"}">${bad ? "检测到 1 处顺序异常" : "0 异常 · 通过"}</span></div>
        <div class="tool-seq">${seq(expected, false)}</div>
        <div class="seq-head sub"><span>实际回执</span><button type="button" class="chip" data-action="stage-tool-flip" data-id="${req.id}">${flipped ? "切回异常样例" : "模拟正常回执"}</button></div>
        <div class="tool-seq ${bad ? "mismatch" : ""}">${seq(actual, bad)}</div>
        <div class="stage-tool-foot"><span>已比对 5 个事件${bad ? " · 定位到第 3–4 步错序" : " · 序列与预期一致"}</span><button type="button" class="btn btn-ghost btn-sm" data-action="open-tool" data-id="${req.id}" data-kind="tracking">${tool.cta}${icon("arrow", 13)}</button></div>`;
    } else if (tool.type === "qa") {
      const rows = [["目标定义", "3 条断言 · 已冻结"], ["平台回读", "与目标一致 · 9 / 9"], ["实跑用例", "通过 · 12 / 12"]];
      body = `<div class="tool-checks">${rows.map(([a, b]) => `<div class="tool-check"><span class="tool-check-dot"></span><b>${a}</b><span>${b}</span><em>一致</em></div>`).join("")}</div>
        <div class="stage-tool-foot"><span>${esc(req.version)} · ${esc(req.signal)}</span><button type="button" class="btn btn-ghost btn-sm" data-action="open-tool" data-id="${req.id}" data-kind="qa">${tool.cta}${icon("arrow", 13)}</button></div>`;
    } else if (tool.type === "se") {
      const checks = req.acceptance.length + 2;
      body = `<div class="tool-checks">
          <div class="tool-check"><span class="tool-check-dot"></span><b>验收口径</b><span>${req.acceptance.length} 条 → ${checks} 个检查点</span><em>已映射</em></div>
          <div class="tool-check"><span class="tool-check-dot"></span><b>测试范围</b><span>主流程 / 边界条件 / 回滚</span><em>已列出</em></div>
          <div class="tool-check"><span class="tool-check-dot"></span><b>端云分工</b><span>端侧 · 云侧 · 测试</span><em>已对齐</em></div>
        </div>
        <div class="stage-tool-actions">
          <button type="button" class="btn btn-primary btn-sm" data-action="drawer-tab" data-tab="work">${icon("layers", 14)}打开测试方案</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="open-tool" data-id="${req.id}" data-kind="deliverable" data-doc="cases">${icon("check", 14)}查看测试设计</button>
          <button type="button" class="btn btn-quiet btn-sm" data-action="open-chat" data-id="${req.id}">${icon("chat", 13)}和 SE 助手对话</button>
        </div>`;
    } else if (tool.type === "proto") {
      if (req.proto) {
        const variants = req.proto.variants || [];
        body = `<div class="stage-tool-line"><span class="proto-variants-mini">${variants.map((v) => `<span>${esc(v)}</span>`).join("")}</span><span class="stage-tool-note">A2UI 工作台 · 变体与调整项可直接切换</span></div>
          <div class="stage-tool-actions"><button type="button" class="btn btn-primary btn-sm" data-action="drawer-tab" data-tab="work">${icon("layers", 14)}打开原型工作台</button><button type="button" class="btn btn-quiet btn-sm" data-action="open-chat" data-id="${req.id}">${icon("chat", 13)}和原型助手对话</button></div>`;
      } else {
        body = `<div class="stage-tool-line"><span class="stage-tool-note">还没有原型。让原型助手生成首版，再在 A2UI 工作台里直接调整。</span></div><div class="stage-tool-actions"><button type="button" class="btn btn-primary btn-sm" data-action="start-proto" data-id="${req.id}">${icon("spark", 14)}生成首版原型</button></div>`;
      }
    } else if (tool.type === "assistant") {
      const missing = ["目标与范围", "验收口径", "边界与非目标"];
      body = `<div class="tool-checks">${missing.map((m) => `<div class="tool-check"><span class="tool-check-dot pending"></span><b>${m}</b><span>待补齐</span><em class="pending">起草中</em></div>`).join("")}</div>
        <div class="stage-tool-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="open-tool" data-id="${req.id}" data-kind="assistant">${icon("doc", 14)}${tool.cta}${icon("arrow", 13)}</button><button type="button" class="btn btn-quiet btn-sm" data-action="start-proto" data-id="${req.id}">${icon("spark", 14)}让原型助手先起一版</button></div>`;
    } else if (tool.type === "handoff") {
      const ev = Object.fromEntries(req.evidence.map((e) => [e.name, e.done]));
      const sides = [
        ["端侧 · 李沐", ev["端侧提交"] ? "提交已就绪" : "开发中", ev["端侧提交"] ? 100 : 42],
        ["云侧 · 顾川", ev["云侧回执"] ? "回执已就绪" : "开发中 / 等待回执", ev["云侧回执"] ? 100 : 36],
      ];
      body = `<div class="tool-handoff">${sides.map(([name, note, pct]) => `<div class="tool-role"><div><b>${name}</b><small>${note}</small></div><div class="tool-progress"><i style="width:${pct}%"></i></div></div>`).join("")}</div>
        <div class="stage-tool-foot"><span>${esc(req.signal)}</span><button type="button" class="btn btn-ghost btn-sm" data-action="open-tool" data-id="${req.id}" data-kind="handoff">${tool.cta}${icon("arrow", 13)}</button></div>`;
    } else {
      body = `<div class="tool-release"><span class="tool-release-badge">${esc(req.version)}</span><div><b>${esc(req.signal)}</b><small>${esc(req.title)} · 最近更新 ${esc(req.updated)}</small></div></div>
        <div class="stage-tool-foot"><span>交付回看：版本记录、上线证据与回看都留在需求里</span><button type="button" class="btn btn-ghost btn-sm" data-action="open-tool" data-id="${req.id}" data-kind="release">${tool.cta}${icon("arrow", 13)}</button></div>`;
    }
    return `<section class="stage-tool" data-stage-tool="${tool.type}" aria-label="本阶段自动出现的工具">
      <div class="stage-tool-head">
        <div class="stage-tool-kicker"><span class="stage-tool-pulse"></span>阶段工具 · 自动出现<span class="stage-tool-chip">${esc(stageOf(req.stage).label)}</span><button type="button" class="stage-tool-trace" data-action="open-trace" data-id="${req.id}" data-step="fewshot">${icon("pulse", 12)}对话轨迹</button></div>
        <div class="stage-tool-titleline"><h3>${esc(tool.name)}</h3><span>${esc(tool.reason)}</span></div>
      </div>
      <div class="stage-tool-body">${body}</div>
    </section>`;
  }

  /* ---------- few-shot routing + conversation trace (native, no legacy jump) ---------- */
  const FEWSHOT_BY_TEMPLATE = {
    commute: { id: "fs-commute-0412", server: "srv-gz-03", region: "广州 · 产品原型池", pool: "prototype/commute", score: 0.91, title: "弱网缓存态 · 通勤卡片", why: "「弱网 + 缓存时限 + 到期降级」三个标签同时命中，输出结构为三档状态预览。", altServer: "srv-sh-02", altServer2: "srv-bj-04" },
    payment: { id: "fs-payment-coupon-0217", server: "srv-sh-02", region: "上海 · 产品原型池", pool: "prototype/payment-result", score: 0.88, title: "券后价与优惠失败 · 支付结果页", why: "同时命中「券后价口径」「结果页」与「优惠失败原因」，复用折叠券包布局。", altServer: "srv-gz-03", altServer2: "srv-bj-04" },
    risk: { id: "fs-risk-login-0087", server: "srv-gz-01", region: "广州 · 风控策略池", pool: "prototype/risk-confirm", score: 0.86, title: "异地登录分级确认", why: "「异地登录 + 二次确认」命中风险分级模板，保留高风险强确认约束。", altServer: "srv-sh-03", altServer2: "srv-gz-03" },
    wallet: { id: "fs-wallet-offline-0134", server: "srv-bj-04", region: "北京 · 钱包场景池", pool: "prototype/wallet-offline", score: 0.89, title: "离线补登与弱网重试", why: "「离线 + 补登 + 去重」命中钱包权威模板，强调幂等回执与失败重试。", altServer: "srv-gz-03", altServer2: "srv-sh-02" },
    service: { id: "fs-service-entry-0042", server: "srv-sh-01", region: "上海 · 服务分发池", pool: "prototype/service-entry", score: 0.84, title: "服务卡片直达与首绑引导", why: "「服务卡片 + 跳转 + 引导」命中入口模板，复用卡片热区与曝光去重。", altServer: "srv-gz-03", altServer2: "srv-bj-04" },
    public: { id: "fs-public-theme-0019", server: "srv-gz-02", region: "广州 · 公共组件池", pool: "prototype/public-reuse", score: 0.82, title: "公共组件跨端复用", why: "「公共 + 复用 + 一致性」命中公共组件模板，复用可访问性与多端检查项。", altServer: "srv-sh-02", altServer2: "srv-bj-04" },
    ops: { id: "fs-ops-tracking-0071", server: "srv-bj-02", region: "北京 · 专项工具池", pool: "prototype/ops-evidence", score: 0.90, title: "端侧核验与证据收口", why: "「端侧核验 / 测试设计 / 云龙」命中专项模板，强制带出证据与断言结构。", altServer: "srv-gz-01", altServer2: "srv-sh-01" },
    generic: { id: "fs-generic-0120", server: "srv-gz-02", region: "广州 · 通用交付池", pool: "prototype/generic-delivery", score: 0.80, title: "通用需求到交付模板", why: "模板标签较弱，按通用交付模板匹配；建议补充更具体的场景标签。", altServer: "srv-sh-02", altServer2: "srv-bj-04" },
  };

  const SE_FEWSHOT = {
    id: "fs-se-testplan-0301", server: "srv-sh-03", region: "上海 · SE 测试方案池", pool: "se/test-plan",
    score: 0.87, title: "SE 测试方案 · 验收口径转检查点",
    why: "「验收口径 + 边界条件 + 回滚」同时命中 SE 测试方案模板，输出检查点清单与端云测试职责。",
    altServer: "srv-gz-01", altServer2: "srv-bj-02",
  };

  function fewShotFor(req) {
    const b = req.stage === "design" ? SE_FEWSHOT : (FEWSHOT_BY_TEMPLATE[req.templateId] || FEWSHOT_BY_TEMPLATE.generic);
    const round = (n) => Math.round(n * 100) / 100;
    return {
      id: b.id, server: b.server, region: b.region, pool: b.pool, score: b.score, title: b.title, why: b.why,
      query: `${req.title} · ${stageOf(req.stage).label}`,
      candidates: [
        { id: b.id, server: b.server, score: b.score, picked: true },
        { id: `${b.id}-a`, server: b.altServer, score: round(b.score - 0.07) },
        { id: `${b.id}-b`, server: b.altServer2, score: round(b.score - 0.15) },
      ],
    };
  }

  function traceFor(req) {
    const fs = fewShotFor(req);
    const st = stageOf(req.stage);
    const t = templateOf(req);
    const tool = stageToolFor(req);
    const isSe = req.stage === "design";
    const id = `TR-${req.id.replace("PG-", "")}-${String(stageIndex(req.stage) + 1).padStart(2, "0")}${isSe ? "S" : req.proto ? "P" : "D"}`;
    return {
      id, trigger: isSe ? "SE 测试方案 · 修改回复" : req.proto ? "原型对话 · 修改回复" : `${tool.name} · 阶段工具`,
      model: "DeepSeek V3.2", status: req.health === "attention" ? "已完成 · 等待你确认" : "已完成",
      time: "今天 10:03:18", total: "1.84s", tokens: "3.8K 输入 / 1.1K 输出", cost: "¥0.04", fewShot: fs,
      steps: [
        { id: "context", name: "上下文装载", ms: "42ms", summary: `读入 ${req.id} ${req.version} · 模板「${t.name}」· ${st.label}布局`, detail: [`需求：${req.title}`, `来源：${req.source} · 版本 ${req.version} · 负责人 ${req.owner}`, `模板：${t.name}（${t.tagline}）`, `当前阶段：${st.label}；阶段工具：${tool.name}`, `带入上下文：验收口径 ${req.acceptance.length} 条、版本记录 ${req.versions.length} 条、证据 ${req.evidenceDone}/${req.total}`] },
        { id: "route", name: "意图路由", ms: "96ms", summary: `意图 ${isSe ? "se.testplan.edit" : req.proto ? "prototype.edit" : "requirement.draft"} → 阶段工具「${tool.name}」`, detail: [`路由规则：${st.key} + ${t.name} → ${tool.name}`, `原因：${tool.reason}`, "其它工具已降权；本次不跳转旧版页面", `输出：A2UI surface「pg-${req.id}-overview」`] },
        { id: "fewshot", name: "Few-shot 检索与匹配", ms: "180ms", summary: `命中 ${fs.server} / ${fs.id} · 相似度 ${fs.score}`, detail: [`检索 query：「${fs.query}」`, `命中案例：${fs.id}`, `来源服务器：${fs.server}（${fs.region}）`, `所属池：${fs.pool}`, `相似度：${fs.score}（阈值 0.75）`, `命中原因：${fs.why}`, `备选：${fs.candidates.slice(1).map((c) => `${c.id} @ ${c.server} · ${c.score}`).join("；")}`] },
        { id: "model", name: "模型调用", ms: "1.24s", summary: "DeepSeek V3.2 · 3.8K 输入 → 1.1K 输出", detail: ["provider / model：Agent2 API / DeepSeek V3.2", `输入：系统提示 + 模板「${t.name}」+ few-shot ${fs.id} + 当前需求数据`, "输出：阶段工具说明与 A2UI 组件变更建议", "用量：3.8K 输入 / 1.1K 输出 · 估算 ¥0.04", "延迟：1.24s（P95 1.8s）"] },
        { id: "tool", name: "工具调用 · 阶段工具", ms: "246ms", summary: `${tool.name} · 3 个 A2UI 组件更新 / 1 个阶段工具面板`, detail: [`tool：${tool.name}（${tool.type}）`, `更新 surface「pg-${req.id}-overview」：HeroCard / StageTool / 相关卡片`, "全部交互留在需求抽屉内完成，不跳转旧版页面", "输出：可操作的阶段工具与对话轨迹入口"] },
        { id: "result", name: "结果校验与回写", ms: "78ms", summary: "约束校验通过 · 需求上下文与轨迹已更新", detail: ["schema 校验：通过（A2UI 0.9 风格）", "必填验收口径 / 端云分工未缺失", `回写：需求 ${req.id} 的本次运行与 A2UI surface 快照`, `下一步：${req.health === "attention" ? (req.next ? req.next.title : "等待你确认") : req.health === "blocked" ? "等待外部回执" : "等待你推进到下一阶段"}`] },
      ],
    };
  }

  function buildTraceMessages(req) {
    const tr = traceFor(req);
    const fs = tr.fewShot;
    const active = state.traceStep && tr.steps.some((s) => s.id === state.traceStep) ? state.traceStep : "fewshot";
    const step = tr.steps.find((s) => s.id === active);
    const blocks = [
      { type: "heading", eyebrow: "对话轨迹与匹配分析", body: "每一次阶段工具、原型或 SE 测试方案回复都能回到本次运行：读入什么、命中哪个 few-shot、调用什么模型、改写了哪些界面。", badge: { text: tr.status, tone: "ok" } },
      { type: "kpiGrid", items: [
        { label: "运行", value: tr.id, sub: tr.trigger },
        { label: "模型", value: tr.model, sub: tr.tokens },
        { label: "Few-shot 服务器", value: fs.server, sub: `${fs.id} · ${fs.score}`, highlight: true },
        { label: "耗时 / 费用", value: tr.total, sub: `${tr.cost} · ${tr.time}` },
      ] },
      { type: "split", columns: "0.9fr 1.3fr", cols: [
        [ { type: "navList", label: "运行步骤", items: tr.steps.map((s, i) => ({ id: s.id, index: String(i + 1).padStart(2, "0"), label: s.name, sub: s.summary, meta: s.ms, active: s.id === active, action: { name: "trace-step", context: { step: s.id } } })) } ],
        [ { type: "detailPanel", label: step.name, title: step.summary, meta: step.ms, bullets: step.detail },
          ...(active === "fewshot" ? [{ type: "candidateList", title: `当前匹配：${fs.id}`, server: fs.server, body: fs.why, items: fs.candidates }] : []) ],
      ] },
      { type: "note", text: "轨迹来自当前需求与阶段的模拟运行；few-shot 命中的服务器、案例与相似度都在这里可核对。" },
    ];
    return buildBlocksSurface(`pg-${req.id}-trace`, blocks);
  }

  function traceWorkspaceHTML(req) {
    return renderA2UISurface(buildTraceMessages(req));
  }

  /* ---------- native contextual tool views (replace old-page jumps) ---------- */
  const DOC_TITLES = { prd: "PRD 需求", se: "SE 方案", stories: "Story 看板", cases: "测试设计 · 53 列", tracking: "端侧核验", qa: "云龙 APITest" };

  function toolViewMeta(kind, doc) {
    if (kind === "deliverable") return { title: DOC_TITLES[doc] || "交付物" };
    return { title: { tracking: "端侧核验", qa: "云龙 APITest", handoff: "端云实现", assistant: "产品需求助手", release: "交付回看" }[kind] || "需求工具" };
  }

  function tvHead(req, title, desc) {
    return `<div class="tv-head"><div><div class="eyebrow">需求上下文工具 · ${req.id} · ${stageOf(req.stage).label}</div><h2>${title}</h2><p>${desc}</p></div><div class="tv-head-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="open-trace" data-id="${req.id}" data-step="fewshot">${icon("pulse", 14)}对话轨迹</button><button type="button" class="btn btn-ghost btn-sm" data-action="close-tool-view">返回需求</button></div></div>`;
  }

  function toolViewBody(req, kind, doc) {
    const fs = fewShotFor(req);
    if (kind === "tracking") {
      const std = ["曝光", "点击", "领券", "权益发放", "支付成功"];
      const cases = [
        { id: "TC-01", name: "正常序列", tone: "ok", status: "通过", actual: std, note: "5 个事件与预测完全一致" },
        { id: "TC-02", name: "错序", tone: "bad", status: "异常", actual: ["曝光", "点击", "权益发放", "领券", "支付成功"], note: "领券与权益发放顺序互换，定位到第 3–4 步" },
        { id: "TC-03", name: "漏报", tone: "bad", status: "异常", actual: ["曝光", "点击", "权益发放", "支付成功"], note: "缺少事件「领券」，应在第 3 步上报" },
      ];
      const sel = state.toolCase[req.id] || "TC-02";
      const cur = cases.find((c) => c.id === sel) || cases[1];
      const bad = cur.tone === "bad";
      const seq = (arr, actual) => arr.map((x) => {
        const hot = actual && ((cur.id === "TC-02" && (x === "权益发放" || x === "领券")) || (cur.id === "TC-03" && x === "权益发放"));
        return `<span class="seq-step ${hot ? "hot" : ""}">${x}</span>`;
      }).join('<i class="seq-arrow">→</i>');
      return `${tvHead(req, "操作序列比对", "对照冻结的预测序列与实际回执，定位错序 / 漏报。左侧选择用例，右侧看逐事件差异。")}
        <div class="tv-tracking-grid">
          <div class="tv-cases">${cases.map((c) => `<button type="button" class="tv-case ${c.id === cur.id ? "active" : ""}" data-action="tool-case" data-id="${req.id}" data-case="${c.id}">
            <span class="tv-case-id">${c.id}</span><span class="tv-case-main"><b>${c.name}</b><small>${c.note}</small></span><span class="tv-case-tag ${c.tone}">${c.status}</span>
          </button>`).join("")}</div>
          <div class="tv-panel">
            <div class="seq-head"><span>预测序列（已冻结）</span><span class="seq-badge ok">5 个事件</span></div>
            <div class="tool-seq">${seq(std, false)}</div>
            <div class="seq-head" style="margin-top:12px"><span>实际回执 · ${cur.id}</span><span class="seq-badge ${bad ? "warn" : "ok"}">${bad ? "1 处差异" : "0 异常 · 通过"}</span></div>
            <div class="tool-seq ${bad ? "mismatch" : ""}">${seq(cur.actual, true)}</div>
            <div class="tv-diff-note ${bad ? "warn" : "ok"}">${icon(bad ? "alert" : "check", 15)}<div><b>${bad ? "定位：" + cur.note : "通过：序列与预测一致"}</b><p>${bad ? "建议：先暂停该步骤的自动推进，并到测试设计确认对应断言。" : "无需处理，可以继续推进到下一阶段。"}</p></div></div>
            <div class="tv-code-line">预测来源：<b>few-shot ${esc(fs.id)} @ ${esc(fs.server)}</b> · 由需求 ${req.id} 在 ${stageOf(req.stage).label}阶段的运行生成</div>
          </div>
        </div>`;
    }
    if (kind === "qa") {
      const checks = [["目标定义", "3 条断言 · 已冻结", "一致"], ["平台回读", "9 / 9 与目标定义一致", "一致"], ["实跑用例", "12 / 12 通过", req.health === "attention" ? "待确认" : "一致"]];
      const rows = req.acceptance.map((a, i) => {
        const pending = req.health === "attention" && i === req.acceptance.length - 1;
        return `<div class="tv-tr"><span class="tv-td code">AC-0${i + 1}</span><span class="tv-td grow">${esc(a)}</span><span class="tv-td">${esc(req.version)}</span><span class="tv-td">${pending ? "待确认" : "与预期一致"}</span><span class="tv-td"><em class="tv-status ${pending ? "warn" : "ok"}">${pending ? "待确认" : "通过"}</em></span></div>`;
      }).join("");
      return `${tvHead(req, "目标断言、平台回读与实跑结果", "分别核对三份证据，排除「参考用例通过但目标并未生效」的误判。")}
        <div class="tv-qa-cards">${checks.map(([a, b, c]) => `<div class="tv-qa-card"><span>${a}</span><b>${b}</b><em>${c}</em></div>`).join("")}</div>
        <div class="tv-table"><div class="tv-tr tv-th"><span class="tv-td code">用例</span><span class="tv-td grow">断言</span><span class="tv-td">版本</span><span class="tv-td">平台回读</span><span class="tv-td">结论</span></div>${rows}</div>
        <div class="tv-code-line">回读来源：<b>few-shot ${esc(fs.id)} @ ${esc(fs.server)}</b> · 只读，不改变目标定义与版本。</div>`;
    }
    if (kind === "handoff") {
      const ev = Object.fromEntries(req.evidence.map((e) => [e.name, e.done]));
      const sides = [
        { role: "端侧", owner: "李沐", color: OWNERS["李沐"].color, initial: "李", state: ev["端侧提交"] ? "提交已就绪" : "开发中", pct: ev["端侧提交"] ? 100 : 42, items: ["分支 feat/pg-" + req.id.replace("PG-", "") + "-arkts", "端侧自测 12 / 12", "控件快照已归档"] },
        { role: "云侧", owner: "顾川", color: OWNERS["顾川"].color, initial: "顾", state: ev["云侧回执"] ? "回执已就绪" : "开发中 / 等待回执", pct: ev["云侧回执"] ? 100 : 36, items: ["分支 feat/pg-" + req.id.replace("PG-", "") + "-java", "流水线 #4821", ev["云侧回执"] ? "幂等回执已归档" : "回执待返回"] },
      ];
      return `${tvHead(req, "端云实现进度", "端侧与云侧并行推进，任何一侧的外部依赖都会在这里显示。")}
        <div class="tv-handoff-grid">${sides.map((s) => `<div class="tv-role-panel"><div class="tv-role-head"><span class="av av-sm" style="background:${s.color}">${s.initial}</span><div><b>${s.role} · ${s.owner}</b><small>${s.state}</small></div><span class="tv-pct">${s.pct}%</span></div><div class="tool-progress"><i style="width:${s.pct}%"></i></div><ul class="tv-role-list">${s.items.map((x) => `<li>${icon("check", 13)}${x}</li>`).join("")}</ul></div>`).join("")}</div>
        <div class="tv-diff-note ${req.health === "blocked" ? "warn" : "ok"}">${icon(req.health === "blocked" ? "alert" : "check", 15)}<div><b>${esc(req.signal)}</b><p>${req.health === "blocked" ? "外部依赖未返回，先提醒责任人或等回执；不要提前推进到验证。" : "两端都已就绪，可以进入验证并用证据收口。"}</p></div></div>
        <div class="tv-code-line">当前 few-shot：<b>${esc(fs.id)} @ ${esc(fs.server)}</b> · 模板「${esc(templateOf(req).name)}」</div>`;
    }
    if (kind === "assistant") {
      return `${tvHead(req, "产品需求助手 · 需求澄清稿", "从现有上下文整理的 PRD 草稿：先看目标、验收口径和还缺什么。")}
        <div class="tv-doc-grid">
          <section class="tv-doc-card wide"><span class="section-label">目标</span><p>${esc(req.summary)}</p></section>
          <section class="tv-doc-card"><span class="section-label">验收口径</span><ul class="acc-list">${req.acceptance.map((a) => `<li>${icon("check", 14)}<span>${esc(a)}</span></li>`).join("")}</ul></section>
          <section class="tv-doc-card"><span class="section-label">边界与非目标</span><p>本次只处理「${esc(req.title)}」相关流程；不改动权限、计费与既有入口。</p><span class="section-label" style="margin-top:12px">待补信息</span><div class="tv-miss-list"><span>用户原话</span><span>业务基线</span><span>是否影响其他 BU</span></div></section>
        </div>
        <div class="tv-actions"><button type="button" class="btn btn-primary btn-sm" data-action="start-proto" data-id="${req.id}">${icon("spark", 14)}让原型助手先起一版</button><button type="button" class="btn btn-ghost btn-sm" data-action="open-trace" data-id="${req.id}" data-step="fewshot">${icon("pulse", 14)}查看它用了哪些 few-shot</button></div>`;
    }
    if (kind === "release") {
      const done = req.evidence.filter((e) => e.done).length;
      const steps = ["需求冻结", "方案确认", "端云实现", "验证通过", "交付 / 灰度"];
      const current = stageIndex(req.stage);
      return `${tvHead(req, "交付与回看", "看这个版本交付了什么、最后停在哪一步、下一次回看要注意什么。")}
        <div class="tv-release-grid">
          <div class="tv-release-main"><span class="tv-release-ver">${esc(req.version)}</span><h3>${esc(req.signal)}</h3><p>${esc(req.title)}</p><div class="tv-release-meta"><span>负责人 ${esc(req.owner)}</span><span>更新于 ${esc(req.updated)}</span><span>证据 ${done} / ${req.total}</span></div></div>
          <div class="tv-qa-card"><span>验收口径</span><b>${req.acceptance.length} 条已确认</b><em>${req.health === "ok" ? "可以交付" : "待处理"}</em></div>
        </div>
        <div class="tv-timeline">${steps.map((s, i) => `<div class="tv-tl-step ${i <= current ? "done" : ""} ${i === current ? "current" : ""}"><span class="tv-tl-dot"></span><b>${s}</b><small>${i < current ? "已完成" : i === current ? "当前" : "待推进"}</small></div>`).join("")}</div>
        <div class="tv-doc-grid"><section class="tv-doc-card wide"><span class="section-label">回看要点</span><p>版本记录 ${req.versions.length} 条、验收口径 ${req.acceptance.length} 条、证据 ${done}/${req.total}。后续异常会回到需求抽屉和运行中心，不需要回到旧版页面。</p></section></div>
        <div class="tv-code-line">回看来源：需求 ${req.id} 的当前版本与 few-shot <b>${esc(fs.id)} @ ${esc(fs.server)}</b>。</div>`;
    }
    // deliverable documents (all native, no old pages)
    if (doc === "prd") {
      return `${tvHead(req, "PRD 需求", "从需求上下文生成的产品需求文档。")}
        <div class="tv-doc-grid">
          <section class="tv-doc-card wide"><span class="section-label">背景</span><p>${esc(req.summary)}</p></section>
          <section class="tv-doc-card"><span class="section-label">验收口径</span><ul class="acc-list">${req.acceptance.map((a) => `<li>${icon("check", 14)}<span>${esc(a)}</span></li>`).join("")}</ul></section>
          <section class="tv-doc-card"><span class="section-label">范围</span><p>只覆盖「${esc(req.title)}」；复用现有入口权限与计费规则，不改变公共组件契约。</p><span class="section-label" style="margin-top:12px">来源</span><p>${esc(req.source)} · ${esc(req.version)} · ${esc(req.owner)}</p></section>
        </div>`;
    }
    if (doc === "se") {
      return `${tvHead(req, "SE 方案", "系统方案与端云边界：改动、分工与回滚。")}
        <div class="tv-doc-grid">
          <section class="tv-doc-card wide"><span class="section-label">方案摘要</span><p>针对「${esc(req.title)}」，端侧负责展示与交互，云侧负责数据口径与幂等回执。两端以同一份验收口径对齐。</p></section>
          <section class="tv-doc-card"><span class="section-label">端侧</span><p>李沐 · ArkTS 页面与状态管理；校验缓存/弱网/空态，并产出截图与打点。</p></section>
          <section class="tv-doc-card"><span class="section-label">云侧</span><p>顾川 · Java 接口与幂等回执；返回可核对的结果与版本号。</p></section>
          <section class="tv-doc-card"><span class="section-label">回滚与风险</span><p>保留上一版本行为；当回执超时或版本不一致时回到当前阶段，不自动放行。</p></section>
        </div>`;
    }
    if (doc === "stories") {
      const stories = [
        { id: "SR-" + req.id.replace("PG-", ""), title: `作为用户，我能在「${req.title}」中看到清晰的当前状态与下一步。`, role: "端侧", state: "已拆出" },
        { id: "AR-" + req.id.replace("PG-", "") + "a", title: "端侧按模板渲染主流程与异常态，保持与验收口径一致。", role: "ArkTS", state: "进行中" },
        { id: "AR-" + req.id.replace("PG-", "") + "b", title: "云侧提供可核对的数据与幂等回执，支撑端侧状态收敛。", role: "Java", state: "进行中" },
      ];
      return `${tvHead(req, "Story 看板", "按需求拆出的 SR / AR，状态跟随阶段推进。")}
        <div class="tv-story-list">${stories.map((s) => `<div class="tv-story"><span class="tv-story-id">${s.id}</span><div class="tv-story-main"><b>${esc(s.title)}</b><small>${s.role}</small></div><em class="tv-status ${s.state === "已拆出" ? "ok" : "warn"}">${s.state}</em></div>`).join("")}</div>`;
    }
    if (doc === "cases") {
      const casesList = req.acceptance.map((a, i) => `<div class="tv-tr"><span class="tv-td code">TG-0${i + 1}</span><span class="tv-td grow">${esc(a)}</span><span class="tv-td">${esc(req.owner)}</span><span class="tv-td"><em class="tv-status ok">已设计</em></span></div>`).join("");
      return `${tvHead(req, "测试设计 · 53 列", "测试方案、用例表、评审脑图共用同一组用例编号。")}
        <div class="tv-qa-cards">
          <div class="tv-qa-card"><span>测试方案</span><b>范围 / 风险 / 检查点</b><em>已生成</em></div>
          <div class="tv-qa-card"><span>测试用例</span><b>53 列双语表头</b><em>${req.acceptance.length} 条</em></div>
          <div class="tv-qa-card"><span>评审脑图</span><b>检查点展开</b><em>已生成</em></div>
        </div>
        <div class="tv-table"><div class="tv-tr tv-th"><span class="tv-td code">编号</span><span class="tv-td grow">检查点 / 断言</span><span class="tv-td">负责人</span><span class="tv-td">状态</span></div>${casesList}</div>
        <div class="tv-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="open-tool" data-id="${req.id}" data-kind="tracking">${icon("pulse", 14)}打开端侧核验</button><button type="button" class="btn btn-ghost btn-sm" data-action="open-tool" data-id="${req.id}" data-kind="qa">${icon("check", 14)}打开云龙 APITest</button></div>`;
    }
    return `${tvHead(req, "交付物", "需求相关交付物。")}<p class="summary">${esc(req.summary)}</p>`;
  }

  function renderToolView() {
    if (!state.toolView || !getReq(state.toolView.reqId)) {
      toolViewEl.hidden = true;
      toolViewEl.innerHTML = "";
      syncBodyLock();
      return;
    }
    const { reqId, kind, doc } = state.toolView;
    const req = getReq(reqId);
    const meta = toolViewMeta(kind, doc);
    toolViewEl.innerHTML = `<div class="tool-view-bar">
      <div class="tool-view-bar-title"><span class="tool-view-kicker">需求工具 · ${esc(req.id)}</span><strong id="tool-view-title">${esc(meta.title)}</strong><span>上下文跟随需求 ${esc(req.id)} · 原生界面，不再跳转旧版页面</span></div>
      <div class="tool-view-bar-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-trace" data-id="${req.id}" data-step="fewshot">${icon("pulse", 14)}对话轨迹</button>
        <button type="button" class="btn btn-primary btn-sm" data-action="close-tool-view">关闭，回到需求</button>
      </div>
    </div>
    <div class="tool-view-scroll"><div class="tool-view-inner">${toolViewBody(req, kind, doc)}</div></div>`;
    toolViewEl.hidden = false;
    toolViewEl.scrollTop = 0;
    syncBodyLock();
  }

  function openToolView(reqId, kind, doc) {
    if (!getReq(reqId) || !kind) return;
    state.toolView = { reqId, kind, doc: doc || "" };
    renderToolView();
  }

  function closeToolView() {
    state.toolView = null;
    renderToolView();
  }

  function overviewModel(req) {
    const doneCount = req.evidence.filter((e) => e.done).length;
    const ev = Object.fromEntries(req.evidence.map((e) => [e.name, e.done]));
    const acceptedCount = req.stage === "discover" ? 0 : req.stage === "design" ? 1 : req.stage === "build" ? 2 : req.acceptance.length;
    return {
      summary: req.summary,
      acceptanceTitle: `验收口径 · ${req.acceptance.length} 条`,
      acceptance: req.acceptance.map((text, i) => ({ text, done: i < acceptedCount })),
      versions: req.versions.map((v) => ({ v: v.v, note: v.note || "", time: v.time || "", current: !!v.current })),
      roles: [
        { role: "端侧", owner: "李沐", initial: "李", color: OWNERS["李沐"].color, note: ev["端侧提交"] ? "提交已就绪" : "待排期" },
        { role: "云侧", owner: "顾川", initial: "顾", color: OWNERS["顾川"].color, note: ev["云侧回执"] ? "回执已就绪" : "待排期 / 等待回执" },
      ],
      evidenceCount: doneCount,
      evidenceTotal: req.total,
      evidenceCaption: req.health === "attention" ? "有 1 项等待你确认" : req.health === "blocked" ? "有 1 项在等外部回执" : "证据已齐备，可以推进",
    };
  }

  function buildOverviewMessages(req) {
    const sid = `pg-${req.id}-overview`;
    const components = [];
    const add = (c) => components.push(c);

    add({ id: "hero", component: "HeroCard", reqId: req.id });
    add({ id: "stageTool", component: "StageTool", reqId: req.id });

    add({ id: "summaryCard", component: "Card", child: "summaryCol" });
    add({ id: "summaryCol", component: "Column", children: ["summaryLabel", "summaryText"] });
    add({ id: "summaryLabel", component: "Text", text: "需求摘要", usageHint: "label" });
    add({ id: "summaryText", component: "Text", text: { path: "/summary" }, usageHint: "body" });

    add({ id: "acceptanceCard", component: "Card", child: "accCol" });
    add({ id: "accCol", component: "Column", children: ["accLabel", "accList"] });
    add({ id: "accLabel", component: "Text", text: { path: "/acceptanceTitle" }, usageHint: "label" });
    add({ id: "accList", component: "List", children: { componentId: "accItem", path: "/acceptance" } });
    add({ id: "accItem", component: "AcceptanceItem", text: { path: "/text" }, done: { path: "/done" } });

    add({ id: "versionCard", component: "Card", child: "verCol" });
    add({ id: "verCol", component: "Column", children: ["verLabel", "verList"] });
    add({ id: "verLabel", component: "Text", text: "版本记录", usageHint: "label" });
    add({ id: "verList", component: "List", children: { componentId: "verItem", path: "/versions" } });
    add({ id: "verItem", component: "VersionItem", v: { path: "/v" }, note: { path: "/note" }, time: { path: "/time" }, current: { path: "/current" } });

    add({ id: "rolesCard", component: "Card", child: "rolesCol" });
    add({ id: "rolesCol", component: "Column", children: ["rolesLabel", "rolesList"] });
    add({ id: "rolesLabel", component: "Text", text: "端云分工", usageHint: "label" });
    add({ id: "rolesList", component: "List", children: { componentId: "roleItem", path: "/roles" } });
    add({ id: "roleItem", component: "RoleItem", role: { path: "/role" }, owner: { path: "/owner" }, initial: { path: "/initial" }, color: { path: "/color" }, note: { path: "/note" } });

    add({ id: "evidenceCard", component: "EvidenceSummary", done: { path: "/evidenceCount" }, total: { path: "/evidenceTotal" }, caption: { path: "/evidenceCaption" } });

    // Stage-specific layout: the same requirement reflows its cards as it advances.
    const layouts = {
      discover: [["summaryCard", "acceptanceCard"], ["versionCard", "rolesCard"], "evidenceCard"],
      design: [["acceptanceCard", "rolesCard"], ["summaryCard", "versionCard"], "evidenceCard"],
      build: [["rolesCard", "versionCard"], ["summaryCard", "acceptanceCard"], "evidenceCard"],
      verify: [["evidenceCard", "acceptanceCard"], ["versionCard", "rolesCard"], ["summaryCard"]],
      release: [["summaryCard", "versionCard"], ["acceptanceCard", "rolesCard"], "evidenceCard"],
    };
    const rootChildren = ["hero", "stageTool"];
    (layouts[req.stage] || layouts.discover).forEach((entry, i) => {
      if (Array.isArray(entry)) {
        const id = `row${i}`;
        add({ id, component: "Row", children: entry });
        rootChildren.push(id);
      } else rootChildren.push(entry);
    });

    const canAdvance = req.health === "ok" && req.stage !== "release";
    add({ id: "actionsCol", component: "Column", children: ["actionsRow"] });
    add({ id: "actionsRow", component: "Row", children: ["btnProto", "btnEvidence", "btnDsl", ...(canAdvance ? ["btnAdvance"] : [])] });
    add({ id: "btnProto", component: "Button", child: "btnProtoText", action: { name: "drawer-tab", context: { tab: "proto" } } });
    add({ id: "btnProtoText", component: "Text", text: "原型对话" });
    add({ id: "btnEvidence", component: "Button", child: "btnEvidenceText", action: { name: "drawer-tab", context: { tab: "evidence" } } });
    add({ id: "btnEvidenceText", component: "Text", text: "查看证据" });
    add({ id: "btnDsl", component: "Button", child: "btnDslText", action: { name: "drawer-tab", context: { tab: "dsl" } } });
    add({ id: "btnDslText", component: "Text", text: "A2UI DSL" });
    if (canAdvance) {
      add({ id: "btnAdvance", component: "Button", child: "btnAdvanceText", primary: true, action: { name: "advance-stage", context: { id: req.id } } });
      add({ id: "btnAdvanceText", component: "Text", text: "推进到下一阶段 →" });
    }
    add({ id: "quickActions", component: "Card", child: "actionsCol" });
    add({ id: "deliverables", component: "DeliverableLinks", reqId: req.id });
    rootChildren.push("quickActions", "deliverables");

    add({ id: "root", component: "Column", children: rootChildren });
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: overviewModel(req) } },
      { updateComponents: { surfaceId: sid, components } },
    ];
  }

  function buildEvidenceMessages(req) {
    const sid = `pg-${req.id}-evidence`;
    const done = req.evidence.filter((e) => e.done).length;
    const hint = req.health === "attention" ? "有 1 项待你确认。" : req.health === "blocked" ? "有一项在等外部回执。" : "所有证据都已齐备。";
    const components = [
      { id: "root", component: "Column", children: ["evHead", "evHint", "evList"] },
      { id: "evHead", component: "Row", distribution: "spaceBetween", children: ["evTitle", "evCount"] },
      { id: "evTitle", component: "Text", text: "证据清单", usageHint: "h3" },
      { id: "evCount", component: "Text", text: { path: "/totalText" }, usageHint: "h2" },
      { id: "evHint", component: "Text", text: { path: "/hint" }, usageHint: "caption" },
      { id: "evList", component: "List", children: { componentId: "evItem", path: "/evidence" } },
      { id: "evItem", component: "EvidenceItem", name: { path: "/name" }, owner: { path: "/owner" }, done: { path: "/done" }, note: { path: "/note" } },
    ];
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: { totalText: `${done} / ${req.total}`, hint, evidence: req.evidence } } },
      { updateComponents: { surfaceId: sid, components } },
    ];
  }

  function buildProtoMessages(req) {
    const sid = `pg-${req.id}-proto`;
    const st = stageOf(req.stage);
    const t = templateOf(req);
    const isSe = req.stage === "design";
    const components = [
      { id: "root", component: "Column", children: ["protoHint", "protoWorkspace"] },
      { id: "protoHint", component: "Text", text: { path: "/hint" }, usageHint: "caption" },
      { id: "protoWorkspace", component: "ProtoWorkspace", reqId: { path: "/reqId" } },
    ];
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: { reqId: req.id, templateLabel: `${t.name} · ${st.label}`, hint: isSe ? "SE 测试方案对话：把验收口径拆成检查点，并和端侧 / 云侧 / 测试对齐职责。" : "同一需求的原型对话；右侧预览可切换方案与状态。" } } },
      { updateComponents: { surfaceId: sid, components } },
    ];
  }

  /* ---------- A2UI workbenches: direct manipulation instead of chat-first ---------- */
  const PLAN_SCOPES = [
    { key: "main", label: "主流程", desc: "正常路径与关键页面状态" },
    { key: "edge", label: "边界条件", desc: "弱网 / 超时 / 重复回执" },
    { key: "rollback", label: "回滚与异常", desc: "口径不一致时保持当前阶段" },
  ];

  function planChecksFor(req) {
    const over = state.planChecks[req.id] || {};
    return req.acceptance.map((text, i) => ({
      id: `TC-0${i + 1}`, idx: i, text, checked: over[i] !== undefined ? !!over[i] : true,
    }));
  }

  function planScopesFor(req) {
    const over = state.planScopes[req.id] || {};
    return PLAN_SCOPES.map((s, i) => ({ ...s, idx: i, selected: over[s.key] !== undefined ? !!over[s.key] : true }));
  }

  function buildSePlanWorkMessages(req) {
    const sid = `pg-${req.id}-work-se`;
    const checks = planChecksFor(req);
    const scopes = planScopesFor(req);
    const covered = checks.filter((c) => c.checked).length;
    const data = {
      covered, total: checks.length,
      coverageLabel: `${covered} / ${checks.length} 项已覆盖`,
      coverageHint: covered === checks.length ? "全部验收口径已覆盖 · 可以直接进入实现" : "还有检查点未覆盖 · 点击下方检查点切换",
      checksTitle: `检查点清单 · ${covered} / ${checks.length} 已覆盖`,
      checks, scopes,
      roles: [
        { role: "端侧", owner: "李沐", initial: "李", color: OWNERS["李沐"].color, note: "页面状态 / 弱网与空态 / 打点上报" },
        { role: "云侧", owner: "顾川", initial: "顾", color: OWNERS["顾川"].color, note: "接口口径 / 幂等回执 / 版本核对" },
        { role: "测试", owner: "沈越", initial: "沈", color: OWNERS["沈越"].color, note: "逐条断言 / 真机回归 / 证据归档" },
      ],
    };
    const add = [];
    add.push(
      { id: "root", component: "Column", children: ["planTitle", "planSub", "planProgress", "planChecksCard", "planScopesCard", "planRolesCard", "planActions"] },
      { id: "planTitle", component: "Text", text: "SE 测试方案", usageHint: "h2" },
      { id: "planSub", component: "Text", text: "直接调整：切换检查点覆盖与测试范围，覆盖率实时更新；需要更细的改写时再点击「和 SE 助手对话」。", usageHint: "caption" },
      { id: "planProgress", component: "PlanProgress", done: { path: "/covered" }, total: { path: "/total" }, label: { path: "/coverageLabel" }, hint: { path: "/coverageHint" } },
      { id: "planChecksCard", component: "Card", child: "planChecksCol" },
      { id: "planChecksCol", component: "Column", children: ["planChecksLabel", "planChecksList"] },
      { id: "planChecksLabel", component: "Text", text: { path: "/checksTitle" }, usageHint: "label" },
      { id: "planChecksList", component: "List", children: { componentId: "planCheckItem", path: "/checks" } },
      { id: "planCheckItem", component: "PlanCheck", reqId: req.id, idx: { path: "/idx" }, idText: { path: "/id" }, text: { path: "/text" }, checked: { path: "/checked" } },
      { id: "planScopesCard", component: "Card", child: "planScopesCol" },
      { id: "planScopesCol", component: "Column", children: ["planScopesLabel", "planScopesRow"] },
      { id: "planScopesLabel", component: "Text", text: "测试范围 · 点击切换", usageHint: "label" },
      { id: "planScopesRow", component: "Row", children: { componentId: "planScopeItem", path: "/scopes" } },
      { id: "planScopeItem", component: "PlanScope", reqId: req.id, idx: { path: "/idx" }, key: { path: "/key" }, label: { path: "/label" }, desc: { path: "/desc" }, selected: { path: "/selected" } },
      { id: "planRolesCard", component: "Card", child: "planRolesCol" },
      { id: "planRolesCol", component: "Column", children: ["planRolesLabel", "planRolesList"] },
      { id: "planRolesLabel", component: "Text", text: "端云分工", usageHint: "label" },
      { id: "planRolesList", component: "List", children: { componentId: "roleItem", path: "/roles" } },
      { id: "roleItem", component: "RoleItem", role: { path: "/role" }, owner: { path: "/owner" }, initial: { path: "/initial" }, color: { path: "/color" }, note: { path: "/note" } },
      { id: "planActions", component: "Card", child: "planActionsCol" },
      { id: "planActionsCol", component: "Column", children: ["planActionsRow"] },
      { id: "planActionsRow", component: "Row", children: ["btnCases", "btnChat", "btnTrace"] },
      { id: "btnCases", component: "Button", child: "btnCasesText", action: { name: "open-tool", context: { id: req.id, kind: "deliverable", doc: "cases" } } },
      { id: "btnCasesText", component: "Text", text: "打开测试设计" },
      { id: "btnChat", component: "Button", child: "btnChatText", style: "quiet", action: { name: "open-chat", context: { id: req.id } } },
      { id: "btnChatText", component: "Text", text: "和 SE 助手对话" },
      { id: "btnTrace", component: "Button", child: "btnTraceText", style: "quiet", action: { name: "open-trace", context: { id: req.id, step: "fewshot" } } },
      { id: "btnTraceText", component: "Text", text: "查看对话轨迹" }
    );
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: data } },
      { updateComponents: { surfaceId: sid, components: add } },
    ];
  }

  const PROTO_KNOB_DEFS = {
    commute: [["显示缓存时间与状态", true], ["到期后隐藏预计时长", true], ["弱网时静默降级", false]],
    payment: [["显示券后价明细", true], ["多券默认折叠", true], ["失败时给重试入口", true]],
    risk: [["标注风险等级", true], ["中低风险轻提示", true], ["高风险保持强确认", true]],
    wallet: [["离线补登队列提示", true], ["弱网自动重试", true], ["回执去重校验", true]],
    service: [["卡片直达首屏", true], ["曝光去重", true], ["保留返回路径", true]],
    public: [["多端主题跟随", true], ["可访问性标签", true], ["组件复用检查", true]],
    ops: [["显示预期序列", true], ["定位异常步骤", true], ["关联证据回执", true]],
    generic: [["显示辅助说明", true], ["保留取消入口", true], ["展示进度状态", true]],
  };

  function protoKnobsFor(req) {
    const defs = PROTO_KNOB_DEFS[req.templateId] || PROTO_KNOB_DEFS.generic;
    const over = state.protoKnobs[req.id] || {};
    return defs.map(([label, on], i) => ({ idx: i, label, on: over[i] !== undefined ? !!over[i] : on }));
  }

  function buildProtoWorkMessages(req) {
    const sid = `pg-${req.id}-work-proto`;
    const variantsArr = req.proto.variants || ["初版"];
    const vi = (state.variant[req.id] || 0) % variantsArr.length;
    const variants = variantsArr.map((label, i) => ({ index: i, label, active: i === vi }));
    const knobs = protoKnobsFor(req);
    const data = { previewLabel: `实时预览 · ${req.version}`, variantIndex: vi, variants, knobs };
    const components = [
      { id: "root", component: "Column", children: ["protoTitle", "protoSub", "protoRow", "protoActionsRow"] },
      { id: "protoTitle", component: "Text", text: "原型工作台", usageHint: "h2" },
      { id: "protoSub", component: "Text", text: "直接选择方案、切换调整项，预览即时更新；需要更细的改写时再点击「和原型助手对话」。", usageHint: "caption" },
      { id: "protoRow", component: "Row", children: ["protoControlsCard", "protoPreviewCard"] },
      { id: "protoControlsCard", component: "Card", child: "protoControlsCol" },
      { id: "protoControlsCol", component: "Column", children: ["variantLabel", "variantList", "knobLabel", "knobList"] },
      { id: "variantLabel", component: "Text", text: "方案", usageHint: "label" },
      { id: "variantList", component: "List", children: { componentId: "protoVariant", path: "/variants" } },
      { id: "protoVariant", component: "ProtoVariant", reqId: req.id, index: { path: "/index" }, label: { path: "/label" }, active: { path: "/active" } },
      { id: "knobLabel", component: "Text", text: "当前方案调整", usageHint: "label" },
      { id: "knobList", component: "List", children: { componentId: "protoKnob", path: "/knobs" } },
      { id: "protoKnob", component: "ProtoKnob", reqId: req.id, index: { path: "/idx" }, label: { path: "/label" }, on: { path: "/on" } },
      { id: "protoPreviewCard", component: "Card", child: "protoPreviewCol" },
      { id: "protoPreviewCol", component: "Column", children: ["previewLabelText", "protoPhone"] },
      { id: "previewLabelText", component: "Text", text: { path: "/previewLabel" }, usageHint: "label" },
      { id: "protoPhone", component: "ProtoPhone", reqId: req.id, index: { path: "/variantIndex" } },
      { id: "protoActionsRow", component: "Row", children: ["btnChat", "btnTrace"] },
      { id: "btnChat", component: "Button", child: "btnChatText", style: "quiet", action: { name: "open-chat", context: { id: req.id } } },
      { id: "btnChatText", component: "Text", text: "和原型助手对话" },
      { id: "btnTrace", component: "Button", child: "btnTraceText", style: "quiet", action: { name: "open-trace", context: { id: req.id, step: "model" } } },
      { id: "btnTraceText", component: "Text", text: "查看对话轨迹" },
    ];
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: data } },
      { updateComponents: { surfaceId: sid, components } },
    ];
  }

  function buildBriefWorkMessages(req) {
    const sid = `pg-${req.id}-work-brief`;
    const data = {
      summary: req.summary, acceptanceTitle: `验收口径 · ${req.acceptance.length} 条`,
      acceptance: req.acceptance.map((text) => ({ text, done: false })),
      gaps: ["目标与范围待补", "边界与非目标待补", "用户原话待补"],
    };
    const components = [
      { id: "root", component: "Column", children: ["briefTitle", "briefSub", "briefSummaryCard", "briefAccCard", "briefGapCard", "briefActionsRow"] },
      { id: "briefTitle", component: "Text", text: "需求澄清稿", usageHint: "h2" },
      { id: "briefSub", component: "Text", text: "先把问题和验收口径写清，再让原型助手生成首版原型；不需要先开一段对话。", usageHint: "caption" },
      { id: "briefSummaryCard", component: "Card", child: "briefSummaryCol" },
      { id: "briefSummaryCol", component: "Column", children: ["briefSummaryLabel", "briefSummaryText"] },
      { id: "briefSummaryLabel", component: "Text", text: "目标", usageHint: "label" },
      { id: "briefSummaryText", component: "Text", text: { path: "/summary" }, usageHint: "body" },
      { id: "briefAccCard", component: "Card", child: "briefAccCol" },
      { id: "briefAccCol", component: "Column", children: ["briefAccLabel", "briefAccList"] },
      { id: "briefAccLabel", component: "Text", text: { path: "/acceptanceTitle" }, usageHint: "label" },
      { id: "briefAccList", component: "List", children: { componentId: "briefAccItem", path: "/acceptance" } },
      { id: "briefAccItem", component: "AcceptanceItem", text: { path: "/text" }, done: { path: "/done" } },
      { id: "briefGapCard", component: "Card", child: "briefGapCol" },
      { id: "briefGapCol", component: "Column", children: ["briefGapLabel", "briefGapText"] },
      { id: "briefGapLabel", component: "Text", text: "待补信息", usageHint: "label" },
      { id: "briefGapText", component: "Text", text: { path: "/gaps" }, usageHint: "caption" },
      { id: "briefActionsRow", component: "Row", children: ["btnBriefStart", "btnBriefTrace"] },
      { id: "btnBriefStart", component: "Button", child: "btnBriefStartText", action: { name: "start-proto", context: { id: req.id } } },
      { id: "btnBriefStartText", component: "Text", text: "让原型助手生成首版" },
      { id: "btnBriefTrace", component: "Button", child: "btnBriefTraceText", style: "quiet", action: { name: "open-trace", context: { id: req.id, step: "fewshot" } } },
      { id: "btnBriefTraceText", component: "Text", text: "查看对话轨迹" },
    ];
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: data } },
      { updateComponents: { surfaceId: sid, components } },
    ];
  }

  function buildWorkMessages(req) {
    if (req.stage === "design") return buildSePlanWorkMessages(req);
    if (req.proto) return buildProtoWorkMessages(req);
    return buildBriefWorkMessages(req);
  }

  /* ---------- A2UI 封装模板：ConversationProgress（每个对话一张进度看板） ---------- */
  function conversationProgressData(req) {
    const idx = stageIndex(req.stage);
    const st = stageOf(req.stage);
    const t = templateOf(req);
    const tool = stageToolFor(req);
    const done = req.evidence.filter((e) => e.done);
    const pending = req.evidence.filter((e) => !e.done);
    const attention = req.health === "attention";
    const blocked = req.health === "blocked";
    const healthLabel = attention ? (req.next ? req.next.label : "待你确认") : blocked ? "外部等待" : "推进中";
    const currentWork = attention && req.next ? req.next.desc : blocked && pending.length ? `卡在「${pending[0].name}」` : req.signal;
    const nextText = attention && req.next ? req.next.title : blocked ? (pending[0] ? `等 ${pending[0].name}` : "等待外部回执") : (req.next && req.next.title ? req.next.title : pending[0] ? `补 ${pending[0].name}` : "等待收口");
    return {
      id: req.id, title: req.title, templateShort: t.short, templateColor: t.accent, version: req.version, owner: req.owner,
      stageShort: st.short, stageColor: st.color, health: req.health, healthLabel,
      stageIndex: idx + 1, stageTotal: STAGES.length, progressLabel: `阶段 ${idx + 1} / ${STAGES.length}`,
      evidenceLabel: `证据 ${done.length}/${req.total}`, currentWork, nextText,
      doneText: done.length ? done.slice(-2).map((e) => e.name).join(" · ") : "调研进行中",
      pendingText: pending.length ? pending.slice(0, 2).map((e) => e.name).join(" · ") : "无待补证据",
      toolName: tool ? tool.name : "",
      steps: STAGES.map((s, i) => ({ label: s.short, state: i < idx ? "done" : i === idx ? "current" : "pending" })),
    };
  }

  function conversationProgressHTML(p) {
    return `<button type="button" class="conv-progress h-${esc(p.health)}" data-action="open-chat" data-id="${esc(p.id)}" style="--cp-accent:${esc(p.templateColor)}" aria-label="打开 ${esc(p.id)} 的详细对话">
      <span class="cp-head">
        <span class="cp-id">${esc(p.id)}</span>
        <span class="cp-tpl">${esc(p.templateShort)}</span>
        <span class="cp-stage"><i style="background:${esc(p.stageColor)}"></i>${esc(p.stageShort)}</span>
        <span class="cp-health ${esc(p.health)}">${esc(p.healthLabel)}</span>
      </span>
      <span class="cp-title">${esc(p.title)}</span>
      <span class="cp-steps">${p.steps.map((s) => `<span class="cp-step ${esc(s.state)}"><i>${s.state === "done" ? icon("check", 10) : ""}</i><b>${esc(s.label)}</b></span>`).join("")}</span>
      <span class="cp-progress"><span class="cp-bar"><i style="width:${Math.round((p.stageIndex / p.stageTotal) * 100)}%"></i></span><em>${esc(p.progressLabel)} · ${esc(p.evidenceLabel)}</em></span>
      <span class="cp-io">
        <span><b>当前</b>${esc(p.currentWork)}</span>
        <span><b>下一步</b>${esc(p.nextText)}</span>
      </span>
      <span class="cp-evidence">
        <span><b>已完成</b>${esc(p.doneText)}</span>
        <span><b>待补</b>${esc(p.pendingText)}</span>
      </span>
      <span class="cp-foot"><span class="cp-tool">${esc(p.toolName)}</span><span class="cp-cta">${icon("chat", 13)}查看详细对话${icon("arrow", 13)}</span></span>
    </button>`;
  }

  // 数据只走 updateDataModel；组件树固定为 1 个根组件，避免每次从 0 生成整棵 DSL。
  function buildConversationProgressMessages(req) {
    const sid = `pg-${req.id}-conv-progress`;
    return [
      { createSurface: { surfaceId: sid, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId: sid, path: "/", value: conversationProgressData(req) } },
      { updateComponents: { surfaceId: sid, components: [{ id: "root", component: "ConversationProgress", progress: { path: "/" } }] } },
    ];
  }

  /* ---------- 生成式 A2UI：Blocks 块渲染器（应对形状不确定的 agent 产物） ---------- */
  function renderBlock(b) {
    if (!b || typeof b !== "object") return "";
    switch (b.type) {
      case "heading":
        return `<div class="gen-heading"><div><div class="section-label">${esc(b.eyebrow || "")}</div>${b.title ? `<h3>${esc(b.title)}</h3>` : ""}${b.body ? `<p class="gen-heading-body">${esc(b.body)}</p>` : ""}</div>${b.badge ? `<span class="gen-badge ${esc(b.badge.tone || "ok")}">${icon(b.badge.tone === "warn" || b.badge.tone === "bad" ? "alert" : "check", 13)}${esc(b.badge.text || "")}</span>` : ""}</div>`;
      case "kpiGrid":
        return `<div class="gen-kpi-grid">${(b.items || []).map((it) => `<div class="gen-kpi ${it.highlight ? "highlight" : ""}"><span>${esc(it.label || "")}</span><b>${esc(it.value || "")}</b><small>${esc(it.sub || "")}</small></div>`).join("")}</div>`;
      case "chips":
        return `<div class="gen-chips ${b.tone ? `gen-chips-${esc(b.tone)}` : ""}">${b.title ? `<b>${esc(b.title)}</b>` : ""}${(b.items || []).map((it) => `<span>${esc(String(it))}</span>`).join("")}</div>`;
      case "split":
        return `<div class="gen-split" style="grid-template-columns:${esc(b.columns || "1fr 1.3fr")}">${(b.cols || []).map((col) => `<div class="gen-col">${(col || []).map(renderBlock).join("")}</div>`).join("")}</div>`;
      case "navList":
        return `<div class="gen-nav-list" role="tablist" aria-label="${esc(b.label || "步骤")}">${(b.items || []).map((it) => `<button type="button" role="tab" aria-selected="${it.active ? "true" : "false"}" class="gen-nav-item ${it.active ? "active" : ""}" data-a2ui-action="${esc(JSON.stringify(it.action || {}))}"${it.id ? ` data-step="${esc(it.id)}"` : ""}><span class="gn-num">${esc(it.index || "")}</span><span class="gn-main"><b>${esc(it.label || "")}</b><small>${esc(it.sub || "")}</small></span><span class="gn-meta">${esc(it.meta || "")}</span></button>`).join("")}</div>`;
      case "detailPanel":
        return `<div class="gen-detail"><div class="gen-detail-head"><div><span class="section-label">${esc(b.label || "")}</span><h3>${esc(b.title || "")}</h3></div><span class="gen-detail-meta">${esc(b.meta || "")}</span></div>${(b.bullets || []).length ? `<ol class="gen-detail-list">${b.bullets.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}</div>`;
      case "candidateList":
        return `<div class="gen-cand-card"><div class="gen-cand-head"><span class="gen-cand-dot"></span><b>${esc(b.title || "")}</b><span class="gen-cand-server">${esc(b.server || "")}</span></div>${b.body ? `<p>${esc(b.body)}</p>` : ""}<div class="gen-cand-list">${(b.items || []).map((c, i) => `<div class="gen-cand-row ${c.picked ? "picked" : ""}"><span class="gc-rank">#${i + 1}</span><span class="gc-id">${esc(c.id)}</span><span class="gc-srv">${esc(c.server)}</span><span class="gc-score">${esc(c.score)}</span></div>`).join("")}</div></div>`;
      case "sectionTitle":
        return `<div class="gen-section-title">${b.icon ? icon(b.icon, 14) : ""}<span>${esc(b.title || "")}</span>${b.meta ? `<em>${esc(b.meta)}</em>` : ""}</div>`;
      case "keyValueGrid":
        return `<div class="gen-kv-grid">${(b.items || []).map((it) => `<div><span>${esc(it.label || "")}</span><b>${esc(it.value || "")}</b></div>`).join("")}</div>`;
      case "dataTable":
        return `<div class="gen-table"><div class="gen-table-row head">${(b.columns || []).map((c) => `<span>${esc(c)}</span>`).join("")}</div>${(b.rows || []).map((row) => `<div class="gen-table-row">${row.map((cell, i) => i === 1 ? `<b>${esc(cell)}</b>` : `<span>${esc(cell)}</span>`).join("")}</div>`).join("")}</div>`;
      case "rawLine":
        return `<div class="gen-raw">${icon("doc", 12)}<span>${esc(b.label || "")}</span><code>${esc(b.value || "")}</code></div>`;
      case "toolChain":
        return `<div class="gen-tool-chain">${(b.items || []).map((t, i) => `<div class="gen-tool ${t.status === "local" ? "local" : ""}"><span class="gt-index">${t.index || i + 1}</span><div class="gt-main"><div class="gt-head"><b>${esc(t.label || "")}</b><code>${esc(t.tool || "")}</code><em>${esc(t.ms || "")}</em><span class="gt-status ${esc(t.status || "ok")}">${t.status === "local" ? "待同步" : "已调用"}</span></div><div class="gt-io"><span><i>IN</i>${esc(t.input || "")}</span><span><i>OUT</i>${esc(t.output || "")}</span></div></div></div>`).join("")}</div>`;
      case "bullets":
        return `<div class="gen-bullets">${b.title ? `<div class="section-label">${esc(b.title)}</div>` : ""}<ul>${(b.items || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
      case "note":
        return `<p class="gen-note">${icon("info", 14)}${esc(b.text || "")}</p>`;
      default:
        return `<div class="gen-unknown"><b>未识别的块：${esc(String(b.type || "?"))}</b><pre>${esc(JSON.stringify(b, null, 2))}</pre></div>`;
    }
  }

  function renderBlocks(blocks) {
    if (!Array.isArray(blocks)) return `<div class="gen-unknown">blocks 数据不是数组</div>`;
    return `<div class="gen-blocks">${blocks.map(renderBlock).join("")}</div>`;
  }

  // 一个根组件消费 blocks[]：布局 / 卡片 / 步骤 / 表格 / 未知块兜底都在 DSL 里。
  function buildBlocksSurface(surfaceId, blocks) {
    return [
      { createSurface: { surfaceId, catalogId: "https://paymentgo.example/a2ui/0.9/desk_catalog.json" } },
      { updateDataModel: { surfaceId, path: "/", value: { blocks } } },
      { updateComponents: { surfaceId, components: [{ id: "root", component: "Blocks", blocks: { path: "/blocks" } }] } },
    ];
  }

  function surfaceMessages(req, tab) {
    const key = `${req.id}:${tab}`;
    if (state.dslOverride[key]) return state.dslOverride[key];
    if (tab === "work") return buildWorkMessages(req);
    if (tab === "evidence") return buildEvidenceMessages(req);
    if (tab === "proto") return buildProtoMessages(req);
    return buildOverviewMessages(req);
  }

  function renderA2UISurface(messages) {
    const components = new Map();
    let dataModel = {};
    let surfaceId = "";
    for (const msg of messages) {
      if (!msg || typeof msg !== "object" || Array.isArray(msg)) throw new Error("每条消息必须是 JSON 对象");
      if (msg.createSurface) {
        surfaceId = String(msg.createSurface.surfaceId || "");
      } else if (msg.updateDataModel) {
        const u = msg.updateDataModel;
        if (!u.path || u.path === "/") dataModel = u.value == null ? {} : u.value;
        else {
          const parts = u.path.slice(1).split("/");
          let cur = dataModel;
          for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]] = cur[parts[i]] || {};
          cur[parts[parts.length - 1]] = u.value;
        }
      } else if (msg.updateComponents) {
        for (const c of msg.updateComponents.components || []) {
          if (!c || typeof c.id !== "string" || typeof c.component !== "string") throw new Error("组件必须有字符串 id 与 component");
          components.set(c.id, c);
        }
      } else if (msg.deleteSurface) {
        throw new Error("这个 surface 已被 deleteSurface 删除");
      } else {
        throw new Error("未知 A2UI 消息类型");
      }
    }
    if (!components.has("root")) throw new Error("A2UI surface 缺少 id 为 root 的组件");

    const custom = {
      HeroCard: (p) => { const r = getReq(p.reqId); if (!r) throw new Error("HeroCard 找不到需求 " + p.reqId); return heroCardHTML(r); },
      StageTool: (p) => { const r = getReq(p.reqId); if (!r) throw new Error("StageTool 找不到需求 " + p.reqId); const tool = stageToolFor(r); return tool ? stageToolHTML(r, tool) : ""; },
      DeliverableLinks: (p) => deliverableLinksHTML(getReq(p.reqId)),
      CommuteCard: (p) => renderReqCardModel(p.card),
      PaymentCard: (p) => renderReqCardModel(p.card),
      RiskCard: (p) => renderReqCardModel(p.card),
      WalletCard: (p) => renderReqCardModel(p.card),
      ServiceCard: (p) => renderReqCardModel(p.card),
      PublicCard: (p) => renderReqCardModel(p.card),
      OpsCard: (p) => renderReqCardModel(p.card),
      GenericCard: (p) => renderReqCardModel(p.card),
      PlanProgress: (p) => {
        const total = Number(p.total) || 0;
        const done = Number(p.done) || 0;
        const pct = total ? Math.round((done / total) * 100) : 0;
        return `<div class="plan-progress"><div class="plan-progress-head"><span>覆盖率</span><b>${esc(p.label)}</b></div><div class="plan-bar"><i style="width:${pct}%"></i></div><small>${esc(p.hint)}</small></div>`;
      },
      PlanCheck: (p) => `<button type="button" class="plan-check ${p.checked ? "on" : ""}" data-action="plan-check" data-id="${esc(p.reqId)}" data-index="${Number(p.idx)}" aria-pressed="${!!p.checked}"><span class="plan-check-tick">${p.checked ? icon("check", 12) : ""}</span><span class="plan-check-id">${esc(p.idText)}</span><span class="plan-check-text">${esc(p.text)}</span></button>`,
      PlanScope: (p) => `<button type="button" class="plan-scope ${p.selected ? "on" : ""}" data-action="plan-scope" data-id="${esc(p.reqId)}" data-index="${Number(p.idx)}" data-key="${esc(p.key)}" aria-pressed="${!!p.selected}"><b>${esc(p.label)}</b><span>${esc(p.desc)}</span><i>${p.selected ? icon("check", 11) : ""}</i></button>`,
      ProtoVariant: (p) => `<button type="button" class="proto-option ${p.active ? "active" : ""}" data-action="set-variant" data-id="${esc(p.reqId)}" data-index="${Number(p.index)}" aria-pressed="${!!p.active}"><i class="proto-option-radio"></i><b>${esc(p.label)}</b></button>`,
      ProtoKnob: (p) => `<button type="button" class="proto-knob ${p.on ? "on" : ""}" data-action="proto-knob" data-id="${esc(p.reqId)}" data-index="${Number(p.index)}" aria-pressed="${!!p.on}"><i class="proto-knob-box">${p.on ? icon("check", 11) : ""}</i><span>${esc(p.label)}</span></button>`,
      ProtoPhone: (p) => { const r = getReq(p.reqId); if (!r || !r.proto) return ""; return `<div class="work-phone-wrap">${phoneHTML(r, Number(p.index) || 0)}</div>`; },
      ConversationProgress: (p) => { if (!p.progress) throw new Error("ConversationProgress 缺少 progress 数据"); return conversationProgressHTML(p.progress); },
      DshSessionCard: (p) => p.session ? dshSessionCardHTML(p.session) : "",
      PortalCard: (p) => p.portal ? portalCardHTML(p.portal) : "",
      FocusBand: (p) => focusBandFromData(p.data || {}),
      AttentionMap: (p) => attentionMapSVG(p.data?.attnCount, p.data?.blockedCount, p.data?.okCount, {
        groups: p.data?.groups ? attentionGroupsFromIds(p.data.groups) : undefined,
        selectedQuadrant: p.data?.selectedQuadrant,
        selectedReq: p.data?.selectedReq,
      }),
      Blocks: (p) => renderBlocks(p.blocks),
      BoardColumns: (p, scope, root, stack, c) => `<div class="board" style="grid-template-columns:repeat(${Array.isArray(c.children) ? c.children.length : 1},minmax(220px,1fr))">${renderChildren(c, scope, root, stack)}</div>`,
      StageColumn: (p, scope, root, stack, c) => `<section class="col" aria-label="${esc(p.label)}"><div class="col-head"><span class="stage-dot" style="background:${esc(p.color)}"></span><span class="col-title-wrap"><span class="col-title">${esc(p.label)}</span><span class="col-hint">${esc(p.hint)}</span></span><span class="col-count">${p.count}</span></div><div class="col-cards">${renderChildren(c, scope, root, stack)}</div></section>`,
      BoardVersion: (p, scope, root, stack, c) => `<div class="vboard">${renderChildren(c, scope, root, stack)}</div>`,
      VersionLane: (p, scope, root, stack, c) => `<section class="v-lane"><div class="v-lane-head"><span class="v-lane-title">${esc(p.title)}</span><span class="v-lane-desc">${esc(p.desc)}</span><span class="v-lane-count">${p.count} 条</span></div><div class="v-lane-grid">${renderChildren(c, scope, root, stack)}</div></section>`,
      AcceptanceItem: (p) => `<div class="a2ui-acc ${p.done ? "done" : ""}">${p.done ? icon("check", 14) : '<i class="a2ui-bullet"></i>'}<span>${esc(p.text)}</span></div>`,
      VersionItem: (p) => `<div class="a2ui-version ${p.current ? "current" : ""}"><span class="v-dot"></span><div><div class="v-line"><b>${esc(p.v)}</b>${p.current ? '<span class="v-current">当前</span>' : ""}<span class="v-time">${esc(p.time)}</span></div><p>${esc(p.note)}</p></div></div>`,
      RoleItem: (p) => `<div class="a2ui-role"><span class="role-kicker">${esc(p.role)}</span><div class="a2ui-role-person"><span class="av av-sm" style="background:${esc(p.color)}">${esc(p.initial)}</span><span><b>${esc(p.owner)}</b><small>${esc(p.note)}</small></span></div></div>`,
      EvidenceItem: (p) => `<div class="ev ${p.done ? "" : "pending"}"><span class="ev-state">${p.done ? icon("check", 13) : icon("clock", 13)}</span><div class="ev-body"><div class="ev-title">${esc(p.name)}</div><div class="ev-meta">${esc(p.owner)} · ${p.done ? "已就绪" : esc(p.note)}</div></div></div>`,
      EvidenceSummary: (p) => `<div class="a2ui-card a2ui-evidence-summary"><div><span class="section-label">证据进度</span><p class="a2ui-caption">${esc(p.caption)}</p></div><span class="evidence-big">${Number(p.done)}<small>/${Number(p.total)}</small></span></div>`,
      ProtoWorkspace: (p) => { const r = getReq(p.reqId); if (!r) throw new Error("ProtoWorkspace 找不到需求 " + p.reqId); return drawerTabProto(r); },
    };

    const renderById = (id, scope, root, stack) => {
      if (stack.has(id)) throw new Error("A2UI 组件树成环：" + id);
      const c = components.get(id);
      if (!c) throw new Error("children 引用了不存在的组件：" + id);
      stack.add(id);
      try { return renderComp(c, scope, root, stack); } finally { stack.delete(id); }
    };
    const renderChildren = (c, scope, root, stack) => {
      const ch = c.children;
      if (Array.isArray(ch)) return ch.map((id) => renderById(id, scope, root, stack)).join("");
      if (ch && typeof ch === "object" && typeof ch.componentId === "string" && typeof ch.path === "string") {
        const list = a2uiValue({ path: ch.path }, scope, root);
        if (!Array.isArray(list)) throw new Error(`children 模板 ${ch.path} 不是数组`);
        return list.map((item, i) => `<div class="a2ui-item" data-index="${i}">${renderById(ch.componentId, item, root, stack)}</div>`).join("");
      }
      return "";
    };
    const renderComp = (c, scope, root, stack) => {
      const type = c.component;
      if (custom[type]) {
        const props = {};
        for (const [key, value] of Object.entries(c)) {
          if (key === "id" || key === "component" || key === "child" || key === "children") continue;
          props[key] = a2uiValue(value, scope, root);
        }
        return custom[type](props, scope, root, stack, c);
      }
      if (type === "Column" || type === "Row") {
        const cls = type === "Row" ? `a2ui-row ${c.distribution === "spaceBetween" ? "space-between" : ""} ${c.alignment === "center" ? "align-center" : ""}` : "a2ui-col";
        return `<div class="${cls}">${renderChildren(c, scope, root, stack)}</div>`;
      }
      if (type === "Card") {
        if (typeof c.child !== "string") throw new Error("Card 需要 child");
        return `<div class="a2ui-card">${renderById(c.child, scope, root, stack)}</div>`;
      }
      if (type === "List") return `<div class="a2ui-list">${renderChildren(c, scope, root, stack)}</div>`;
      if (type === "Divider") return `<hr class="a2ui-divider">`;
      if (type === "Text") {
        const hint = c.usageHint && /^(h1|h2|h3|h4|h5|caption|body|label)$/.test(c.usageHint) ? c.usageHint : "body";
        const txt = a2uiValue(c.text, scope, root);
        return `<div class="a2ui-text a2ui-${hint}">${esc(String(txt ?? ""))}</div>`;
      }
      if (type === "Badge") {
        const txt = a2uiValue(c.text, scope, root);
        return `<span class="a2ui-badge ${esc(c.tone || "neutral")}">${esc(String(txt ?? ""))}</span>`;
      }
      if (type === "Button") {
        if (typeof c.child !== "string") throw new Error("Button 需要 child");
        const labelHTML = renderById(c.child, scope, root, stack);
        const cls = c.primary ? "btn-primary" : c.style === "quiet" ? "btn-quiet" : "btn-ghost";
        const action = JSON.stringify(c.action || { name: "noop" });
        return `<button type="button" class="btn btn-sm a2ui-btn ${cls}" data-a2ui-action="${esc(action)}">${labelHTML}</button>`;
      }
      throw new Error("未知 A2UI 组件：" + type);
    };
    const html = renderById("root", dataModel, dataModel, new Set());
    return `<div class="a2ui-surface" data-surface="${esc(surfaceId)}">${html}</div>`;
  }

  function dslText(messages) {
    return messages.map((m) => JSON.stringify(m)).join("\n");
  }

  function dslEditorHTML(req) {
    const messages = surfaceMessages(req, "overview");
    const overridden = !!state.dslOverride[`${req.id}:overview`];
    const t = templateOf(req);
    return `<div class="dsl-wrap">
      <div class="dsl-head">
        <div class="section-label">A2UI 0.9 风格 · 模板「${esc(t.name)}」· ${stageOf(req.stage).label}布局</div>
        <p class="dsl-sub">每条需求的概览都由 JSONL 消息动态渲染。修改下面的组件树 / 数据模型后点「应用」，当前需求会立即按新 DSL 重绘；不影响其他需求。</p>
      </div>
      <textarea id="dsl-editor" class="dsl-editor" spellcheck="false" aria-label="A2UI DSL 消息">${esc(dslText(messages))}</textarea>
      <div class="dsl-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="dsl-apply" data-id="${req.id}">应用 DSL 并渲染</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="dsl-reset" data-id="${req.id}">恢复模板默认</button>
        <button type="button" class="btn btn-quiet btn-sm" data-action="dsl-copy">复制 JSONL</button>
        <span class="dsl-status">${overridden ? "已应用编辑后的 DSL" : "当前为模板生成"}</span>
      </div>
      <div class="dsl-legend"><b>消息</b> createSurface → updateDataModel → updateComponents　<b>组件</b> Column · Row · Card · Text · List · Button Badge · HeroCard · AcceptanceItem · VersionItem · RoleItem · EvidenceItem · ProtoWorkspace　<b>绑定</b> { path: "/…" }　<b>列表模板</b> { componentId, path }（不执行表达式）</div>
    </div>`;
  }

  function advanceStage(id) {
    const req = getReq(id);
    if (!req) return;
    if (req.health === "attention") { toast("先处理上方需要你决定的事项"); return; }
    if (req.health === "blocked") { toast("还有外部依赖；先提醒对方或等待回执"); return; }
    const i = stageIndex(req.stage);
    if (i >= STAGES.length - 1) { toast("已经在交付阶段"); return; }
    const prev = stageOf(req.stage).label;
    req.stage = STAGES[i + 1].key;
    req.updated = "刚刚";
    req.resolvedText = "";
    req.signal = ({ design: "方案已就绪 · 等待评审", build: "进入实现 · 端云并行", verify: "进入验证 · 证据收口", release: "已交付 · 可回看" })[req.stage] || req.signal;
    for (const key of Object.keys(state.dslOverride)) if (key.startsWith(req.id + ":")) delete state.dslOverride[key];
    delete state.stageToolFlip[req.id];
    const tool = stageToolFor(req);
    renderApp();
    renderDrawer();
    toast(`已从「${prev}」推进到「${stageOf(req.stage).label}」· 自动出现「${tool.name}」`);
  }

  function applyDsl(id) {
    const editor = document.getElementById("dsl-editor");
    if (!editor) return;
    const messages = [];
    const lines = editor.value.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch (err) { toast(`第 ${i + 1} 行不是合法 JSON：${err.message}`); return; }
      if (!msg || typeof msg !== "object" || Array.isArray(msg)) { toast(`第 ${i + 1} 行必须是 JSON 对象`); return; }
      messages.push(msg);
    }
    if (!messages.length) { toast("DSL 不能为空"); return; }
    state.dslOverride[`${id}:overview`] = messages;
    state.drawerTab = "overview";
    renderDrawer();
    toast("已应用 DSL · 概览已重新渲染");
  }

  function resetDsl(id) {
    delete state.dslOverride[`${id}:overview`];
    state.drawerTab = "overview";
    renderDrawer();
    toast("已恢复模板生成的默认 A2UI DSL");
  }

  function drawerNextHTML(req) {
    if (!req.next) return "";
    if (req.health === "attention") {
      return `<section class="next-block attention">
        <div class="next-body">
          <span class="next-kicker">${icon("alert", 13)} ${esc(req.next.label)}</span>
          <h3>${esc(req.next.title)}</h3>
          <p>${esc(req.next.desc)}</p>
          <div class="next-actions">
            <button type="button" class="btn btn-attention" data-action="next-primary" data-id="${req.id}">${esc(req.next.primary)}</button>
            <button type="button" class="btn btn-quiet" data-action="next-secondary" data-id="${req.id}">${esc(req.next.secondary)}</button>
          </div>
        </div>
      </section>`;
    }
    if (req.health === "blocked") {
      return `<section class="next-block blocked">
        <div class="next-body">
          <span class="next-kicker">${icon("clock", 13)} ${esc(req.next.label)}</span>
          <h3>${esc(req.next.title)}</h3>
          <p>${esc(req.next.desc)}</p>
          <div class="next-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-action="next-primary" data-id="${req.id}">${state.nudged.has(req.id) ? "已提醒 · 再提醒一次" : esc(req.next.primary)}</button>
            <button type="button" class="btn btn-quiet btn-sm" data-action="next-secondary" data-id="${req.id}">${esc(req.next.secondary)}</button>
          </div>
        </div>
      </section>`;
    }
    if (req.resolvedText) {
      return `<section class="next-block resolved"><div class="next-body"><span class="next-kicker ok">${icon("check", 13)} 已处理</span><p>${esc(req.resolvedText)}</p></div></section>`;
    }
    return "";
  }

  function renderDrawer() {
    if (!state.drawer) {
      drawerEl.classList.remove("open");
      drawerEl.setAttribute("aria-hidden", "true");
      drawerEl.innerHTML = "";
      overlay.classList.remove("open");
      syncBodyLock();
      return;
    }
    const req = getReq(state.drawer);
    if (!req) { state.drawer = null; renderDrawer(); return; }
    const st = stageOf(req.stage);
    const current = stageIndex(req.stage);
    const doneEv = req.evidence.filter((e) => e.done).length;
    const prevScroll = drawerEl.querySelector(".drawer-scroll")?.scrollTop || 0;
    const chatOpen = state.chatFor === req.id;
    if (state.drawerTab === "proto" && !chatOpen) state.drawerTab = "work";
    const workTabLabel = req.stage === "design" ? "测试方案" : req.proto ? "原型" : "澄清稿";
    const tabs = [
      ["overview", "概览"], ["work", workTabLabel], ["evidence", `证据 ${doneEv}/${req.total}`], ["trace", "对话轨迹"],
    ];
    if (chatOpen) tabs.push(["proto", req.stage === "design" ? "和 SE 助手对话" : "和原型助手对话"]);
    tabs.push(["dsl", "A2UI DSL"]);
    let contentHTML;
    if (state.drawerTab === "dsl") {
      contentHTML = dslEditorHTML(req);
    } else if (state.drawerTab === "trace") {
      contentHTML = traceWorkspaceHTML(req);
    } else {
      try {
        contentHTML = renderA2UISurface(surfaceMessages(req, state.drawerTab));
      } catch (err) {
        contentHTML = `<div class="a2ui-error" role="alert">${icon("alert", 18)}<div><b>A2UI 渲染失败</b><p>${esc(err.message || String(err))}</p><button type="button" class="btn btn-ghost btn-sm" data-action="dsl-reset" data-id="${req.id}">恢复模板默认</button></div></div>`;
      }
    }
    drawerEl.innerHTML = `
      <div class="drawer-head">
        <div class="drawer-eyebrow"><span class="card-id">${req.id}</span><span>·</span><span>${esc(req.business)}</span><span>·</span><span class="src-tag ${req.source === "新建" ? "new" : ""}">${req.source}</span><span class="tmpl-tag">${esc(templateOf(req).name)} 模板</span><button type="button" class="fs-chip" data-action="open-trace" data-id="${req.id}" data-step="fewshot" title="当前需求的 few-shot 匹配：${esc(fewShotFor(req).id)} @ ${esc(fewShotFor(req).server)} · 点击查看轨迹">few-shot <b>${esc(fewShotFor(req).server)}</b> · ${fewShotFor(req).score}</button></div>
        <div class="drawer-title-row"><h2 id="drawer-title">${esc(req.title)}</h2><div class="drawer-head-actions">
          ${req.stage === "design" || req.proto ? `<button type="button" class="chat-jump-btn ${state.chatFor === req.id && state.drawerTab === "proto" ? "active" : ""}" data-action="open-chat" data-id="${req.id}" title="打开对应的 DSH 对话">${icon("chat", 15)}<span>对话</span></button>` : ""}
          <button type="button" class="icon-btn" data-action="close-drawer" aria-label="关闭需求详情">${icon("close", 20)}</button>
        </div></div>
        <div class="drawer-sub"><span class="ver">${esc(req.version)}</span><span class="owner">${ownerBadge(req.owner, "xs")}${esc(req.owner)} · ${esc(OWNERS[req.owner].role)}</span><span class="drawer-updated">${esc(req.updated)}更新</span></div>
        <div class="steps" aria-label="交付阶段">
          ${STAGES.map((s, i) => `<div class="step ${i < current ? "done" : ""} ${i === current ? "current" : ""}"><i style="background:${i <= current ? s.color : ""}"></i><span>${s.short}</span></div>`).join("")}
        </div>
      </div>
      <div class="drawer-scroll">
        ${drawerNextHTML(req)}
        <div class="tabs" role="tablist">
          ${tabs.map(([key, label]) => `<button type="button" role="tab" class="tab ${state.drawerTab === key ? "active" : ""}" data-action="drawer-tab" data-tab="${key}" aria-selected="${state.drawerTab === key}">${label}</button>`).join("")}
        </div>
        <div class="drawer-content">
          ${contentHTML}
        </div>
      </div>`;
    drawerEl.classList.add("open");
    drawerEl.setAttribute("aria-hidden", "false");
    overlay.classList.add("open");
    const scroller = drawerEl.querySelector(".drawer-scroll");
    if (scroller && prevScroll) scroller.scrollTop = prevScroll;
    syncBodyLock();
  }

  function openReq(id, tab = "overview") {
    if (!getReq(id)) return;
    state.drawer = id;
    state.drawerTab = tab;
    state.chatFor = tab === "proto" ? id : null;
    if (state.variant[id] == null) state.variant[id] = 0;
    if (state.modal) state.modal = null;
    renderModal();
    renderDrawer();
    const closeBtn = drawerEl.querySelector(".icon-btn");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeDrawer() {
    state.drawer = null;
    renderDrawer();
  }

  /* ---------- modals ---------- */
  function modalShell(inner, opts = {}) {
    return `<div class="modal-overlay" data-action="modal-backdrop"><div class="modal ${opts.wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(opts.label || "对话框")}">
      <button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="关闭">${icon("close", 20)}</button>
      ${inner}
    </div></div>`;
  }

  function newChooserHTML() {
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">新建需求</div><h2>想让助手先做什么？</h2><p class="modal-sub">不必从头写文档。选一个起点，剩下的在需求里继续。</p></div></div>
      <div class="modal-body">
        <div class="assist-grid">
          <button type="button" class="assist-card modal-assist" data-action="choose-assistant" data-kind="prd">
            <span class="assist-icon prd">${icon("doc", 20)}</span>
            <span class="assist-title">产品需求助手</span>
            <span class="assist-desc">说一句想法，生成目标、范围与验收口径的 PRD 草稿。</span>
            <span class="assist-go">写需求${icon("arrow", 15)}</span>
          </button>
          <button type="button" class="assist-card modal-assist" data-action="choose-assistant" data-kind="proto">
            <span class="assist-icon proto">${icon("layers", 20)}</span>
            <span class="assist-title">原型助手</span>
            <span class="assist-desc">先画出能点的原型，用对话打磨，再把原型带回需求。</span>
            <span class="assist-go">画原型${icon("arrow", 15)}</span>
          </button>
        </div>
        <div class="modal-alt"><span>大部分需求来自 WiseDevOps？</span><button type="button" class="link-btn" data-action="open-import">直接导入需求${icon("arrow", 13)}</button></div>
      </div>`, { label: "新建需求" });
  }

  function newFlowHTML() {
    const flow = state.newFlow;
    if (!flow) return newChooserHTML();
    const isPrd = flow.kind === "prd";
    const quick = isPrd
      ? ["负一屏通勤卡片在弱网下显示过期时长", "支付结果页领券失败时给重试入口", "余额变动通知合并为一条"]
      : ["负一屏通勤卡片 · 弱网状态", "支付结果页 · 领券失败重试", "风控异地登录 · 二次确认"];
    const draft = flow.draft;
    let draftHTML = "";
    if (draft) {
      if (isPrd) {
        draftHTML = `<div class="draft">
          <div class="draft-tag">${icon("doc", 15)} 产品需求助手 · 草稿</div>
          <h3>${esc(draft.title)}</h3>
          <div class="draft-sec"><span class="section-label">目标</span><p>解决「${esc(draft.input)}」所描述的问题，并给出可验证的结果。</p></div>
          <div class="draft-sec"><span class="section-label">范围</span><p>仅覆盖本次场景；不改动现有入口、权限与计费规则。</p></div>
          <div class="draft-sec"><span class="section-label">验收口径</span><p>1. 主流程可以完整走通　2. 异常状态有明确提示　3. 端云证据可逐条回查</p></div>
          <div class="draft-foot"><span>来源：<b>新建</b></span><span>版本：<b>v0.1</b></span><span>阶段：<b>澄清 · 原型</b></span></div>
        </div>`;
      } else {
        draftHTML = `<div class="draft proto-draft">
          <div class="draft-copy"><div class="draft-tag">${icon("layers", 15)} 原型助手 · v1 预览</div><h3>${esc(draft.title)}</h3><p>已根据你的描述生成首版可点原型。保存后可以继续在「原型对话」里打磨，右侧为示意预览。</p><div class="draft-foot"><span>来源：<b>新建</b></span><span>阶段：<b>澄清 · 原型</b></span></div></div>
          <div class="draft-phone">${phoneHTML({ id: "__new__", title: draft.title, proto: { variants: ["初版"] } }, 0)}</div>
        </div>`;
      }
    }
    return modalShell(`
      <div class="modal-head"><div><button type="button" class="back-link" data-action="back-to-assist">${icon("chevron", 13)} 换一个助手</button><div class="eyebrow">${isPrd ? "产品需求助手" : "原型助手"} · 新建需求</div><h2>${isPrd ? "用一句话说清你的需求" : "先描述你想看到什么界面"}</h2></div></div>
      <div class="modal-body">
        <div class="assistant-prompt">
          <label class="field-label" for="assistant-input">${isPrd ? "需求想法" : "界面想法"}</label>
          <textarea id="assistant-input" rows="3" placeholder="${isPrd ? "例如：负一屏通勤卡片在弱网下，缓存超过 10 分钟要提示用户重新刷新……" : "例如：做一个负一屏通勤卡片，弱网时显示缓存年龄，过期后引导刷新……"}">${esc(flow.draft ? flow.draft.input : "")}</textarea>
          <div class="quick-row">${quick.map((q) => `<button type="button" class="chip" data-action="quick-fill" data-text="${esc(q)}">${esc(q)}</button>`).join("")}</div>
          <button type="button" class="btn btn-primary" data-action="generate-draft">${icon("spark", 15)}${isPrd ? "生成 PRD 草稿" : "生成原型预览"}</button>
          ${state.modalError ? `<p class="modal-error" role="alert">${esc(state.modalError)}</p>` : ""}
        </div>
        ${draftHTML}
        ${draft ? `<div class="modal-foot"><span class="foot-note">${icon("info", 13)} 这是本地生成的示例草稿，保存后出现在「澄清 · 原型」。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="close-modal">先不保存</button><button type="button" class="btn btn-primary" data-action="save-new-requirement">保存到交付台${icon("arrow", 14)}</button></div></div>` : ""}
      </div>`, { label: isPrd ? "产品需求助手" : "原型助手" });
  }

  function importModalHTML() {
    const rows = IMPORT_POOL.map((c) => {
      const checked = state.selectedImport.has(c.id);
      const stage = stageOf(c.stage);
      return `<label class="import-row ${checked ? "checked" : ""}">
        <input type="checkbox" data-import-check="${c.id}" ${checked ? "checked" : ""}>
        <span class="import-main">
          <span class="import-title">${esc(c.title)}</span>
          <span class="import-meta"><span class="card-id">${c.id}</span><span class="ver">${c.version}</span><span>${esc(c.business)}</span><span>${ownerBadge(c.owner, "xs")}${esc(c.owner)}</span><span class="stage-tag"><i style="background:${stage.color}"></i>${stage.label}</span><span class="import-prio ${c.priority === "高" ? "high" : ""}">优先级 · ${c.priority}</span></span>
        </span>
        <span class="import-time">${esc(c.updated)}</span>
      </label>`;
    }).join("");
    const n = state.selectedImport.size;
    return modalShell(`
      <div class="modal-head"><div><button type="button" class="back-link" data-action="open-new">${icon("chevron", 13)} 改为新建需求</button><div class="eyebrow">导入需求 · WiseDevOps</div><h2>从 WiseDevOps 导入</h2><p class="modal-sub"><span class="live-dot"></span> 已连接 WiseDevOps · 最近同步 5 分钟前。勾选需求，导入后进入对应阶段。</p></div></div>
      <div class="modal-body">
        <div class="import-toolbar"><span>待导入 <b>${IMPORT_POOL.length}</b> 条</span><button type="button" class="link-btn" data-action="import-select-all">${state.selectedImport.size === IMPORT_POOL.length ? "取消全选" : "全选"}</button></div>
        <div class="import-list">${rows}</div>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 来源、版本与验收口径会跟随需求保留，可随时回到 WiseDevOps 对照。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="close-modal">取消</button><button type="button" class="btn btn-primary" data-action="import-selected" ${n ? "" : "disabled"}>${n ? `导入 ${n} 条需求` : "导入需求"}${icon("arrow", 14)}</button></div></div>
      </div>`, { label: "从 WiseDevOps 导入", wide: true });
  }

  function aboutModalHTML() {
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">设计说明</div><h2>从第一性原理，重做 PaymentGo</h2><p class="modal-sub">把界面按功能组织，改成按「需求如何交付」组织。</p></div></div>
      <div class="modal-body about-body">
        <div class="about-diagnosis"><b>为什么要重做</b><p>13 个功能模块并列在一级导航里，人要先想「去哪个模块」，才能回答「现在该做什么」。注意力被界面消耗在找入口上，而不是做判断上。</p></div>
        <ol class="principles">
          <li><span class="p-num">01</span><div><b>工作单位是需求，不是功能。</b><p>每条需求从澄清、方案、实现、验证到交付只有一条链路。看板按阶段看，也可以按版本看；点开一条需求，围绕它的一切都在同一处。</p></div></li>
          <li><span class="p-num">02</span><div><b>只看例外，不盯正常。</b><p>能自动推进的需求不抢注意力。只有需要你决定、验收，或卡在外部的才会浮到顶部焦点条和「我的待办」。</p></div></li>
          <li><span class="p-num">03</span><div><b>助手进入需求，而不是并列成应用。</b><p>产品需求助手、原型助手和原型对话都围绕一条需求展开。新建需求从一张空白开始，大部分需求从 WiseDevOps 导入。</p></div></li>
          <li><span class="p-num">04</span><div><b>工具跟着需求走，按阶段自动出现，而且不再跳回旧页面。</b><p>打开或推进一条需求时，系统按「需求模板 × 当前阶段」自动带出该用的工具（例如验证阶段出现端侧核验 / 云龙 APITest）。交付物、阶段工具、端侧核验、云龙 APITest、交付回看都改成需求上下文里的原生界面；每次运行都能打开对话轨迹，看到读入什么、命中了哪个服务器上的 few-shot、调用了什么模型、改写了哪些界面。</p></div></li>
        </ol>
        <div class="about-kept"><span>保留</span><p>WiseDevOps 导入 · 产品需求助手 / 原型助手 / 原型对话 · 我的待办 · Bot 本机与服务器看板 · Agent2 API 模型看板 · A2UI 按模板和阶段动态渲染 · 原生交付物与阶段工具 · 对话轨迹与 few-shot 服务器溯源</p></div>
        <div class="about-case"><span>这次演示里模拟了</span><p>48 条需求、4 个版本轨道、5 个阶段、3 条需要你决定的事、3 条外部阻塞，以及 6 段原型对话。</p></div>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 这是离线原型，数据均为模拟；所有操作都只在当前页面生效。</span><div class="foot-actions"><button type="button" class="btn btn-primary btn-sm" data-action="close-modal">回到工作台</button></div></div>
      </div>`, { label: "设计说明" });
  }

  function boardDslModalHTML() {
    const msgs = buildBoardMessages();
    const data = msgs[1].updateDataModel.value;
    const compCount = msgs[2].updateComponents.components.length;
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">看板 · A2UI</div><h2>交付概览由 A2UI DSL 生成</h2><p class="modal-sub">当前看板（${state.view === "version" ? "按版本" : "按阶段"}）共有 ${data.count} 条需求 / ${compCount} 个组件。列、版本轨道、卡片都由 surface 消息描述；每张卡按需求模板选择对应组件（CommuteCard / PaymentCard / RiskCard…），注意力信息仍按 health 与阶段决定。</p></div></div>
      <div class="modal-body">
        <textarea id="dsl-editor" class="dsl-editor board-dsl-editor" readonly aria-label="看板 A2UI JSONL">${esc(dslText(msgs))}</textarea>
        <div class="dsl-legend"><b>消息</b> createSurface → updateDataModel → updateComponents　<b>卡片数据</b> /cards/{id} 绑定到各 Card 组件　<b>布局组件</b> BoardColumns · StageColumn · BoardVersion · VersionLane　<b>卡片组件</b> 8 种模板 Card　<b>注意力</b> attention / blocked 仅由数据 health 决定高亮　<b>焦点条</b> 独立 surface pg-board-focus · FocusBand（见 DSL 封装库）</div>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 修改过滤 / 版本视图 / 只看需我处理时，这个 surface 会重新生成；未执行表达式，只做 path 绑定。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="dsl-copy">复制 JSONL</button><button type="button" class="btn btn-primary btn-sm" data-action="close-modal">关闭</button></div></div>
      </div>`, { label: "看板 A2UI DSL", wide: true });
  }

  function amDialogueRowHTML(r, quadrant, selectedReq) {
    return `<article class="am-req${selectedReq === r.id ? " selected" : ""}" data-req-row="${esc(r.id)}">
      <span class="am-req-dot ${esc(quadrant)}"></span>
      <div class="am-req-main">
        <span class="am-req-meta"><span class="am-req-id">${esc(r.id)}</span><span class="am-req-owner">${esc(r.owner)}</span><span class="am-req-signal">${esc(r.signal || "")}</span></span>
        <b>${esc(r.title)}</b>
      </div>
      <div class="am-req-actions">
        <button type="button" class="btn btn-ghost btn-xs" data-action="am-open-req" data-id="${esc(r.id)}">需求</button>
        <button type="button" class="btn btn-ghost btn-xs" data-action="am-open-proto" data-id="${esc(r.id)}">${icon("spark", 12)}原型对话</button>
        <button type="button" class="btn btn-primary btn-xs" data-action="am-open-workspace" data-id="${esc(r.id)}">${icon("chat", 12)}工作区对话</button>
      </div>
    </article>`;
  }

  function wsSessionRowHTML(s) {
    const running = !!s.running;
    const sid = String(s.id || "");
    const meta = `${dshWorkspaceLabel(s.cwd)} · ${dshTimeLabel(s.updatedAt)} · ${s.origin === "subagent" ? "子代理对话" : s.parentId ? "子对话" : "主对话"}${running ? " · 运行中" : ""} · #${sid.slice(-8)}`;
    return `<button type="button" class="ws-session-row${running ? " running" : ""}" data-action="ws-session-pick" data-session-id="${esc(s.id)}" aria-label="打开 Session ${esc(s.title || s.displayTitle || s.id)}">
      <span class="ws-session-ico">${icon(running ? "pulse" : "chat", 16)}</span>
      <span class="ws-session-main"><b>${esc(s.title || s.displayTitle || s.id)}</b><small>${esc(meta)}</small></span>
      <span class="ws-session-go">${icon("arrow", 14)}</span>
    </button>`;
  }

  function workspaceSessionPickerHTML() {
    const req = state.wsPickerFor ? getReq(state.wsPickerFor) : null;
    const sessions = Array.isArray(state.dshSessions) ? [...state.dshSessions].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)) : [];
    const recent = sessions.slice(0, 3);
    const older = sessions.slice(3);
    const groups = new Map();
    for (const s of older) {
      const key = String(s.cwd || "");
      if (!groups.has(key)) groups.set(key, { label: dshWorkspaceLabel(s.cwd), items: [] });
      groups.get(key).items.push(s);
    }
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">注意力坐标 · ${req ? esc(req.id) : "工作区对话"}</div><h2>选择要对话的工作区 Session</h2><p class="modal-sub">${req ? `为「${esc(req.title)}」挑一条 DSH 工作区真实 Session：可以继续最近的，也可以翻之前的。` : "挑一条 DSH 工作区里的真实 Session 开始对话。"}</p></div></div>
      <div class="modal-body ws-session-modal">
        ${sessions.length ? `
          <div class="ws-session-section-head"><div class="section-label">最近在用的工作区 Session</div><span>最近更新优先</span></div>
          <div class="ws-session-list">${recent.map(wsSessionRowHTML).join("")}</div>
          ${older.length ? `<div class="ws-session-section-head"><div class="section-label">之前的 Session · ${older.length} 条</div><span>按工作区分组</span></div>
          <div class="ws-session-groups">${[...groups.values()].map((g) => `<section class="ws-session-group"><div class="ws-session-group-head">${icon("folder", 14)}<b>${esc(g.label)}</b><em>${g.items.length}</em></div><div class="ws-session-list">${g.items.map(wsSessionRowHTML).join("")}</div></section>`).join("")}</div>` : ""}
        ` : `<div class="ws-session-empty">${icon("folder", 26)}<h3>还没有连接 DSH 工作区 Session</h3><p>独立 HTML 里没有宿主 session list。装进 DSH 插件后，这里会列出工作区的真实 Session（最近的 + 之前的），点一条就开始对话。</p></div>`}
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 选中的 Session 会通过宿主「openSession」打开；不再用固定 fallback 设计会话或页面内原型对话顶替。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="am-back">← 返回注意力坐标</button><button type="button" class="btn btn-primary btn-sm" data-action="close-modal">取消</button></div></div>
      </div>`, { label: "选择工作区 Session", wide: true });
  }

  function saPickRowHTML(s, selected) {
    const m = dshSessionModel(s);
    const source = saSourceMeta(s.id);
    const sourceText = source.type === "dsh" ? "" : ` · ${source.label}${source.weLinkAssistant ? ` · ${source.weLinkAssistant}` : source.type === "bot" && source.bot ? ` · ${source.bot}` : ""}`;
    return `<label class="sa-pick${selected ? " selected" : ""}">
      <input type="checkbox" data-sa-check="${esc(s.id)}" ${selected ? "checked" : ""}>
      <span class="sa-pick-main"><b>${esc(m.title)}</b><small>${esc(m.workspace)} · ${esc(m.updatedLabel)} · ${esc(m.originLabel)}${m.running ? " · 运行中" : ""}${esc(sourceText)} · #${esc(String(s.id).slice(-8))}</small></span>
      <span class="sa-pick-state${m.running ? " on" : ""}">${esc(m.stateLabel)}</span>
    </label>`;
  }

  function saManagerModalHTML() {
    const sessions = Array.isArray(state.dshSessions) ? [...state.dshSessions].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)) : [];
    const valid = new Set(sessions.map((s) => s.id));
    const selectedIds = [...state.saSelected].filter((id) => valid.has(id));
    const runningSelected = sessions.filter((s) => s.running && selectedIds.includes(s.id)).length;
    const factCount = SUPERAGENT_ONTOLOGY.groups.reduce((n, g) => n + g.facts.length, 0);
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">DSH SuperAgent 总管 · 用户分身</div><h2>派任务 / 控制 SuperAgent</h2><p class="modal-sub">总管按本体 ${esc(SUPERAGENT_ONTOLOGY.version)} 代表你：先结论后证据 · 不代替你确认验收 · 需你拍板时先列选项。</p></div></div>
      <div class="modal-body sa-manager-modal">
        <div class="sa-onto-strip">${icon("layers", 14)}<span>本体建模 · ${SUPERAGENT_ONTOLOGY.groups.length} 组 ${factCount} 个事实 · 用于分身派单</span><button type="button" class="link-btn" data-action="open-sa-ontology">查看本体</button></div>
        <div class="sa-pick-head"><b>选择 SuperAgent</b><span id="sa-sel-count">已选 ${selectedIds.length} / ${sessions.length}</span><div><button type="button" class="link-btn" data-action="sa-select-all">全选</button><button type="button" class="link-btn" data-action="sa-select-clear">清空</button></div></div>
        <div class="sa-pick-list">${saWorkspaceGroups(sessions).map((g) => `<div class="sa-pick-group"><div class="sa-pick-group-head">${icon("folder", 13)}<b>${esc(g.label)}</b><span>${g.items.length}</span></div>${g.items.map((s) => saPickRowHTML(s, selectedIds.includes(s.id))).join("")}</div>`).join("")}</div>
        <label class="field-label" for="sa-prompt">给选中的 SuperAgent 派任务</label>
        <textarea id="sa-prompt" class="sa-prompt" rows="3" placeholder="例如：汇总你当前的进度与卡点；或检查这个需求还缺哪条验收证据。"></textarea>
        <p class="sa-modal-error" id="sa-error" role="alert" hidden></p>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 派任务会向每个选中的真实 Session 发一条 user prompt（queue）；停止会 cancel 运行中的 turn；总管不替你确认验收。</span><div class="foot-actions">
          <button type="button" class="btn btn-quiet btn-sm" data-action="sa-stop">${icon("pause", 13)}停止运行中 (<span id="sa-stop-count">${runningSelected}</span>)</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="sa-send">${icon("spark", 13)}派任务 (<span id="sa-send-count">${selectedIds.length}</span>)</button>
        </div></div>
      </div>`, { label: "DSH SuperAgent 总管 · 派任务 / 控制", wide: true });
  }

  function saNewModalHTML() {
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">SuperAgent · 新建</div><h2>让总管新建一个 SuperAgent</h2><p class="modal-sub">每个 SuperAgent 就是一个新的 DSH 会话；默认在当前 / 最近工作区创建。写一段首任务，或留空建一个空白 SuperAgent。</p></div></div>
      <div class="modal-body sa-new-modal">
        <label class="field-label" for="sa-new-prompt">首个任务（可选）</label>
        <textarea id="sa-new-prompt" class="sa-prompt" rows="4" placeholder="例如：盘点支付结果页领券失败的所有证据缺口，给我结论和下一步。"></textarea>
        <p class="sa-modal-error" id="sa-new-error" role="alert" hidden></p>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 总管按用户本体创建：新的 DSH Session 会成为众多 SuperAgent 之一，之后可在「派任务 / 控制」里继续管理。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="sa-manager-open">返回选择</button><button type="button" class="btn btn-primary btn-sm" data-action="sa-create">${icon("plus", 13)}新建并打开</button></div></div>
      </div>`, { label: "新建 SuperAgent", wide: true });
  }

  function saOntologyModalHTML() {
    const groups = SUPERAGENT_ONTOLOGY.groups;
    const factCount = groups.reduce((n, g) => n + g.facts.length, 0);
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">SuperAgent 总管 · 用户分身</div><h2>本体建模：总管为什么能代表你</h2><p class="modal-sub">总管不是管理员，是你的数字分身。它只引用这里已确认的本体事实（身份 / 目标 / 偏好 / 边界…）来决定如何组织、如何给 SuperAgent 派任务。</p></div></div>
      <div class="modal-body sa-ontology-modal">
        <div class="sa-onto-meta"><span>ontology <b>${esc(SUPERAGENT_ONTOLOGY.version)}</b></span><span>${groups.length} 组 · ${factCount} 个事实</span><span>校准 ${esc(SUPERAGENT_ONTOLOGY.updated)}</span></div>
        <div class="sa-onto-grid">
          ${groups.map((g) => `<section class="sa-onto-card"><div class="sa-onto-card-head">${icon(g.icon, 16)}<b>${esc(g.label)}</b></div><ul>${g.facts.map((f) => `<li><code>${esc(f.p)}</code><span>${esc(f.v)}</span><em>${esc(f.src)}</em></li>`).join("")}</ul></section>`).join("")}
        </div>
        <div class="sa-onto-rule">${icon("shield", 15)}<span><b>派单时注入的口径：</b>${esc(SA_ONTOLOGY_BRIEF)}</span></div>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 这是离线的演练本体（模拟）；真实环境可读取 DSH 本体 / 对话沉淀，只让已确认的事实参与总管判断。</span><div class="foot-actions"><button type="button" class="btn btn-primary btn-sm" data-action="ontology-chat-open">${icon("chat", 13)}和本体对话</button><button type="button" class="btn btn-ghost btn-sm" data-action="sa-manager-open">${icon("spark", 13)}去派任务 / 控制</button><button type="button" class="btn btn-quiet btn-sm" data-action="close-modal">知道了</button></div></div>
      </div>`, { label: "用户分身 · 本体建模", wide: true });
  }

  const ONTOLOGY_CHAT_GROUPS = [
    { group: "identity", keys: ["身份", "我是谁", "角色", "名字", "负责什么"] },
    { group: "goal", keys: ["目标", "想做什么", "推进什么"] },
    { group: "value", keys: ["判断", "价值", "原则", "看什么"] },
    { group: "pref", keys: ["偏好", "沟通", "汇报", "怎么跟我"] },
    { group: "decision", keys: ["决策", "怎么决定", "风格", "拍板"] },
    { group: "relation", keys: ["关系", "和谁", "协作", "同事", "团队"] },
    { group: "risk", keys: ["边界", "禁区", "不该", "不能", "红线"] },
    { group: "habit", keys: ["习惯", "每天", "日常", "早上"] },
  ];
  function twinReplyGuard(text) {
    return /(验收通过|确认验收|同意验收|批准发布|我确认验收|验收确认)/.test(String(text || ""))
      ? "这条涉及验收 / 发布确认，按本体边界必须由你本人决定；分身不能代发。"
      : "";
  }
  function ontChatThreadByName(who) {
    const n = String(who || "").replace(/^@/, "").trim();
    return WELINK_THREADS.find((t) => t.name.includes(n) || n.includes(t.name.split(" · ")[0]) || (t.id === "wl-group" && /群/.test(n)));
  }
  function ontologyChatInit() {
    if (!Array.isArray(state.ontologyChat) || !state.ontologyChat.length) {
      state.ontologyChat = [{
        role: "onto", time: "现在",
        text: "我在。我是你的用户分身本体，装着你的身份、目标、判断、偏好、决策风格、关系、边界和习惯。\n直接问我，或者用「记住：pref.comm = … / 习惯 = …」写一条新事实；写入前会先请你确认。",
      }];
    }
  }
  function ontologyChatAnswer(raw) {
    const query = String(raw || "").trim();
    const q = query.toLowerCase();
    if (/你是谁|你是什么|你叫什么/.test(q)) {
      return "我是你的用户分身本体：由用户自己确认过的 ontology 事实组成，不是另一个 SuperAgent。总管派任务 / 评估选择时引用我；我只回答已确认的事实，不替你编。";
    }
    const chosen = ONTOLOGY_CHAT_GROUPS.filter((c) => c.keys.some((k) => q.includes(k))).map((c) => c.group);
    let facts = [];
    if (chosen.length) {
      for (const g of SUPERAGENT_ONTOLOGY.groups) if (chosen.includes(g.key)) facts.push(...g.facts.map((f) => ({ ...f, groupLabel: g.label })));
    } else {
      const tokens = q.split(/[\s,，。？?、]+/).filter((x) => x.length >= 2);
      for (const g of SUPERAGENT_ONTOLOGY.groups) {
        for (const f of g.facts) {
          const hay = `${f.p} ${f.v} ${g.label}`.toLowerCase();
          if (tokens.some((tok) => hay.includes(tok)) || hay.includes(q) && q.length >= 2) facts.push({ ...f, groupLabel: g.label });
        }
      }
    }
    if (!facts.length) {
      return "本体里没有直接对应的事实。可以按组问我：身份 / 目标 / 判断 / 偏好 / 决策 / 关系 / 边界 / 习惯；或说「记住：pref.comm = 先给结论」。";
    }
    const scope = chosen.length ? chosen.map((k) => SUPERAGENT_ONTOLOGY.groups.find((g) => g.key === k).label).join(" / ") : "相关事实";
    const unique = facts.filter((f, i, arr) => arr.findIndex((x) => x.p === f.p && x.v === f.v) === i);
    return `按本体里的「${scope}」：\n${unique.map((f) => `• [${f.groupLabel}] ${f.p}：${f.v}（来源：${f.src}）`).join("\n")}`;
  }
  function ontologyChatBubbleHTML(m) {
    return `<div class="oc-msg ${m.role === "user" ? "user" : "onto"}">${m.role === "onto" ? `<span class="oc-avatar">${icon("layers", 15)}</span>` : ""}<div class="oc-bubble"><small>${m.role === "onto" ? "用户分身本体" : "你"} · ${esc(m.time || "刚刚")}</small><p>${esc(m.text)}</p></div></div>`;
  }
  function submitOntologyChat(raw) {
    const text = String(raw || "").trim();
    if (!text) return false;
    ontologyChatInit();
    state.ontologyChat.push({ role: "user", text, time: "刚刚" });
    if (/^记住\s*[:：]?/.test(text)) {
      const stripped = text.replace(/^记住\s*[:：]?\s*/, "").trim();
      if (!stripped) {
        state.ontologyChat.push({ role: "onto", text: "要记住什么？可以这样说：记住：pref.comm = 先给结论后证据。", time: "刚刚" });
        return true;
      }
      let predicate = "habit.note";
      let value = stripped;
      const eq = /^([a-zA-Z][a-zA-Z0-9_.]*)\s*(?:=|＝|:|：)\s*(.+)$/.exec(stripped);
      if (eq) { predicate = eq[1]; value = eq[2].trim(); }
      const groupKey = predicate.split(".")[0];
      const group = SUPERAGENT_ONTOLOGY.groups.find((g) => g.key === groupKey);
      if (!group) {
        state.ontologyChat.push({ role: "onto", text: `本体里还没有「${groupKey}」这个分组。可用分组：identity / goal / value / pref / decision / relation / risk / habit。先不做候选。`, time: "刚刚" });
        state.ontologyChatPending = "";
      } else {
        state.ontologyChatPending = { predicate, value };
        state.ontologyChat.push({ role: "onto", text: `这条先列为候选，你确认后才会写入：\n[${predicate}] ${value}\n来源：用户对话 · 刚刚`, time: "刚刚" });
      }
      return true;
    }
    const reply = /^(?:(?:帮我|让分身|替我|请分身|请)\s*)?(?:回复|代回)\s*@?([^\s:：]+)\s*[:：]\s*(.+)$/.exec(text);
    if (reply) {
      const who = reply[1].trim();
      const content = reply[2].trim();
      const t = ontChatThreadByName(who);
      if (!t) {
        state.ontologyChat.push({ role: "onto", text: `没找到名叫「${who}」的 WeLink 会话。当前可代回：${WELINK_THREADS.map((x) => x.name).join(" / ")}。`, time: "刚刚" });
        return true;
      }
      const blocked = twinReplyGuard(content);
      if (blocked) {
        state.ontologyPendingAction = null;
        state.ontologyChat.push({ role: "onto", text: `${blocked}\n请你自己在 WeLink 里确认或手动发送。`, time: "刚刚" });
        return true;
      }
      state.ontologyPendingAction = { type: "welink-reply", threadId: t.id, threadName: t.name, text: content };
      state.ontologyChat.push({ role: "onto", text: `可以。我会用 WeLink 助手回复「${t.name}」：\n“${content}”\n这是代你回复，点「确认发送」才会发出；我不会代你确认验收。`, time: "刚刚" });
      return true;
    }
    const create = /^(?:(?:让分身|让总管|请分身|请总管|帮我|请|让)\s*)?(?:新建|创建|开一个|建一个|加一个)\s*(?:一个)?\s*(?:SuperAgent|superagent|subagent|子代理|分身)\s*[:：]?\s*(.*)$/i.exec(text);
    if (create) {
      const task = create[1].trim();
      state.ontologyPendingAction = { type: "new-superagent", text: task };
      state.ontologyChat.push({ role: "onto", text: `可以。总管会新建一个 SuperAgent${task ? `，并派出首任务：\n“${task}”` : "（空白会话）"}。点「确认新建」后执行；新 SuperAgent 会继承你的本体。`, time: "刚刚" });
      return true;
    }
    state.ontologyChat.push({ role: "onto", text: ontologyChatAnswer(text), time: "刚刚" });
    return true;
  }
  function ontologyChatFollowUp() {
    requestAnimationFrame(() => {
      const log = document.getElementById("oc-log");
      if (log) log.scrollTop = log.scrollHeight;
      const input = document.getElementById("ontology-chat-input");
      if (input && document.activeElement !== input) input.focus();
    });
  }

  function ontologyChatModalHTML() {
    ontologyChatInit();
    const quick = [
      { label: "我的沟通偏好是什么？", text: "我的沟通偏好是什么？" },
      { label: "我定过哪些决定？", text: "我定过哪些决定？" },
      { label: "哪些事不该替我做？", text: "哪些事不该替我做？" },
      { label: "我是谁？", text: "我是谁？" },
      { label: "代回高远", text: "回复高远：收到，我下午确认 PG-243 的分级提醒方向。" },
      { label: "新建一个 subagent", text: "新建 SuperAgent：核对 PG-243 的 4 个检查点" },
    ];
    const action = state.ontologyPendingAction;
    const actionLabel = action ? (action.type === "welink-reply" ? `WeLink 代回「${action.threadName}」：${action.text}` : `新建 SuperAgent${action.text ? `：${action.text}` : "（空白会话）"}`) : "";
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">SuperAgent 总管 · 用户分身本体</div><h2>和本体对话</h2><p class="modal-sub">直接问本体：身份 / 目标 / 判断 / 偏好 / 决策 / 关系 / 边界 / 习惯。本体也能替你做事：说「回复高远：…」或「新建 SuperAgent：…」，确认后执行。</p></div></div>
      <div class="modal-body ontology-chat-modal">
        <div class="oc-log" id="oc-log">${state.ontologyChat.map(ontologyChatBubbleHTML).join("")}</div>
        ${state.ontologyChatPending ? `<div class="oc-pending"><span>${icon("alert", 14)}待确认写入：<code>${esc(state.ontologyChatPending.predicate)}</code> = ${esc(state.ontologyChatPending.value)}</span><div><button type="button" class="btn btn-quiet btn-xs" data-action="ontology-chat-discard">先不</button><button type="button" class="btn btn-primary btn-xs" data-action="ontology-chat-commit">确认写入本体</button></div></div>` : ""}
        ${action ? `<div class="oc-pending oc-action-pending"><span>${icon(action.type === "welink-reply" ? "chat" : "spark", 14)}<b>分身动作待确认</b>　${esc(actionLabel)}</span><div><button type="button" class="btn btn-quiet btn-xs" data-action="ontology-action-discard">先不</button><button type="button" class="btn btn-primary btn-xs" data-action="ontology-action-execute">${action.type === "welink-reply" ? "确认发送" : "确认新建"}</button></div></div>` : ""}
        <div class="oc-quick">${quick.map((q) => `<button type="button" class="chip" data-action="ontology-chat-ask" data-text="${esc(q.text)}">${esc(q.label)}</button>`).join("")}</div>
        <div class="oc-compose"><textarea id="ontology-chat-input" rows="2" placeholder="问本体；或说「回复高远：…」「新建 SuperAgent：…」「记住：pref.comm = …」…" aria-label="和本体对话"></textarea><button type="button" class="btn btn-primary btn-sm" data-action="ontology-chat-send">${icon("arrow", 13)}问本体</button></div>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 回答来自已确认的本体事实；新事实 / 对外回复 / 新建 SuperAgent 都先列候选，点确认才执行；验收确认等边界动作分身不能代做。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="open-sa-ontology">看完整本体</button><button type="button" class="btn btn-quiet btn-sm" data-action="close-modal">关闭</button></div></div>
      </div>`, { label: "和本体对话", wide: true });
  }

  function presetInfoModalHTML() {
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">SuperAgent 总管 · 运行预设</div><h2>预设：交付优先 · 例外驱动</h2><p class="modal-sub">这是唯一的全局预设，不需要切换。能自动推进的不打扰；需要你决定的才浮出来。创造 / 极简不是全局模式，只在这里按需进入。</p></div></div>
      <div class="modal-body preset-modal">
        <div class="preset-hero">${icon("shield", 20)}<div><b>全局默认 · 一直生效</b><p>先结论后证据 · 没证据不拍板 · 不替你确认验收 · 不伪造回执 · A2UI / 直接操作优先 · WeLink 先出候选再确认</p></div></div>
        <div class="preset-local-grid">
          <section class="preset-local-card"><div class="preset-local-head">${icon("spark", 16)}<b>创造 · 局部入口</b><span>只在新建 / 探索时用</span></div><p>多给候选、对比、发散，不越过确认边界。</p><div class="preset-local-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="open-new">${icon("plus", 13)}新建需求</button><button type="button" class="btn btn-ghost btn-sm" data-action="preset-go" data-page="studio">${icon("spark", 13)}去原型工坊</button></div></section>
          <section class="preset-local-card"><div class="preset-local-head">${icon("filter", 16)}<b>极简 · 局部入口</b><span>只是视图过滤，不是模式</span></div><p>只看需要你处理的事；安静推进的不占注意力。</p><div class="preset-local-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="preset-minimal">${icon("board", 13)}只看需我处理</button><button type="button" class="btn btn-ghost btn-sm" data-action="preset-go" data-page="ops">${icon("pulse", 13)}运行中心</button></div></section>
          <section class="preset-local-card"><div class="preset-local-head">${icon("shield", 16)}<b>证据优先 · 阶段预设</b><span>验收 / 发布时自动带出</span></div><p>先看证据、清单与风险；不越过本体边界。</p><div class="preset-local-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="preset-go" data-page="board">${icon("board", 13)}看交付概览</button></div></section>
          <section class="preset-local-card"><div class="preset-local-head">${icon("repeat", 16)}<b>深度复盘 · 局部入口</b><span>按需</span></div><p>把一个成功案例复盘成可复用的团队方法。</p><div class="preset-local-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="preset-go" data-page="reflow">${icon("repeat", 13)}案例回流</button></div></section>
        </div>
        <p class="preset-footnote">${icon("info", 13)}总管默认按「全局默认 + 当前阶段 / 任务 + 用户本体」决定动作；只有覆盖连续出现，才会提议写进本体。风险边界不能被模式覆盖。</p>
        <div class="modal-foot"><span class="foot-note">${icon("shield", 13)}当前只是演示静态预设；切到局部入口不会改变本体边界。</span><div class="foot-actions"><button type="button" class="btn btn-primary btn-sm" data-action="close-modal">知道了</button></div></div>
      </div>`, { label: "预设：交付优先 · 例外驱动", wide: true });
  }

  function attentionMapModalHTML() {
    const groups = attentionMapGroups();
    const attn = groups.attn.length;
    const blocked = groups.blocked.length;
    const ok = groups.ok.length;
    const selected = ATTENTION_QUADRANTS.some((q) => q.key === state.amQuadrant) ? state.amQuadrant : "attn";
    const selectedMeta = attentionQuadrant(selected);
    const selectedItems = groups[selected] || [];
    const legend = [
      ["attn", "需你决定", "右上：现在只能你出手的事（待拍板 / 待验收）。焦点条只列这些。"],
      ["blocked", "外部等待", "左上：在等别人回执，不用你操作，但会标明卡在哪。"],
      ["ok", "安静推进", "左下：助手 / 团队会自动继续，不用盯，也不会出现在焦点条。"],
    ];
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">交付概览 · 注意力坐标</div><h2>这张坐标系是干什么的</h2><p class="modal-sub">它不是装饰曲线。横轴说明「谁该出手」，纵轴说明「时机」——点图上的任意点，下面列出那个坐标里的真实对话。</p></div></div>
      <div class="modal-body attention-map-modal">
        <div class="attention-map-chart">${renderA2UISurface(buildAttentionMapMessages(attn, blocked, ok))}</div>
        <div class="attention-map-legend">
          ${legend.map(([key, label, desc]) => `<button type="button" class="am-legend-card ${key}${selected === key ? " active" : ""}" data-action="am-select-quadrant" data-quadrant="${key}" aria-pressed="${selected === key}"><i></i><div><b>${label} · ${groups[key].length}</b><p>${desc}</p></div></button>`).join("")}
        </div>
        <section class="am-dialogue-panel" aria-label="坐标轴中的对话">
          <div class="am-dialogue-head">
            <div><div class="section-label">坐标轴中的对话</div><b>${selectedMeta.label} · ${selectedItems.length} 条</b><small>${selectedMeta.spot} — ${selectedMeta.desc}</small></div>
            <span class="am-dialogue-tip">${icon("info", 13)} 点坐标轴里的点 / 图例切换，再选「原型对话」或「工作区对话」</span>
          </div>
          <div class="am-dialogue-tabs" role="tablist" aria-label="注意力象限">
            ${ATTENTION_QUADRANTS.map((q) => `<button type="button" role="tab" aria-selected="${selected === q.key}" class="am-dialogue-tab ${q.cls}${selected === q.key ? " active" : ""}" data-action="am-select-quadrant" data-quadrant="${q.key}"><i></i>${q.label}<em>${groups[q.key].length}</em></button>`).join("")}
          </div>
          ${selectedItems.length ? `<div class="am-dialogue-list">${selectedItems.map((r) => amDialogueRowHTML(r, selected, state.amReq)).join("")}</div>` : `<div class="am-dialogue-empty">${icon("clock", 18)}<span>右下暂无事项——可以晚点再看，但不代表不用你确认。</span></div>`}
        </section>
        <div class="attention-map-rules">
          <div><b>越靠右上越先看</b><span>现在 × 需要你决定 = 进入焦点条，一次只看这几件。</span></div>
          <div><b>越靠左下越不用管</b><span>自动推进，等有变化才浮上来；不占你的注意力。</span></div>
          <div><b>数字会实时变化</b><span>当你确认待决定事项，它会从「需你决定」移到「安静推进」，点和数字一起更新。</span></div>
          <div><b>右下是「稍后处理」</b><span>可以晚点再看，但不代表不用你确认；当前不占用焦点条。</span></div>
        </div>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 点是逐条需求：点击点或象限列出该区域的对话；「原型对话」打开需求内的原型 / SE 对话；「工作区对话」列出 DSH 工作区最近的 Session 和之前的 Session，再由你选一条。</span><div class="foot-actions"><button type="button" class="btn btn-primary btn-sm" data-action="close-modal">知道了</button></div></div>
      </div>`, { label: "注意力坐标说明", wide: true });
  }

  function dslKitModalHTML() {
    const sampleReq = getReq("PG-247") || requirements.find((r) => r.proto || r.stage === "design") || requirements[0];
    const sample = buildConversationProgressMessages(sampleReq);
    const kits = [
      ["ConversationProgress", "原型工坊 · 对话进度看板", "1 个根组件 + 数据（阶段 / 进度 / 当前 / 下一步 / 证据）；整张卡点击跳到详细对话 Tab。", "3 条消息 · 1 个组件"],
      ["Blocks · 生成式", "对话轨迹 / 案例详情", "一个根组件消费 blocks[]：heading / kpiGrid / chips / split / navList / detailPanel / candidateList / keyValueGrid / dataTable / toolChain / bullets / note；未识别块落 JSON 兜底，不崩。", "14 种块类型 · 生成式"],
      ["PortalCard", "快捷入口 · 门户卡片", "1 个根组件 + portal 数据（name / category / subtitle / fav / accent / icon）；打开状态与收藏由数据驱动，搜索 / 分类筛选即时重建网格。", "1 个 surface / 门户"],
      ["FocusBand · AttentionMap", "交付概览 · 焦点条 / 注意力坐标", "FocusBand 根组件 + 数据（attnCount / blockedCount / okCount / items）：大数字、坐标系、图例、焦点列表同源；说明弹窗用 AttentionMap surface（逐条需求点 + 象限 groups + selectedQuadrant / selectedReq），点/象限/图例都能切换下面列出的对话。", "1 个根组件 · 48 个逐条点 · 4 个象限"],
      ["RequirementCard × 8", "交付概览 · 按阶段 / 按版本", "BoardColumns → StageColumn / BoardVersion → VersionLane → CommuteCard…GenericCard；每张卡只需 /cards/{id}。", "1 个 surface · 48 个卡组件"],
      ["TestPlanWorkbench", "方案阶段 · 测试方案 Tab", "PlanProgress + PlanCheck + PlanScope + RoleItem + A2UI Button；勾选检查点 / 切换范围即时重算覆盖率。", "数据：checks / scopes / roles"],
      ["ProtoWorkbench", "原型阶段 · 原型 Tab", "ProtoVariant + ProtoKnob + ProtoPhone；选方案或调整项后预览直接重绘。", "数据：variants / knobs / preview"],
      ["RequirementOverview", "需求抽屉 · 概览 Tab", "HeroCard / AcceptanceItem / VersionItem / EvidenceItem / StageTool；按模板 × 阶段选布局，不再每次从 0 造组件。", "数据：reqId → 模板函数"],
    ];
    return modalShell(`
      <div class="modal-head"><div><div class="eyebrow">A2UI · DSL 封装库</div><h2>常用看板 / 工作台先封装，模型只填数据</h2><p class="modal-sub">不再让模型每次从 0 生成整棵组件树。把布局、卡片、进度、检查点封装成命名组件与消息模板；常见场景只下发一条 updateDataModel + 固定的 1 个根组件。</p></div></div>
      <div class="modal-body">
        <div class="dsl-kit-grid">
          ${kits.map(([name, where, desc, count]) => `<div class="dsl-kit-card"><div class="dsl-kit-top"><code>${esc(name)}</code><em>${esc(count)}</em></div><b>${esc(where)}</b><p>${esc(desc)}</p></div>`).join("")}
        </div>
        <div class="dsl-kit-sample-head"><b>示例 · ${sampleReq.id} 的对话进度看板</b><span>数据 + 单组件引用 · 3 条消息</span></div>
        <textarea id="dsl-editor" class="dsl-editor dsl-kit-editor" readonly aria-label="A2UI 对话进度看板 DSL">${esc(dslText(sample))}</textarea>
        <div class="modal-foot"><span class="foot-note">${icon("info", 13)} 复用模板后，模型输出从“整棵组件树”变成“数据字段”；渲染器 / 设计系统更新时所有对话同步受益。</span><div class="foot-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="dsl-copy">复制 JSONL</button><button type="button" class="btn btn-primary btn-sm" data-action="close-modal">关闭</button></div></div>
      </div>`, { label: "A2UI DSL 封装库", wide: true });
  }

  function renderModal() {
    if (!state.modal) {
      modalRoot.innerHTML = "";
      syncBodyLock();
      return;
    }
    if (state.modal === "new") modalRoot.innerHTML = newFlowHTML();
    else if (state.modal === "import") modalRoot.innerHTML = importModalHTML();
    else if (state.modal === "about") modalRoot.innerHTML = aboutModalHTML();
    else if (state.modal === "board-dsl") modalRoot.innerHTML = boardDslModalHTML();
    else if (state.modal === "dsl-kit") modalRoot.innerHTML = dslKitModalHTML();
    else if (state.modal === "portal-add") modalRoot.innerHTML = portalAddModalHTML();
    else if (state.modal === "portal-import") modalRoot.innerHTML = portalImportModalHTML();
    else if (state.modal === "attention-map") modalRoot.innerHTML = attentionMapModalHTML();
    else if (state.modal === "workspace-session") modalRoot.innerHTML = workspaceSessionPickerHTML();
    else if (state.modal === "sa-manager") modalRoot.innerHTML = saManagerModalHTML();
    else if (state.modal === "sa-new") modalRoot.innerHTML = saNewModalHTML();
    else if (state.modal === "sa-ontology") modalRoot.innerHTML = saOntologyModalHTML();
    else if (state.modal === "ontology-chat") modalRoot.innerHTML = ontologyChatModalHTML();
    else if (state.modal === "preset-info") modalRoot.innerHTML = presetInfoModalHTML();
    else if (state.modal === "market-detail") modalRoot.innerHTML = marketDetailModalHTML();
    syncBodyLock();
  }

  function openModal(type) {
    state.modal = type;
    state.newFlow = null;
    state.selectedImport = new Set();
    state.modalError = "";
    renderModal();
  }
  function closeModal() {
    state.modal = null;
    state.newFlow = null;
    state.modalError = "";
    renderModal();
  }

  /* ---------- actions ---------- */
  function resetFilters() {
    state.filters = { q: "", business: "all", version: "all" };
    state.focus = false;
  }

  function resolveAttention(id) {
    const req = getReq(id);
    if (!req || req.health !== "attention") return;
    req.health = "ok";
    req.signal = "你已确认 · 流程自动继续";
    req.resolvedText = `「${req.next ? req.next.title : "该事项"}」已确认。团队与助手会继续推进，不需要你盯进度。`;
    state.resolved.add(id);
    state.drawerTab = "overview";
    renderApp();
    renderDrawer();
    toast("已确认 · 流程继续，不需要盯进度");
  }

  function secondaryAttention(id) {
    const req = getReq(id);
    if (!req) return;
    if (req.proto) {
      openConversationFor(id);
    } else {
      toast("这条需求还没有原型；先在工作台生成首版，再按需和助手对话");
    }
  }

  function blockedAction(id, which) {
    const req = getReq(id);
    if (!req) return;
    if (which === "primary") {
      state.nudged.add(id);
      req.signal = "已提醒 · 等待外部回执";
      renderApp();
      renderDrawer();
      toast("已提醒对方 · 回执到达后会自动继续");
    } else {
      state.drawerTab = "evidence";
      renderDrawer();
    }
  }

  function generateDraft() {
    const ta = document.getElementById("assistant-input");
    const val = ta ? ta.value.trim() : "";
    if (!val) {
      state.modalError = "先写一句想法，再让助手生成草稿。";
      renderModal();
      const t = document.getElementById("assistant-input");
      if (t) t.focus();
      return;
    }
    state.modalError = "";
    const isPrd = state.newFlow.kind === "prd";
    const titleSeed = val.replace(/[，。,.!！?？\n]/g, " ").trim().slice(0, 18);
    state.newFlow.draft = {
      input: val,
      title: titleSeed,
      kind: state.newFlow.kind,
    };
    if (isPrd) state.modalError = "";
    renderModal();
    toast(isPrd ? "PRD 草稿已生成" : "原型预览已生成");
  }

  function saveNewRequirement() {
    const flow = state.newFlow;
    if (!flow || !flow.draft) return;
    const id = `PG-${state.nextId++}`;
    const isPrd = flow.kind === "prd";
    const r = {
      id, title: flow.draft.title || "未命名需求", version: "v0.1", stage: "discover", business: "支付业务",
      source: "新建", owner: "林芮", updated: "刚刚", health: "ok",
      signal: isPrd ? "产品需求助手草稿已生成" : "原型 v1 已生成 · 待对话打磨",
      evidenceDone: isPrd ? 1 : 0, fresh: true,
      summary: `${isPrd ? "产品需求助手根据你的描述生成的 PRD 草稿" : "原型助手根据你的描述生成的首版原型"}：「${flow.draft.input}」。保存后仍需团队确认验收口径。`,
      proto: isPrd ? null : {
        variants: ["初版"],
        messages: [{ who: "原型助手", role: "assistant", text: `已根据「${flow.draft.input}」生成 v1 原型。接下来直接告诉我哪里要改。`, time: "刚刚" }],
      },
    };
    Object.assign(r, defaultsFor(r));
    r.proto = isPrd ? null : r.proto;
    requirements.unshift(r);
    state.modal = null;
    state.newFlow = null;
    state.page = "board";
    resetFilters();
    state.view = "stage";
    renderApp();
    window.scrollTo(0, 0);
    openReq(id, isPrd ? "overview" : "work");
    toast(`已新建 ${id} · 草稿`);
  }

  function importSelected() {
    const ids = [...state.selectedImport];
    if (!ids.length) return;
    let added = 0;
    for (const id of ids) {
      const c = IMPORT_POOL.find((x) => x.id === id);
      if (!c || getReq(id)) continue;
      const r = Object.assign({}, c, {
        source: "WiseDevOps", health: "ok", signal: "刚刚从 WiseDevOps 导入", updated: "刚刚", fresh: true,
      });
      Object.assign(r, defaultsFor(r));
      requirements.unshift(r);
      added++;
    }
    state.modal = null;
    state.selectedImport = new Set();
    state.modalError = "";
    state.page = "board";
    resetFilters();
    renderModal();
    renderApp();
    window.scrollTo(0, 0);
    toast(`已从 WiseDevOps 导入 ${added} 条需求`);
  }

  function startProto(id) {
    const req = getReq(id);
    if (!req) return;
    req.proto = {
      variants: ["初版", "空状态"],
      messages: [
        { who: req.owner, role: "user", text: `基于「${req.title}」先出一版可评审原型。`, time: "刚刚" },
        { who: "原型助手", role: "assistant", text: "已生成 v1 原型。先看右侧预览，接下来直接告诉我哪里要改。", time: "刚刚" },
      ],
    };
    state.variant[id] = 0;
    state.chatFor = null;
    state.drawerTab = "work";
    renderApp();
    renderDrawer();
    toast("首版原型已生成 · 在 A2UI 工作台直接调整");
  }

  function sendProto(id) {
    const req = getReq(id);
    const input = document.getElementById("proto-input");
    if (!req || !input) return;
    const ctx = chatFor(req);
    if (!ctx) return;
    const text = input.value.trim();
    if (!text) return;
    ctx.messages.push({ who: ctx.kind === "se" ? "高远 · SE" : req.owner, role: "user", text, time: "刚刚" });
    input.value = "";
    state.typing[id] = true;
    req.updated = "刚刚";
    renderDrawer();
    const thread = document.getElementById("proto-thread");
    if (thread) thread.scrollTop = thread.scrollHeight;
    setTimeout(() => {
      delete state.typing[id];
      if (!getReq(id)) return;
      const after = chatFor(req);
      if (!after) return;
      after.messages.push({
        who: after.assistant, role: "assistant", time: "刚刚",
        text: after.kind === "se"
          ? `收到，已把「${text}」补进测试方案：更新了检查点与待确认边界，右侧预览已同步。还可以继续补充。`
          : `收到，已把「${text}」加入下一版原型，右侧预览已更新。还可以继续补充。`,
      });
      if (state.drawer === id) {
        renderDrawer();
        const th = document.getElementById("proto-thread");
        if (th) th.scrollTop = th.scrollHeight;
      }
      toast(after.kind === "se" ? "SE 测试方案助手已更新测试方案草稿" : "原型助手已更新一版草稿");
    }, 650);
  }

  function quickProto(text) {
    const input = document.getElementById("proto-input");
    if (!input) return;
    input.value = text;
    input.focus();
  }

  function toggleBot(runId) {
    for (const scope of ["local", "server"]) {
      const run = BOT_RUNS[scope].find((r) => r.id === runId);
      if (!run) continue;
      if (run.status === "running") { run.status = "paused"; toast("已暂停 · " + run.title); }
      else if (run.status === "paused" || run.status === "failed") {
        run.status = "running"; run.time = "00:05"; toast("已重新开始 · " + run.title);
      }
      break;
    }
    renderApp();
  }

  /* ---------- embedded legacy workbenches (all original features stay usable) ---------- */
  const LEGACY_META = {
    b09: { baseTitle: "B09 · WeLink 协作评审版", desc: "原版综合工作台 · 自动以宋宁（管理员）模拟登录，可在原版右上角切换成员" },
    c16: { baseTitle: "C16 · 交付工作台", desc: "交付专项工具原样内嵌 · 独立样例数据，不回写新版看板" },
  };
  let legacyTimer = null;

  function openLegacyView(key, target, title) {
    const meta = LEGACY_META[key];
    if (!meta) return;
    let bundles;
    try { bundles = JSON.parse(document.getElementById("legacy-bundles").textContent); } catch (err) { toast("原版功能包无法解析"); return; }
    if (!bundles || !bundles[key]) { toast("原版功能包缺失"); return; }
    state.legacy = { key, target: target || "", title: title || meta.baseTitle };
    legacyView.hidden = false;
    legacyTitle.textContent = title || meta.baseTitle;
    legacyDesc.textContent = meta.desc;
    clearInterval(legacyTimer);
    legacyFrame.onload = () => {
      legacyFrame.onload = null;
      wireLegacyNavigation(key, target);
    };
    legacyFrame.srcdoc = bundles[key];
    syncBodyLock();
  }

  function closeLegacyView() {
    clearInterval(legacyTimer);
    state.legacy = null;
    legacyView.hidden = true;
    legacyFrame.onload = null;
    legacyFrame.removeAttribute("srcdoc");
    legacyFrame.src = "about:blank";
    syncBodyLock();
  }

  function wireLegacyNavigation(key, target) {
    let phase = 0;
    let ticks = 0;
    clearInterval(legacyTimer);
    legacyTimer = setInterval(() => {
      ticks++;
      if (ticks > 100) { clearInterval(legacyTimer); return; }
      let doc;
      try { doc = legacyFrame.contentDocument; } catch (err) { clearInterval(legacyTimer); return; }
      if (!doc || !doc.body) return;
      try {
        if (key === "b09") {
          if (phase === 0) {
            const enter = doc.querySelector('#choose-person [data-member="enter"]');
            if (enter) { enter.click(); phase = 1; ticks = 0; }
            else if (doc.querySelector("[data-page]")) { phase = 1; ticks = 0; }
          } else if (phase === 1) {
            if (target) {
              const nav = doc.querySelector(`[data-page="${target}"]`);
              if (nav) { nav.click(); clearInterval(legacyTimer); phase = 2; }
            } else { clearInterval(legacyTimer); phase = 2; }
          }
        } else {
          if (target) {
            const nav = doc.querySelector(`[data-do="page:${target}"]`);
            if (nav) { if (nav.getAttribute("aria-current") !== "page") nav.click(); clearInterval(legacyTimer); }
          } else clearInterval(legacyTimer);
        }
      } catch (err) { clearInterval(legacyTimer); console.warn("legacy navigation failed", err); }
    }, 120);
  }

  function openTraceFor(id, step) {
    if (!getReq(id)) return;
    if (state.toolView) closeToolView();
    if (step) state.traceStep = step;
    if (state.drawer === id && !state.modal) {
      state.chatFor = null;
      state.drawerTab = "trace";
      renderDrawer();
    } else {
      if (state.modal) closeModal();
      openReq(id, "trace");
    }
  }

  function openChatFor(id) {
    const req = getReq(id);
    if (!req) return;
    if (state.modal) closeModal();
    if (state.toolView) closeToolView();
    state.chatFor = id;
    if (state.drawer === id) {
      state.drawerTab = "proto";
      renderDrawer();
    } else {
      openReq(id, "proto");
    }
  }

  // DSH 插件里点“对话”不应该停在假 chat：向宿主发出打开真实 DSH 会话的请求。
  // 独立打开 HTML（没有父窗口）时才退回页面内模拟对话，方便原型预览。
  function openConversationFor(id) {
    const req = getReq(id);
    if (!req) return;
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({
          type: "paymentgo:open-dsh-session",
          source: "paymentgo-redesign",
          reqId: req.id,
          title: req.title,
          sessionId: req.dshSessionId || null,
        }, "*");
        toast(`正在打开 ${req.id} 对应的 DSH 对话`);
        return;
      } catch (err) {
        console.warn("PaymentGo DSH bridge failed", err);
      }
    }
    openChatFor(id);
  }

  // 工作区对话 = 选择 DSH 工作区里的真实 Session（最近的或之前的），
  // 不再用固定 fallback 或页面内模拟原型对话顶替。
  function openWorkspaceConversationFor(id) {
    const req = getReq(id);
    if (id && !req) return;
    state.wsPickerFor = req ? req.id : "";
    state.modal = "workspace-session";
    renderModal();
  }

  function openDshSessionById(sessionId) {
    if (!sessionId) return;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: "paymentgo:open-dsh-session",
        source: "paymentgo-redesign",
        reqId: null,
        sessionId,
        title: sessionId,
      }, "*");
      toast("正在打开 DSH 对话…");
      return;
    }
    toast("独立 HTML 预览没有 DSH 宿主；请在 DSH 插件中打开该对话");
  }

  function saSelectedIds() {
    const valid = new Set((state.dshSessions || []).map((s) => s.id));
    return [...state.saSelected].filter((id) => valid.has(id));
  }

  function saModalError(id, text) {
    const el = document.getElementById(id);
    if (!el) { toast(text); return; }
    el.textContent = text;
    el.hidden = !text;
  }

  function refreshSaSelectionUI() {
    const sessions = Array.isArray(state.dshSessions) ? state.dshSessions : [];
    const selected = saSelectedIds();
    const running = sessions.filter((s) => s.running && state.saSelected.has(s.id)).length;
    const count = document.getElementById("sa-sel-count");
    if (count) count.textContent = `已选 ${selected.length} / ${sessions.length}`;
    const sendCount = document.getElementById("sa-send-count");
    if (sendCount) sendCount.textContent = String(selected.length);
    const stopCount = document.getElementById("sa-stop-count");
    if (stopCount) stopCount.textContent = String(running);
    for (const input of document.querySelectorAll("[data-sa-check]")) {
      const row = input.closest(".sa-pick");
      if (row) row.classList.toggle("selected", input.checked);
    }
  }

  function handleA2uiAction(action) {
    if (!action || typeof action !== "object") return;
    const { name, context = {} } = action;
    if (name === "drawer-tab") {
      if (context.tab) { state.drawerTab = context.tab; state.chatFor = context.tab === "proto" ? state.drawer : null; renderDrawer(); }
    } else if (name === "advance-stage") {
      advanceStage(context.id || state.drawer);
    } else if (name === "open-legacy") {
      openLegacyView(context.key, context.target, context.title);
    } else if (name === "open-req") {
      openReq(context.id, context.tab || "overview");
    } else if (name === "open-tool") {
      openToolView(context.id || state.drawer, context.kind, context.doc);
    } else if (name === "open-chat") {
      openConversationFor(context.id || state.drawer);
    } else if (name === "open-trace") {
      openTraceFor(context.id || state.drawer, context.step);
    } else if (name === "start-proto") {
      startProto(context.id || state.drawer);
    } else if (name === "trace-step") {
      if (context.step) { state.traceStep = context.step; renderDrawer(); }
    }
  }

  /* ---------- global events ---------- */
  document.addEventListener("click", (e) => {
    const a2 = e.target.closest("[data-a2ui-action]");
    if (a2) {
      let action;
      try { action = JSON.parse(a2.dataset.a2uiAction); } catch (err) { console.warn("bad A2UI action", err); return; }
      handleA2uiAction(action);
      return;
    }
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;

    if (action === "modal-backdrop") {
      if (e.target === el) closeModal();
      return;
    }

    switch (action) {
      case "nav": {
        state.page = el.dataset.page;
        closeDrawer();
        window.scrollTo(0, 0);
        renderApp();
        break;
      }
      case "portal-open": {
        const portal = portalById(el.dataset.id);
        if (!portal) break;
        if (!state.portalTabs.includes(portal.id)) state.portalTabs.push(portal.id);
        state.portalTab = portal.id;
        window.scrollTo(0, 0);
        renderApp();
        break;
      }
      case "portal-tab": {
        state.portalTab = el.dataset.id || "library";
        window.scrollTo(0, 0);
        renderApp();
        break;
      }
      case "portal-takeover": {
        const id = el.dataset.id || state.portalTab;
        if (!id) break;
        state.portalInputOwner[id] = "user";
        renderApp();
        toast("你已接管 · Agent 已暂停输入，不会抢回焦点");
        break;
      }
      case "portal-handback": {
        const id = el.dataset.id || state.portalTab;
        if (state.portalTab !== id) { toast("请在被接管的门户标签里确认交还"); break; }
        if (portalInputOwner(id) !== "user") break;
        state.portalInputOwner[id] = "agent";
        renderApp();
        toast("已交还给 Agent · Agent 的输入权已恢复；你再次输入会重新接管");
        break;
      }
      case "portal-close": {
        const id = el.dataset.id;
        state.portalTabs = state.portalTabs.filter((x) => x !== id);
        if (state.portalTab === id) state.portalTab = "library";
        delete state.portalInputOwner[id];
        delete state.portalDemoValue[id];
        renderApp();
        toast("已关闭门户标签");
        break;
      }
      case "portal-star": {
        const portal = portalById(el.dataset.id);
        if (!portal) break;
        portal.fav = !portal.fav;
        renderApp();
        toast(portal.fav ? `已收藏 ${portal.name}` : `已取消收藏 ${portal.name}`);
        break;
      }
      case "market-filter": state.marketFilter = el.dataset.cat || "全部"; renderApp(); break;
      case "market-clear-filters": state.marketFilter = "全部"; state.marketQuery = ""; renderApp(); break;
      case "market-detail": state.marketDetailId = el.dataset.id || null; state.modal = "market-detail"; renderModal(); break;
      case "market-toggle": {
        const plugin = MARKET_PLUGINS.find((x) => x.id === el.dataset.id);
        if (!plugin) break;
        const wasInstalled = state.marketInstalled.has(plugin.id);
        if (wasInstalled) state.marketInstalled.delete(plugin.id);
        else state.marketInstalled.add(plugin.id);
        renderApp();
        if (state.modal === "market-detail") renderModal();
        toast(wasInstalled ? `已卸载 ${plugin.name}（离线演示）` : `已安装 ${plugin.name}（离线演示）`);
        break;
      }
      case "portal-filter": state.portalFilter = el.dataset.cat || "全部"; renderApp(); break;
      case "portal-clear-filters": state.portalFilter = "全部"; state.portalQuery = ""; renderApp(); break;
      case "portal-add-open": {
        state.modal = "portal-add";
        renderModal();
        const input = document.getElementById("portal-add-name");
        if (input) input.focus();
        break;
      }
      case "portal-add-save": {
        const name = (document.getElementById("portal-add-name")?.value || "").trim();
        const url = (document.getElementById("portal-add-url")?.value || "").trim();
        const category = document.getElementById("portal-add-cat")?.value || "研发";
        const error = document.getElementById("portal-add-error");
        const fail = (msg) => { if (error) { error.hidden = false; error.textContent = msg; } };
        if (!name) { fail("请先填写门户名称"); break; }
        if (state.portals.some((p) => p.name === name)) { fail("快捷入口里已经有同名门户"); break; }
        state.portals.push({
          id: `custom-${Date.now()}`, name, category, desc: url ? `自定义 · ${url}` : "自定义门户",
          fav: false, accent: "#5b6b82", icon: "grid", url: url || "custom.local",
        });
        state.modal = null;
        renderModal();
        if (state.page === "portals") renderApp();
        toast(`已添加门户 · ${name}`);
        break;
      }
      case "portal-import-open": state.modal = "portal-import"; renderModal(); break;
      case "portal-import-one": {
        const found = PORTAL_IMPORTABLE.find((x) => x.name === el.dataset.name);
        if (!found) break;
        if (state.portals.some((p) => p.name === found.name)) { toast("这个门户已在快捷入口"); break; }
        state.portals.push({ ...found, id: `custom-${Date.now()}`, fav: false });
        state.modal = null;
        renderModal();
        if (state.page === "portals") renderApp();
        toast(`已导入门户 · ${found.name}`);
        break;
      }
      case "portal-group-open": {
        for (const id of ["wisedevops", "code", "testcases", "logs"]) {
          if (!state.portalTabs.includes(id)) state.portalTabs.push(id);
        }
        state.portalTab = "wisedevops";
        window.scrollTo(0, 0);
        renderApp();
        toast("已打开研发联调组 · 4 个门户");
        break;
      }
      case "portal-host-command": {
        const command = el.dataset.command || "";
        const label = el.dataset.label || command;
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: "paymentgo:host-command", source: "paymentgo-redesign", command, label }, "*");
          toast(`已交给 DSH 宿主 · ${label}`);
        } else {
          toast("DSH 宿主入口仅在 DSH 插件里可用");
        }
        break;
      }
      case "welink-thread": {
        state.welinkThreadId = el.dataset.id || "wl-gaoyuan";
        welinkThread(state.welinkThreadId).unread = 0;
        state.welinkDraft = "";
        renderApp();
        requestAnimationFrame(() => { const box = document.getElementById("welink-messages"); if (box) box.scrollTop = box.scrollHeight; });
        break;
      }
      case "welink-sync": {
        const fresh = WeLinkCLI.pullSince(state.welinkCursor);
        if (!fresh.length) { toast("已是最新 · 没有新的 WeLink 消息"); break; }
        const known = new Set(WELINK_MESSAGES.map((m) => m.id));
        let added = 0;
        let maxSeq = state.welinkCursor;
        for (const m of fresh) {
          if (known.has(m.id)) continue;
          known.add(m.id);
          WELINK_MESSAGES.push(m);
          added++;
          maxSeq = Math.max(maxSeq, Number(m.seq) || 0);
          if (m.threadId !== state.welinkThreadId) {
            const t = welinkThread(m.threadId);
            t.unread = (t.unread || 0) + 1;
          }
        }
        state.welinkCursor = maxSeq;
        renderApp();
        toast(added ? `已同步 ${added} 条新消息 · cursor #${maxSeq}；右侧出现新的待办候选` : "没有新的 WeLink 消息（已去重）");
        break;
      }
      case "welink-draft": {
        const t = welinkThread(state.welinkThreadId);
        state.welinkDraft = t.draft || "收到。";
        renderApp();
        requestAnimationFrame(() => document.getElementById("welink-input")?.focus());
        break;
      }
      case "welink-twin-reply": {
        const t = welinkThread(state.welinkThreadId);
        const text = (t.draft || "").trim();
        if (!text) { toast("当前对话没有可用的分身回复草稿"); break; }
        const blocked = twinReplyGuard(text);
        if (blocked) { toast(blocked); break; }
        WeLinkCLI.sendMessage({ threadId: t.id, text });
        state.welinkDraft = "";
        renderApp();
        requestAnimationFrame(() => { const box = document.getElementById("welink-messages"); if (box) box.scrollTop = box.scrollHeight; });
        toast(`分身已代你回复 ${t.name} · 依据本体与当前对话`);
        break;
      }
      case "welink-send": {
        const ta = document.getElementById("welink-input");
        const text = (ta?.value ?? state.welinkDraft).trim();
        if (!text) { toast("先写一句回复"); break; }
        const t = welinkThread(state.welinkThreadId);
        WeLinkCLI.sendMessage({ threadId: t.id, text });
        state.welinkDraft = "";
        renderApp();
        requestAnimationFrame(() => { const box = document.getElementById("welink-messages"); if (box) box.scrollTop = box.scrollHeight; });
        toast(`已通过 WeLink 助手回复 ${t.name} · 等待回执`);
        break;
      }
      case "welink-onto-accept": {
        const c = WELINK_ONTOLOGY_CANDIDATES.find((x) => x.id === el.dataset.id);
        if (!c) break;
        state.welinkOntologyDone[c.id] = "accepted";
        addOntologyFactFromWeLink(c);
        renderApp();
        toast(`已写入本体 · ${c.predicate} · 来源 WeLink`);
        break;
      }
      case "welink-onto-ignore": {
        state.welinkOntologyDone[el.dataset.id] = "ignored";
        renderApp();
        toast("已忽略这条本体候选");
        break;
      }
      case "welink-todo-add": {
        const c = WELINK_TODO_CANDIDATES.find((x) => x.id === el.dataset.id);
        if (!c) break;
        if (!PERSONAL_TODOS.some((t) => t.id === `wlt-${c.id}`)) {
          PERSONAL_TODOS.push({ id: `wlt-${c.id}`, title: c.title, meta: c.meta, tag: c.tag || "WeLink" });
        }
        state.welinkTodoDone[c.id] = true;
        renderApp();
        toast("已加入我的待办 · 来源 WeLink");
        break;
      }
      case "open-req": openReq(el.dataset.id); break;
      case "open-trace": {
        openTraceFor(el.dataset.id || state.drawer, el.dataset.step);
        break;
      }
      case "open-chat": {
        openConversationFor(el.dataset.id || state.drawer);
        break;
      }
      case "open-dsh-session": {
        openDshSessionById(el.dataset.sessionId);
        break;
      }
      case "trace-step": state.traceStep = el.dataset.step; renderDrawer(); break;
      case "open-tool": openToolView(el.dataset.id || state.drawer, el.dataset.kind, el.dataset.doc); break;
      case "close-tool-view": closeToolView(); break;
      case "tool-case": state.toolCase[el.dataset.id] = el.dataset.case; renderToolView(); break;
      case "close-drawer": closeDrawer(); break;
      case "drawer-tab": {
        state.drawerTab = el.dataset.tab;
        state.chatFor = el.dataset.tab === "proto" ? state.drawer : null;
        renderDrawer();
        break;
      }
      case "close-chat": state.chatFor = null; state.drawerTab = "work"; renderDrawer(); break;
      case "open-preset-info": {
        state.modal = "preset-info";
        renderModal();
        break;
      }
      case "preset-go": {
        const page = el.dataset.page || "board";
        closeModal();
        state.page = page;
        state.drawer = null;
        window.scrollTo(0, 0);
        renderApp();
        break;
      }
      case "preset-minimal": {
        closeModal();
        state.page = "board";
        state.view = "stage";
        state.filters = { q: "", business: "all", version: "all" };
        state.focus = true;
        state.drawer = null;
        window.scrollTo(0, 0);
        renderApp();
        toast("极简：只看需要你处理的事");
        break;
      }
      case "open-import": openModal("import"); break;
      case "open-new": openModal("new"); break;
      case "open-about": openModal("about"); break;
      case "open-attention-map": state.modal = "attention-map"; state.amQuadrant = "attn"; state.amReq = ""; renderModal(); break;
      case "open-board-dsl": state.modal = "board-dsl"; renderModal(); break;
      case "open-dsl-kit": state.modal = "dsl-kit"; renderModal(); break;
      case "close-modal": closeModal(); break;
      case "am-select-quadrant": {
        state.modal = "attention-map";
        state.amQuadrant = el.dataset.quadrant || "attn";
        state.amReq = "";
        renderModal();
        break;
      }
      case "am-select-req": {
        state.modal = "attention-map";
        state.amQuadrant = el.dataset.quadrant || "attn";
        state.amReq = el.dataset.id || "";
        renderModal();
        const picked = state.amReq;
        requestAnimationFrame(() => {
          const row = modalRoot.querySelector(`.am-req[data-req-row="${picked}"]`);
          if (row) row.scrollIntoView({ block: "nearest" });
        });
        break;
      }
      case "am-open-req": {
        const id = el.dataset.id;
        closeModal();
        openReq(id);
        break;
      }
      case "am-open-chat": {
        const id = el.dataset.id;
        closeModal();
        openConversationFor(id);
        break;
      }
      case "am-open-proto": {
        const id = el.dataset.id;
        closeModal();
        openChatFor(id);
        break;
      }
      case "am-open-workspace": {
        openWorkspaceConversationFor(el.dataset.id);
        break;
      }
      case "ws-session-pick": {
        const sessionId = el.dataset.sessionId;
        closeModal();
        openDshSessionById(sessionId);
        break;
      }
      case "am-back": {
        state.modal = "attention-map";
        renderModal();
        break;
      }
      case "sa-manager-open": {
        const valid = new Set((state.dshSessions || []).map((s) => s.id));
        state.saSelected = new Set([...state.saSelected].filter((id) => valid.has(id)));
        state.modal = "sa-manager";
        renderModal();
        break;
      }
      case "sa-source-filter": {
        state.saSourceFilter = el.dataset.source || "all";
        window.scrollTo(0, 0);
        renderApp();
        break;
      }
      case "sa-search-run": {
        const input = document.getElementById("sa-history-search");
        runSaHistorySearch(input ? input.value : state.saSearchQuery);
        break;
      }
      case "sa-search-clear": {
        state.saSearchQuery = "";
        state.saSearchResults = [];
        state.saSearchError = "";
        state.saSearchLoading = false;
        renderApp();
        break;
      }
      case "sa-active-hide": {
        const id = el.dataset.sessionId;
        if (id) {
          state.saActiveHidden.add(id);
          renderApp();
          toast("已从活跃对话移除 · Session 仍在 SuperAgent 列表里");
        }
        break;
      }
      case "sa-select-all": {
        state.saSelected = new Set((state.dshSessions || []).map((s) => s.id));
        renderModal();
        break;
      }
      case "sa-select-clear": {
        state.saSelected.clear();
        renderModal();
        break;
      }
      case "sa-send": {
        const text = (document.getElementById("sa-prompt")?.value || "").trim();
        const ids = saSelectedIds();
        if (!ids.length) { saModalError("sa-error", "先选择至少一个 SuperAgent。"); break; }
        if (!text) { saModalError("sa-error", "先写要派给它们的任务。"); break; }
        if (!(window.parent && window.parent !== window)) { saModalError("sa-error", "独立 HTML 预览没有 DSH 宿主，无法派任务。"); break; }
        closeModal();
        window.parent.postMessage({
          type: "paymentgo:superagent-command", source: "paymentgo-redesign", command: "prompt", ids,
          text: `【DSH SuperAgent 总管 · 用户分身派单】${SA_ONTOLOGY_BRIEF}\n任务：${text}`,
        }, "*");
        toast(`已交给 DSH SuperAgent 总管 · ${ids.length} 个 SuperAgent`);
        break;
      }
      case "sa-stop": {
        const ids = saSelectedIds().filter((id) => (state.dshSessions || []).some((s) => s.id === id && s.running));
        if (!ids.length) { saModalError("sa-error", "选中的 SuperAgent 里没有运行中的；先勾选运行中的那个。"); break; }
        if (!(window.parent && window.parent !== window)) { saModalError("sa-error", "独立 HTML 预览没有 DSH 宿主，无法停止。"); break; }
        closeModal();
        window.parent.postMessage({ type: "paymentgo:superagent-command", source: "paymentgo-redesign", command: "cancel", ids }, "*");
        toast(`已交给 DSH SuperAgent 总管 · 停止 ${ids.length} 个`);
        break;
      }
      case "sa-new-open": {
        state.modal = "sa-new";
        renderModal();
        break;
      }
      case "sa-create": {
        const text = (document.getElementById("sa-new-prompt")?.value || "").trim();
        if (!(window.parent && window.parent !== window)) { saModalError("sa-new-error", "独立 HTML 预览没有 DSH 宿主，无法新建 SuperAgent。"); break; }
        closeModal();
        window.parent.postMessage({
          type: "paymentgo:superagent-command", source: "paymentgo-redesign", command: "new",
          text: text ? `【DSH SuperAgent 总管 · 用户分身派单】${SA_ONTOLOGY_BRIEF}\n任务：${text}` : "",
        }, "*");
        toast("已交给 DSH SuperAgent 总管 · 新建一个 SuperAgent");
        break;
      }
      case "open-sa-ontology": {
        state.modal = "sa-ontology";
        renderModal();
        break;
      }
      case "ontology-chat-open": {
        ontologyChatInit();
        state.modal = "ontology-chat";
        renderModal();
        ontologyChatFollowUp();
        break;
      }
      case "ontology-chat-ask": {
        if (submitOntologyChat(el.dataset.text)) {
          state.modal = "ontology-chat";
          renderModal();
          ontologyChatFollowUp();
        }
        break;
      }
      case "ontology-chat-send": {
        const input = document.getElementById("ontology-chat-input");
        const text = input ? input.value : "";
        if (!text.trim()) { toast("先问一句，或者点上面的快捷问题"); break; }
        submitOntologyChat(text);
        state.modal = "ontology-chat";
        renderModal();
        ontologyChatFollowUp();
        break;
      }
      case "ontology-chat-commit": {
        const pending = state.ontologyChatPending;
        if (!pending) break;
        const group = SUPERAGENT_ONTOLOGY.groups.find((g) => g.key === pending.predicate.split(".")[0]);
        if (group && !group.facts.some((f) => f.p === pending.predicate && f.v === pending.value)) {
          group.facts.push({ p: pending.predicate, v: pending.value, src: "用户对话 · 刚刚" });
        }
        state.ontologyChatPending = "";
        state.ontologyChat.push({ role: "onto", text: `已写入本体：\n[${pending.predicate}] ${pending.value}\n来源：用户对话 · 刚刚`, time: "刚刚" });
        renderApp();
        renderModal();
        ontologyChatFollowUp();
        toast("已写入本体");
        break;
      }
      case "ontology-chat-discard": {
        state.ontologyChatPending = "";
        state.ontologyChat.push({ role: "onto", text: "好，这条不写入本体。", time: "刚刚" });
        renderModal();
        ontologyChatFollowUp();
        break;
      }
      case "ontology-action-discard": {
        state.ontologyPendingAction = null;
        state.ontologyChat.push({ role: "onto", text: "好，这个动作不执行。", time: "刚刚" });
        renderModal();
        ontologyChatFollowUp();
        break;
      }
      case "ontology-action-execute": {
        const action = state.ontologyPendingAction;
        if (!action) break;
        if (action.type === "welink-reply") {
          const blocked = twinReplyGuard(action.text);
          if (blocked) {
            state.ontologyPendingAction = null;
            state.ontologyChat.push({ role: "onto", text: blocked, time: "刚刚" });
            renderModal();
            ontologyChatFollowUp();
            break;
          }
          WeLinkCLI.sendMessage({ threadId: action.threadId, text: action.text });
          state.ontologyPendingAction = null;
          state.ontologyChat.push({ role: "onto", text: `已用 WeLink 助手代你回复「${action.threadName}」：\n“${action.text}”\n来源：用户分身本体 · 经你确认`, time: "刚刚" });
          renderApp();
          renderModal();
          ontologyChatFollowUp();
          toast(`分身已代你回复 ${action.threadName}`);
          break;
        }
        if (action.type === "new-superagent") {
          if (!(window.parent && window.parent !== window)) {
            state.ontologyPendingAction = null;
            state.ontologyChat.push({ role: "onto", text: "独立 HTML 预览没有 DSH 宿主，无法新建 SuperAgent；请在 DSH 插件里再试。", time: "刚刚" });
            renderModal();
            ontologyChatFollowUp();
            break;
          }
          const actionText = action.text || "";
          state.ontologyPendingAction = null;
          state.ontologyChat.push({ role: "onto", text: `已交给 DSH SuperAgent 总管：新建一个 SuperAgent${actionText ? `，首任务：${actionText}` : ""}。`, time: "刚刚" });
          window.parent.postMessage({ type: "paymentgo:superagent-command", source: "paymentgo-redesign", command: "new", text: actionText }, "*");
          renderModal();
          ontologyChatFollowUp();
          toast("分身已让总管新建一个 SuperAgent");
          break;
        }
        break;
      }
      case "back-to-assist": state.newFlow = null; state.modalError = ""; renderModal(); break;
      case "choose-assistant": state.newFlow = { kind: el.dataset.kind, draft: null }; state.modal = "new"; state.modalError = ""; renderModal(); { const t = document.getElementById("assistant-input"); if (t) t.focus(); } break;
      case "open-assistant": state.modal = "new"; state.newFlow = { kind: el.dataset.kind, draft: null }; state.modalError = ""; renderModal(); break;
      case "quick-fill": { const t = document.getElementById("assistant-input"); if (t) { t.value = el.dataset.text; t.focus(); } break; }
      case "generate-draft": generateDraft(); break;
      case "save-new-requirement": saveNewRequirement(); break;
      case "import-select-all": {
        if (state.selectedImport.size === IMPORT_POOL.length) state.selectedImport = new Set();
        else state.selectedImport = new Set(IMPORT_POOL.map((c) => c.id));
        renderModal();
        break;
      }
      case "import-selected": importSelected(); break;
      case "resize": break;
      case "set-view": state.view = el.dataset.view; renderApp(); break;
      case "reset-filters": resetFilters(); renderApp(); break;
      case "open-thread": openReq(el.dataset.id, "work"); break;
      case "start-proto": startProto(el.dataset.id); break;
      case "send-proto": sendProto(el.dataset.id); break;
      case "proto-quick": quickProto(el.dataset.text); break;
      case "set-variant": { state.variant[el.dataset.id] = +el.dataset.index; renderDrawer(); break; }
      case "plan-check": {
        const req = getReq(el.dataset.id);
        const idx = +el.dataset.index;
        if (!req || !Number.isFinite(idx)) break;
        const cur = planChecksFor(req)[idx];
        state.planChecks[req.id] = state.planChecks[req.id] || {};
        state.planChecks[req.id][idx] = !cur.checked;
        renderDrawer();
        break;
      }
      case "plan-scope": {
        const req = getReq(el.dataset.id);
        if (!req) break;
        const cur = planScopesFor(req).find((s) => s.key === el.dataset.key);
        if (!cur) break;
        state.planScopes[req.id] = state.planScopes[req.id] || {};
        state.planScopes[req.id][cur.key] = !cur.selected;
        renderDrawer();
        break;
      }
      case "proto-knob": {
        const req = getReq(el.dataset.id);
        const idx = +el.dataset.index;
        if (!req || !Number.isFinite(idx)) break;
        const cur = protoKnobsFor(req)[idx];
        if (!cur) break;
        state.protoKnobs[req.id] = state.protoKnobs[req.id] || {};
        state.protoKnobs[req.id][idx] = !cur.on;
        renderDrawer();
        break;
      }
      case "next-primary": {
        const req = getReq(el.dataset.id);
        if (!req) break;
        if (req.health === "attention") resolveAttention(req.id);
        else if (req.health === "blocked") blockedAction(req.id, "primary");
        break;
      }
      case "next-secondary": {
        const req = getReq(el.dataset.id);
        if (!req) break;
        if (req.health === "attention") secondaryAttention(req.id);
        else if (req.health === "blocked") blockedAction(req.id, "secondary");
        break;
      }
      case "bot-scope": state.botScope = el.dataset.scope; renderApp(); break;
      case "ops-tab": state.opsTab = el.dataset.tab; renderApp(); break;
      case "bot-toggle": toggleBot(el.dataset.run); break;
      case "set-default-model": {
        const m = MODELS.find((x) => x.id === el.dataset.model);
        if (!m) break;
        state.defaultModel = m.id;
        renderApp();
        toast(`已把 ${m.name} 设为默认模型 · 新请求生效`);
        break;
      }
      case "model-range": state.modelRange = el.dataset.range; renderApp(); break;
      case "reflow-confirm": state.caseFlow.stage = 1; renderApp(); toast("已保存到本机 · 8 条成功记录"); break;
      case "reflow-recheck": toast("已退回采集复核 · 等待补充回执后再确认"); break;
      case "reflow-submit": state.caseFlow.stage = 2; state.caseFlow.localOnly = false; renderApp(); toast("已提交团队大脑提炼"); break;
      case "reflow-local": state.caseFlow.localOnly = true; renderApp(); toast("已仅存本机 · 团队成员暂不可检索"); break;
      case "reflow-publish": state.caseFlow.stage = 3; state.caseFlow.skipped = false; renderApp(); toast("已审核通过并发布 C120 v3 · 已成为团队 few-shot"); break;
      case "reflow-withdraw": state.caseFlow.stage = 1; state.caseFlow.localOnly = false; renderApp(); toast("已撤回候选，返回本机案例"); break;
      case "reflow-adopt": state.caseFlow.stage = 4; state.caseFlow.skipped = false; renderApp(); toast("已采用方法 · 同事 B 复核新数据"); break;
      case "reflow-skip": state.caseFlow.skipped = true; renderApp(); toast("已跳过示例 · 成功记录数不变"); break;
      case "reflow-reopen": state.caseFlow.skipped = false; renderApp(); toast("已重新查看团队示例"); break;
      case "reflow-reset": state.caseFlow = { stage: 0, guide: false, localOnly: false, skipped: false, syncedAll: false }; renderApp(); toast("案例回流演练已重置"); break;
      case "reflow-sync-all": {
        const entries = localCaseEntries();
        const pendingCount = entries.filter((e) => !e.synced).length;
        if (!pendingCount) { toast("本地案例库已全部同步"); break; }
        const wasStage = state.caseFlow.stage;
        state.caseFlow.syncedAll = true;
        if (wasStage === 1) state.caseFlow.stage = 2;
        renderApp();
        toast(`已一键同步 ${pendingCount} 个本地案例到服务器${wasStage === 1 ? " · C120 进入审核" : ""}`);
        break;
      }
      case "reflow-case-open": {
        state.caseDetail = el.dataset.case;
        renderApp();
        requestAnimationFrame(() => document.getElementById("case-detail")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
        break;
      }
      case "open-legacy": openLegacyView(el.dataset.key, el.dataset.target, el.dataset.title); break;
      case "close-legacy": closeLegacyView(); break;
      case "open-tools-fallback": {
        closeModal();
        state.page = "tools";
        window.scrollTo(0, 0);
        renderApp();
        break;
      }
      case "stage-tool-flip": {
        const id = el.dataset.id || state.drawer;
        state.stageToolFlip[id] = !state.stageToolFlip[id];
        renderDrawer();
        break;
      }
      case "dsl-apply": applyDsl(el.dataset.id || state.drawer); break;
      case "dsl-reset": resetDsl(el.dataset.id || state.drawer); break;
      case "dsl-copy": {
        const editor = document.getElementById("dsl-editor");
        if (!editor) break;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(editor.value).then(() => toast("已复制 A2UI JSONL")).catch(() => toast("浏览器不允许剪贴板写入，请手动复制"));
        } else toast("浏览器不允许剪贴板写入，请手动复制");
        break;
      }
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.dataset.saCheck) {
      if (t.checked) state.saSelected.add(t.dataset.saCheck);
      else state.saSelected.delete(t.dataset.saCheck);
      refreshSaSelectionUI();
      return;
    }
    if (t.dataset.filter === "business") {
      state.filters.business = t.value;
      renderApp();
    } else if (t.dataset.filter === "version") {
      state.filters.version = t.value;
      renderApp();
    } else if (t.dataset.filter === "focus") {
      state.focus = t.checked;
      renderApp();
    } else if (t.dataset.importCheck) {
      const id = t.dataset.importCheck;
      if (t.checked) state.selectedImport.add(id);
      else state.selectedImport.delete(id);
      renderModal();
    } else if (t.dataset.todoCheck) {
      const id = t.dataset.todoCheck;
      if (t.checked) state.checkedTodos.add(id);
      else state.checkedTodos.delete(id);
      renderApp();
    } else if (t.dataset.reflowGuide !== undefined) {
      state.caseFlow.guide = t.checked;
      renderApp();
    }
  });

  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.id === "search-input") {
      state.filters.q = t.value;
      refreshBoardOnly();
    } else if (t.id === "portal-search-input") {
      state.portalQuery = t.value;
      refreshPortalGridOnly();
    } else if (t.id === "market-search-input") {
      state.marketQuery = t.value;
      refreshMarketGridOnly();
    } else if (t.dataset.portalDemoInput) {
      const id = t.dataset.portalDemoInput;
      state.portalDemoValue[id] = t.value;
      if (state.portalInputOwner[id] !== "user" && t.value.length > 0) {
        state.portalInputOwner[id] = "user";
        renderApp();
        toast("你一输入，就接管了这个门户。Agent 已暂停输入。");
        requestAnimationFrame(() => {
          const next = [...document.querySelectorAll("[data-portal-demo-input]")].find((n) => n.dataset.portalDemoInput === id);
          if (next) { next.focus(); try { next.setSelectionRange(next.value.length, next.value.length); } catch (error) { /* non-text input */ } }
        });
      }
    } else if (t.id === "welink-input") {
      state.welinkDraft = t.value;
    } else if (t.id === "sa-history-search") {
      state.saSearchQuery = t.value;
    }
  });

  document.addEventListener("keydown", (e) => {
    const target = e.target;
    const isTyping = target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
    if (e.key === "Escape") {
      if (state.toolView) { closeToolView(); return; }
      if (state.legacy) { closeLegacyView(); return; }
      if (state.modal) { closeModal(); return; }
      if (state.drawer) { closeDrawer(); return; }
    }
    if (!isTyping && e.key === "/") {
      if (state.page !== "board") { state.page = "board"; closeDrawer(); renderApp(); }
      const input = document.getElementById("search-input");
      if (input) { e.preventDefault(); input.focus(); }
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && target instanceof HTMLElement && target.classList.contains("portal-card")) {
      e.preventDefault();
      target.click();
      return;
    }
    if (target instanceof HTMLElement && target.id === "proto-input" && e.key === "Enter" && state.drawer) {
      e.preventDefault();
      sendProto(state.drawer);
      return;
    }
    if (target instanceof HTMLElement && target.id === "sa-history-search" && e.key === "Enter") {
      e.preventDefault();
      runSaHistorySearch(target.value);
      return;
    }
    if (target instanceof HTMLElement && target.id === "ontology-chat-input" && e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (submitOntologyChat(target.value)) {
        state.modal = "ontology-chat";
        renderModal();
        ontologyChatFollowUp();
      }
      return;
    }
    if (target instanceof HTMLElement && target.id === "assistant-input" && e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      generateDraft();
    }
  });

  overlay.addEventListener("click", closeDrawer);

  window.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || data.source !== "paymentgo-host") return;
    if (data.type === "paymentgo:superagent-result") {
      toast(data.message || "SuperAgent 总管已执行");
      return;
    }
    if (data.type === "paymentgo:session-search-result") {
      if (data.requestId !== state.saSearchRequestId) return;
      state.saSearchLoading = false;
      state.saSearchError = data.error ? String(data.error) : "";
      state.saSearchResults = Array.isArray(data.items) ? data.items : [];
      if (state.page === "dsh") renderApp();
      return;
    }
    if (data.type === "paymentgo:host-mode" && data.hostRail) {
      state.hostRail = true;
      document.documentElement.dataset.hostRail = "1";
      renderApp();
      return;
    }
    if (data.type === "paymentgo:navigate") {
      const pages = ["dsh", "board", "todos", "portals", "studio", "reflow", "ops"];
      state.page = pages.includes(data.page) ? data.page : "dsh";
      state.drawer = null;
      state.modal = null;
      renderModal();
      renderDrawer();
      window.scrollTo(0, 0);
      renderApp();
      return;
    }
    if (data.type !== "paymentgo:dsh-sessions") return;
    state.dshSessions = Array.isArray(data.sessions) ? data.sessions.filter((s) => s && typeof s.id === "string") : [];
    state.dshConnected = true;
    if (!state.dshFocusInitialized) {
      state.dshFocusInitialized = true;
      state.page = "dsh";
      state.drawer = null;
      state.modal = null;
      renderModal();
      renderDrawer();
      renderApp();
    } else if (state.page === "dsh") {
      renderApp();
    }
  });

  /* ---------- boot ---------- */
  if (window.parent && window.parent !== window) {
    try { window.parent.postMessage({ type: "paymentgo:ready", source: "paymentgo-redesign" }, "*"); } catch (err) { /* no host bridge */ }
  }
  renderApp();
})();
