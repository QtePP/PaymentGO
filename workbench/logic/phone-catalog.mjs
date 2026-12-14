/** Authoring data for the phone preview. Layout keys describe blocks from the local, inert catalog. */
export const phoneCatalog = {
  game: {
    name: "游戏推荐",
    icon: "gamepad-2",
    variants: ["正常落地", "点击未到达", "已下架"],
    selected: 0,
    labels: ["游戏推荐"],
    primary: "查看游戏详情",
    controls: ["展示游戏类型", "标注推荐来源"],
    note: "在推荐窗中打开游戏，查看点击目标与到达页。下架时保留原因，不再提供启动入口。",
    editor: "游戏名称",
    items: ["云屿拾光", "灯塔飞行记", "月色山谷"],
    layouts: [
      ["gameCover", "gameShelf"],
      ["gameCover", "gameShelf"],
      ["gameCover", "gameShelf"],
    ],
  },
  atomic: {
    name: "元服务",
    icon: "blocks",
    variants: ["正常打开", "失败兜底", "恢复"],
    selected: 0,
    labels: ["常用元服务"],
    primary: "打开元服务",
    controls: ["显示服务摘要", "展示入口来源"],
    note: "服务失败时保留当前卡片。可以重试，或在手机里模拟恢复后再次打开。",
    editor: "元服务名",
    value: "晨风巴士",
    layouts: [
      ["quickCard", "quickTip"],
      ["quickCard", "quickTip"],
      ["quickCard", "quickTip"],
    ],
  },
  feed: {
    name: "内容分发",
    icon: "newspaper",
    variants: ["同内容多位置", "切换到 B", "详情入口"],
    selected: 0,
    labels: ["今日精选"],
    primary: "查看内容详情",
    controls: ["标注推荐位置", "显示内容编号"],
    note: "两个位置可指向同一篇内容。切换到 B 后再打开详情，检查所选位置和文章是否对应。",
    editor: "内容标题",
    items: ["沿着海岸等日出", "山林里的慢行小径"],
    layouts: [
      ["storyCover", "storySelector"],
      ["storyCover", "storySelector"],
      ["storySelector", "storyCover"],
    ],
  },
  risk: {
    name: "登录确认",
    variants: ["强提醒", "分级提醒", "延迟确认"],
    selected: 1,
    controls: ["标注风险等级", "显示设备和时间"],
    note: "高风险始终需要强确认。分级和延迟方案只演示中风险场景。",
    labels: ["本次登录需要确认", "是你本人在登录吗？", "请查看登录提醒"],
    primary: "是本人",
  },
  commute: {
    name: "通勤时效",
    variants: ["正常", "缓存 4 分钟", "刚好到期"],
    selected: 1,
    controls: ["显示更新时间", "显示下一班地铁"],
    note: "超过有效期时隐藏预计时长。点手机里的刷新按钮，查看恢复联网后的卡片。",
    labels: ["上班路况"],
    primary: "刷新路况",
  },
  coupon: {
    name: "领券重试",
    variants: ["弹窗重试", "内联重试"],
    selected: 1,
    controls: ["解释领券失败原因", "模拟重试仍然失败"],
    initial: [true, false],
    note: "支付已经完成。仅重试领券，避免用户误以为要再次付款。",
    labels: ["优惠券领取失败"],
    primary: "重新领券",
  },
  price: {
    name: "券后价",
    variants: ["单券展开", "券包折叠", "金额明细优先"],
    selected: 1,
    controls: ["显示优惠总额", "显示原价"],
    note: "只调整展示顺序。三种方案的实付金额和优惠计算保持一致。",
    labels: ["支付成功"],
    primary: "查看账单",
  },
  travel: {
    name: "钱包乘车",
    icon: "train-front",
    variants: ["日常通行", "离线可用", "待补登"],
    selected: 1,
    controls: ["显示乘车记录", "提示补登入账"],
    note: "切到离线场景，点屏幕内的按钮模拟联网，再核对同一次乘车的补登结果。",
    labels: ["乘车码"],
    primary: "查看乘车记录",
    editor: "途经站点",
    items: ["市民中心", "滨江公园", "软件园"],
    layouts: [
      ["pass", "route", "hint"],
      ["pass", "hint", "route"],
      ["route", "pass", "hint"],
    ],
  },
  ledger: {
    name: "钱包余额",
    icon: "wallet",
    variants: ["合并通知", "流水明细", "信息隐藏"],
    selected: 0,
    controls: ["显示余额", "显示变动时间"],
    note: "点一笔流水查看明细。关闭余额显示后，预览和详情都会隐藏金额。",
    labels: ["钱包余额"],
    primary: "查看详情",
    editor: "变动说明",
    items: ["地铁出行", "便利店", "余额转入"],
    layouts: [
      ["balance", "summary", "transactions", "disclosure"],
      ["balance", "transactions"],
      ["balance", "transactions"],
    ],
  },
  service: {
    name: "服务分发",
    icon: "layout-grid",
    variants: ["快捷宫格", "服务列表", "单卡直达"],
    selected: 0,
    controls: ["显示服务推荐", "保留返回入口"],
    note: "可调整服务名称和顺序。在手机里选中一个入口，再查看实际落地页。",
    editor: "服务顺序",
    items: ["乘车码", "查快递", "停车缴费", "看账单", "天气", "更多服务"],
    primary: "进入服务",
    layouts: [
      ["services", "recommend"],
      ["recommend", "serviceList"],
      ["spotlight", "services"],
    ],
  },
  theme: {
    name: "公共组件",
    icon: "component",
    variants: ["浅色外观", "深色外观", "大字阅读"],
    selected: 0,
    controls: ["保留辅助文案", "显示快捷选项"],
    note: "在三种外观下检查组件可读性、标题换行和点击区域。",
    primary: "应用外观",
    editor: "选项",
    items: ["跟随系统", "增大文字", "高对比度"],
    layouts: [
      ["appearance", "settings"],
      ["appearance", "settings"],
      ["settings", "appearance"],
    ],
  },
  notice: {
    name: "通知中心",
    icon: "bell",
    variants: ["消息折叠", "逐条展示", "静默提醒"],
    selected: 0,
    controls: ["显示发送时间", "保留消息摘要"],
    note: "折叠态可以展开。选中一条消息标为已读，返回后检查剩余未读数量。",
    editor: "通知标题",
    items: ["服务卡片更新", "账单已生成", "订阅提醒"],
    primary: "标为已读",
    layouts: [
      ["notificationHead", "notifications", "disclosure"],
      ["notifications", "notificationHead"],
      ["notificationHead", "quiet", "notifications"],
    ],
  },
  refund: {
    name: "退款进度",
    icon: "rotate-ccw",
    variants: ["原路退回", "重试中", "已到账"],
    selected: 1,
    controls: ["显示处理时间", "展示退款编号"],
    note: "重试始终沿用原退款号。点击查询可核对同一编号是否只出现一条入账记录。",
    labels: ["退款进度"],
    primary: "查询退款",
    editor: "退款金额",
    value: "81.00",
    layouts: [
      ["amount", "timeline", "identifier"],
      ["amount", "identifier", "timeline"],
      ["amount", "timeline", "identifier"],
    ],
  },
  metrics: {
    name: "运营核验",
    icon: "activity",
    variants: ["趋势概览", "对照明细", "异常定位"],
    selected: 0,
    controls: ["展示预期值", "标记差异"],
    note: "修改采样点可更新走势图。点击核对明细，定位与首个样本不同的数值。",
    primary: "核对明细",
    editor: "采样序列",
    items: ["8", "8", "6", "7", "8", "8"],
    numeric: true,
    layouts: [
      ["metric", "trend", "delta"],
      ["metric", "sampleList"],
      ["delta", "sampleList", "trend"],
    ],
  },
  parking: {
    name: "停车服务",
    icon: "car-front",
    variants: ["计费中", "即将到期", "已离场"],
    selected: 0,
    controls: ["显示停车地点", "突出计费时长"],
    note: "选择不同的停车状态，查看计时、临期提示和离场后的反馈。",
    primary: "查看停车记录",
    editor: "停车位置",
    value: "中心广场 · B2 区",
    layouts: [
      ["parkingTicket", "duration"],
      ["duration", "parkingTicket"],
      ["parkingTicket", "archived"],
    ],
  },
  departure: {
    name: "出行日程",
    icon: "bus-front",
    variants: ["出发提醒", "候车信息", "紧凑时刻表"],
    selected: 0,
    controls: ["显示上车地点", "附带拥挤度"],
    note: "点选不同班次，在出发前添加提醒。班次顺序和时间可编辑。",
    primary: "设置提醒",
    editor: "出发时刻",
    items: ["08:45", "09:12", "09:30"],
    layouts: [
      ["departure", "times", "crowding"],
      ["crowding", "departure", "times"],
      ["times", "departure"],
    ],
  },
  glance: {
    name: "负一屏卡片",
    icon: "panels-top-left",
    variants: ["首屏推荐", "紧凑排列", "展开详情"],
    selected: 0,
    controls: ["展示下一日程", "显示服务说明"],
    note: "切换卡片大小，在屏幕内查看内容层级和快捷操作。",
    primary: "打开卡片",
    editor: "快捷操作",
    items: ["查看详情", "订阅提醒", "管理卡片"],
    layouts: [
      ["weather", "focus", "calendar"],
      ["focus", "weather"],
      ["weather", "focus", "quickLinks"],
    ],
  },
  invoice: {
    name: "电子票据",
    icon: "file-text",
    variants: ["个人抬头", "企业抬头", "开票记录"],
    selected: 0,
    controls: ["保留抬头选择", "显示票据金额"],
    note: "切换抬头检查开票摘要。只使用虚构样例，不填写真实税号或联系方式。",
    primary: "预览票据",
    editor: "抬头名称",
    items: ["个人", "示例科技有限公司"],
    layouts: [
      ["bill", "identities"],
      ["identities", "bill"],
      ["bill", "archived"],
    ],
  },
  payment: {
    name: "收银结果",
    icon: "credit-card",
    variants: ["支付结果", "账单明细", "优惠失效"],
    selected: 0,
    controls: ["显示支付方式", "附上优惠说明"],
    note: "比较不同金额层级和优惠不可用时的提示。演练不会操作真实交易。",
    primary: "查看订单",
    editor: "实付金额",
    value: "81.00",
    layouts: [
      ["receipt", "paymentMeta"],
      ["paymentMeta", "receipt", "handoff"],
      ["receipt", "offerExpired", "paymentMeta"],
    ],
  },
  limit: {
    name: "交易提醒",
    icon: "shield-check",
    variants: ["限额说明", "安全复核", "待处理"],
    selected: 0,
    controls: ["说明触发原因", "展示处理建议"],
    note: "检查限额原因、待处理状态与下一步建议。预览不改变任何真实交易规则。",
    primary: "查看处理建议",
    editor: "处理说明",
    value: "请核对本次操作的设备和金额。",
    layouts: [
      ["warning", "reason"],
      ["reason", "warning"],
      ["warning", "archived"],
    ],
  },
  generic: {
    name: "通用信息",
    variants: ["紧凑卡片", "详情页"],
    selected: 0,
    controls: ["显示说明", "显示取消入口"],
    note: "点主按钮或取消入口，检查当前需求在不同布局下的反馈。",
    primary: "确认",
  },
};

// Existing saved demos may only carry their old identifier and no semantic attributes.
const legacy = { "PG-243": "risk", "PG-242": "coupon", "PG-247": "price", "PG-248": "commute" };
const intents = [
  ["atomic", /元服务|轻服务入口/],
  ["game", /游戏推荐|推荐游戏|游戏分发|小游戏|游戏卡片|游戏中心|游戏落地/],
  ["feed", /内容分发|内容去重|资讯推荐|内容推荐|资讯卡片|文章推荐/],
  ["refund", /退款|退回原路|原路退回|退款号/],
  ["parking", /停车|车位|驻车/],
  ["invoice", /发票|票据|抬头|开票/],
  ["metrics", /埋点|打点|曝光去重|漏报|运营指标|转化率|上报序列|APITest|测试设计|用例导入|测试平台/i],
  ["risk", /登录|登入|异地认证/],
  ["limit", /限额|风险|大额交易|设备指纹|风控/],
  ["travel", /乘车码|地铁码|公交卡|刷码|补登/],
  ["ledger", /余额|交易明细|收支/],
  ["theme", /暗色|主题|组件跨项目|门户标签|无障碍/],
  ["notice", /通知|消息折叠|免打扰|静默提醒|弹窗/],
  ["coupon", /领券|领.*优惠券|优惠券领取/],
  ["price", /券后价|实付价|多券/],
  ["departure", /地铁拥挤|班车|公交线路|发车|列车|出发时刻|候车|通勤预约/],
  ["commute", /通勤|路况|上班路线/],
  ["service", /服务分发|服务推荐|快捷入口|宫格|搜索词/],
  ["payment", /支付结果|收银|实付金额|优惠失败/],
  ["glance", /负一屏|桌面卡片|小组件|日程/],
];
const defaults = {
  游戏: "game",
  元服务: "atomic",
  内容分发: "feed",
  钱包: "ledger",
  公共: "notice",
  服务分发: "service",
  风控: "limit",
  支付结果: "payment",
  支付业务: "payment",
  负一屏: "glance",
  测试平台: "metrics",
};

function infer(req) {
  const title = req.title || "";
  const content = [req.summary, ...(req.acceptance || [])].join(" ");
  const fromTitle = intents.find(([, rule]) => rule.test(title))?.[0];
  const fromBrief = intents.find(([, rule]) => rule.test(content))?.[0];
  const context = Object.hasOwn(defaults, req.service)
    ? defaults[req.service]
    : Object.hasOwn(defaults, req.business)
      ? defaults[req.business]
      : null;
  if (fromTitle === "glance" && ["game", "atomic", "feed"].includes(fromBrief)) return fromBrief;
  return fromTitle || fromBrief || (Object.hasOwn(legacy, req.id) ? legacy[req.id] : null) || context || "generic";
}

export function phoneProfile(req, proto) {
  const picked = proto?.scene;
  const key = Object.hasOwn(phoneCatalog, picked) ? picked : infer(req);
  const spec = phoneCatalog[key];
  const variant = spec.variants.indexOf(proto?.variant);
  return { ...spec, key, index: variant < 0 ? spec.selected : variant };
}

export const topicOf = (req) => req.title?.split(" · ").at(-1) || "服务详情";
const splitItems = (text) =>
  text
    .split(/[，、,；;\n]/u)
    .map((x) => x.trim())
    .filter(Boolean);

export function phoneData(req, proto, spec) {
  const text = proto.content?.trim();
  const content = [req.title, req.summary, ...(req.acceptance || [])].join(" ");
  if (spec.items) {
    let initial = spec.items;
    const times = content.match(/(?:[01]?\d|2[0-3]):[0-5]\d/g);
    if (spec.key === "departure" && times?.length) initial = [...new Set(times)];
    else if (spec.key === "service" && /首绑|绑卡/.test(content))
      initial = ["绑定新卡", "乘车码", "查快递", "停车缴费", "看账单", "更多服务"];
    else if (["service", "notice", "glance"].includes(spec.key)) {
      const list = content.match(/(?:入口|服务|通知|快捷操作|标题)[：:]\s*([^。\n]+)/u);
      if (list && splitItems(list[1]).length > 1) initial = splitItems(list[1]);
      else if (spec.key === "notice") initial = [topicOf(req), ...spec.items.slice(1)];
    }
    if (spec.numeric) {
      const samples = content.match(/(?:样本|采样|实报|序列)[：:]\s*([0-9，、, ]+)/u);
      if (samples) initial = splitItems(samples[1]);
    }
    const items = splitItems(text || initial.join("、"))
      .slice(0, 6)
      .map((x) => x.slice(0, 20));
    return { initial: initial.slice(0, 6).join("、"), items: items.length ? items : initial.slice(0, 6) };
  }
  const amount = spec.key === "refund" || spec.key === "payment";
  const initial = amount
    ? content.match(
        /(?:退款|入账|实付|支付|¥|￥)\s*(?:金额)?\s*(?:为)?\s*[¥￥]?\s*(\d{1,7}(?:\.\d{1,2})?)\s*(?:元|[，。、\s])/u,
      )?.[1] || spec.value
    : spec.value;
  return { initial, value: text || initial };
}
