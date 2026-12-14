function openPanel(title, content, foot = "", extra = "") {
  if (!dialog.open) dialog.showModal();
  dialog.className = extra;
  dialog.innerHTML = `<div class="dhead"><h2 id="dialogTitle">${title}</h2>${mini("关闭", "close", "X")}</div><div class="dbody">${content}<div class="error" role="alert"></div></div>${foot ? `<div class="dfoot">${foot}</div>` : ""}`;
  dialog.querySelector(".dbody").scrollTop = 0;
  dialog.querySelector(".iconbtn")?.focus({ preventScroll: true });
}
function closePanel() {
  dialog.close();
  if (dialogCtx?.scope) dialog.replaceChildren();
  dialogCtx = null;
}
const back = () => btn("取消", "close", "outline");
function impact() {
  return `<div class="impact">
 <div>${icon("FileDiff")}<div><b>需要更新</b><p>AC-02、SE 有效期、两份独立 Story。重新核对 2 项管理台、6 项端侧预演、3 项云龙 APITest。端侧判据待确认。</p></div></div>
 <div>${icon("ShieldCheck")}<div><b>保留现有结论</b><p>AC-01 在线展示和 AC-03 曝光去重共 6 项基线用例。既有构建和报告可在记录里查看。</p></div></div></div>`;
}
function trace(i) {
  const a = items[i],
    f = a === focus;
  openPanel(
    a.id + " · " + a.title,
    `<p>${a.want}</p>
 <div class="note"><b>PRD r${revision(s, a)}　当前验收条件</b><p>${rule(a, s.minutes)}</p>
 ${f && s.ask ? `<p><b>提议</b>　${s.minutes} 分钟改为 ${s.ask.minutes} 分钟，尚未生效。</p>` : ""}</div>
 ${f && s.ask ? impact() : ""}
 <h4>SE-217 · C${revision(s, a)} ${f && !current(s) ? tag("待确认", "amber") : ""}</h4><p>${a.design}${f ? seText(s.minutes) : ""}</p>
 <h4>仓内 Story 与验证</h4>
 ${[...sides, "qa"].map((k) => `<div class="child">${person(k)}<div><b>${a[k]}</b><small>${topic(a, k)}${k === "qa" ? "" : " @ " + (storyRef(s, a, k).commit || "待提交")} · ${roles[k][1]} · ${roleName(k)}</small></div><span>${k === "qa" ? (a === focus ? status(s) : "基线留档") : buildStatus(s, a, k)}</span></div>`).join("")}
 <h4>验收用例</h4>${results(testsFor(s, a))}<p class="meta">${f && s.ask ? "表中是现行版本的样例结果。变更确认后，需重新验证。" : "设备验证目标　" + a.proof}</p>`,
    f && next(s).length
      ? next(s)
          .map((k, i) => jump(k, i ? "outline" : "primary"))
          .join("")
      : btn("查看测试与验收", "page:qa", "outline"),
    "wide",
  );
}
function evidenceBody(h) {
  return `<div class="meta">真机演练样例 · 未连接真实手机</div>
 <h4>实验室示意机 · 行为示例</h4>
 <p>PRD v${h.version} · C${h.se} · ${pair(h)} · ${h.report?.id || "无报告"}</p>
 <div class="capture">${[
   [h.minutes * 60 - 1 + " 秒", "32 分钟", "保留估时"],
   [h.minutes * 60 + " 秒", "路况已过期", "隐藏数字"],
   ["重新联网", "29 分钟", "新响应"],
 ]
   .map(([t, x, label]) => `<div><small>${t}</small><strong>${x}</strong><span>${label}</span></div>`)
   .join("")}</div>
 <p>以上为合成步骤。正式接入需同时核对设备回执、服务构建、客户端包、断网操作时间和复测结果。</p>`;
}
function workPanel(k, card = false) {
  const r = needs[k];
  if (
    !r ||
    (k === "materials" ? !s.ark || s.ask || s.plan : k !== "raise" && k !== "sdd" && !next(s).includes(k)) ||
    (k === "raise" && (s.ask || s.plan))
  )
    throw Error("任务已经更新，请查看当前待办。");
  if (who !== r) {
    who = r;
    render();
    toast("已切换为模拟角色 · " + roleName(r));
  }
  dialogCtx = { kind: k, expected: token(s, k), role: r };
  let body = "",
    actions = back() + btn(titleOf[k], "submit", "primary");
  const headingRole = `<div class="agent">${person(r, true)} <span class="spacer"></span>${tag("模拟身份", "blue")}</div>`;
  if (k === "resolve") {
    body = `<h3>弱网时，路况估时保留多久？</h3>
  <p>${safe(s.ask.why)}</p>
  <div class="compare"><div><small>现行</small><strong>${s.minutes} 分钟</strong></div>${icon("ArrowRight", 20)}<div><small>建议</small><strong>${s.ask.minutes} 分钟</strong></div></div>
  ${card ? `<p>只影响 AC-02。确认后等待 PRD 同步，随后由 SE 评审。</p>` : impact()}
  <label class="formlabel">决策说明 <small>随决定保存</small><input id="note" maxlength="100" placeholder="选填，留空时记录所选方案"></label>`;
    actions =
      btn("保留 " + s.minutes + " 分钟", "submit:keep", "outline") +
      btn("同意 " + s.ask.minutes + " 分钟", "submit:accept", "primary");
  } else if (k === "raise") {
    body = `<p>当前缓存时限为 ${s.minutes} 分钟。此处只演练 AC-02 的数值变更。</p>
  <label class="formlabel">建议时限（分钟）<input type="number" min="1" max="10" step="1" id="value" value="${s.minutes === 3 ? 2 : 3}"></label>
  <label class="formlabel">提出原因<input id="note" maxlength="100" placeholder="请填写 2 至 100 字的演练原因"></label>${impact()}`;
  } else if (k === "sync") {
    body = `<h3>WiseDevOps · ${ticket}</h3><p>产品决定将缓存改为 ${s.plan.minutes} 分钟。这里模拟重新读取 PRD，不会修改需求单。</p>
  <div class="note"><b>本地快照 ${number(s)}</b><p>${rule(focus, s.minutes)}</p></div>
  <div class="note"><b>预期新内容</b><p>${rule(focus, s.plan.minutes)}</p></div>
  <p class="meta">未读到变更时维持现行条件，不能推进新方案。</p>`;
    actions =
      btn("模拟尚未更新", "submit:unchanged", "outline") + btn("模拟已读到更新", "submit:updated", "primary");
  } else if (k === "design") {
    body = `<h3>SE-217 · ${contract(s)}　有效期调整</h3><p>按 PRD 本地快照 ${number(s)} 把缓存时限从 ${s.previous * 60} 秒调至 ${s.minutes * 60} 秒。字段命名、单位和空值处理需共同确认。</p>${spec(s.minutes)}${designBlock()}<div class="notice">模拟核对「需求设计说明书」基线 v${s.version}.0。正式设计需在网页槽位核对，原型不会创建归档或执行基线操作。</div>`;
  } else if (sides.includes(k)) {
    const ark = k === "ark",
      bad = failures(s).includes(k);
    body = `<h3>${topic(focus, k)} · ${focus[k]}</h3><p>${ark ? `达到 ${s.minutes * 60} 秒时隐藏估时，字段缺失或时钟异常时保守降级。` : `按 ${contract(s)} 返回 ttlSec = ${s.minutes * 60}，时间戳使用毫秒。`}</p>
  ${bad ? results(s.report.cases.filter((c) => (c.deviation || c.pass === false) && c.owner === k)) : ""}
  <label class="option"><input type="radio" name="build" value="normal" checked><span><b>符合当前方案</b><small>${ark ? `ageSec &gt;= ${s.minutes * 60} 时隐藏` : `ttlSec = ${s.minutes * 60}`}</small></span></label>
  <label class="option"><input type="radio" name="build" value="${ark ? "edge" : "old"}"><span><b>模拟缺陷 · ${ark ? "晚一秒隐藏" : "旧配置未更新"}</b><small>${ark ? `ageSec &gt; ${s.minutes * 60} 时才隐藏` : `ttlSec = ${s.previous * 60}`}</small></span></label>
  <p class="meta">构建号由演练自动生成，提交只改变本次演练。</p>`;
  } else if (k === "sdd") {
    body = archiveForm();
    actions = back() + btn("运行归档演练", "submit", "primary");
  } else if (k === "apiPush" || k === "apiTest") {
    body = sampleOptions(k);
    actions = back() + btn("载入并核对", "submit", "primary");
  } else if (k === "appTest") {
    body = `<h3>端侧行为预演 · 本地模拟</h3><p>${s.ark.ref} · ${contract(s)}</p>${results(
      testsFor(s, focus).filter((c) => caseLane(c) === "appTest"),
      false,
    )}<p>仅检查规则样例，不产生自动化通过凭证。</p>`;
  } else if (k === "materials") {
    body = `<p>为 ${s.ark.ref} 登记模拟材料。三个槽位均可留空，勾选不会改变验收结论。</p>
 ${slotNames.map((k, i) => `<label class="option"><input type="checkbox" name="slot" value="${1 << i}" ${s.materials[k] ? "checked" : ""}>${k}</label>`).join("")}<p class="meta">将保留已勾选的材料引用。未勾选的槽位置空。</p>`;
  }
  openPanel(
    card ? "WeLink · 交互卡片预览" : titleOf[k],
    (card
      ? `<div class="sim">${icon("MessageCircle")} 员工助手 · 模拟回传</div><p>SR-DEMO-217 / AC-02 · ${roles[r][1]} 处理</p>`
      : headingRole) + body,
    actions,
    card ? "welink" : "",
  );
}
function previewCard() {
  const k = next(s)[0];
  if (k === "resolve" || k === "design") {
    if (who === needs[k]) return workPanel(k, true);
    return openPanel(
      "WeLink · 交互卡片预览",
      `<div class="sim">员工助手 · 仅预览</div><h3>${titleOf[k]}</h3><p>${s.ask ? safe(s.ask.why) : "请评审新的端云时限。"}</p><p>仅 ${roles[needs[k]][1]} · ${roleName(needs[k])} 可以处理。当前角色只能查看。</p>`,
      btn("切换为收件人", "recipient:" + k, "primary"),
      "welink",
    );
  }
  openPanel(
    "WeLink · 通知策略",
    `<div class="sim">${icon("MessageCircle")} 员工助手 · 未发送</div><h3>${failures(s).length ? "只提醒失败项负责人" : "当前无需发送决策卡"}</h3>
 <p>${
   failures(s).length
     ? `${failures(s)
         .map((r) => roles[r][1])
         .join("、")}，${s.report.id} 发现异常。请核对失败用例和构建。`
     : "普通提交与进度仅写入工作台。涉及体验取舍或端云约定时才请负责人处理。"
 }</p>`,
    btn("查看记录", "page:log", "outline"),
    "welink",
  );
}
function helpPanel() {
  openPanel(
    "演练指南",
    `<p>这是终端云服务团队的一条虚构需求。可模拟五个角色，查看产品决策怎样传到端云开发与测试。</p>
 <ol class="guide">
 <li><b>协作助手</b>　点「试用交互原型」，在对话里操作通勤卡片。草稿和原型只保留在本地，不会改变评审结论。</li>
 <li><b>产品</b>　把断网时间停在 4 分钟。对比两个方案，打开 WeLink 预览，同意 3 分钟。</li>
 <li><b>SE</b>　模拟读取新的 PRD 快照，再确认 180 秒的边界和缺失字段处理。</li>
 <li><b>ArkTS、Java</b>　顺序不限。试着让端侧晚一秒隐藏，云侧提交正常构建。</li>
 <li><b>测试</b>　核对云龙推送、回读与任务执行。选一次参考用例观察拦截，再载入目标结果。端侧预演和登记材料均不能替代尚未确认的通过判据。</li>
 <li><b>再次变更</b>　进入 PRD 提出新时限，在记录中比较旧报告，再导出交付物。</li>
 </ol><p class="meta">${live ? "同一台电脑上的演练窗口共享内存状态。停止演练服务后清空。" : "当前浏览器标签页独立演练，可刷新恢复。请只填演示内容。"}</p><p class="meta">不读取真实账号、文档、设备或浏览器资料，不发送消息。</p>`,
    btn("查看交付概览", "page:home", "primary"),
  );
}
function exportPanel() {
  const names = Object.keys(pack(s));
  openPanel(
    "导出交付物",
    `<p>由当前 PRD ${number(s)} 和关联证据生成。仅供 PC 适配和评审。</p>${names.map((n, i) => btn(`<span>${n}</span><span class="spacer"></span>${icon("Download", 16)}`, "file:" + i, "linebtn", i === 4 ? "Braces" : "FileText")).join("")}`,
    btn("测试三件套", "page:cases", "outline", "NotebookText") +
      btn("合并下载 Markdown", "file:all", "primary", "FileDown"),
  );
}
function download(which) {
  const files = Object.entries(pack(s));
  const [name, body] =
    which === "all"
      ? [
          "PaymentGo-SR-DEMO-217-" + number(s) + ".md",
          files
            .filter(([name]) => name.endsWith(".md") && !/^(06|07|08)-/.test(name))
            .map(([, txt]) => txt)
            .join("\n---\n\n"),
        ]
      : files[Number(which)];
  saveAs(name, body);
}
function saveAs(name, body) {
  const objectURL = URL.createObjectURL(
    new Blob([body], {
      type: name.endsWith(".html")
        ? "text/html;charset=utf-8"
        : name.endsWith(".xlsx")
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : name.endsWith(".xmind")
          ? "application/octet-stream"
          : name.endsWith("json")
            ? "application/json"
            : "text/markdown;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = objectURL;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectURL), 30000);
}
function archivePanel(idx) {
  const h = s.history[idx];
  openPanel(
    "已归档 · PRD v" + h.version,
    `<p>AC-02 缓存 ${h.minutes} 分钟 · ${pair(h)} · ${h.report?.id || "未执行"}</p>
 ${h.report ? results(h.report.cases, false) : ""}${h.tracking?.length ? `<h4>打点演练 · 历史构建</h4>${h.tracking.map((r) => `<div class="kv"><span>${r.traceId}　${r.label}</span><b>${trackLabels[r.data.verdict]}</b></div>`).join("")}` : ""} <div class="notice">仅保留当时的快照。分支报告能否复用以当前构建与条件为准。</div>`,
    btn("返回记录", "close", "outline"),
    "wide",
  );
}
function notice(err) {
  const msg = err.message || "当前操作未完成。";
  const line = dialog.querySelector(".error");
  if (dialog.open && line) {
    line.textContent = msg;
    line.scrollIntoView({ block: "nearest" });
  } else toast(msg);
}
function save() {
  if (live || loadError) return;
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ who, page, events, sampleKey }));
  } catch (err) {
    storageOK = false;
  }
}
function install(rows) {
  const result = replay(rows);
  events = rows;
  s = result;
  loadError = "";
}
async function submit(answer) {
  if (submitting) return;
  if (loadError) throw Error(loadError);
  const { kind, role, expected } = dialogCtx;
  let value, note;
  if (kind === "sync" || kind === "tracking") value = answer;
  if (kind === "sdd" || kind === "apiPush" || kind === "apiTest")
    value = $("input[name=variant]:checked").value;
  if (kind === "materials")
    value = Array.from(dialog.querySelectorAll("input[name=slot]:checked")).reduce(
      (v, i) => v + Number(i.value),
      0,
    );
  if (kind === "raise") {
    value = Number(el("value").value);
    note = el("note").value;
  }
  if (kind === "resolve") {
    value = answer;
    note =
      el("note").value.trim() ||
      (answer === "accept" ? "采纳新的时限，保留刷新入口。" : "本轮沿用现行体验，记录风险。");
  }
  if (sides.includes(kind)) value = $("input[name=build]:checked").value;
  const cmd = { kind, role, expected };
  if (value !== undefined) cmd.value = value;
  if (note !== undefined) cmd.note = note;
  const at = Date.now();
  const updated = apply(s, cmd, at);
  submitting = true;
  try {
    if (live) {
      const res = await fetch("/demo/commands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cmd),
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.error || "演练同步未确认，请刷新核对。");
      if (result.rows.length >= events.length) install(result.rows);
    } else {
      events.push({ cmd, at });
      s = updated;
    }
    closePanel();
    proposal = false;
    go(
      kind === "tracking"
        ? "tracking"
        : kind === "sdd"
          ? "sources"
          : ["appTest", "apiPush", "apiTest", "materials"].includes(kind)
            ? "qa"
            : "home",
    );
    save();
    toast(s.events.at(-1).title + " · " + status(s));
  } finally {
    submitting = false;
  }
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-do]");
  if (!b) return;
  if (submitting && b.dataset.do !== "wm-stop") return;
  const [act, arg] = b.dataset.do.split(":");
  try {
    if (act === "scope") {
      e.preventDefault();
      return openScopePicker(arg);
    }
    if (act === "choose") return changeScope(picker.dataset.kind, arg);
    if (act.startsWith("scope-")) return scopeAction(act, arg);
    if (act.startsWith("wm-")) {
      await wmAction(act, arg);
      return;
    }
    if (trackingAction(act, arg) || designAction(act, arg)) return;
    switch (act) {
      case "nav":
        mobileNav = !mobileNav;
        render();
        break;
      case "page":
        closePanel();
        go(arg);
        save();
        break;
      case "close":
        closePanel();
        break;
      case "role":
        who = arg;
        closePanel();
        mobileNav = false;
        render();
        save();
        toast("当前模拟角色 · " + roleName(who));
        break;
      case "roles":
        openPanel(
          "切换模拟角色",
          Object.keys(roles)
            .map((k) =>
              btn(
                person(k, true) +
                  `<span class="spacer"></span>${pending(s, k).length ? tag("待处理", "blue") : ""}${who === k ? icon("Check") : ""}`,
                "role:" + k,
                "linebtn",
              ),
            )
            .join(""),
        );
        break;
      case "filter":
        storyFilter = arg;
        render();
        break;
      case "preview":
        proposal = arg === "new";
        refreshPhone();
        break;
      case "help":
        helpPanel();
        break;
      case "scenes":
        mobileNav = false;
        render();
        scenesPanel();
        break;
      case "scene": {
        const u = new URL(location.href);
        u.search = "";
        u.hash = "";
        u.searchParams.set("scene", arg);
        window.open(u.href, "_blank", "noopener");
        break;
      }
      case "mapping":
        mappingPanel();
        break;
      case "adapter":
        saveAs("PaymentGo-适配样例.json", JSON.stringify(contractExample(s), null, 2) + "\n");
        break;
      case "brief":
        saveAs("PaymentGo-" + roleName(who) + "-简报.txt", handoff(s, who) + "\n");
        break;
      case "trace":
        trace(Number(arg));
        break;
      case "archive":
        archivePanel(Number(arg));
        break;
      case "proof":
        proofDetail(arg);
        break;
      case "stage":
        stageReport(arg);
        break;
      case "testcase":
        casePanel(arg);
        break;
      case "mindmap":
        mapPanel();
        break;
      case "evidence":
        openPanel("查看设备样例", evidenceBody(s), btn("关闭", "close", "outline"));
        break;
      case "card":
        previewCard();
        break;
      case "recipient":
        workPanel(arg, true);
        break;
      case "act":
        workPanel(arg);
        break;
      case "submit":
        await submit(arg);
        break;
      case "export":
        exportPanel();
        break;
      case "file":
        download(arg);
        break;
      case "reset":
        if (!live)
          openPanel(
            "从头演练？",
            "<p>将清空当前场景的模拟决策、构建与验收记录，以及各模拟角色的本地原型对话。已下载的交付物不受影响。</p>",
            back() + btn("重新开始", "clear", "primary"),
          );
        break;
      case "clear":
        if (!live) {
          resetHelperPrototypes();
          resetScope();
          toolPanel?.dispose();
          toolPanel = null;
          toolDrafts.clear();
          scopedFilters.clear();
          s = initial();
          events = [];
          loadError = "";
          who = "pm";
          storyFilter = "all";
          sampleKey = "equal";
          onlyGaps = false;
          age = 4;
          proposal = false;
          closePanel();
          if (!wmNative) wmState = memoryState(true);
          wmTab = "today";
          go("home");
          save();
        }
        break;
    }
  } catch (error) {
    notice(error);
  }
});
function refreshPhone() {
  const old = $(".preview");
  if (!old) return;
  const temp = document.createElement("template");
  temp.innerHTML = phone();
  for (const sel of [".toggle", ".phone", ".explain", "#duration"]) {
    const current = old.querySelector(sel),
      replacement = temp.content.querySelector(sel);
    if (current && replacement) current.replaceWith(replacement);
  }
}
document.addEventListener("input", (e) => {
  if (e.target.id === "slider") {
    age = Number(e.target.value);
    refreshPhone();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && mobileNav && !dialog.open) {
    mobileNav = false;
    render();
  }
});
dialog.addEventListener("cancel", (e) => {
  if (submitting) e.preventDefault();
});
if (live) {
  const stream = new EventSource("/demo/events");
  stream.onmessage = (e) => {
    try {
      const rows = JSON.parse(e.data);
      if (dialog.open && events.length !== rows.length) toast("协作记录有更新，提交时将核对版本。");
      install(rows);
      online = true;
      render();
    } catch (error) {
      loadError = "无法读取演练记录，请重新载入。";
      render();
    }
  };
  stream.onerror = () => {
    online = false;
    loadError = "协作演练连接中断，等待重新同步。";
    render();
  };
} else {
  let raw;
  try {
    raw = sessionStorage.getItem(cacheKey);
  } catch (error) {
    storageOK = false;
  }
  if (!raw) install(fixture(requestedScene));
  if (raw) {
    try {
      const local = JSON.parse(raw);
      install(local.events);
      if (Object.hasOwn(trackExamples, local.sampleKey)) sampleKey = local.sampleKey;
      if (Object.hasOwn(roles, local.who) && !params.has("role")) who = local.who;
      if (!wmNative && Object.hasOwn(nav, local.page)) page = local.page;
    } catch (err) {
      loadError = "演练记录无法回放，暂时禁止写入。请重置当前演练。";
    }
  }
}
if (location.hash === "#prototype" || document.documentElement.dataset.entry === "prototype") page = "helper";
if (location.hash === "#tools" || (!location.hash && document.documentElement.dataset.entry === "tools")) page = "tools";
window.addEventListener("hashchange", () => {
  if (location.hash === "#prototype") go("helper");
  else if (location.hash === "#tools") go("tools");
});
scopeStart();
render();
wmInit();
