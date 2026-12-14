import evidence from "../tablet/geometry.json" with { type: "json" };
import { changes, periods, sampleTimeline } from "../logic/observation.mjs";
import { col, row, box, txt, title, btn, ico, tag, tap, check } from "./dsl.mjs";

export const tabletEvidence = evidence;
const shortcut = [
  ["scan-line", "扫一扫"],
  ["qr-code", "付款码"],
  ["blocks", "元服务"],
  ["gift", "鸿蒙有礼"],
];
const services = [
  ["coffee", "咖啡"],
  ["package", "快递"],
  ["map-pinned", "同城"],
  ["utensils", "外卖"],
  ["heart", "健康"],
  ["train-front", "旅行"],
  ["ticket", "演出"],
  ["sun", "天气"],
];
const tabs = ["精选", "用券专区", "赛事专区", "上新", "小游戏", "工具", "生活服务"];
const pathNotes = [
  ["负一屏顶部", "搜索下方有动态卡片。四个快捷入口下是两行四列的服务区，再往下是双列卡片。"],
  ["滚动后仍是同一个页面", "「服务」标题从 y=920 移至 y=340。确认了页面滚动，持续曝光时长仍需单独取证。"],
  ["从「服务」进入市场", "上一屏点了「服务」右边的「更多」。新页面出现市场标题、轮播区和分类栏。"],
  ["切到小游戏分类", "分类位置和下方列表都发生了变化。能看到双列条目和「开玩」入口，未启动游戏。"],
  [
    "另一个入口，同一个市场",
    "返回负一屏并滑到顶部，再点快捷入口「元服务」。也进入服务市场。仅凭目标页无法还原入口。",
  ],
  ["回到负一屏", "重新读到了负一屏与服务宫格。只保存结构，不保存屏幕截图、账号、应用明细或窗口标识。"],
];
const move = (label, index, cls = "btn sm", icon = "") => btn(label, "tablet.step", { index }, cls, icon);
function tile([icon, label], i, interactive) {
  const items = [box("tb-icon tb-t" + i, ico(icon, 16)), txt(label)];
  return interactive ? tap("tb-tile live", "tablet.step", { index: 4 }, ...items) : col("tb-tile", ...items);
}
function home(step) {
  const compact = step === 1;
  return col(
    "tb-pad home" + (compact ? " scrolled" : ""),
    row(
      "tb-search",
      box("tb-user", ico("user-round", 13)),
      row("grow", ico("search", 11), txt("搜索服务", "grow"), txt("搜索")),
    ),
    !compact &&
      row(
        "tb-summary",
        box("tb-icon tb-t5", ico("layers", 16)),
        col("gap0", txt("动态卡片", "strong"), txt("示例内容")),
      ),
    box(
      "tb-grid tb-shortcuts",
      shortcut.map((item, i) => tile(item, i, i === 2)),
    ),
    row("tb-header", txt("服务", "strong"), move("更多  ›", 2, "tb-more live")),
    box(
      "tb-grid tb-services",
      services.map((item, i) => tile(item, i)),
    ),
    row("tb-header", txt("卡片", "strong"), txt("更多  ›")),
    box(
      "tb-widgets",
      ["日程", "天气", "活动", "出行", "音乐", "提醒"].map((name, i) =>
        col(
          "tb-widget",
          row("between", ico(["calendar-days", "sun", "flag", "route", "music", "bell"][i], 16), txt(name)),
          col(
            "gap0",
            txt(["14:30", "24°", "周六", "2 号线", "休息片刻", "书单"][i], "tb-big"),
            txt(["方案评审", "晴转多云", "城市慢跑", "地铁到站", "轻音乐", "阅读计划"][i], "tb-fine"),
          ),
        ),
      ),
    ),
  );
}
function market(step) {
  const game = step === 3;
  const items = game
    ? [
        "海岛寻路",
        "星河拼图",
        "四季花园",
        "彩虹列车",
        "纸船漂流",
        "森林连线",
        "像素积木",
        "小小农场",
        "晴空跳跃",
        "画笔迷宫",
        "棋盘一角",
        "积木小镇",
        "调色拼图",
        "点亮星星",
        "云朵消除",
        "节奏星球",
      ]
    : [
        "每日视界",
        "城市便民",
        "通勤服务",
        "天气提醒",
        "电影演出",
        "今日运动",
        "好物清单",
        "路线规划",
        "生活缴费",
        "翻译工具",
        "快递查询",
        "酒店预订",
      ];
  return col(
    "tb-pad market",
    row(
      "tb-market-title",
      move("", step === 2 ? 1 : 0, "tb-return", "arrow-left"),
      txt("服务市场", "strong"),
    ),
    col(
      "tb-banner",
      ico(game ? "gamepad-2" : "sparkles", 32),
      txt(game ? "轻松玩一局" : "探索更多服务", "strong"),
      txt("演练素材"),
    ),
    row(
      "tb-menu",
      tabs.map((name, i) =>
        [0, 4].includes(i)
          ? move(name, i === 4 ? 3 : 2, "tb-cat" + ((i === 4) === game ? " current" : ""))
          : txt(name),
      ),
    ),
    !game && row("between tb-popular", txt("热门", "strong"), txt("更多  ›")),
    box(
      "tb-rows",
      items.map((name, i) =>
        row(
          "tb-market-item",
          box("tb-icon tb-t" + (i % 8), ico(game ? "gamepad-2" : services[i % 8][0], 13)),
          col(
            "grow gap0",
            txt(name, "strong"),
            txt(
              (game ? ["探索", "休闲", "益智", "经营"] : ["今日精选", "快捷服务", "生活助手"])[
                i % (game ? 4 : 3)
              ],
              "tb-fine",
            ),
          ),
          txt(game ? "开玩" : "打开", "tb-launch"),
        ),
      ),
    ),
  );
}
function steps(index) {
  const { layout: a } = evidence.frames[index];
  const board = a.screenKind === "HIBOARD";
  const [heading, note] = pathNotes[index];
  const values = board
    ? [
        ["快捷入口", a.shortcuts + " 个"],
        ["服务区", a.rows + " 行 × " + a.columns + " 列"],
        ["卡片区", a.cardColumns + " 列"],
        ["服务标题上边界", a.header[1] + " px"],
      ]
    : [
        ["轮播区域", a.banner[3] - a.banner[1] + " px 高"],
        ["分类栏", "横向滑动"],
        ["操作列", a.actionColumns + " 列"],
        ["取样内操作按钮", a.observedActions + " 个"],
      ];
  return col(
    "gap16",
    box(
      "tb-steps",
      evidence.frames.map((f, i) =>
        tap(
          "tb-step" + (i === index ? " current" : ""),
          "tablet.step",
          { index: i },
          txt("0" + (i + 1), "mono small"),
          txt(f.action),
        ),
      ),
    ),
    col(
      "tb-explain gap8",
      title(heading, 2),
      txt(note, "sub"),
      !board &&
        row(
          "hint start",
          ico("route", 16),
          txt(
            (index === 4 ? "快捷入口 · 元服务" : "服务 · 更多") +
              " → 服务市场" +
              (index === 3 ? " → 小游戏" : "") +
              "（按本次操作记录）",
            "small",
          ),
        ),
    ),
    box(
      "tb-readings",
      values.map(([k, v]) => col("gap4", txt(k, "small muted"), txt(v, "strong"))),
    ),
    row(
      "wrap gap8",
      tag("系统控件树", "blue"),
      txt(a.partial ? "采样达到上限，只统计已读到的节点。" : "本次取样未截断。", "sub small"),
    ),
    row(
      "wrap gap8",
      index > 0 && move("上一步", index - 1),
      index < 5
        ? move("下一步", index + 1, "btn primary", "arrow-right")
        : move("从头回放", 0, "btn primary", "rotate-ccw"),
      btn("DSH 工具实录", "replay.open", { id: "PG-233", mode: "trace" }, "btn", "route"),
      btn("导出结构", "tablet.export", {}, "btn quiet link", "download"),
    ),
  );
}
function compare(s) {
  const period = s.tabletPeriod || 1000;
  const sampled = sampleTimeline(period);
  const missed = s.skipEvent;
  const rows = changes.filter((c) => !(missed && c.kind === "fallback"));
  const moments = [...new Set(changes.concat(sampled.samples).map((c) => c.at))].sort((a, b) => a - b);
  return col(
    "panel gap16",
    row("between wrap", title("两张正常快照之间，发生了什么？", 2), tag("合成时序 · 毫秒", "amber")),
    txt(
      "模拟一次打开元服务失败，用户点重试后恢复。快照只看采样时刻的状态。事件列假设受支持的变化均能送达，可模拟一次漏收。",
      "sub",
    ),
    row(
      "wrap gap8",
      txt("取样间隔", "small muted"),
      periods.map((ms) => btn(ms + " ms", "tablet.period", { ms }, "btn sm", "", { pressed: ms === period })),
      check("模拟漏收重试提示", !!missed, "tablet.skip"),
    ),
    box(
      "tb-event-table",
      txt("时刻", "muted small"),
      txt("按需读取控件树", "strong"),
      txt("事件观察 · 假设", "strong"),
      moments.map((t) => {
        const shot = sampled.samples.find((x) => x.at === t);
        const event = rows.find((x) => x.at === t);
        return [
          txt(t + " ms", "small mono muted"),
          txt(shot?.page || "·", shot?.page === "重试可见" ? "alert" : ""),
          txt(
            event?.text || (missed && t === 310 ? "未收到 · 未知" : "·"),
            event?.kind === "fallback" || (missed && t === 310) ? "alert" : "",
          ),
        ];
      }),
    ),
    row(
      "hint warn start",
      ico("lightbulb", 16),
      txt(
        (sampled.observed ? "快照刚好采到重试入口。" : "快照漏掉了重试入口。") +
          (missed ? "事件也可能丢失，缺失时标记未知。" : "假设事件完整，可以保留这次短暂变化。") +
          "两种观察都无法证明后台成功或云端已入库。",
      ),
    ),
    row(
      "wrap gap8",
      txt("示例时间仅为说明取样差异。未安装无障碍扩展，未测量事件时延。", "small sub"),
      btn("核对元服务证据", "onto.show-distribution", { id: "PG-222" }, "btn sm link", "network"),
    ),
  );
}
export function tabletView(s) {
  const step = s.tabletIndex ?? 0;
  const compareMode = !!s.tabletCompare;
  return col(
    "gap16",
    row(
      "between wrap",
      row(
        "wrap gap6",
        btn("平板路径", "tablet.mode", { compare: false }, "btn sm", "tablet", { pressed: !compareMode }),
        btn("快照与事件", "tablet.mode", { compare: true }, "btn sm", "activity", { pressed: compareMode }),
      ),
      btn("负一屏需求", "delivery.hiboard", { enable: true }, "btn sm quiet link", "columns-3"),
    ),
    compareMode
      ? compare(s)
      : box(
          "tb-work",
          col(
            "tb-holder panel gap12",
            box("tb-shell", [0, 1, 5].includes(step) ? home(step) : market(step)),
            txt("按布局重绘 · 图标和内容为示例", "small muted"),
          ),
          col(
            "panel gap16",
            row(
              "between wrap",
              row("wrap gap6", tag("实机结构回放", "green"), txt("HarmonyOS · API 26", "sub small")),
              txt("1600 × 2560", "mono small sub"),
            ),
            steps(step),
            row(
              "top-line wrap",
              txt("分发规则", "small sub"),
              [
                ["PG-233", "游戏"],
                ["PG-222", "元服务"],
                ["PG-194", "内容分发"],
              ].map(([id, label]) =>
                btn(label, "onto.show-distribution", { id }, "btn sm", "arrow-up-right"),
              ),
            ),
            txt("动作和布局分别记录。这里回放已观察到的结构，不连接设备，也未核实埋点入库。", "small sub"),
          ),
        ),
  );
}
