import { box, btn, check, col, head, ico, row, select, tag, tap, title, txt } from "./dsl.mjs";
import {
  handsets,
  exposureTotals,
  plans,
  scenarios,
  validSamples,
  reachable,
  requiresExpiry,
  owns,
  deviceContext,
  phoneById,
  prediction,
  outcome,
  reviewScenario,
} from "../logic/device.mjs";
export { initDevice, deviceAction, reviewScenario } from "../logic/device.mjs";

export const deviceIcons = [
  "smartphone",
  "gamepad-2",
  "blocks",
  "newspaper",
  "monitor",
  "server",
  "circle-check",
  "circle-alert",
  "send",
  "signal",
  "battery-full",
  "arrow-up",
  "arrow-down",
  "chevron-right",
  "circle",
  "clipboard-check",
  "rotate-ccw",
  "list-checks",
  "wifi-off",
  "play",
  "car-front",
  "layout-grid",
  "globe",
];
const phoneSteps = ["等待接单", "已接单", "操作完成", "已回执"];
function roster(s, offline, active) {
  const ctx = deviceContext(s);
  const via = (h) => (h.usb ? "monitor" : "server");
  const targets = s.run?.targets;
  return col(
    "hd-side",
    row("between", title("虚拟设备", 3), txt(s.selected.length + " 台", "sub small")),
    col(
      "gap6",
      handsets
        .filter((h) => !targets || s.selected.includes(h.id))
        .map((h) => {
          const t = targets?.find((t) => t.phone === h.id);
          const chosen = s.selected.includes(h.id);
          const online = reachable(h.id, offline);
          const status =
            !online && t?.step !== 3
              ? "等待本机"
              : t?.interrupted
                ? "缺回执"
                : t?.queued
                  ? "已排队"
                  : t
                    ? t.step === 3 && s.mode === "web" && !t.cloud
                      ? "待云端"
                      : phoneSteps[t.step]
                    : h.via;
          return row(
            "hd-device " + (s.focus === h.id ? "is-active" : ""),
            !targets && check(h.id, chosen, "device.toggle", { ...ctx, phone: h.id }, "check hd-check"),
            tap(
              "hd-device-pick",
              "device.pick",
              { ...ctx, phone: h.id },
              col(
                "gap4 grow",
                row(
                  "between gap4",
                  txt(h.title + " · " + h.id, "strong"),
                  t?.step === 3 ? ico("circle-check", 15, "green") : !online ? ico("wifi-off", 15, "amber") : null,
                ),
                row("gap4 small muted", ico(via(h), 13), txt(status), txt("· " + h.os)),
              ),
              chosen && ico("chevron-right", 14, "muted"),
            ),
          );
        }),
    ),
    col(
      "top-line gap8",
      title("双向记录", 4),
      active
        ? [
            txt(active.command, "hd-command mono small"),
            active.trace.map((item) =>
              row(
                "gap6 small",
                ico(item.to ? "arrow-up" : "arrow-down", 14, item.to ? "blue" : "green"),
                txt(item.text, "sub"),
              ),
            ),
          ]
        : txt("选择机型后发送用例。手机接单、执行和回传分别记录。", "sub small"),
      offline && txt("实验室由服务器处理。本机 USB 需等待电脑恢复。", "amber small"),
    ),
  );
}
const feedLabels = {
  "PG-233": {
    title: "游戏推荐",
    icon: "gamepad-2",
    note: "分开核对推荐曝光、点击和到达。落地页的游戏还要与推荐一致。",
  },
  "PG-222": {
    title: "元服务入口",
    icon: "blocks",
    note: "第一次成功唤起，第二次模拟打开失败。展示重试入口只说明兜底生效。",
  },
  "PG-194": {
    title: "内容分发",
    icon: "newspaper",
    note: "原始曝光按位置保留三条。按内容汇总时，位置 1 和 2 的 A 合为一种，B 单独计数。",
  },
};
const feed = (s) => (s.mode === "core" ? feedLabels[s.reqId] : null);
function themeCard(s, ran, active) {
  const label = feed(s);
  if (s.reqId === "PG-194") {
    return col(
      "hd-hero gap8",
      row("gap6", ico(label.icon, 18, "blue"), txt(label.title, "strong")),
      row(
        "hd-feed-gallery gap4",
        ["A", "A", "B"].map((content, index) =>
          col(
            "hd-story gap0" + (index === 2 && ran ? " hd-current" : ""),
            txt(content, "strong"),
            txt("位 " + (index + 1), "small"),
          ),
        ),
      ),
      txt(ran ? "已打开内容 B 详情" : "两张卡推荐同一内容", "small sub"),
    );
  }
  const service = s.reqId === "PG-222";
  const retried = active?.attempts?.length === 3;
  const gameMessage =
    s.scenario === "wrongGame"
      ? "实际到达游戏 B"
      : ["partial", "noLanding"].includes(s.scenario)
        ? "等待落地回执"
        : s.scenario === "missing"
          ? "缺少详情打点"
          : "已到达游戏 A 详情";
  const caption = service ? (retried ? "重试后已打开服务 A" : "再次打开失败") : gameMessage;
  const notice = service
    ? retried
      ? "保留原失败记录"
      : "可重试"
    : s.scenario === "wrongGame"
      ? "推荐目标不符"
      : "推荐目标 · A";
  return col(
    "hd-hero gap8",
    row("gap6", ico(label.icon, 18, "blue"), txt(label.title, "strong")),
    txt(service ? "服务 A" : "游戏 A", "strong"),
    txt(
      ran ? caption : service ? "轻触打开元服务" : "轻触推荐卡片",
      service && ran && !retried ? "small amber" : "small sub",
    ),
    txt(ran ? notice : service ? "打开" : "查看详情", "hd-caption"),
  );
}
function totalsHint(result) {
  const stats = exposureTotals(result.actual);
  return row(
    "hd-exposures wrap gap8",
    txt("原始曝光 " + stats.rawExposureCount + " 条"),
    txt("位置 " + stats.distinctSlotCount + " 个", stats.distinctSlotCount !== 3 ? "red strong" : ""),
    txt("内容 " + stats.distinctContentCount + " 种"),
  );
}
function screen(req, s, active) {
  const grid = s.mode === "grid";
  const commute = req.id === "PG-248" && s.mode === "core";
  const web = s.mode === "web";
  const ran = active?.step >= 2;
  const hero = web ? "H5 落地页" : grid ? "负一屏 · 服务宫格" : commute ? "通勤卡片" : req.service;
  const icon = web ? "globe" : grid ? "layout-grid" : commute ? "car-front" : "smartphone";
  return col(
    phoneById(s.focus)?.landscape ? "hd-display hd-tablet" : "hd-display",
    row("between", txt("09:41", "small strong"), row("gap4", ico("signal", 13), ico("battery-full", 17))),
    feed(s)
      ? themeCard(s, ran, active)
      : col(
          "hd-hero gap8",
          ico(icon, 21, "blue"),
          txt(hero, "strong"),
          grid
            ? box(
                "hd-grid-preview",
                [1, 2, 3, 4, 5, 6].map((i) => txt(i, i === 3 && ran ? "hd-picked" : "")),
              )
            : null,
          commute ? txt(ran ? "28 分钟" : "弱网缓存", "hd-eta") : null,
          txt(
            web
              ? ran
                ? active.cloud
                  ? "H5 云端样例已收到"
                  : "页面已打开，等待云端核对"
                : "等待进入 H5"
              : grid
                ? ran
                  ? "已点击服务 3"
                  : "等待观察曝光"
                : commute
                  ? ran
                    ? "网络已恢复 · 刚刚更新"
                    : "到期时隐藏旧值"
                  : req.title,
            "small sub hd-hero-caption",
          ),
        ),
    col(
      "gap4 hd-mobile-meta",
      txt(phoneById(s.focus)?.id || "未选择设备", "mono small"),
      txt(active?.interrupted ? "回传待补" : active ? phoneSteps[active.step] : "待发送", "strong"),
    ),
  );
}
function mobile(req, s, offline, t) {
  const ctx = { ...deviceContext(s), phone: s.focus, runId: s.run?.id || "" };
  const live = reachable(s.focus, offline);
  const caption = t?.queued
    ? "恢复下发"
    : t?.interrupted
      ? "补发同一回执"
      : [phoneById(s.focus)?.landscape ? "平板接单" : "手机接单", "执行用例", "发回结果"][t?.step];
  return col(
    "hd-phone-area gap12",
    screen(req, s, t),
    !t ? txt(phoneById(s.focus)?.landscape ? "横屏平板预览 · 演练" : "手机预览 · 演练", "small muted") : null,
    t &&
      t.step < 3 &&
      btn(live ? caption : "等待本机上线", "device.next", ctx, "btn primary", "play", { disabled: !live }),
    t?.step === 2 && !t.interrupted && live && btn("模拟回执丢失", "device.drop", ctx, "btn quiet sm"),
    t?.step === 3 && s.mode === "web" && !t.cloud && btn("模拟补齐云端回执", "device.cloud", ctx, "btn", "globe"),
    t?.attempts?.length === 2 &&
      btn("模拟恢复后重试", "device.retry", ctx, "btn sm", "rotate-ccw", { disabled: !live }),
    t?.step === 3 && txt(phoneById(s.focus)?.landscape ? "已收到平板结果" : "已收到手机结果", "small green"),
  );
}
function comparison(req, s, t) {
  const run = s.run;
  const plan = run?.plan || prediction(req, s.mode);
  const result = t && outcome(run, t);
  const checked = t?.step === 3;
  const ready = reviewScenario(req, s);
  // In the one-missing fixture, retain the real position of every later packet.
  const aligned = result?.actual.slice() || [];
  if (checked && run.scenario === "missing" && result.first) aligned.splice(result.first - 1, 0, null);

  const received = run?.targets.filter((target) => target.step === 3).length || 0;
  const remaining = run?.targets.find((t) => t.step < 3 || (s.mode === "web" && !t.cloud));
  const sample =
    s.mode === "grid"
      ? "按曝光与点击次序比较逻辑实例，合并记录按包内顺序展开。"
      : s.mode === "web"
        ? "端侧与 H5 云端独立取证。"
        : feed(s)?.note || "先按本次操作冻结预期，再按发生顺序核对实报。";
  return col(
    "hd-compare gap12",
    row(
      "wrap between",
      title("操作与打点", 3),
      result ? tag(result.status, result.tone) : tag("预期 " + plan.length + " 条", "blue"),
    ),
    txt(sample, "small sub"),
    box(
      "hd-events",
      box("hd-line hd-cap", txt("操作"), txt("预期"), txt("实报")),
      plan.map(([op, label], i) => {
        const hit = aligned[i];
        const actual = hit?.label;
        const mismatch = checked && result.tone === "red" && result.first === i + 1;
        return box(
          "hd-line " + (mismatch ? "hd-alert" : ""),
          txt(op, "sub"),
          txt(label),
          col(
            "gap0",
            txt(
              actual || (checked ? (result.tone === "red" ? "未上报" : "待核实") : "—"),
              mismatch ? "red strong" : "",
            ),
            hit && run.scenario === "batch" && txt("第 " + hit.packet + " 包", "muted small"),
          ),
        );
      }),
    ),
    checked &&
      row(
        "gap6 wrap small sub",
        txt("预期 " + plan.length + " 条"),
        txt("· 实报 " + result.actual.length + " 条"),
        s.mode !== "web" && txt("· " + t.packets.length + " 个物理包"),
      ),
    checked && s.mode === "core" && req.id === "PG-194" && s.scenario !== "partial" && totalsHint(result),
    t?.attempts &&
      col(
        "gap6",
        txt("服务 A · 分次回执", "strong small"),
        t.attempts.map((a) =>
          row(
            "gap6",
            txt(a.id.slice(-3), "small mono sub"),
            txt(a.label, a.opened ? "green small" : "amber small"),
          ),
        ),
      ),
    result?.issues.length ? txt(result.issues.join("，"), "small " + result.tone) : null,
    run &&
      row(
        "between wrap",
        txt("设备回执 " + received + " / " + run.targets.length, "small sub"),
        remaining &&
          remaining.phone !== t?.phone &&
          btn(
            "查看 " + remaining.phone,
            "device.pick",
            { ...deviceContext(s), phone: remaining.phone },
            "btn sm",
            "chevron-right",
          ),
      ),
    ready
      ? btn("带入测试验收", "device.toReview", { id: req.id, scenario: ready }, "btn sm", "clipboard-check")
      : null,
    checked &&
      txt(
        ready
          ? t?.attempts?.length === 3
            ? "仅带入原流程，A03 重试记录单独保留。"
            : "仅带入本轮样例并清除旧签收，仍需测试手工复核。"
          : "诊断样例不替代测试签收。",
        "muted small",
      ),
  );
}
export function deviceView(req, state, offline = false) {
  const s = state;
  const goto = btn("测试验收", "tab.open", { kind: "evidence", id: req.id }, "btn", "clipboard-check");
  const top = head(
    "鸿蒙真机联调",
    req.id + " · " + req.version + " · R" + (req.revision ?? 1) + " · 离线演练，不连接真实设备。",
    goto,
  );
  if (!owns(req, state))
    return col(
      "hd-layout",
      top,
      txt("验收口径已更新，之前的联调样例已失效。", "amber"),
      btn("按新口径重建", "device.reset", {}, "btn primary"),
    );
  const run = s.run,
    ctx = deviceContext(s);
  const active = run?.targets.find((t) => t.phone === s.focus);
  const online = s.selected.filter((id) => reachable(id, offline)).length;
  const pending = run?.targets.filter((t) => t.step < 3 && reachable(t.phone, offline)).length;
  const controls = run
    ? [
        tag(run.id, "blue"),
        txt(feed(s)?.title || plans[s.mode], "strong"),
        txt(scenarios[s.scenario], "sub"),
        box("grow"),
        btn("新一轮", "device.clear", ctx, "btn sm", "rotate-ccw"),
        pending
          ? btn("跑完在线设备", "device.finish", { ...ctx, runId: run.id }, "btn primary", "list-checks")
          : null,
      ]
    : [
        select(
          "device.mode",
          s.mode,
          Object.entries({ ...plans, core: feedLabels[s.reqId]?.title || plans.core }),
          "选择演练用例",
        ),
        select(
          "device.scenario",
          s.scenario,
          validSamples(s.mode, req.id).map((id) => [id, scenarios[id]]),
          "选择实报样例",
          { disabled: s.mode === "web" },
        ),
        box("grow"),
        btn(
          offline && online < s.selected.length
            ? "发送 " + online + " 台 · 等待 " + (s.selected.length - online) + " 台"
            : "发送到 " + s.selected.length + " 台",
          "device.send",
          ctx,
          "btn primary",
          "send",
          {
            disabled: !online || requiresExpiry(req, s.mode),
          },
        ),
      ];
  return col(
    "hd-layout gap16",
    top,
    row("wrap hd-toolbar", controls),
    !run &&
      requiresExpiry(req, s.mode) &&
      row(
        "hint warn wrap",
        txt("当前 PRD 的缓存时限不明确，请补充后再运行。", "grow"),
        btn("查看 PRD", "tab.open", { kind: "artifacts", id: req.id, section: "prd" }, "btn sm"),
      ),

    box(
      phoneById(s.focus)?.landscape ? "hd-stage hd-wide-stage" : "hd-stage",
      roster(s, offline, active),
      mobile(req, s, offline, active),
      comparison(req, s, active),
    ),
  );
}
