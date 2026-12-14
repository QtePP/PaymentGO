import { cacheLimit, durationLabel } from "../logic/limits.mjs";
import { phoneCatalog, phoneProfile, phoneData, topicOf } from "../logic/phone-catalog.mjs";
import { box, row, col, txt, title, ico, tag, btn, field, select, check, head, tap, node } from "./dsl.mjs";

export const prototypeIcons = [
  "message-square",
  "save",
  "rotate-ccw",
  "shield-check",
  "car-front",
  "circle-check",
  "circle-alert",
  "ticket",
  "layout-template",
  "chevron-down",
  "chevron-up",
  "cloud-off",
  "signal",
  "battery-full",
  "train-front",
  "wifi",
  "clock-3",
  "file-text",
  "wallet",
  "layout-grid",
  "bell",
  "activity",
  "bus-front",
  "panels-top-left",
  "credit-card",
  "map-pin",
  "package",
  "parking-circle",
  "sun",
  "arrow-up",
  "arrow-down",
  "list-ordered",
  "chevron-right",
  "eye-off",
  "arrow-up-right",
  "calendar-days",
  "moon",
  "component",
  "gamepad-2",
  "blocks",
  "newspaper",
  "orbit",
  "mountain",
  "bird",
  "waves",
  "trees",
  "route",
  "arrow-left",
  "circle",
  "pencil",
];

const defaults = (req, proto) => {
  const { variants, labels, primary, layouts } = phoneProfile(req, proto);
  return {
    caption: labels?.[variants.indexOf(proto.variant)] || labels?.[0] || (layouts ? topicOf(req) : req.title),
    cta: primary,
  };
};
const matches = (req, proto) => proto?.reqId === req.id && proto?.workspaceId === req.workspaceId;
const snapshot = ({ variant, options, caption, cta, scene = "auto", content = "", orders = {} }) => ({
  orders: structuredClone(orders),
  variant,
  options: [...options],
  caption,
  cta,
  scene,
  content,
});
const same = (a, b) =>
  a.variant === b.variant &&
  JSON.stringify(a.orders || {}) === JSON.stringify(b.orders || {}) &&
  (a.scene || "auto") === (b.scene || "auto") &&
  (a.content || "") === (b.content || "") &&
  a.cta === b.cta &&
  a.caption === b.caption &&
  a.options.every((v, i) => v === b.options[i]);
const dirty = (proto) => !same(proto, proto.editions[proto.activeVersion - 1]);

/** A workspace owns its draft, version history and transient phone state. */
export function initPrototype(req) {
  const profile = phoneProfile(req);
  const draft = {
    scene: "auto",
    orders: {},
    content: "",
    variant:
      profile.key === "payment" && /优惠失败|优惠失效/.test(req.title)
        ? "优惠失效"
        : profile.variants[profile.selected],
    options: [...(profile.initial || [true, true])],
    caption: "",
    cta: "",
  };
  return {
    reqId: req.id,
    workspaceId: req.workspaceId,
    ...draft,
    editions: [snapshot(draft)],
    activeVersion: 1,
    selectedVersion: 1,
    step: "initial",
    expanded: null,
  };
}

function resetPreview(proto) {
  proto.step = "initial";
  proto.expanded = null;
  proto.pick = null;
  proto.read = [];
}
function saveVersion(proto) {
  proto.editions.push(snapshot(proto));
  proto.activeVersion = proto.editions.length;
  proto.selectedVersion = proto.activeVersion;
}
function restoreVersion(proto) {
  const version = proto.selectedVersion;
  const edition = proto.editions[version - 1];
  if (!edition || same(proto, edition)) return;
  const preserve = dirty(proto);
  if (preserve) saveVersion(proto);
  Object.assign(proto, snapshot(edition), { activeVersion: version, selectedVersion: version, arranging: false });
  resetPreview(proto);
  return (preserve ? `草稿已另存为 v${proto.editions.length}，` : "") + `已恢复原型 v${version}`;
}
function edit(proto, key, text) {
  proto[key] = text;
  resetPreview(proto);
}

const limits = { caption: 36, cta: 16, content: 100 };

function chooseScene(req, proto, scene) {
  if ((scene !== "auto" && !Object.hasOwn(phoneCatalog, scene)) || scene === (proto.scene || "auto")) return false;
  const previous = phoneProfile(req, proto);
  proto.scene = scene;
  const profile = phoneProfile(req, proto);
  proto.arranging = false;
  if (previous.key !== profile.key) {
    proto.variant = profile.variants[profile.selected];
    proto.options = [...(profile.initial || [true, true])];
    proto.content = "";
    resetPreview(proto);
  }
  return true;
}

/** Only changes the explicitly chosen workspace. Context values originate in the catalog. */
export function prototypeAction(req, proto, name, context = {}) {
  if (!matches(req, proto)) return "工作区已切换，请重新打开当前原型";
  const profile = phoneProfile(req, proto);
  if (
    isHiBoard(profile.key) &&
    ["proto.primary", "proto.cover", "proto.retry", "proto.recover", "proto.switch"].includes(name)
  ) {
    if (validateContent(req, proto, profile)) return validateContent(req, proto, profile);
    return touchCard(req, proto, profile, name, context);
  }
  switch (name) {
    case "proto.arrange":
      proto.arranging = !proto.arranging;
      break;
    case "proto.move": {
      const { token, index, delta } = context;
      if (!profile.layouts || token !== layoutKey(profile) || !Number.isInteger(index) || ![-1, 1].includes(delta))
        return;
      const blocks = blockList(profile, proto).slice();
      const to = index + delta;
      if (!blocks[index] || !blocks[to]) return;
      [blocks[index], blocks[to]] = [blocks[to], blocks[index]];
      proto.orders ??= {};
      if (blocks.join(",") === profile.layouts[profile.index].join(",")) delete proto.orders[token];
      else proto.orders[token] = blocks;
      resetPreview(proto);
      break;
    }
    case "proto.order": {
      if (profile.layouts && proto.orders) delete proto.orders[layoutKey(profile)];
      resetPreview(proto);
      break;
    }
    case "proto.variant":
      if (profile.variants.includes(context.variant)) edit(proto, "variant", context.variant);
      break;
    case "proto.pick": {
      if (
        context.workspace &&
        (context.workspace !== req.workspaceId || context.req !== req.id || context.variant !== proto.variant)
      )
        return;
      const items = phoneData(req, proto, profile).items;
      if (Number.isInteger(context.index) && items?.[context.index] && proto.step === "initial") {
        proto.pick = context.index;
      }
      break;
    }
    case "proto.read": {
      const items = phoneData(req, proto, profile).items;
      if (profile.key === "notice" && Number.isInteger(context.index) && items?.[context.index]) {
        proto.read ??= [];
        if (!proto.read.includes(context.index)) proto.read.push(context.index);
      }
      break;
    }
    case "proto.toggle":
      if ([0, 1].includes(context.index)) {
        proto.options[context.index] = !proto.options[context.index];
        resetPreview(proto);
      }
      break;
    case "proto.field": {
      const { field, value } = context;
      if (typeof value !== "string") return;
      if (field === "proto.scene") chooseScene(req, proto, value);
      if (field === "proto.version") {
        const selection = Number(value);
        if (Number.isInteger(selection) && selection > 0 && selection <= proto.editions.length)
          proto.selectedVersion = selection;
      }
      for (const [key, limit] of Object.entries(limits)) {
        if (field === "proto." + key) edit(proto, key, value.slice(0, limit));
      }
      break;
    }
    case "proto.save":
      if (validateContent(req, proto, profile)) return validateContent(req, proto, profile);
      if (!dirty(proto)) return "已是当前版本";
      saveVersion(proto);
      return `原型 v${proto.activeVersion} 已保存`;
    case "proto.restore":
      return restoreVersion(proto);
    case "proto.details":
      if (profile.key === "price") proto.expanded = !(proto.expanded ?? proto.variant !== "券包折叠");
      else if (profile.key === "ledger" || profile.key === "notice") proto.expanded = !proto.expanded;
      break;
    case "proto.primary":
      if (profile.editor && validateContent(req, proto, profile)) return validateContent(req, proto, profile);
      proto.step = profile.key === "coupon" && proto.options[1] ? "retry" : "done";
      break;
    case "proto.cancel":
      proto.step = "cancelled";
      break;
    case "proto.reset":
      if (context.preserve && isHiBoard(profile.key)) {
        if (context.workspace === req.workspaceId && context.req === req.id && context.stage === proto.step)
          proto.step = "initial";
      } else resetPreview(proto);
      break;
  }
}

/** Only accept a bounded local edit or one of this requirement's named variants. */
export function applyPrototypeHint(req, proto, text) {
  if (!matches(req, proto) || typeof text !== "string") return null;
  const hint = text.trim().replace(/。$/u, "");
  const named = /^(?:请)?(?:切换场景到|改用场景|场景切到)(.+)$/u.exec(hint);
  if (named) {
    const pair = Object.entries(phoneCatalog).find(([, p]) => p.name === named[1].trim());
    return pair && chooseScene(req, proto, pair[0]) ? "已切换到" + pair[1].name : null;
  }
  const choice =
    /^(?:请)?(?:切到|切换到|切换为|改用|采用|选择)(?:方案)?\s*[“「"]?([^”」"]+?)[”」"]?(?:方案)?$/u.exec(hint);
  if (choice && phoneProfile(req, proto).variants.includes(choice[1]) && choice[1] !== proto.variant) {
    edit(proto, "variant", choice[1]);
    return `原型已切换到「${proto.variant}」`;
  }
  const copy =
    /^(?:请)?(?:把|将)?(?:页面)?(主按钮|按钮|标题)(?:文案|文字)?\s*(?:改为|改成|设置为|设为|换成)\s*(.+)$/u.exec(
      hint,
    );
  if (!copy) return null;
  const key = copy[1] === "标题" ? "caption" : "cta";
  const value = copy[2]
    .trim()
    .replace(/^(?:“(.+)”|「(.+)」|"(.+)")$/u, "$1$2$3")
    .trim();
  if (
    !value ||
    value.length > limits[key] ||
    /[“”「」"\r\n]/u.test(value) ||
    value === (proto[key] || defaults(req, proto)[key])
  )
    return null;
  edit(proto, key, value);
  return `${key === "caption" ? "标题" : "主按钮文案"}已改为「${value}」`;
}

const partNames = {
  gameCover: "推荐封面",
  gameShelf: "同栏游戏",
  quickCard: "服务卡片",
  quickTip: "服务说明",
  storyCover: "内容推荐卡",
  storySelector: "切换位置",
  pass: "乘车凭证",
  route: "行程",
  hint: "补登说明",
  balance: "余额",
  summary: "变动概览",
  transactions: "变动明细",
  disclosure: "展开按钮",
  services: "服务宫格",
  spotlight: "主服务",
  recommend: "推荐服务",
  serviceList: "服务列表",
  appearance: "主题样式",
  settings: "快捷选项",
  notifications: "通知列表",
  notificationHead: "通知摘要",
  quiet: "静默提示",
  amount: "退款金额",
  timeline: "退款进度",
  identifier: "退款编号",
  metric: "最新采样",
  trend: "趋势曲线",
  delta: "差异提示",
  sampleList: "采样明细",
  parkingTicket: "停车凭证",
  duration: "停放时长",
  archived: "状态提示",
  departure: "班次信息",
  times: "发车时刻",
  crowding: "拥挤度",
  weather: "天气",
  focus: "主卡片",
  calendar: "日程",
  quickLinks: "快捷操作",
  identities: "抬头选择",
  bill: "票据",
  receipt: "支付结果",
  paymentMeta: "支付明细",
  handoff: "账单入口",
  offerExpired: "过期说明",
  warning: "安全提醒",
  reason: "处理建议",
};
const layoutKey = (spec) => spec.key + "-" + spec.index;
function blockList(spec, proto) {
  const original = spec.layouts[spec.index];
  const order = proto.orders?.[layoutKey(spec)];
  if (!Array.isArray(order) || order.length !== original.length || !original.every((key) => order.includes(key)))
    return original;
  return order;
}
function layoutControls(profile, proto) {
  if (!profile.layouts) return null;
  const list = blockList(profile, proto);
  const token = layoutKey(profile);
  return col(
    "gap6",
    row(
      "between wrap",
      btn(proto.arranging ? "完成排序" : "调整区块顺序", "proto.arrange", {}, "btn sm quiet", "list-ordered", {
        expanded: !!proto.arranging,
      }),
      proto.orders?.[token] && btn("恢复默认顺序", "proto.order", {}, "btn quiet sm", "rotate-ccw"),
    ),
    proto.arranging &&
      list.map((part, index) =>
        row(
          "proto-block-row",
          txt(partNames[part], "grow small strong"),
          [-1, 1].map((delta) =>
            btn(
              "",
              "proto.move",
              { token, index, delta },
              "btn sm quiet",
              delta === -1 ? "arrow-up" : "arrow-down",
              {
                disabled: !list[index + delta],
                label: (delta === -1 ? "上移" : "下移") + partNames[part],
              },
            ),
          ),
        ),
      ),
  );
}
function optionsView(req, proto) {
  const profile = phoneProfile(req, proto);
  const placeholder = defaults(req, proto);
  const selected = proto.editions[proto.selectedVersion - 1];
  return col(
    "proto-editor gap16",
    col(
      "gap6",
      row(
        "proto-input",
        txt("原型场景", "sub small"),
        select(
          "proto.scene",
          proto.scene || "auto",
          [
            ["auto", "自动匹配 · " + phoneProfile(req).name],
            ...Object.entries(phoneCatalog).map(([id, scene]) => [id, scene.name]),
          ],
          "原型场景",
          { cls: "grow" },
        ),
      ),
      txt("可切换场景。切换后保留标题和主按钮文案。", "muted small"),
    ),

    col(
      "gap8",
      title("方案", 3),
      row(
        "wrap gap6 proto-choices",
        profile.variants.map((variant) =>
          btn(variant, "proto.variant", { variant }, "btn proto-choice", "", {
            pressed: proto.variant === variant,
          }),
        ),
      ),
      txt(profile.note, "small muted proto-note"),
      layoutControls(profile, proto),
    ),
    col(
      "gap8 proto-divided",
      title("展示选项", 3),
      profile.controls.map((label, index) =>
        check(label, proto.options[index], "proto.toggle", { index }, "check proto-option"),
      ),
    ),
    col(
      "gap8 proto-divided",
      title("界面文案", 3),
      [
        ["caption", "页面标题"],
        ["cta", "主按钮"],
      ].map(([key, label]) =>
        row(
          "proto-input",
          txt(label, "sub small"),
          field("proto." + key, proto[key], placeholder[key], { maxLength: limits[key], label, cls: "grow" }),
        ),
      ),
      profile.editor &&
        row(
          "proto-input",
          txt(profile.editor, "sub small"),
          field("proto.content", proto.content || "", phoneData(req, proto, profile).initial, {
            label: profile.editor,
            cls: "grow",
            maxLength: limits.content,
          }),
        ),
      profile.editor &&
        txt(
          validateContent(req, proto, profile) ||
            (profile.key === "feed"
              ? "分别填写 A、B 的标题，用顿号分隔。"
              : profile.items
                ? "用顿号分隔，最多显示 6 项。留空可恢复示例。"
                : "仅供预览，留空可恢复示例。"),
          validateContent(req, proto, profile) ? "small red" : "muted small",
        ),
    ),
    col(
      "gap8 proto-divided",
      row(
        "between",
        title("原型版本", 3),
        tag(
          `v${proto.activeVersion}${dirty(proto) ? " · 有修改" : " · 已保存"}`,
          dirty(proto) ? "amber" : "green",
        ),
      ),
      row(
        "proto-past",
        select(
          "proto.version",
          String(proto.selectedVersion),
          proto.editions.map(({ variant }, index) => [String(index + 1), `v${index + 1} · ${variant}`]).reverse(),
          "已保存版本",
          { cls: "grow" },
        ),
        btn("恢复所选", "proto.restore", {}, "btn", "", { disabled: same(proto, selected) }),
      ),
      dirty(proto) && !same(proto, selected) && txt("恢复时会将当前草稿另存为一个版本。", "small muted"),
    ),
  );
}

const badge = (icon, tone = "") => box("proto-emblem " + tone, ico(icon, 24));
const primary = (label) => btn(label, "proto.primary", {}, "proto-main");
const secondary = (label) => btn(label, "proto.cancel", {}, "proto-secondary");
const replay = () => btn("重新体验", "proto.reset", {}, "proto-main");

function resultView(label, description, cancelled = false, extra = null) {
  return col(
    "proto-result gap16",
    badge(cancelled ? "circle-alert" : "circle-check", cancelled ? "warn" : "ok"),
    title(label, 3),
    txt(description, "proto-tiny"),
    extra,
    replay(),
  );
}

function riskView(proto, caption, cta) {
  const [risk, device] = proto.options;
  const strong = proto.variant === "强提醒";
  const delayed = proto.variant === "延迟确认";
  if (proto.step === "done") return resultView("已确认本人操作", "你可以返回原设备继续。");
  if (proto.step === "cancelled") return resultView("已拒绝本次登录", "本次请求已结束。", true);
  return col(
    "proto-screen-inner proto-risk",
    col(
      "gap12",
      badge("shield-check", "warn"),
      txt(
        (strong ? "新设备登录" : "异地登录") + (risk ? (strong ? " · 高风险" : " · 中风险") : ""),
        "proto-tiny amber",
      ),
      title(caption, 3),
      device && txt("上海 · HarmonyOS · 21:14", "proto-tiny"),
      txt(
        strong
          ? "请核对这次登录请求。若非本人操作，请立即拒绝。"
          : delayed
            ? "提醒将在 2 分钟后失效，请在此之前核对本次登录。"
            : "这次登录与你常用的地点不同，请确认是否由你发起。",
        "proto-tiny",
      ),
    ),
    col("gap6", primary(cta), secondary("不是我，拒绝")),
  );
}

function commuteView(proto, caption, cta, req) {
  const limit = cacheLimit(req);
  const [time, next] = proto.options;
  const fresh = proto.step === "done";
  const expired =
    !fresh && (proto.variant === "刚好到期" || (proto.variant === "缓存 4 分钟" && limit && limit <= 240));
  const cached = !fresh && proto.variant === "缓存 4 分钟";
  return col(
    "proto-screen-inner proto-commute",
    row("between", title("早上好", 3), txt("周二 · 14°", "proto-tiny")),
    col(
      "proto-mini gap12",
      row("gap6", ico(expired ? "cloud-off" : "car-front", 17), txt(caption, "strong")),
      row("proto-road", txt("家"), box("proto-roadline"), txt("公司")),
      txt(expired ? "需要刷新" : fresh ? "28 分钟" : "32 分钟", "proto-number"),
      txt(
        expired ? "缓存已过期" : fresh ? "路况已更新" : cached ? "网络较弱" : "路况通畅",
        "proto-tiny " + (expired || cached ? "amber" : "green"),
      ),
      time &&
        txt(
          expired
            ? limit
              ? "上次更新于 " + durationLabel(limit) + "前"
              : "过期时限待确认"
            : fresh
              ? "刚刚更新"
              : cached
                ? "缓存 · 4 分钟前"
                : "刚刚更新",
          "proto-tiny",
        ),
      fresh ? replay() : primary(cta),
    ),
    next && row("proto-mini between", txt("下一班地铁", "proto-tiny"), txt("09:12", "strong")),
  );
}

function retryView(proto, caption, cta) {
  if (proto.step === "done")
    return resultView(
      "领券成功",
      "优惠券已放入卡包。本次未重复支付。",
      false,
      row("proto-mini between", ico("ticket", 18), txt("支付优惠券"), txt("¥5", "strong")),
    );
  if (proto.step === "cancelled") return resultView("支付已完成", "可稍后在订单详情中领取优惠券。");
  const secondAttempt = proto.step === "retry";
  const dialog = proto.variant === "弹窗重试";
  return col(
    "proto-screen-inner proto-retry" + (dialog ? " modal-variant" : ""),
    col(
      "gap8",
      row("center gap6", ico("circle-check", 19, "green"), title("支付成功", 3)),
      txt("¥81.00", "proto-number"),
    ),
    col(
      "proto-mini gap12",
      row("gap6", ico("ticket", 17, "amber"), txt(secondAttempt ? "仍未领到优惠券" : caption, "strong")),
      proto.options[0] && txt("网络连接不稳定，领取暂未完成。", "proto-tiny"),
      txt("再次领取不会重复扣款。", "proto-tiny"),
      secondAttempt ? replay() : primary(cta),
      secondary("稍后再领"),
    ),
  );
}

function priceView(proto, caption, cta) {
  const [discount, original] = proto.options;
  const expanded = proto.expanded ?? proto.variant !== "券包折叠";
  const summary = row("between gap4", txt("优惠合计", "proto-tiny"), txt("−¥20.00", "green strong"));
  const base = row("between gap4", txt("原价", "proto-tiny"), txt("¥101.00"));
  if (proto.step === "done")
    return resultView(
      "账单详情",
      "本次支付使用了两张优惠券。",
      false,
      col("proto-mini gap8", base, summary, row("between gap4", txt("实付"), txt("¥81.00", "strong"))),
    );
  const breakdown = col(
    "proto-mini gap8",
    original && base,
    discount && summary,
    row("between gap4", txt("实付", "proto-tiny"), txt("¥81.00", "strong")),
  );
  const amountFirst = proto.variant === "金额明细优先";
  return col(
    "proto-screen-inner proto-price",
    row("center gap6", ico("circle-check", 19, "green"), title(caption, 3)),
    amountFirst ? breakdown : txt("¥81.00", "proto-number"),
    col(
      "proto-mini gap8",
      !amountFirst && original && base,
      !amountFirst && discount && summary,
      btn("已用 2 张券", "proto.details", {}, "proto-toggle", expanded ? "chevron-up" : "chevron-down", {
        pressed: expanded,
      }),
      expanded && [
        row("between gap4", txt("满 100 减 15", "proto-tiny"), txt("−¥15.00")),
        row("between gap4", txt("支付立减", "proto-tiny"), txt("−¥5.00")),
      ],
    ),
    primary(cta),
  );
}

function validateContent(req, proto, spec) {
  if (!spec.editor) return "";
  const { items, value } = phoneData(req, proto, spec);
  if (["refund", "payment"].includes(spec.key) && !/^\d{1,7}(?:\.\d{1,2})?$/.test(value))
    return "请输入金额，保留最多两位小数。";
  if (spec.numeric && (items.length < 2 || items.some((t) => !/^\d{1,5}$/.test(t))))
    return "请输入至少两个非负整数，用顿号分隔。";
  if (spec.key === "departure" && items.some((t) => !/^([01]?\d|2[0-3]):[0-5]\d$/.test(t)))
    return "请输入 24 小时制时刻，如 08:45、09:30。";
  if (spec.key === "travel" && items.length < 2) return "请输入至少两个站点。";
  if (spec.key === "feed" && items.length !== 2) return "请用顿号分隔内容 A、B 的标题。";
  return "";
}

const entries = ["credit-card", "package", "parking-circle", "wallet", "sun", "layout-grid"];
const latest = ["刚刚", "5 分钟前", "昨天", "周二", "周一", "上周"];
const fmtMoney = (amount) => "¥" + Number(amount).toFixed(2);
const concise = (text, n) => (text?.length > n ? text.slice(0, n - 1) + "…" : text);
const captioned = (label, value) => row("between gap6", txt(label, "proto-tiny"), txt(value, "strong"));
function summary(req, proto, spec, caption, items, selected, value) {
  const choice = items[selected];
  const hidden = !proto.options[0] || spec.index === 2;
  const feedback = {
    travel: ["本次行程已记录", items[0] + " → " + items.at(-1) + "。行程样例仅补登一次。"],
    ledger: ["变动详情", choice + " · " + (hidden ? "金额已隐藏" : "已入账")],
    service: [choice, proto.options[1] ? "已进入服务详情，返回后保留原入口。" : "已进入服务详情。"],
    notice: ["消息已读", "已读状态仅保留在本次预览。"],
    theme: ["外观已应用", proto.variant + " · " + choice],
    refund: ["退款已到账", "同一退款编号只有一条入账记录。", captioned("入账金额", fmtMoney(value))],
    metrics: [
      "核对采样",
      items.findIndex((n) => Number(n) !== Number(items[0])) < 0
        ? "本组样例与首个采样点一致。"
        : "首个变化出现在第 " + (items.findIndex((n) => Number(n) !== Number(items[0])) + 1) + " 个采样点。",
    ],
    parking: ["停车记录", proto.options[0] ? value : "停车位置已隐藏"],
    departure: ["已设置出发提醒", "选中班次 " + choice + "，将在发车前提醒。"],
    glance: [choice || caption, concise(req.acceptance?.[0] || req.summary || caption, 64)],
    invoice: ["开票预览", choice || "个人", proto.options[1] && captioned("开票金额", "¥81.00")],
    payment: ["订单详情", "支付已完成。", captioned("实付金额", fmtMoney(value))],
    limit: ["处理建议", value],
  };
  const [label, description, extra] = feedback[spec.key];
  return resultView(label, description, false, extra);
}

/** Select a layout and compose named blocks from the scene data. All taps affect only the preview. */
function previewBlocks(req, proto, spec, caption, cta) {
  const disabled = validateContent(req, proto, spec);
  if (disabled)
    return col(
      "proto-screen-inner center",
      badge("circle-alert", "warn"),
      title("请检查预览内容", 3),
      txt(disabled, "proto-tiny"),
    );
  if (isHiBoard(spec.key)) return boardWindow(req, proto, spec, caption, cta);
  const { items = [], value = "" } = phoneData(req, proto, spec);
  const { index: v, key } = spec;
  const [first, second] = proto.options;
  const selected = proto.pick ?? (key === "invoice" ? Math.min(v, 1, items.length - 1) : 0);
  const chosen = items[selected] || items[0];
  const active = (index) => (selected === index ? " is-chosen" : "");
  const pick = (index, cls, ...kids) => tap(cls + active(index), "proto.pick", { index }, ...kids);
  const card = (...kids) => col("proto-mini gap8", ...kids);
  const unfolded = !!proto.expanded;
  const read = proto.read || [];
  const amounts = ["−¥3.00", "−¥18.50", "+¥120.00", "−¥8.00", "−¥15.20", "+¥300.00"];
  const hidden = !first || v === 2;
  const values = spec.numeric ? items.map(Number) : [];
  const diff = values.filter((n) => n !== values[0]).length;
  const wire = key === "travel" && v !== 0;
  const archive = key === "parking" ? "车辆已离场" : key === "limit" ? "等待复核" : "已开具";
  if (proto.step === "done" || proto.step === "cancelled")
    return summary(req, proto, spec, caption, items, selected, value);
  const blocks = {
    pass: () =>
      col(
        "pp-pass gap6",
        row("between", txt("城市通 · 地铁", "strong"), ico("train-front", 19)),
        txt(proto.variant, "pp-bignum"),
        row("between", txt("行程示例 · 08:26"), ico(wire ? "cloud-off" : "wifi", 15)),
      ),
    route: () =>
      first &&
      card(
        txt("本次行程", "proto-tiny"),
        row("between gap6", txt(items[0], "strong"), ico("arrow-up-right", 15), txt(items.at(-1), "strong")),
        items.length > 2 && txt("途经 " + items.slice(1, -1).join("、"), "proto-tiny"),
      ),
    hint: () => second && txt(wire ? "当前为离线行程，联网后可核对补登记录。" : "乘车记录已更新。", "proto-tiny"),
    balance: () =>
      col(
        "pp-pass gap4",
        row("between", txt("可用余额"), ico(hidden ? "eye-off" : "wallet", 17)),
        txt(hidden ? "••••••" : "¥336.50", "pp-bignum"),
        txt("账户示例 · 08:26"),
      ),
    summary: () => row("between", txt("余额变动", "strong"), txt(items.length + " 笔记录", "proto-tiny")),
    disclosure: () =>
      v === 0 &&
      items.length > 1 &&
      btn(
        unfolded ? "收起记录" : "展开全部 " + items.length + " 条",
        "proto.details",
        {},
        "proto-toggle",
        unfolded ? "chevron-up" : "chevron-down",
        { expanded: unfolded },
      ),
    transactions: () =>
      col(
        "pp-picks",
        items
          .slice(0, v === 0 && !unfolded ? 1 : items.length)
          .map((it, i) =>
            pick(
              i,
              "pp-line",
              col("gap0 grow", txt(it, "strong"), second && txt(latest[i], "proto-tiny")),
              txt(hidden ? "••••" : amounts[i], "mono"),
            ),
          ),
      ),
    recommend: () =>
      first &&
      card(
        row("gap8", ico(entries[selected], 20, "pp-icon"), txt(chosen, "strong")),
        second && txt("进入服务后可以返回此页。", "proto-tiny"),
      ),
    services: () =>
      box(
        "pp-grid",
        items.map((it, i) => pick(i, "pp-cell", ico(entries[i], 19), txt(it))),
      ),
    serviceList: () =>
      col(
        "pp-picks",
        items.map((it, i) => pick(i, "pp-line", ico(entries[i], 16), txt(it, "grow"), ico("chevron-right", 14))),
      ),
    spotlight: () => col("pp-pass gap8", ico(entries[selected], 25), title(chosen, 3), txt("常用服务")),
    notificationHead: () =>
      row("between", txt("通知摘要", "strong"), txt(items.length - read.length + " 条未读", "proto-tiny")),
    quiet: () => row("gap6", ico("moon", 15), txt("静默送达，不显示浮窗。", "proto-tiny")),
    notifications: () =>
      col(
        "pp-picks",
        items
          .slice(0, v === 0 && !unfolded ? 1 : items.length)
          .map((it, i) =>
            tap(
              "pp-line" + (read.includes(i) ? " pp-read" : ""),
              "proto.read",
              { index: i },
              ico(read.includes(i) ? "circle-check" : "bell", 15),
              col(
                "grow gap4",
                txt(it, "strong"),
                first && txt(latest[i], "proto-tiny"),
                second && txt(read.includes(i) ? "已读" : "轻触标为已读", "proto-tiny"),
              ),
            ),
          ),
      ),
    appearance: () =>
      col(
        "pp-appearance gap8",
        ico(v === 1 ? "moon" : "sun", 24),
        title(caption, 3),
        first && txt("按钮大小和文字随外观更新。"),
      ),
    settings: () =>
      second &&
      col(
        "pp-picks",
        items.map((it, i) => pick(i, "pp-line", txt(it, "grow"), i === selected && ico("circle-check", 15))),
      ),
    amount: () =>
      card(
        txt(v === 2 ? "已退金额" : "退款金额", "proto-tiny"),
        txt(fmtMoney(value), "proto-number"),
        txt("退回原支付账户", "proto-tiny"),
      ),
    timeline: () =>
      col(
        "pp-timeline",
        ["退款申请已提交", v === 1 ? "重新查询中" : "退款已受理", "退款到账"].map((step, i) =>
          row(
            "gap8 pp-point" + (v === 2 || i === 0 ? " reached" : ""),
            box("pp-dot"),
            col(
              "gap0",
              txt(step, "strong"),
              first && txt(i === 0 ? "08:12" : i === 1 ? "08:15" : v === 2 ? "08:26" : "等待结果", "proto-tiny"),
            ),
          ),
        ),
      ),
    identifier: () => second && captioned("退款单", req.id + "-01"),
    metric: () =>
      card(
        txt("最新采样", "proto-tiny"),
        txt(values.at(-1) + " 条", "proto-number"),
        first && captioned("基准样本", values[0] + " 条"),
      ),
    trend: () =>
      card(
        row("between", txt("变化趋势", "strong"), txt(items.length + " 个采样点", "proto-tiny")),
        node("Sparkline", { points: values, cls: "pp-trend" }),
      ),
    delta: () =>
      second &&
      row(
        "gap6",
        ico(diff ? "circle-alert" : "circle-check", 17, diff ? "amber" : "green"),
        txt(diff ? diff + " 个采样点与基准不同" : "所有采样均与基准一致", "proto-tiny"),
      ),
    sampleList: () =>
      card(
        items.map((label, i) =>
          row(
            "between",
            txt("样本 " + (i + 1), "proto-tiny"),
            txt(label + " 条", second && values[i] !== values[0] ? "amber strong" : "strong"),
          ),
        ),
      ),
    parkingTicket: () =>
      col(
        "pp-pass gap6",
        row("between", ico("parking-circle", 23), txt(proto.variant)),
        txt(first ? value : "停车凭证", "pp-bignum"),
        txt("入场 07:30"),
      ),
    duration: () =>
      card(
        txt("已停放", "proto-tiny"),
        txt("56 分钟", second ? "proto-number" : "strong"),
        v === 1 && txt("距下一计费周期还有 4 分钟", "proto-tiny amber"),
      ),
    archived: () => row("gap6", ico("circle-check", 17, "green"), txt(archive, "strong")),
    departure: () =>
      card(
        row("between", ico("bus-front", 21, "pp-icon"), txt("下次出发", "proto-tiny")),
        txt(chosen, "proto-number"),
        first && row("gap4", ico("map-pin", 14), txt("中心广场 · 东站台", "proto-tiny")),
      ),
    times: () =>
      row(
        "wrap gap6",
        items.map((item, i) => pick(i, "pp-time", txt(item))),
      ),
    crowding: () =>
      second &&
      card(
        captioned("当前班次", ["宽松", "适中", "较拥挤"][selected % 3]),
        box(
          "pp-bus",
          Array.from({ length: 8 }, (_, i) => box("pp-seat" + (i <= (selected % 3) * 2 + 1 ? " occupied" : ""))),
        ),
      ),
    weather: () =>
      row("between", txt("周二 · 早上好", "strong"), row("gap6", ico("sun", 18, "amber"), txt("14°"))),
    focus: () =>
      card(
        title(caption, 3),
        second && txt(concise(req.summary || req.acceptance?.[0] || caption, 62), "proto-tiny"),
      ),
    calendar: () =>
      first && row("proto-mini gap8", ico("calendar-days", 18, "pp-icon"), txt("09:00  早间日程", "strong")),
    quickLinks: () =>
      col(
        "pp-picks",
        items.map((it, i) => pick(i, "pp-line", txt(it, "grow"), ico("chevron-right", 15))),
      ),
    identities: () =>
      first &&
      col(
        "pp-picks",
        items.map((it, i) =>
          pick(i, "pp-line", ico("file-text", 16), txt(it, "grow"), i === selected && ico("circle-check", 14)),
        ),
      ),
    bill: () =>
      col(
        "pp-bill gap8",
        txt("电子票据", "strong"),
        txt(chosen),
        second && txt("¥81.00", "proto-number"),
        txt("票据样例 · 仅预览", "proto-tiny"),
      ),
    receipt: () =>
      col("center gap8", badge("circle-check", "ok"), title("支付成功", 3), txt(fmtMoney(value), "proto-number")),
    paymentMeta: () =>
      card(
        first && captioned("支付方式", "钱包余额"),
        second && captioned("优惠情况", v === 2 ? "未使用" : "已抵扣"),
        captioned("账单编号", req.id),
      ),
    handoff: () => txt("可在钱包账单中查看支付明细。", "proto-tiny"),
    offerExpired: () => second && txt("优惠已过期，本次按原价支付。", "proto-tiny amber"),
    warning: () =>
      card(
        badge("shield-check", "warn"),
        title(proto.variant, 3),
        first && txt(concise(req.summary || caption, 56), "proto-tiny"),
      ),
    reason: () => second && txt(value, "proto-tiny"),
  };
  const body = blockList(spec, proto).map((id) => blocks[id]());
  return col(
    "proto-screen-inner pp-body pp-" + key + " pp-mode-" + v,
    row("gap6 pp-title", ico(spec.icon, 16, "pp-icon"), txt(caption, "strong")),
    body,
    col(
      "gap4 pp-actions",
      primary(cta),
      key === "service" && second && btn("返回初始入口", "proto.reset", {}, "proto-secondary"),
    ),
  );
}

const isHiBoard = (key) => ["game", "atomic", "feed"].includes(key);

// Preview state is isolated per workspace. No touch emits telemetry or records a real device result.
function touchCard(req, proto, spec, name, c) {
  if (
    c.workspace &&
    (c.workspace !== req.workspaceId ||
      c.req !== req.id ||
      c.variant !== proto.variant ||
      c.stage !== proto.step ||
      c.previous !== (proto.pick ?? -1))
  )
    return;
  const initial = proto.step === "initial";
  if (name === "proto.switch" && initial && spec.key === "feed" && [0, 1, 2].includes(c.slot)) {
    proto.pick = c.slot;
  } else if (
    name === "proto.retry" &&
    spec.key === "atomic" &&
    ["error", "waiting", "ready"].includes(proto.step)
  ) {
    proto.step = proto.step === "ready" ? "restored" : "waiting";
  } else if (name === "proto.recover" && spec.key === "atomic" && ["error", "waiting"].includes(proto.step)) {
    proto.step = "ready";
  } else if (["proto.primary", "proto.cover"].includes(name) && initial) {
    if (spec.key === "game") proto.step = ["landed", "miss", "gone"][spec.index];
    if (spec.key === "atomic") proto.step = ["opened", "error", "restored"][spec.index];
    if (spec.key === "feed") proto.step = "detail";
  }
}

const motifs = ["orbit", "mountain", "moon", "sun", "bird", "waves"];
const art = (tone, icon, text) =>
  box(
    "hi-art hi-" + tone,
    box("hi-sun"),
    box("hi-peaks"),
    box("hi-near"),
    row("hi-subject", ico(icon, 22), txt(text, "strong")),
  );
function boardWindow(req, proto, spec, caption, cta) {
  const { items = [], value } = phoneData(req, proto, spec);
  const [first, second] = proto.options;
  const context = {
    workspace: req.workspaceId,
    req: req.id,
    variant: proto.variant,
    stage: proto.step,
    previous: proto.pick ?? -1,
  };
  const back = btn("返回负一屏", "proto.reset", { ...context, preserve: true }, "proto-secondary", "arrow-left");
  const open = btn(cta, "proto.primary", context, "proto-main");
  const top = row("between gap6 hi-heading", txt(caption, "strong grow"), ico(spec.icon, 17, "hi-accent"));
  const layout = (...blocks) => col("proto-screen-inner hi-phone hi-" + spec.key, top, ...blocks);
  const body = (blocks) => layout(...blockList(spec, proto).map((part) => blocks[part]));

  if (spec.key === "game") {
    const chosen = proto.pick ?? 0;
    const game = items[chosen] || items[0];
    const glyph = motifs[chosen] || motifs[0];
    const category = ["探索", "解谜", "休闲"][chosen % 3];
    const artName = ["lagoon", "sunset", "meadow"][chosen % 3];
    const legend = second && txt("编辑推荐 · 游戏 " + String.fromCharCode(65 + chosen), "hi-small");
    const cover = art(artName, glyph, game);
    const subline = row("between gap4", first && tag(category), legend);
    if (proto.step === "landed")
      return layout(
        col(
          "hi-paper",
          cover,
          subline,
          title("已到达游戏详情", 3),
          txt("推荐游戏与当前打开的游戏一致。", "proto-tiny"),
        ),
        back,
      );
    if (proto.step === "miss")
      return layout(
        col(
          "hi-paper",
          cover,
          subline,
          row("gap6 amber", ico("clock-3"), txt("尚未到达详情", "strong")),
          txt("已点击推荐卡片，仍在等待页面打开。", "proto-tiny"),
        ),
        back,
      );
    const gone = spec.index === 2;
    if (proto.step === "gone")
      return layout(
        col(
          "hi-paper",
          row("gap6", ico("gamepad-2"), txt(game, "strong")),
          title("游戏已下架", 3),
          txt("此推荐不再开放。请返回选择其他游戏。", "proto-tiny"),
        ),
        back,
      );
    return body({
      gameCover: col(
        "hi-paper",
        gone ? box("hi-dim", cover) : tap("hi-cover-button", "proto.cover", context, cover),
        subline,
        gone ? btn("已下架 · 查看说明", "proto.primary", context, "proto-secondary") : open,
      ),
      gameShelf:
        items.length > 1 &&
        col(
          "gap8",
          txt("同栏推荐", "hi-small"),
          box(
            "hi-game-list",
            items.map((it, i) =>
              tap(
                "hi-game-item" + (i === chosen ? " hi-current" : ""),
                "proto.pick",
                { ...context, index: i },
                box("hi-app-icon hi-palette-" + (i % 3), ico(motifs[i], 21)),
                txt(it, "hi-small"),
              ),
            ),
          ),
        ),
    });
  }

  if (spec.key === "atomic") {
    const service = row(
      "gap8",
      box("hi-service-ico", ico("bus-front", 23)),
      col("grow gap0", txt(value, "strong"), second && txt("元服务 · 服务 A", "hi-small")),
    );
    const stop = col(
      "hi-stop gap4",
      row("between", txt("上班路线", "hi-small"), ico("route", 16)),
      txt("东湖广场 → 科技园", "strong"),
      row("hi-track", ...Array.from({ length: 5 }, () => box("hi-station"))),
    );
    const info = first && row("between", txt("下次发车", "hi-small"), txt("08:45", "strong"));
    if (["opened", "restored"].includes(proto.step))
      return layout(
        col(
          "hi-paper",
          service,
          stop,
          info,
          row(
            "green gap4",
            ico("circle-check", 16),
            txt(proto.step === "restored" ? "重试后已打开" : "元服务已打开", "strong"),
          ),
          txt("可以在元服务中查看后续班次。", "proto-tiny"),
        ),
        back,
      );
    if (["error", "waiting", "ready"].includes(proto.step)) {
      const ready = proto.step === "ready";
      return layout(
        col(
          "hi-paper",
          service,
          stop,
          row(
            "gap6 " + (ready ? "blue" : "amber"),
            ico(ready ? "signal" : "cloud-off"),
            txt(
              ready ? "网络已恢复，等待重试" : proto.step === "waiting" ? "重试未成功" : "暂时无法打开",
              "strong",
            ),
          ),
          txt("已保留元服务入口。请检查网络后重试。", "proto-tiny"),
          btn("重试", "proto.retry", context, "proto-main"),
          !ready && btn("模拟服务恢复", "proto.recover", context, "proto-secondary"),
        ),
        back,
      );
    }
    return body({
      quickCard: col("hi-paper", service, stop, info, open),
      quickTip:
        second &&
        row(
          "gap6 hi-small",
          ico("blocks", 14),
          txt(spec.index === 2 ? "网络恢复后，重新发起打开。" : "从负一屏直接使用服务。"),
        ),
    });
  }

  const slot = proto.pick ?? (spec.index === 0 ? 0 : 2);
  const isB = slot === 2;
  const article = items[isB ? 1 : 0];
  const kind = isB ? "B" : "A";
  const poster = art(isB ? "meadow" : "sunset", isB ? "trees" : "waves", isB ? "山林手记" : "海边日记");
  const labels = row(
    "between",
    first && txt("位置 " + (slot + 1), "hi-small"),
    second && txt("内容 " + kind, "hi-accent hi-small"),
  );
  if (proto.step === "detail")
    return layout(
      col(
        "hi-paper",
        poster,
        labels,
        title(article, 3),
        txt("内容详情", "hi-small"),
        txt(
          isB ? "林间小径绕过清溪，松针铺满了向上的石阶。" : "天色微亮，潮水正沿着海岸线缓缓退去。",
          "proto-tiny",
        ),
      ),
      back,
    );
  return body({
    storyCover: col(
      "hi-paper",
      tap("hi-cover-button", "proto.cover", context, poster),
      labels,
      title(article, 3),
      open,
    ),
    storySelector: col(
      "gap6",
      row(
        "between gap4",
        txt("推荐位置", "hi-small"),
        btn(isB ? "切换到 A" : "切换到 B", "proto.switch", { ...context, slot: isB ? 0 : 2 }, "hi-link"),
      ),
      box(
        "hi-game-list",
        ["A", "A", "B"].map((letter, i) =>
          btn("位置 " + (i + 1) + " · " + letter, "proto.switch", { ...context, slot: i }, "hi-slot", "", {
            pressed: i === slot,
          }),
        ),
      ),
    ),
  });
}

function genericView(req, proto, caption, cta) {
  const [description, cancel] = proto.options;
  if (proto.step !== "initial") {
    const cancelled = proto.step === "cancelled";
    return resultView(cancelled ? "已取消" : "已完成操作", caption, cancelled);
  }
  const card = proto.variant === "紧凑卡片";
  const note = req.summary || req.acceptance?.[0] || "选择下方操作，查看反馈。";
  return col(
    "proto-screen-inner proto-generic",
    row("gap6", ico("layout-template", 16), txt(req.service || req.business, "proto-tiny")),
    col(
      card ? "proto-mini gap12" : "gap16 grow",
      title(caption, 3),
      description && txt(note.length > 78 ? note.slice(0, 77) + "…" : note, "proto-tiny"),
      !card && box("grow"),
      primary(cta),
      cancel && secondary("取消"),
    ),
  );
}

function preview(req, proto) {
  const placeholder = defaults(req, proto);
  const caption = proto.caption.trim() || placeholder.caption;
  const cta = proto.cta.trim() || placeholder.cta;
  const spec = phoneProfile(req, proto);
  switch (spec.key) {
    case "risk":
      return riskView(proto, caption, cta);
    case "commute":
      return commuteView(proto, caption, cta, req);
    case "coupon":
      return retryView(proto, caption, cta);
    case "price":
      return priceView(proto, caption, cta);
    default:
      if (spec.layouts) return previewBlocks(req, proto, spec, caption, cta);
      return genericView(req, proto, caption, cta);
  }
}

/** Build the entire editing surface from catalog components, including the clickable phone display. */
export function prototypeView(req, proto) {
  if (!matches(req, proto)) return txt("无法加载其他工作区的原型。", "red");
  return col(
    "proto-view gap20",
    head(
      "交互原型",
      `${req.id} · ${req.title}`,
      btn("和原型助手对话", "tab.open", { id: req.id, kind: "session", key: "main" }, "btn", "message-square"),
      btn("保存版本", "proto.save", {}, "btn primary", "save", {
        disabled: !dirty(proto) || !!validateContent(req, proto, phoneProfile(req, proto)),
      }),
    ),
    box("proto-frame", optionsView(req, proto), phonePreview(req, proto)),
  );
}

function phonePreview(req, proto) {
  return col(
    "proto-scene gap12 proto-variant-" + phoneProfile(req, proto).key,
    row(
      "between wrap",
      row("gap6", title("实时预览", 3), tag(proto.variant, "blue")),
      btn("重置预览", "proto.reset", {}, "btn quiet sm", "rotate-ccw"),
    ),
    box(
      "proto-device",
      col(
        "proto-screen gap0",
        row(
          "proto-status between",
          txt("08:26"),
          box("proto-lens"),
          row("gap4", ico("signal", 12), txt("5G"), ico("battery-full", 15)),
        ),
        preview(req, proto),
        box("proto-home"),
      ),
    ),
    txt("点击屏幕内的按钮，体验下一步。", "small muted proto-tip"),
  );
}
export function inlinePrototype(req, proto) {
  if (!matches(req, proto)) return txt("该预览不属于当前需求", "muted");
  const spec = phoneProfile(req, proto);
  return box(
    "proto-inline proto-view",
    phonePreview(req, proto),
    col(
      "proto-inline-options gap12",
      title("预览状态", 3),
      spec.variants.map((variant) =>
        btn(
          variant,
          "proto.variant",
          { variant },
          "btn left sm",
          variant === proto.variant ? "circle-check" : "circle",
          { pressed: proto.variant === variant },
        ),
      ),
      txt(spec.note, "small sub"),
      btn("编辑原型与版本", "tab.open", { id: req.id, kind: "prototype" }, "btn primary sm", "pencil"),
    ),
  );
}
