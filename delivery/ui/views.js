function section(title, note = "", body = "", right = "") {
  return `<section class="block"><div class="sectitle"><h3>${title}</h3>${right}</div>${note ? `<p class="subintro">${note}</p>` : ""}${body}</section>`;
}
function showEvents(max) {
  const rows = [...s.events].reverse();
  const baseline = [
    ["qa", "发现弱网下的过期估时风险", "断网 4 分钟，卡片仍显示 32 分钟。请产品确认时限。"],
    ["qa", "基线用例归档", "3 条验收条件均已有 v1 用例，端侧判据待确认。"],
    ["se", "确认方案 C1", "约定有效期为 300 秒，达到时限即隐藏。"],
  ];
  const events = rows.concat(baseline.map(([role, title, detail]) => ({ role, title, detail })));
  return `<div class="timeline">${events
    .slice(0, max)
    .map(
      (e) =>
        `<div class="event">${person(e.role)}<div><div><span>${roles[e.role][1]}</span>　${safe(e.title)}</div><p>${safe(e.detail)}</p></div><small>${e.at ? stamp(e.at) : "初始样例"}</small></div>`,
    )
    .join("")}</div>`;
}
function recentView() {
  return section("最近动态", "", showEvents(2), btn("全部记录" + icon("ChevronRight", 13), "page:log", "link"));
}
function mineView() {
  const n = pending(s, who);
  const scope = {
    pm: "定义用户收益和验收条件。只在规则变化或体验存在分歧时处理决策。",
    se: "明确端云字段、异常处理和兼容方案。确认后双方可独立提交。",
    ark: "负责缓存判定与卡片渲染，使用约定的样例响应开展自测。",
    java: "负责通勤服务的有效期和事件去重，按当前方案提供服务构建。",
    qa: "从 PRD 阶段准备临界值、真机场景和打点用例，端云就绪后验证同一对构建。",
  };
  const mine = n.length
    ? attention()
    : section(
        "当前没有待办",
        next(s).length ? "已完成当前角色可处理的部分，无需重复确认。" : "端侧通过判据待确认，当前不能签收。",
        `<div class="actions">${next(s)
          .map((k) => jump(k, "outline"))
          .join("")}</div>`,
      );
  return `<div class="reading">${section(`<span class="inline">${person(who)}${roles[who][1]} · ${roleName(who)}</span>`, scope[who], "", btn("切换角色", "roles", "outline"))}${mine}
 ${section("我的关联交付物", "", items.map((a, i) => `<button class="linebtn" data-do="trace:${i}"><small>${sides.includes(who) ? topic(a, who) : a.id}</small><span>${a[who] || a.title}</span>${traceCell(a, who === "pm" ? "prd" : who)}${icon("ChevronRight", 15)}</button>`).join(""))}</div>`;
}
function logView() {
  return `<div class="reading">${section("决策与操作记录", "按北京时间倒序排列，包含提出、确认、构建和验证。初始数据为演示样例。", showEvents(), btn("WeLink 预览", "card", "outline", "MessageCircle"))}
 ${section(
   "历史版本与报告",
   "旧构建与决策可复查。只有当前分支、条件和构建均匹配的报告可用于验收。",
   s.history.length
     ? [...s.history]
         .reverse()
         .map((h, i) =>
           btn(
             `<span>PRD v${h.version}　${pair(h)}</span><span class="spacer"></span>${h.report?.id || "未联调"}${icon("ChevronRight", 15)}`,
             "archive:" + (s.history.length - 1 - i),
             "linebtn",
           ),
         )
         .join("")
     : '<div class="empty">当前没有已替代的构建。</div>',
 )}</div>`;
}
function prdView() {
  return `<div class="spread"><div class="first">${section(
    "PRD · 本地快照 " + number(s),
    "用户打开负一屏即可查看去公司的预计用时。网络中断后，卡片应明确提示时效，避免用户把旧路况当成实时结果。",
    `<div class="meta">WiseDevOps · RR-DEMO-24 / SR-DEMO-217　　产品　林芮　　只读样例</div>`,
    btn("导出 PRD", "file:0", "outline", "Download"),
  )}
 ${section(
   "验收条件",
   "",
   items
     .map(
       (
         a,
         i,
       ) => `<article><div class="linehead"><small>${a.id} / r${revision(s, a)}</small><h4>${a.title}</h4>${btn("端云 Story", "trace:" + i, "link")}</div><p>${rule(a, s.minutes)}</p>
 ${a === focus ? `<div class="note">${s.plan ? `<b>产品已同意 ${s.plan.minutes} 分钟，等待 PRD 更新</b><p>当前快照继续作为执行依据。</p>` : s.ask ? `<b>待确认　${s.minutes} → ${s.ask.minutes} 分钟</b><p>${safe(s.ask.why)}</p>` : `<p>当前时限为 ${s.minutes} 分钟。再次变更会保留历次记录。</p>`}<div class="actions">${jump(s.plan ? "sync" : s.ask ? "resolve" : "raise")}${btn("影响范围", "trace:1", "link")}</div></div>` : ""}</article>`,
     )
     .join(""),
 )}</div>${phone()}</div>`;
}
function spec(m) {
  return `<div class="spec"><div class="meta">通勤服务 · 响应样例</div><pre>${safe(JSON.stringify(sample(m), null, 2))}</pre></div>`;
}
function designBlock() {
  return `<p>${seText(s.minutes)}</p>
 <div class="fields"><div><b>Java · 通勤服务</b><p>写入生成时间和有效期。禁止用缓存读取时间重置有效期。</p></div><div><b>ArkTS · 通勤卡片</b><p>先校验字段。断网保留原时间，到期收起数字，保留刷新入口。</p></div></div>
 <p class="meta">兼容策略</p><p>新端读取旧响应时隐藏无法判断时效的估时。旧端若忽略有效期，需要隔离灰度，验证后再扩大范围。</p>`;
}
function seView() {
  return `<div class="spread specview"><div class="first">${section(
    "SE-217 · " + contract(s),
    `WiseDevOps · AR-DEMO-38 / SR-DEMO-217「需求设计说明书」 · 基线标题 v${s.se}.0。${current(s) ? "已确认，可按当前设计联调。" : "方案草稿待确认，当前生效方案为 C" + s.se + "。"}`,
    `<div class="chain"><span>Java 通勤服务</span>${icon("ArrowRight")}<span>响应快照</span>${icon("ArrowRight")}<span>ArkTS 卡片</span></div>`,
    btn("导出 SE", "file:1", "outline", "Download"),
  )}
 ${section("设计与验收映射", "", items.map((a, i) => `<article><div class="linehead"><small>${a.id} / C${revision(s, a)}</small><h4>${a.title}</h4>${btn("关联任务", "trace:" + i, "link")}</div><p>${a.design}</p>${a === focus ? designBlock() : ""}</article>`).join(""))}
 </div><div class="first">${section("有效期约定", current(s) ? "当前方案" : "拟议方案 · 待 SE 确认", spec(s.minutes) + `<div class="actions">${next(s).includes("design") ? jump("design") : btn("查看 Story", "page:stories", "outline")}</div>`)}
 ${section(
   "临界值示例",
   "",
   scenarios(focus, s.minutes)
     .slice(0, 3)
     .map(([t, e]) => `<div class="kv"><span>${t}</span><b>${e}</b></div>`)
     .join(""),
 )}</div></div>`;
}
function taskState(a, r) {
  if (a !== focus) return 3;
  if (s.ask || s.plan) return 0;
  if (!current(s)) return 0;
  if (scopeOK(s, r)) return 2;
  if (!s[r] || failures(s).includes(r)) return 1;
  return 2;
}
function storyView() {
  const tasks = items
    .flatMap((a, i) => sides.map((r) => ({ a, i, r, state: taskState(a, r) })))
    .filter(
      ({ r, a }) => storyFilter === "all" || storyFilter === r || (storyFilter === "affected" && a === focus),
    );
  const filters = { all: "全部", affected: "本次涉及", ark: "ArkTS", java: "Java" };
  return `<div class="bar"><div class="filters">${Object.entries(filters)
    .map(([k, v]) => btn(v, "filter:" + k, k === storyFilter ? "picked" : ""))
    .join("")}</div><small>端侧 3 份 · 云侧 3 份 · 仓内 Markdown</small></div>
 ${
   next(s).length
     ? `<div class="boardhelp"><span>${icon("CornerDownRight", 15)} ${status(s)}</span><div class="spacer"></div>${next(
         s,
       )
         .map((k) => jump(k, "link"))
         .join("")}</div>`
     : ""
 }<div class="board">${["等待依赖", "开发与修复", "已提测", "基线留档"]
   .map((name, i) => {
     const list = tasks.filter((t) => t.state === i);
     return `<section class="lane"><h4>${icon(["Clock", "CircleDot", "GitPullRequest", "CircleCheck"][i], 16)}${name}<small>${list.length}</small></h4>
 ${(i === 3 ? groupDone(list) : list.map(boardTask).join("")) || '<div class="empty">暂无任务</div>'}</section>`;
   })
   .join(
     "",
   )}</div><div class="note smallnote">每份 Story 通过仓库、文件路径和 Git 提交定位。选择卡片查看验收条件与验证结果。</div>`;
}
function results(cases, active = true) {
  return `<div class="results"><div><span>编号</span><span>输入</span><span>预期</span><span>样例结果</span><span>结论</span></div>${cases.map((c) => `<div class="${c.pass === false ? "bad" : ""}"><span>${active ? btn(c.id, "testcase:" + c.id, "casebtn") : c.id}</span><span>${c.t}</span><span>${c.e}</span><span>${c.got || "—"}</span><span>${tag(caseVerdict(c), c.pass === true ? "green" : c.pass === false ? "red" : c.deviation || c.uncertain ? "amber" : "")}</span></div>`).join("")}</div>`;
}
