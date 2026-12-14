function scenesPanel() {
  openPanel(
    "选择演练场景",
    `<p>${live ? "当前窗口正在共享演练。打开独立样例不会影响其他窗口。" : "各场景在新标签页独立打开，保留当前操作进度。"}</p>
 <div class="scenelist">${Object.entries(scenes)
   .map(([id, [name, desc, r]]) =>
     btn(
       `<span><b>${name}</b><small>${desc}</small></span><span>${roleName(r)} ${icon("ArrowUpRight", 14)}</span>`,
       "scene:" + id,
       "scene",
     ),
   )
   .join("")}</div>`,
    btn("查看操作指南", "help", "outline", "CircleHelp") + btn("查看适配说明", "mapping", "primary", "Braces"),
    "wide",
  );
}
let helperPrototype;
const prototypeScopes = new Set();
function prototypeScope(role) {
  const key = JSON.stringify(["delivery", requestedScene, params.get("room"), role, selection.ids]);
  prototypeScopes.add(key);
  return key;
}
function resetHelperPrototypes() {
  helperPrototype?.dispose();
  helperPrototype = undefined;
  for (const key of prototypeScopes) window.PaymentGoPrototype.clearScope(key);
  prototypeScopes.clear();
}
function helperView() {
  const chat = el("helper-prototype");
  // The first shared snapshot owns the initial minutes, not the offline fixture.
  if (live && !online && !helperPrototype) {
    chat.hidden = true;
  } else {
    helperPrototype = window.PaymentGoPrototype.mount(chat, {
      variant: "commute",
      scope: prototypeScope(who),
      title: nav.helper[0],
      minutes: s.minutes,
      proposed: s.ask?.minutes,
    });
  }
  const n = next(s),
    bad = failures(s);
  const panels = [
    [
      "对照 PRD 与 SE",
      current(s) ? "已比对" : "有差异",
      current(s)
        ? `AC-02 r${s.version} 已对应 ${contract(s)}，当前有效期 ${s.minutes * 60} 秒。`
        : `PRD 已变更为 ${s.minutes} 分钟，SE 仍为 C${s.se}，当前方案需确认。`,
      "se",
    ],
    [
      "核对端云构建",
      ready(s) ? "已关联" : "未齐备",
      pair(s) + (s.ask ? " · 仅适用于现行规则。" : " · 构建版本变更后重新联调。"),
      "stories",
    ],
    [
      "核对验证记录",
      bad.length ? "有失败项" : inspectCloud(s).outcomeOK ? "端侧待确认" : "待补齐",
      bad.length
        ? `${s.report.id} · ${bad.map(roleName).join("、")} 需要修复。`
        : `${s.report?.id || "尚无分支结果"} · ${inspectCloud(s).runLabel} · 端侧判据待确认`,
      "qa",
    ],
    [
      "分派与提醒",
      s.ask || n.includes("design") ? "待决策" : bad.length ? "待修复" : "静默",
      n.length ? n.map((k) => roles[needs[k]][1] + " · " + titleOf[k]).join("，") : "等待端侧判据，暂停验收。",
      "log",
    ],
  ];
  return `<div class="spread"><div class="first">
 ${section("协作服务 · 一次检查", "按当前演练数据核对结果。仅展示建议与缺口，未启动 DSH 或连接服务器。", panels.map(([title, state, desc, target], i) => btn(`<span class="stepmark">${icon(["FileDiff", "GitBranch", "ListChecks", "Users"][i], 18)}</span><span><b>${title}</b><small>${safe(desc)}</small></span><span class="spacer"></span>${tag(state)}${icon("ChevronRight", 14)}`, "page:" + target, "linebtn")).join(""), btn("适配说明", "mapping", "outline", "Braces"))}
 ${section("本地 DSH · 任务简报", "根据验收条件、角色和失败证据生成文本，供人工检查。内容不会自动送入会话。", `<pre class="context">${safe(handoff(s, who))}</pre><div class="actions">${btn("保存简报", "brief", "outline", "Download")}${btn("切换角色", "roles", "link")}</div>`, tag(roleName(who), "blue"))}
 </div><div class="first">${section("人工决策", "", s.ask || n.includes("design") ? `<p>${nextLabel(n[0])}。收到决定后重新校验版本，再继续受影响的步骤。</p><div class="actions">${btn("预览交互卡片", "card", "primary")}</div>` : "<p>当前没有需单独确认的体验或设计变化。</p>")}
 ${section("共享范围", "", "<p>团队看到已确认的条件、设计、构建编号、用例结果和决策摘要。</p><p>个人对话、草稿、浏览器数据和本地文件留在个人工作区。</p>")}
 ${section("跨端衔接", "", "<p>当 PC 离线，协作服务可保留待办并接收已授权的卡片决定。依赖本机页面或设备的步骤等待原工作区恢复。</p>")}</div></div>`;
}
function mappingPanel() {
  const sample = contractExample(s);
  openPanel(
    "PC 适配说明",
    `<p>下列名称均为原型约定。正式字段、员工身份和读写权限由公司团队映射。</p>
 <div class="mapping">${[
   ["文档与需求", "PRD 章节、SE 设计段落，保留来源编号、版本和锚点。"],
   ["Story 与流水线", "按仓库、相对路径和提交定位 story*.md，平台任务编号非必需。"],
   ["设备与测试平台", "核对构建、套件、用例、设备任务和证据地址。缺失或版本过期时保持待复验。"],
   ["WeLink 员工助手", "服务校验操作人、决策版本与处理状态。过期消息只展示最新结论。"],
   ["DSH 与桌面宿主", "接收最小任务简报，在可见的同一标签页执行，随时允许暂停和接管。"],
 ]
   .map(([a, b]) => `<article><b>${a}</b><p>${b}</p></article>`)
   .join("")}</div>
 <details><summary>查看本次适配样例 JSON</summary><pre>${safe(JSON.stringify(sample, null, 2))}</pre></details>`,
    btn("下载当前适配样例", "adapter", "primary", "FileDown"),
    "wide",
  );
}
function boardTask({ a, i: idx, r }) {
  const f = a === focus;
  const label = !f
    ? "基线 r1"
    : s.plan
      ? "待核对 PRD"
      : s.ask
        ? "待产品确认"
        : !current(s)
          ? "待方案"
          : r === "qa"
            ? status(s)
            : failures(s).includes(r)
              ? "待修复"
              : s[r]?.ref || "待提交";
  return btn(
    `<span class="taskid">${topic(a, r)}</span><strong>${a[r]}</strong><span class="taskinfo">${a.id} · ${storyRef(s, a, r).commit || "等待提交"}</span><span class="taskperson">${person(r)} ${roleName(r)}<span>${label}</span></span>`,
    "trace:" + idx,
    "task",
  );
}
function groupDone(list) {
  return items
    .map((a) => {
      const matched = list.filter((t) => t.a === a);
      if (!matched.length) return "";
      return `<details class="donegroup"><summary><span>${a.id}　${matched.length} 项</span><b>${a.title}</b></summary>${matched.map(boardTask).join("")}</details>`;
    })
    .join("");
}
