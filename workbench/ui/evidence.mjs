import { cacheLimit } from "../logic/limits.mjs";
import { members } from "../logic/domain.mjs";
import { cloudFixture, evaluateCloud, deviceFixture, evaluateDevice } from "../logic/evidence.mjs";
import { box, row, col, ico, title, txt, head, tag, btn, check, select } from "./dsl.mjs";

export const evidenceIcons = ["smartphone", "cloud", "check", "circle-check", "circle-alert", "files"];

const canSign = (name) => members.some((m) => m.name === name);
const samples = {
  device: [
    ["matched", "正常顺序"],
    ["swapped", "仅交换顺序"],
    ["duplicate", "漏报与重报相抵"],
    ["missing", "缺少一次上报"],
  ],
  cloud: [
    ["passed", "完整执行"],
    ["missing", "缺少 tcId"],
    ["pushed", "仅推送与回读"],
    ["changed", "回读断言不符"],
    ["clone", "运行了参考用例"],
    ["failed", "执行失败"],
  ],
};

/** One serializable record per requirement revision. No sample creates a sign-off. */
export function initEvidence(req) {
  return {
    reqId: req.id,
    workspaceId: req.workspaceId,
    version: req.version,
    revision: req.revision ?? 1,
    stale: (req.revision ?? 1) > 1,
    cloud: req.id === "PG-234" ? "pushed" : "passed",
    device: req.id === "PG-232" ? "swapped" : "matched",
    reviewer: "",
    confirmed: false,
    confirmedBy: "",
  };
}

function current(req, ev) {
  return (
    ev.reqId === req.id &&
    ev.workspaceId === req.workspaceId &&
    ev.version === req.version &&
    (ev.revision ?? 1) === (req.revision ?? 1)
  );
}

function reports(req, ev) {
  const app = deviceFixture(req.id, ev.device, req);
  const api = cloudFixture(req.id, ev.cloud, req);
  const device = evaluateDevice(req.id, app);
  const cloud = evaluateCloud(req.id, api, req);
  return { app, api, device, cloud, ready: device.matched && cloud.passed };
}

function clearReview(ev) {
  Object.assign(ev, { reviewer: "", confirmed: false, confirmedBy: "" });
}

/** Scene changes invalidate both the named review and the final confirmation. */
export function evidenceAction(req, ev, memberName, name, context = {}) {
  if (!current(req, ev)) return "当前版本与报告不符，请重新核对";
  if (req.stage === "release") return "交付记录仅供查看";
  if (ev.stale) {
    if (name !== "evidence.refresh") return "请先按新修订复测";
    if (req.id === "PG-248" && !cacheLimit(req)) return "请在 PRD 中明确一个缓存过期时限";
    if (!canSign(memberName)) return "请由测试人员执行";
    clearReview(ev);
    ev.stale = false;
    ev.cloud = "passed";
    ev.device = "matched";
    return "已生成 R" + ev.revision + " 的新样例，请单独进行人工复核";
  }
  if (name === "evidence.field") {
    const { field, value } = context;
    const key = field === "evidence.cloud" ? "cloud" : field === "evidence.device" ? "device" : "";
    if (!key || !samples[key].some(([id]) => id === value)) return "未知演练场景";
    if (ev[key] === value) return;
    const hadReview = !!ev.reviewer || ev.confirmed;
    ev[key] = value;
    if (key === "device") {
      ev.deviceRun = "";
      ev.devicePhones = [];
    }
    clearReview(ev);
    if (hadReview) return "样例已变更，请重新复核";
    return;
  }
  if (req.stage !== "verify") return "需求进入验证阶段后可确认验收";
  if (!canSign(memberName)) return "请确认本次复核人";
  if (name === "evidence.revoke" && ev.confirmed) {
    if (ev.confirmedBy !== memberName) return "请由本次复核人撤销签收";
    clearReview(ev);
    return "已撤销本次演练确认";
  }
  if (ev.confirmed) return "本次演练已确认";
  if (!reports(req, ev).ready) return "请先核对端侧差异和云侧凭证";
  if (name === "evidence.review") {
    ev.reviewer = ev.reviewer === memberName ? "" : memberName;
  } else if (name === "evidence.confirm") {
    if (ev.reviewer !== memberName) return "请本人先手工复核";
    ev.confirmedBy = memberName;
    ev.confirmed = true;
    return "测试已确认，可回到需求概览推进交付";
  }
}

function reviewBar(req, ev, member, { cloud, device, ready }) {
  const verify = req.stage === "verify";
  const released = req.stage === "release";
  const signed = ev.confirmed && ready;
  const reviewed = canSign(member) && ev.reviewer === member;
  const state = signed
    ? "测试已确认"
    : released
      ? "交付记录"
      : !verify
        ? "提前预演"
        : ready
          ? "待人工复核"
          : "需核对";
  let tip = "端侧自动通过标准待定，请测试人员手工复核。";
  if (signed) tip = `${ev.confirmedBy} 已确认 ${req.version} 的测试结果`;
  else if (released) tip = "已交付，仅查看本次样例";
  else if (!verify) tip = "可以切换样例，进入验证阶段后再签收";
  else if (!ready) {
    const issues = [];
    if (!device.matched) issues.push("打点有差异");
    if (!cloud.content) issues.push("用例回读未核实");
    else if (!cloud.execution) issues.push("云侧执行未通过");
    tip = issues.join("，") + "。请先核对下方记录。";
  }
  return row(
    "ev-review panel wrap",
    col(
      "grow gap4",
      row(
        "gap6",
        ico(signed ? "circle-check" : "circle-alert", 17, signed ? "green" : "amber"),
        title(state, 3),
        tag("验收演练"),
      ),
      txt(tip, "small sub"),
    ),

    verify && ready && canSign(member) && !signed
      ? check("我承担本次测试复核，已核对端侧表现与云侧结果", reviewed, "evidence.review")
      : null,
    verify && signed && ev.confirmedBy === member ? btn("撤销确认", "evidence.revoke", {}, "btn quiet sm") : null,
    verify && !signed
      ? btn("确认验收", "evidence.confirm", {}, "btn primary", "check", { disabled: !ready || !reviewed })
      : null,
    verify && signed ? btn("返回需求概览", "tab.open", { kind: "overview", id: req.id }, "btn primary") : null,
  );
}

function panelHead(req, ev, key, name, icon) {
  return row(
    "between wrap",
    row("gap8", ico(icon, 19, "blue"), title(name, 2)),
    req.stage !== "release"
      ? select(`evidence.${key}`, ev[key], samples[key], name + "演练场景", { cls: "ev-scene" })
      : null,
  );
}

function detail(label, value, cls = "") {
  return box("ev-pair", txt(label, "muted"), txt(value, cls));
}

function devicePanel(req, ev, { app, device }) {
  // Leave a visible gap for a missing event rather than shifting subsequent rows.
  const aligned = [...app.actual];
  if (aligned.length < app.expected.length) {
    const gap = app.expected.findIndex((item) => !aligned.includes(item));
    if (gap >= 0) aligned.splice(gap, 0, null);
  }
  return col(
    "panel ev-side gap16",
    panelHead(req, ev, "device", "端侧打点", "smartphone"),
    row(
      "wrap gap8",
      tag(device.matched ? "顺序一致" : "实报有差异", device.matched ? "green" : "red"),
      txt(`预期 ${app.expected.length} 条 · 实报 ${app.actual.length} 条`, "small sub"),
    ),
    box(
      "ev-sequence",
      box("ev-line ev-caption", txt("序号"), txt("预期打点"), txt("实报打点")),
      app.expected.map((event, i) => {
        const ok = event === aligned[i];
        return box(
          "ev-line" + (ok ? "" : " ev-mismatch"),
          txt(String(i + 1).padStart(2, "0"), "muted mono"),
          txt(event),
          txt(aligned[i] ?? "未上报", ok ? "" : "red strong"),
          ico(ok ? "check" : "circle-alert", 15, ok ? "green" : "red"),
        );
      }),
    ),
    !device.matched ? txt(device.reasons.join(" · "), "small red") : null,
    col(
      "gap8 ev-details",
      title("端侧凭证", 4),
      ev.deviceRun && detail("回执轮次", ev.deviceRun + " · " + ev.devicePhones.join(" / "), "mono"),
      detail("任务报告", app.taskReport ?? "待补充", "mono"),
      detail("截图", app.screenshotEvidence ?? "待补充", "mono"),
      detail("设备日志", app.deviceLogEvidence ?? "待补充", "mono"),
      txt("文件为样例引用，仅供复核。", "muted small"),
    ),
  );
}

function assertion(c) {
  return c.check_point_list.map((p) => `${p.property} ${p.comparison} ${p.value}`).join(" · ");
}

function cloudPanel(req, ev, { api, cloud }) {
  const { target, readback, execution } = api;
  const result = execution?.caseResults[0];
  const zero = result?.result === 0 || result?.result === "0";
  const pushLabel = cloud.content ? "内容一致" : cloud.pushed ? "内容不符" : "推送未确认";
  const runLabel = !execution
    ? "尚未执行"
    : cloud.passed
      ? "执行通过"
      : !cloud.content
        ? "待核对回读"
        : zero
          ? "实跑对象不符"
          : "执行失败";
  return col(
    "panel ev-side gap16",
    panelHead(req, ev, "cloud", "云龙 APITest", "cloud"),
    col(
      "gap8 ev-details",
      row("wrap between", title("推送与内容校验", 3), tag(pushLabel, cloud.content ? "green" : "red")),
      detail("目标用例", `${target.tcId} · ${target.number}`, "mono"),
      detail(
        "tcId / number",
        `${readback.tcId ?? "缺少 tcId"} · ${readback.number}`,
        cloud.pushed ? "mono" : "mono red",
      ),
      detail("回读步骤", readback.aw_instance.map((step) => step.action).join(" · ")),
      !cloud.content ? detail("目标断言", assertion(target), "mono") : null,
      detail("回读断言", assertion(readback), assertion(target) === assertion(readback) ? "mono" : "mono red"),
    ),
    col(
      "gap8 ev-details ev-run",
      row(
        "wrap between",
        title("执行结果", 3),
        tag(runLabel, cloud.passed ? "green" : !execution || !cloud.content ? "amber" : "red"),
      ),
      execution
        ? [
            detail("taskId", execution.taskId, "mono"),
            detail(
              "实跑用例",
              `${result.tcId} · ${result.number}`,
              result.tcId === target.tcId ? "mono" : "mono red",
            ),
            detail("实跑步骤", result.executed.aw_instance.map((step) => step.action).join(" · ")),
            detail(
              "实跑断言",
              assertion(result.executed),
              assertion(target) === assertion(result.executed) ? "mono" : "mono red",
            ),
            detail("result", String(result.result), zero ? "mono" : "mono red"),
            detail("failureCause", result.failureCause || "空", result.failureCause ? "red" : ""),
            detail("执行日志", result.logs.join(" · "), "mono"),
          ]
        : txt("仅回读了用例和断言，尚无执行报告。", "small sub"),
      execution && !cloud.passed ? txt(cloud.reasons.join(" · "), "small red") : null,
    ),
  );
}

/** Author a single declarative acceptance surface, bound to the active workspace and revision. */
export function evidenceView(req, ev, memberName) {
  const heading = head(
    "测试验收",
    `${req.id} · ${req.title} · ${req.version} · R${req.revision ?? 1}`,
    btn("真机联调", "tab.open", { id: req.id, kind: "device" }, "btn", "smartphone"),
    btn("查看交付物", "tab.open", { id: req.id, kind: "artifacts" }, "btn", "files"),
  );
  if (!current(req, ev))
    return col("ev-root", heading, txt("这份报告与当前工作区或版本不符，请重新核对。", "red"));
  if (ev.stale && req.id === "PG-248" && !cacheLimit(req))
    return col(
      "ev-root",
      heading,
      txt("无法确定过期时限，请在 PRD 写清一个具体时限，例如「超过 360 秒隐藏估时」。", "amber"),
    );
  if (ev.stale)
    return col(
      "ev-root gap16",
      heading,
      col(
        "panel gap16",
        tag("旧凭证已失效", "amber"),
        title("验收口径已更新到 R" + ev.revision, 2),
        txt("上一版的检查结果不能用于本轮签收。请先核对变更，再按新版条件复测。", "sub"),
        req.acceptance.map((t) => row("gap8", ico("circle-dot", 15, "blue"), txt(t))),
        canSign(memberName)
          ? btn("按新口径模拟复测", "evidence.refresh", {}, "btn primary", "refresh-cw")
          : txt("请确认复核身份后继续。", "muted"),
      ),
    );
  const report = reports(req, ev);
  return col(
    "ev-root gap16",
    heading,
    reviewBar(req, ev, memberName, report),
    box("ev-grid", devicePanel(req, ev, report), cloudPanel(req, ev, report)),
  );
}
