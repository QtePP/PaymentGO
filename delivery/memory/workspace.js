/** Local work-memory review. The timers and approvals here never control a real DSH instance. */
let wmTab = "today",
  wmState = memoryState(true),
  wmBusy = false,
  wmLoaded = !wmNative;
const wmTabs = {
  today: "今日时间线",
  decisions: "会议与决策",
  promises: "我的承诺",
  findings: "主动发现",
  privacy: "记忆与隐私",
};
const wmNames = {
  proposal: "会议纪要",
  delay: "WeLink 延期提议",
  enable: "开启定向事件",
  disable: "关闭定向事件",
  confirm: "产品采纳调整",
  baseline: "SE 核对 PRD",
  keep: "保留现行规则",
  dismiss: "维持原计划",
  defer: "产品同意延期",
  "ack-pause": "暂停回执",
  resume: "申请恢复",
  "ack-resume": "恢复回执",
  done: "完成复测承诺",
  reopen: "重新打开承诺",
};
const wmCommands = {
  proposed: [
    ["confirm", "确认仅国内调整"],
    ["keep", "保留现行规则"],
  ],
  approved: [["baseline", "模拟核对 PRD"]],
  delayReview: [
    ["defer", "确认延期"],
    ["dismiss", "维持原计划"],
  ],
  pausePending: [["ack-pause", "模拟宿主暂停回执"]],
  paused: [["resume", "请求恢复"]],
  resumePending: [["ack-resume", "模拟宿主恢复回执"]],
};
function wmEventText(e) {
  const target = e.thresholdMs;
  return {
    proposal: `国内八宫格曝光门槛拟调整为 ${target} ms，海外不变。`,
    delay: "员工助手转交了延期提议，等待产品确认。",
    enable: "仅接收演练员工助手的定向事件。",
    disable: "不再接收新的定向事件。",
    confirm: "等待需求快照核对，现行阈值继续生效。",
    baseline: `国内演练快照更新为 ${target} ms，海外保持 500 ms。`,
    keep: "不更改当前快照。",
    dismiss: "未下达暂停请求。",
    defer: "只请求暂停国内曝光复测，尚未确认停止。",
    "ack-pause": "当前步骤已暂停，海外与 H5 任务继续。",
    resume: "等待宿主确认恢复。",
    "ack-resume": "国内曝光复测继续。",
    done: "复测待办已标记完成，未改变验收状态。",
    reopen: "待办已恢复。",
  }[e.kind];
}
function wmActionLabel(op, label) {
  const role = wmActors[op];
  return Object.hasOwn(roles, role) && role !== who ? "切换至 " + roleName(role) + " · " + label : label;
}
function wmButton(op, label, cls = "primary") {
  return btn(wmActionLabel(op, label), "wm-review:" + op, cls);
}
function wmSwitch(id, label, checked, summary) {
  return `<div class="wm-switch-row"><div><b>${label}</b><small id="${id}-detail">${summary}</small></div>${btn("", "wm-toggle:" + id, "wm-switch", "", `id="${id}-toggle" role="switch" aria-checked="${checked}" aria-label="${label}"`)}</div>`;
}
function wmSources() {
  return `<section class="wm-panel"><div class="sectitle"><h3>采集开关</h3>${wmTab !== "privacy" ? btn("保存设置", "wm-tab:privacy", "link", "SlidersHorizontal") : ""}</div>
 ${wmSwitch("wm-mic", "打开应用自动录音", wmPreferred, wmMicStatus(wmRecorder.snapshot()))}
 ${wmSwitch("wm-link", "WeLink 定向事件", wmState.assistant, wmState.assistant ? "演练入口已开 · 未连接企业" : "已关闭 · 不接收新事件")}
 <p class="wm-note">${wmNative ? "音频保存在本机，两个开关互不影响。" : "离线预览不调用麦克风。录音请使用本机版。"}</p></section>`;
}
function wmCurrent() {
  const st = wmState,
    [title, desc] = wmSteps[st.phase],
    actions = wmCommands[st.phase] || [];
  return `<section class="wm-current"><div class="focusline"><span>${icon("CircleDot", 16)} ${st.phase === "aligned" ? "已核对快照" : st.phase === "empty" ? "等待输入" : st.phase === "kept" ? "已处理" : "当前事项"}</span><div class="spacer"></div><small>TC-41　国内 · 负一屏</small></div>
 <h2>${title}</h2><p>${desc}</p>
 ${st.targetMs !== null ? `<div class="wm-compare"><div><small>国内现行</small><b>${st.baselineMs} ms</b></div>${icon("ArrowRight", 18)}<div><small>${st.baselineMs === st.targetMs ? "已对齐" : "最近提议"}</small><b>${st.targetMs} ms</b></div><div><small>海外保持</small><b>500 ms</b></div></div>` : ""}
 <div class="actions">${actions.map(([op, label], i) => wmButton(op, label, i ? "outline" : "primary")).join("") || (["empty", "kept", "aligned"].includes(st.phase) ? btn("导入纪要", "wm-import", "primary", "FileText") : "")}
 ${st.phase === "empty" ? btn("载入会议样例", "wm-review:proposal", "outline") : btn("查看影响", "wm-tab:findings", "link", "GitBranch")}</div></section>`;
}
function wmTimeline(decisions = false) {
  const rows = wmState.timeline.filter(
    (e) => !decisions || !["enable", "disable", "done", "reopen"].includes(e.kind),
  );
  return `<section class="block wm-log"><div class="sectitle"><h3>${decisions ? "决策记录" : "今日时间线"}</h3><small>按接收顺序 · 北京时间</small></div>
 ${rows.map((e) => `<div class="wm-event"><time>${e.time}</time><span class="wm-event-dot">${icon(e.source === "assistant" ? "MessageCircle" : e.source === "minutes" ? "FileText" : "Check", 15)}</span><div><b>${wmNames[e.kind]}</b> <small>${roles[e.source]?.[0] || { minutes: "纪要摘录", assistant: "员工助手", owner: "个人设置", host: "宿主演练" }[e.source]}</small><p>${wmEventText(e)}</p></div></div>`).join("") || '<p class="empty">没有可显示的摘要。</p>'}</section>`;
}
function wmSessions() {
  const state = { running: "运行中", pausing: "等待暂停", paused: "已暂停", resuming: "等待恢复" }[
    wmState.session
  ];
  return `<section class="wm-panel"><div class="sectitle"><h3>关联会话</h3><small>模拟执行</small></div>
 ${[
   ["国内曝光复测", state],
   ["海外基线回归", "运行中"],
   ["H5 证据核对", "运行中"],
 ]
   .map(
     ([task, v]) => `<div class="kv"><span>${task}</span>${tag(v, v === "运行中" ? "green" : "amber")}</div>`,
   )
   .join("")}
 <div class="actions">${["proposed", "approved", "aligned"].includes(wmState.phase) ? btn("模拟收到延期消息", "wm-review:delay", "outline", "MessageCircle") : btn("查看决策记录", "wm-tab:decisions", "link")}</div></section>`;
}
function wmFindings() {
  const st = wmState,
    ms = st.targetMs;
  if (!ms) return wmCurrent();
  const details = trackingDetails("equal").input.facts.filter(
    (f) => f.action === "show" && f.module === "grid" && f.ratio >= 0.5,
  );
  const count = (limit) => details.filter((f) => f.continuous_ms >= limit).length;
  return `<section class="block"><div class="sectitle"><h3>从独立轨迹核对影响</h3>${tag("试算 · 未改用例", "blue")}</div>
 <p>TC-41 有 6 个服务填充，5 个达到 50% 露出比例，连续曝光 750 ms。仅对宫格内容的 S003 试算。</p>
 <div class="wm-analysis">${[
   ["原演练", 500],
   ["国内建议", ms],
   ["海外", 500],
 ]
   .map(
     ([label, n]) =>
       `<div><small>${label} · ${n} ms</small><strong>${count(n)} 条</strong><div><i style="width:${count(n) * 20}%"></i></div></div>`,
   )
   .join("")}</div>
 <p>橱窗曝光、宫格模块和点击不随这个条件改变。正式修改还要更新相应的 SE 约定、端侧计时、国内配置和临界值用例。</p>
 <div class="actions">${btn("查看 TC-41 轨迹", "trackcase:TC-41", "outline", "Footprints")}${btn("查看测试设计", "page:cases", "link")}</div></section>`;
}
function wmTodo() {
  const c = wmState.commitment;
  return section(
    "我的承诺",
    c === "none" ? "当前没有待跟进的承诺。" : "沈越 · 测试 · 本次演练今日 17:00 前",
    c === "none"
      ? ""
      : `<div class="note"><b>复核国内八宫格曝光边界</b><p>在 ${wmState.targetMs - 1}、${wmState.targetMs} 和 ${wmState.targetMs + 1} ms 复核国内条件。海外仍用原阈值。完成待办不会改变真机验收结论。</p><div class="actions">
 ${c === "done" ? wmButton("reopen", "重新打开") : wmState.phase === "aligned" ? wmButton("done", "标记已完成") : tag("待决策与 PRD 对齐", "amber")}
 ${btn("查看影响", "wm-tab:findings", "link")}</div></div>`,
  );
}
function wmPrivacy() {
  return `<div class="wm-left">${wmSources()}<section class="wm-panel"><div class="sectitle"><h3>录音保存</h3>${tag("单文件 · WebM / Opus", "blue")}</div>
 <div class="wm-timer"><strong id="wm-timer">00:00:00</strong><small id="wm-space"></small></div><p id="wm-file-name" class="wm-note"></p>
 <p>每次连续录音只创建一个文件。跨午夜继续写入。关闭开关后，需重新开启才能再录。</p>
 <p id="wm-issue" role="status"></p>
 <div class="actions">${btn("重新授权", "wm-enable", "primary", "", "id='wm-retry' hidden")}${btn("标记此刻", "wm-bookmark", "outline", "", "id='wm-mark' disabled")}${btn("保存并结束本次", "wm-safe-close", "outline", "", "id='wm-safe-close' disabled")}</div>
 <p class="wm-note">保存并结束本次会保留自动启动偏好。请等到显示已保存再关闭窗口。</p></section>
 <section class="wm-panel"><h3>本地录音索引</h3><p class="wm-note">Windows 目录　%LOCALAPPDATA%\\PaymentGo\\Memory</p>
 <div id="wm-archive">${wmArchive()}</div></section></div>`;
}
function wmReport() {
  return [
    "# 工作记忆 · 演练摘要",
    "",
    wmSteps[wmState.phase][0],
    "",
    "国内演练快照 " + wmState.baselineMs + " ms，海外 500 ms。",
    ...wmState.timeline.map((e) => "- " + e.time + "　" + wmNames[e.kind] + "　" + wmEventText(e)),
    "",
    "仅导出已选范围的结构化演练摘要。未包含原始音频、纪要或聊天。",
  ].join("\n");
}
function memoryViewHtml() {
  const privacy = wmTab === "privacy";
  return `<div class="wm-desk"><div class="segmented">${Object.entries(wmTabs)
    .map(([id, t]) => selectButton(t, "wm-tab:" + id, wmTab === id))
    .join("")}</div>
 <div class="wm-grid">${privacy ? wmPrivacy() : `<div class="wm-left">${wmTab === "promises" ? wmTodo() : wmTab === "findings" ? wmFindings() : wmCurrent()}${wmTab === "today" || wmTab === "decisions" ? wmTimeline(wmTab === "decisions") : wmCurrent()}</div>`}
 <div class="wm-side">${
   privacy
     ? `<section class="wm-panel"><h3>隐私与删除</h3><p>默认关闭。纪要原文只在本页解析，确认后仅保存范围与阈值。员工助手只接收演练事件。录音与工作摘要相互独立。</p>
 <div class="actions">${btn("清除工作摘要", "wm-forget", "outline", "Archive")}</div></section>`
     : wmSources()
 }${wmSessions()}</div></div></div>`;
}
function wmHeader() {
  return `<div class="headline"><div><div class="idline">终端云服务<span></span>个人工作区</div><h1>工作记忆 ${tag(wmNative ? "本机演练" : "离线演练", "blue")}</h1></div>
 <div class="toolbar">${btn("导入纪要", "wm-import", "outline", "FileText")}${btn("导出摘要", "wm-export", "outline", "Download")}</div></div>`;
}
function wmTop() {
  return `<div class="wm-top"><button type="button" data-do="wm-tab:privacy" id="mic-bar" class="mic-bar" aria-label="录音状态与开关"></button>${btn("停止", "wm-stop", "mic-stop", "", "id='mic-stop' hidden")}</div>`;
}
function wmConfirm(op, ms) {
  if (op === "delay" && !wmState.assistant) {
    openPanel(
      "定向事件入口已关闭",
      "<p>本次未接收消息。请在记忆与隐私中开启演练入口，再手动重试。不会读取个人会话。</p>",
      btn("查看开关", "wm-tab:privacy", "primary"),
    );
    return;
  }
  const role = wmActors[op];
  const swap = Object.hasOwn(roles, role) && who !== role;
  const name = wmNames[op];
  const subject =
    op === "forget"
      ? "将清除本地摘要、决定、承诺和演练记录，并关闭 WeLink 入口。音频文件及其开关不会改动。"
      : wmEventText({ kind: op, thresholdMs: ms ?? wmState.targetMs });
  dialogCtx = { memory: true, op, ms, revision: wmState.revision };
  openPanel(
    name,
    `<p class="meta">${swap ? "将切换为模拟角色 " + roleName(role) : "本机演练"}　·　版本 ${wmState.revision}</p>
 <div class="note"><b>${op === "delay" ? "员工助手 · 指定事项延期" : name}</b><p>${subject}</p></div>
 <p>${op === "enable" ? "只开启定向演练事件的接收。没有接入真实 WeLink。" : op === "proposal" ? "提交后仅产生待确认项。" : "只影响工作记忆样例，未发送通知或操作真实会话。"}</p>`,
    back() + btn(swap ? "切换并确认" : "确认", "wm-apply", "primary"),
  );
}
async function wmApplyAction() {
  const { op, revision, ms } = dialogCtx;
  const actor = wmActors[op];
  const route = Object.keys(wmOps).find((k) => wmOps[k].includes(op));
  const req = { requestId: crypto.randomUUID(), revision, op, actor };
  if (route === "events")
    Object.assign(req, {
      source: op === "proposal" ? "minutes" : "assistant",
      eventId: crypto.randomUUID(),
      market: "CN",
      thresholdMs: ms ?? wmState.targetMs,
      consent: true,
    });
  if (route === "sessions") Object.assign(req, { caseNo: wmScope, step: wmState.step });
  if (wmBusy || !wmLoaded) throw Error("本机服务未就绪。");
  wmBusy = true;
  try {
    wmState = wmNative ? (await wmRequest(route, req)).state : wmApply(wmState, route, req).state;
    if (Object.hasOwn(roles, actor)) who = actor;
    closePanel();
    render();
    toast(wmNames[op] + " · 已记录");
  } catch (error) {
    if (wmNative) await wmRefreshState();
    throw error;
  } finally {
    wmBusy = false;
  }
}
async function wmRefreshState() {
  if (!wmNative) return;
  try {
    const updated = await wmRequest("state");
    const changed = !wmLoaded || updated.revision > wmState.revision;
    if (changed) {
      wmLoaded = true;
      wmState = updated;
      if (page === "memory") render();
    }
  } catch (error) {
    wmLoaded = false;
    if (page === "memory") toast("工作记忆服务未连接，暂缓操作。");
  }
}
function wmOpenMinutes() {
  openPanel(
    "导入已获准的会议纪要",
    `<p>仅提取八宫格国内曝光阈值和海外范围。请使用获准分享的摘录。不会保存原文。</p>
 <label class="formlabel">选择文本文件<input type="file" accept=".md,.txt" id="wm-txt"></label>
 <textarea maxlength="5000" id="wm-input" aria-label="会议摘录" placeholder="例如，国内八宫格曝光改为 800ms，海外不变。"></textarea>
 <label class="option"><input type="checkbox" id="wm-authorized">我确认有权使用所选摘录</label>`,
    btn("填入演练样例", "wm-fill", "outline") + btn("只在本页分析", "wm-analyze", "primary"),
  );
  el("wm-txt").onchange = async (e) => {
    const f = e.target.files?.[0],
      target = el("wm-input");
    if (!f) return;
    if (f.size > 16384) return notice(Error("请选择不超过 16 KiB 的摘录。"));
    try {
      const body = await f.text();
      if (body.length > 5000) throw Error("请限制在 5000 字符。");
      target.value = body;
    } catch (error) {
      notice(error);
    }
  };
}
async function wmAction(action, arg) {
  switch (action) {
    case "wm-tab":
      wmTab = arg;
      closePanel();
      go("memory");
      if (arg === "privacy") void wmRefreshFiles();
      break;
    case "wm-review":
      wmConfirm(arg, arg === "proposal" ? 800 : undefined);
      break;
    case "wm-forget":
      wmConfirm("forget");
      break;
    case "wm-apply":
      await wmApplyAction();
      break;
    case "wm-import":
      wmOpenMinutes();
      break;
    case "wm-fill":
      el("wm-input").value = "国内八宫格曝光时长调整为 800 ms，海外保持不变。";
      break;
    case "wm-analyze": {
      if (!el("wm-authorized").checked) throw Error("请先确认摘录使用范围。");
      const ms = extractMeeting(el("wm-input").value);
      if (ms === null) throw Error("未识别唯一的国内曝光时长与海外不变范围，请核对摘录。");
      wmConfirm("proposal", ms);
      break;
    }
    case "wm-export":
      saveAs("工作记忆-演练摘要.md", wmReport());
      break;
    case "wm-toggle":
      if (arg === "wm-link") wmConfirm(wmState.assistant ? "disable" : "enable");
      else if (wmPreferred) {
        await wmStopAudio();
        toast("已关闭自动录音");
      } else wmConfirmStart();
      break;
    case "wm-enable":
      wmConfirmStart();
      break;
    case "wm-start": {
      if (!el("wm-consent").checked) throw Error("请先确认知情同意与使用范围。");
      const tab = el("wm-tab-audio").checked;
      closePanel();
      await wmStartAudio(tab);
      break;
    }
    case "wm-stop":
      await wmStopAudio();
      break;
    case "wm-safe-close":
      await wmStopAudio(true);
      toast("已结束本次录音，请检查保存结果。");
      break;
    case "wm-bookmark":
      if (await wmRecorder.mark()) {
        await wmRefreshFiles();
        toast("已记录当前时间位置");
      }
      break;
    case "wm-index": {
      const item = wmFiles.find((f) => f.id === arg);
      const { marks } = await wmRequest("audio/" + arg + "/index");
      const important = marks.filter((m) => m.kind !== "checkpoint");
      openPanel(
        "录音时间索引",
        `<p class="wm-note">${safe(item.name)}　${item.bytes} 个确认字节</p>
 <p>时间按开始录音后的偏移显示。停机或休眠可能造成偏差，请核对原文件。</p>
 ${item.state === "writing" ? "" : '<label class="formlabel">从本机选择对应 WebM 文件试听<input type="file" id="wm-listen" accept=".webm,audio/webm"></label><audio id="wm-player" controls preload="metadata"></audio>'}
 <h4>书签与异常</h4>
 ${important.map((m) => `<div class="kv"><b>${clockLabel(m.elapsed)}</b><span>${{ bookmark: "手动书签", muted: "声源静音", unmuted: "声音恢复", "possible-gap": "可能有缺口" }[m.kind]}</span><small>${m.offsetBytes} B</small></div>`).join("") || "<p>没有书签或异常标记。</p>"}
 <p class="wm-note">共有 ${marks.length} 条时间索引。字节位置用于核对写入进度。</p>`,
        btn("导出索引", "wm-export-index:" + arg, "outline", "Download") + btn("关闭", "close", "primary"),
      );
      if (el("wm-listen")) {
        const player = el("wm-player");
        let playback;
        el("wm-listen").onchange = (e) => {
          const f = e.target.files[0];
          if (!f) return;
          if (playback) {
            player.pause();
            URL.revokeObjectURL(playback);
            player.removeAttribute("src");
          }
          if (f.name !== item.name || f.size !== item.size) {
            notice(Error("文件名或大小与所选索引不符。"));
            return;
          }
          playback = URL.createObjectURL(f);
          player.src = playback;
        };
        dialog.addEventListener(
          "close",
          () => {
            player.pause();
            if (playback) URL.revokeObjectURL(playback);
          },
          { once: true },
        );
      }
      break;
    }
    case "wm-export-index": {
      const { marks } = await wmRequest("audio/" + arg + "/index");
      saveAs(
        "index-" + arg + ".json",
        JSON.stringify({ ...wmFiles.find((f) => f.id === arg), marks }, null, 2),
      );
      break;
    }
    case "wm-delete": {
      const item = wmFiles.find((f) => f.id === arg);
      openPanel(
        "删除本机录音？",
        `<p>${safe(item.name)}</p><p>将移除音频文件、书签和对应索引，无法撤销。</p>`,
        back() + btn("确认删除", "wm-remove:" + arg, "primary"),
      );
      break;
    }
    case "wm-remove":
      await wmRequest("audio/" + arg + "/delete", { confirmId: arg });
      closePanel();
      await wmRefreshFiles();
      break;
  }
}
function wmInit() {
  if (wmNative) {
    wmLoaded = false;
    void wmRefreshState();
    setInterval(() => {
      if (page === "memory" && !wmBusy) void wmRefreshState();
    }, 4000);
  }
  wmInitAudio();
}
