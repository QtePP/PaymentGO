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
function helperView() {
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
function sourceView() {
  const rows = [
    [
      "PRD 需求",
      "WiseDevOps · 只读",
      "RR-DEMO-24 / SR-DEMO-217",
      "RR 或 SR 需求单内读取。仓内 svgprd.md 是副本，vN 是本地快照序号。接口是否提供独立版本需在公司环境复核。",
      "本地快照 " + number(s),
      "prd",
    ],
    [
      "SE 设计",
      "需求设计说明书",
      "AR-DEMO-38 / SR-DEMO-217",
      "当前映射使用 WiseDevOps 正式设计槽位。CLI 归档的 other 类型不能代替 design。网页归档、建立或解除基线需独立授权。",
      "基线标题 v" + s.se + ".0",
      "se",
    ],
    [
      "SE 副本",
      "DBOX · 待核验",
      "目录 OID / 文档 OID",
      "并行文档来源。目录名中的版本串不作为对象版本使用。当前没有已验证的读写连接。",
      "未连接",
      "se",
    ],
    [
      "端侧 Story",
      "Git · 示例路径",
      storyRef(s, focus, "ark").path,
      "结合仓库和提交定位文件。重命名时人工核对关联关系，不能仅按文件名判定。",
      storyRef(s, focus, "ark").commit || "待提交",
      "stories",
    ],
    [
      "云侧 Story",
      "Git · 示例路径",
      storyRef(s, focus, "java").path,
      "同一条需求关联独立云侧文件。提交更新后只替换对应分支结果。",
      storyRef(s, focus, "java").commit || "待提交",
      "stories",
    ],
    [
      "测试设计",
      "文件 · 示例模板",
      "测试用例.xlsx / 评审脑图.xmind",
      "需求编号与用例编号是文件内字段。用文件摘要、工作表与文内编号定位。用例设计与云龙执行结果分开核对。",
      "待映射模板",
      "qa",
    ],
    [
      "推送与内容校验",
      "云龙 APITest",
      "tcId / number / aw_instance / check_point_list",
      "核对身份、步骤和 property、comparison、value。内容一致不代表执行通过。",
      inspectCloud(s).pushLabel,
      "qa",
    ],
    [
      "执行结果",
      "云龙 APITest",
      "taskId / caseResults[].result / failureCause / logs",
      "按任务核对实跑身份、步骤和断言。执行结果必须对应同一回读。",
      inspectCloud(s).runLabel,
      "qa",
    ],
    [
      "端侧自动化",
      "待确认",
      "taskReport / screenshotEvidence / deviceLogEvidence",
      "仅记录材料，未指定充分条件。",
      "待确认",
      "qa",
    ],
  ];
  return (
    '<div class="reading">' +
    section(
      "来源与适配",
      "以下为同事提供的工具链线索和虚构定位样例。当前原型离线运行，未查询任何公司平台。",
      rows
        .map(
          ([name, source, id, note, badge, target]) =>
            '<article><div class="linehead"><h4>' +
            name +
            "</h4>" +
            tag(badge) +
            " " +
            btn("查看", "page:" + target, "link") +
            '</div><div class="anchor">' +
            source +
            "　" +
            id +
            "</div><p>" +
            note +
            "</p></article>",
        )
        .join(""),
      btn("下载适配样例", "adapter", "outline", "Download"),
    ) +
    "</div>"
  );
}
function casePanel(id) {
  const c = caseRows(s).find((c) => c.id === id);
  openPanel(
    c.id + " · " + c.title,
    '<p class="meta">测试用例.xlsx · 文内编号 · ' +
      c.requirement +
      "</p>" +
      [
        ["验收条件", c.ac + " · " + c.acTitle],
        ["验证类型", c.track],
        ["前置条件", c.pre],
        ["步骤", c.step],
        ["示例输入", c.input],
        ["预期", c.expected],
        ["关联报告", c.ref || "当前构建尚未验证"],
      ]
        .map(
          ([title, value]) =>
            '<div class="caseLine"><small>' + title + "</small><span>" + value + "</span></div>",
        )
        .join(""),
    btn("查看评审脑图", "mindmap", "outline", "ListTree") + btn("返回测试与验收", "page:qa", "primary"),
  );
}
function mapPanel() {
  const rows = caseRows(s);
  openPanel(
    "评审脑图 · 通勤路况卡片",
    '<p class="meta">按验收条件和验证类型分组，选择用例查看步骤。编号仅在样例文件内生效。</p>' +
      items
        .map(
          (a) =>
            '<details class="acTree" ' +
            (a === focus ? "open" : "") +
            "><summary>" +
            a.id +
            "　" +
            a.title +
            "</summary>" +
            Object.keys(lanes)
              .map(
                (k) =>
                  "<div><b>" +
                  lanes[k] +
                  "</b>" +
                  rows
                    .filter((c) => c.ac === a.id && c.suite === k)
                    .map((c) => btn(c.id + "　" + c.title, "testcase:" + c.id, "link"))
                    .join("") +
                  "</div>",
              )
              .join("") +
            "</details>",
        )
        .join(""),
    btn("关闭", "close", "outline"),
  );
}
