// The local case store is member-specific. Only a named check and a validated
// demo run reference can be submitted to the team catalogue.
window.createBrain = ({
  data,
  live,
  available,
  send,
  notify,
  esc,
  icon,
  clock,
  scenarios,
  states,
  button,
  refresh,
  go,
  file,
  area,
  observing,
  confirmAction,
  summary,
  storeOffline,
}) => {
  const $ = (id) => document.getElementById(id),
    me = window.memberUI;
  const storage = "pg-personal-methods-v1:" + me.id + area.suffix;
  const keyFor = (id) => Object.keys(scenarios).indexOf(id) + 1;
  const keyName = (id) => "PC-" + String(keyFor(id)).padStart(2, "0");
  const label = { device: "成功页断言", ledger: "唯一权益流水", events: "采集与报表口径" };
  const required = { device: 2, ledger: 3, events: 4 };
  const cases = {
    repeat: ["成功事件比预期多", "分别核对采集和入表，缺少报表回执就保留未知。", "events"],
    grant: ["一条领取有多笔发券流水", "核对唯一流水号，发现两笔有效发券时暂停并要求人工复核。", "ledger"],
    clean: ["正常领取验收", "对齐一次领取的页面、流水和事件，三项分别判断。", "device"],
    receipt: ["报告投递回执迟到", "先核实业务断言，再查原消息编号。结果未知时不要重发。", "events"],
    usb: ["设备断开后重连", "等待真实设备回执，补验成功页面后再核对其余结果。", "device"],
  };
  const method = {
    ledger: "统计同一领取编号下的有效发券流水，不以请求次数判断。",
    device: "读取本次设备的页面断言，核对成功提示的实际展示次数。",
    events: "统计同一业务键的原始事件，再单独核对报表去重回执。",
  };
  const stage = { pending: "待复核", published: "已发布", returned: "已退回", suspended: "已暂停" };
  const book = () => data().Book || [];
  const latest = (k) => book().findLast((c) => c.Scenario === k);
  const published = (k) => {
    const v = book().findLast((c) => c.Scenario === k && ["published", "suspended"].includes(c.Status));
    return v?.Status === "published" ? v : null;
  };
  const active = (r) => r && ["paused", "running", "waiting"].includes(r.State);
  const finished = (r) => r && ["sent", "draft"].includes(r.State);
  const same = (d, c) => c && c.Focus === d.Focus && c.Run === d.Run;
  const ref = (r) => (r ? "RUN-" + r.ID : "");
  let local = [],
    tab = "local";
  try {
    const list = JSON.parse(localStorage.getItem(storage) || "[]");
    if (Array.isArray(list))
      local = list.filter(
        (v) =>
          v &&
          Object.hasOwn(cases, v.Scenario) &&
          Object.hasOwn(required, v.Focus) &&
          [v.Run, v.Version, v.Rev, v.Base].every(Number.isSafeInteger) &&
          typeof v.Started === "string",
      );
  } catch (error) {
    notify("本地案例库暂不可用");
  }
  const showAction = (op, title, style = "", off = false) =>
    `<button type="button" data-brain="${op}" class="${style}" ${off ? "disabled" : ""}>${title}</button>`;
  const tip = (text, iconName = "lightbulb") =>
    `<p class="brain-tip">${icon(iconName)}<span>${text}</span></p>`;
  function why(r) {
    if (!r) return "准备好后启动一次演练。";
    if (r.State === "waiting") return "缺少真机回执，等待设备恢复。";
    if (r.State === "paused")
      return r.Brain?.Held
        ? "同一次领取出现两笔有效发券记录。已暂停，等你核对。"
        : "已停在步骤边界，继续后按原进度执行。";
    if (r.State === "unknown") return "投递回执迟到，只允许查原回执。";
    if (r.State === "review") return "草稿已生成。等待管理员确认，不会自动投递。";
    if (finished(r)) return "已归档。可以从本次证据中提炼核验方法。";
    if (r.State === "cancelled") return "本次运行已取消，不会生成成功案例。";
    if (r.Brain?.Pending) return "补充核验已排队，必要证据就绪后优先执行。";
    if (r.Brain?.Enabled) return "正常步骤自动推进。发现重复发券时暂停，发现重复事件时追加核验。";
    return "正在观察当前会话。可在不中止主任务的情况下插入核验。";
  }
  function options(selected) {
    return Object.entries(label)
      .map(([k, v]) => `<option value="${k}" ${k === selected ? "selected" : ""}>${v}</option>`)
      .join("");
  }
  function small(r) {
    if (r?.Decisions?.Status === "open") return "";
    if (!r || observing) return "";
    const b = r.Brain,
      enabled = b?.Enabled,
      held = r.State === "paused" && b?.Held;
    if (finished(r))
      return `<div class="brain-line"><span>${icon("book-open")}个人案例</span>${showAction("distill:" + r.ID, "提炼到本机", "flat")}</div>`;
    if (!active(r)) return "";
    const status = held
      ? "检测到重复发券，等待人工复核"
      : b?.Pending
        ? "已排队 · " + label[b.Pending.Focus]
        : r.State === "paused"
          ? "已暂停"
          : enabled
            ? "正在托管"
            : "观察中";
    return `<div class="brain-line ${held ? "stopped" : ""}"><span>${icon("brain-circuit")}端侧大脑　${status}</span>
   <div class="actions">${showAction("brain", "查看详情", "flat")}${showAction(b?.Pending ? "withdraw" : "guide", b?.Pending ? "撤回核验" : "插入核验", "flat", !available())}</div></div>`;
  }
  function monitor(r) {
    if (r?.Decisions?.Status === "open")
      return `<section class="monitor"><h2>等待跨端决策</h2><p>本次运行等待责任人答复。其他独立任务可以继续。</p>${button("go:decisions", "查看协同决策", "workflow", "primary")}</section>`;
    if (!r)
      return `<section class="monitor"><div class="line"><h2>观察正在运行的会话</h2>${showAction("demo", "演练自动暂停", "primary", !available())}</div>
  <p>以弱网领券为例，开启托管后自动检查页面与发券。发现重复发券时先停下来，等你决定。</p>
  <ol class="watch-map"><li>正常证据<b>继续推进</b></li><li>重复上报<b>插入核验</b></li><li>重复发券<b>暂停并提醒</b></li><li>投递报告<b>等待确认</b></li></ol></section>`;
    const b = r.Brain,
      p = b?.Pending,
      enabled = b?.Enabled,
      off = !available();
    const held = r.State === "paused" && b?.Held;
    const phase = enabled && active(r) ? "托管开启" : "";
    const actions = [];
    if (active(r)) {
      if (r.State === "running") actions.push(button("cmd:pause", "打断并暂停", "pause", "", off));
      if (r.State === "paused") actions.push(button("cmd:resume", "从检查点继续", "play", "primary", off));
      if (r.State === "waiting") actions.push(button("cmd:device", "模拟设备回连", "plug", "primary", off));
      if (r.State === "running" && !enabled && !r.Auto)
        actions.push(button("cmd:next", "推进一步", "step-forward", "primary", off));
      actions.push(showAction(p ? "withdraw" : "guide", p ? "撤回核验" : "插入核验", "", off));
      actions.push(showAction("watch", enabled ? "停止托管" : "开启托管", "flat", off));
    } else if (finished(r)) actions.push(showAction("distill:" + r.ID, "提炼到本机", "primary"));
    else if (r.State === "review") actions.push(button("cmd:draft", "仅存草稿", "file-check", "primary", off));
    if (finished(r) || r.State === "cancelled") actions.push(showAction("demo", "再次演练", "", off));
    const signal = b?.Version ? "启动时匹配团队 v" + b.Version + " · " + label[b.Hint] : "";
    const log = r.Events.filter(
      (e) =>
        ["guide", "withdraw", "watch", "pause", "resume"].includes(e.Verb) ||
        e.Actor === "端侧大脑" ||
        e.Text.includes("已暂停") ||
        e.Text.includes("已排入"),
    )
      .slice(-3)
      .reverse();
    return `<section class="monitor ${held ? "held" : ""}"><div class="line"><h2>弱网领券验收 <span class="tag ${held ? "warn" : ""}">${states[r.State]}</span></h2><small>${ref(r)}　·　v${r.Version}　${phase}</small></div>
  <p>${why(r)}</p><div class="watch-progress">${["需求", "端侧", "流水", "埋点", "报告", "投递"].map((v, i) => `<span class="${i < r.Step ? "achieved" : ""}">${v}</span>`).join("")}</div>
  ${p ? tip(esc(p.Source) + " · " + label[p.Focus] + "　" + (r.Step >= required[p.Focus] ? "将在下一步执行" : "等待第 " + required[p.Focus] + " 步的证据") + (p.Message ? "　" + esc(p.Message) : ""), "list-plus") : ""}
  ${signal ? tip(signal, "book-open") : ""}
  <div class="actions">${actions.join("")}${button("go:lab", "完整轨迹", "activity", "flat")}</div>
  ${log.length ? `<div class="brain-log">${log.map((e) => `<div><small>${clock(e.At)}</small><span>${esc(e.Text)}</span></div>`).join("")}</div>` : ""}
  </section>`;
  }
  function caseCard(v, shared) {
    const k = v.Scenario,
      t = latest(k),
      liveVersion = published(k),
      hasSource = data().Runs.some(
        (r) => r.ID === v.Run && r.Started === v.Started && r.Version === v.Version && finished(r),
      );
    const disabled = !available();
    let state = shared
      ? stage[v.Status]
      : !hasSource
        ? "本机留存 · 来源未连接"
        : same(v, t)
          ? stage[t.Status]
          : t?.Status === "pending"
            ? "团队待审"
            : (t?.Version || 0) !== v.Base
              ? "团队有更新"
              : "仅本机";
    let tools = "";
    if (shared) {
      if (me.owner && v.Status === "pending")
        tools =
          showAction("accept:" + k, "审核发布", "primary", disabled) +
          showAction("return:" + k, "退回", "", disabled);
      if (me.owner && v.Status === "published") tools = showAction("suspend:" + k, "暂停推荐", "", disabled);
    } else {
      const canSubmit =
        hasSource &&
        t?.Status !== "pending" &&
        (t?.Version || 0) === v.Base &&
        !(t?.Status === "published" && v.Focus === t.Focus);
      tools =
        showAction("edit:" + k, (t?.Version || 0) !== v.Base ? "对照并更新" : "修改方法", "", !hasSource) +
        (canSubmit ? showAction("sync:" + k, file ? "模拟同步" : "同步到团队", "primary", disabled) : "") +
        showAction("forget:" + k, "移除本机记录", "flat");
    }
    if (
      active(live()) &&
      live().Scenario === k &&
      !live().Brain?.Pending &&
      (!shared || v.Status === "published")
    ) {
      tools += showAction((shared ? "use-team:" : "use-private:") + k, "应用到本次运行", "", disabled);
    }
    const older = shared
      ? book()
          .filter((x) => x.Scenario === k && x.Version < v.Version)
          .reverse()
      : [];
    return `<article class="learned"><div class="line"><strong>${cases[k][0]}</strong><span class="tag">${state}</span></div>
   <small>${shared ? "团队" : "本机"} · ${keyName(k)} v${shared ? v.Version : v.Rev}　·　来源 RUN-${v.Run}${shared ? "　·　" + me.name(v.Author) + " 提交" : ""}</small>
   <p>${cases[k][1]}</p><p><b>插入核验</b>　${method[v.Focus]}</p>
   ${shared && liveVersion ? tip("下次托管此类会话时，可复用团队 v" + liveVersion.Version + " · " + label[liveVersion.Focus], "repeat-2") : ""}
   ${older.length ? `<details class="case-revisions"><summary>之前的 ${older.length} 个版本</summary>${older.map((x) => `<p>v${x.Version}　·　RUN-${x.Run}　·　${label[x.Focus]}　·　${x.Status === "published" ? "曾发布" : stage[x.Status]}</p>`).join("")}</details>` : ""}
   ${tools ? `<div class="actions">${tools}</div>` : ""}</article>`;
  }
  function candidate(r) {
    if (!finished(r) || !r.Brain || local.some((v) => v.Started === r.Started)) return "";
    const k = r.Scenario,
      focus = r.Brain.Checked?.at(-1) || cases[k][2];
    return tip(
      "已在本机生成候选 · " + cases[k][0] + "　" + method[focus] + " 确认方法有效后再入库。",
      "file-check",
    );
  }
  function render() {
    const list = tab === "local" ? local : [...book()].reverse().filter((c) => c === latest(c.Scenario));
    const clips = data().Runs.filter(finished);
    const count = book().filter((v) => v.Status === "pending").length;
    return `<div class="brain-wrap"><div class="heading"><div><h1>端侧大脑</h1><p>${area.unit.name} · ${file ? "单页演练，团队同步仅模拟" : "本机服务演练，共享已确认的方法"} · 不接入真实模型</p></div>${button("go:library", "查看案例库", "book-open")}</div>
    ${monitor(live())}${candidate(live())}
    <div class="line brain-sub"><div class="tabs">${showAction("local", "个人案例 " + local.length, tab === "local" ? "on" : "")}${showAction("shared", "团队版本" + (count ? " · " + count + " 待审" : ""), tab === "shared" ? "on" : "")}</div>
    ${clips.length ? `<select id="case-origin" aria-label="从已归档运行提炼"><option value="">从历史提炼…</option>${clips.map((r) => `<option value="${r.ID}">${ref(r)} · ${scenarios[r.Scenario]}</option>`).join("")}</select>` : ""}</div>
    <div class="learned-list">${list.map((v) => caseCard(v, tab === "shared")).join("") || `<div class="no-case">${icon("book-open")}<p>${tab === "local" ? "报告归档后，可提炼为本机案例。同一场景再次提炼会更新原记录。" : "本业务尚无团队版本。提交后由管理员审核，发布后才用于新任务。"}</p></div>`}</div>
    ${tip("只使用场景、核验动作和来源编号。私聊、完整对话和报告附注不进入案例。", "shield-check")}</div>`;
  }
  function edit(r, k) {
    const a = local.find((x) => x.Scenario === k);
    if (!r || !finished(r)) return;
    const focus = a?.Focus || r.Brain?.Checked?.at(-1) || cases[k][2];
    const baseline = latest(k);
    const dialog = $("question");
    dialog.innerHTML = `<h2>提炼本机案例</h2><p>${ref(r)}　·　${cases[k][0]}</p>
   <div class="case-summary"><b>核验依据</b><p>${summary(r)
     .slice(1, 4)
     .map((row) => row[2])
     .join("。")}</p><b>提炼的方法</b><p>${cases[k][1]}</p></div>
   <label class="brain-field">复用时优先核验<select id="method-focus">${options(focus)}</select></label>
   <p id="method-view">${method[focus]}</p>
   ${baseline ? `<p>对照团队 v${baseline.Version} · ${stage[baseline.Status]}　${method[baseline.Focus]}</p>` : ""}
   <small>确认本次核验方法有效后保存。用例失败也可以沉淀排查方法，不能直接作为下一次的结论。</small>
   <div class="actions right">${button("close", "取消", "")}${showAction("save-local", "确认并保存到本机", "primary")}</div>`;
    $("method-focus").onchange = (e) => ($("method-view").textContent = method[e.target.value]);
    dialog.querySelector('[data-brain="save-local"]').onclick = () => {
      const row = {
        Scenario: k,
        Focus: $("method-focus").value,
        Run: r.ID,
        Started: r.Started,
        Version: r.Version,
        Rev: (a?.Rev || 0) + 1,
        Base: baseline?.Version || 0,
      };
      if ((latest(k)?.Version || 0) !== row.Base) {
        notify("团队版本已更新，请重新对照");
        return;
      }
      if (a && a.Focus === row.Focus && a.Started === row.Started && a.Base === row.Base) {
        dialog.close();
        tab = "local";
        go("brain");
        notify("已有相同案例，未重复保存");
        return;
      }
      if (!save([row, ...local.filter((x) => x.Scenario !== k)])) return;
      dialog.close();
      tab = "local";
      go("brain");
      notify("已保存本机方法 v" + row.Rev);
    };
    dialog.showModal();
  }
  function save(rows) {
    try {
      localStorage.setItem(storage, JSON.stringify(rows));
      local = rows;
      return true;
    } catch (error) {
      notify("本机保存失败，原记录未变更");
      return false;
    }
  }
  function insert(r) {
    const dialog = $("question"),
      focus = r.Step < 2 ? "device" : r.Step < 4 ? "ledger" : "events";
    dialog.innerHTML = `<h2>插入本次核验</h2><p>${ref(r)}　·　${area.unit.name}</p><label class="brain-field">插入动作<select id="guide-kind">${options(focus)}</select></label>
  <p id="guide-when"></p><label class="brain-field">补充说明（可选）<input id="guide-text" maxlength="120" type="text" placeholder="例如，按唯一流水号核对"></label>
  <small>选择的动作在证据齐备后的检查点执行。说明会写入本次共享轨迹，不执行自由文本命令。若需立即停止后续步骤，请先暂停。</small>
  <div class="actions right">${button("close", "取消", "")}${showAction("insert-now", "插入核验", "primary")}</div>`;
    const update = () => {
      $("guide-when").textContent = method[$("guide-kind").value];
    };
    $("guide-kind").onchange = update;
    update();
    let expected = r.Version;
    dialog.querySelector('[data-brain="insert-now"]').onclick = () => {
      const current = live();
      if (!active(current) || current.ID !== r.ID || !available() || current.Brain?.Pending) {
        dialog.close();
        notify("会话状态变化，已停止插入");
        return;
      }
      if (current.Version !== expected) {
        expected = current.Version;
        $("guide-when").textContent = "运行已更新到 v" + expected + "，说明已保留。请再次确认插入点。";
        return;
      }
      const req = { Target: $("guide-kind").value, Note: $("guide-text").value.trim() };
      dialog.close();
      send("guide", req);
    };
    dialog.showModal();
  }
  function offlineBook(c) {
    const old = latest(c.Scenario);
    if ((old?.Version || 0) !== c.Base) throw Error("团队版本变化，请重新确认");
    const rows = book().slice();
    if (c.Action === "caseSubmit") {
      if (old?.Status === "pending" || (old?.Status === "published" && old.Focus === c.Target))
        throw Error("已有待审或相同版本");
      rows.push({
        Scenario: c.Scenario,
        Focus: c.Target,
        Author: me.id,
        Status: "pending",
        Version: c.Base + 1,
        Run: c.Run,
        At: new Date().toISOString(),
      });
    } else {
      if (
        !me.owner ||
        !old ||
        old.Run !== c.Run ||
        old.Status !== (c.Action === "caseSuspend" ? "published" : "pending")
      )
        throw Error("状态变化或无权限");
      rows[rows.indexOf(old)] = {
        ...old,
        Reviewer: me.id,
        Status: { caseAccept: "published", caseReturn: "returned", caseSuspend: "suspended" }[c.Action],
        At: new Date().toISOString(),
      };
    }
    data().Book = rows;
    data().BookSeq = (data().BookSeq || 0) + 1;
    storeOffline();
  }
  function assist(r, action, options) {
    const b = r?.Brain;
    if (action === "watch") {
      if (!active(r)) throw Error("会话已结束");
      const c = options.Watch ? published(r.Scenario) : null;
      r.Brain = {
        ...b,
        Enabled: options.Watch,
        Hint: c?.Focus,
        Version: c?.Version,
        Checked: b?.Checked || [],
        Pending: !options.Watch && b?.Pending?.Source !== "人工" ? null : b?.Pending,
      };
      return options.Watch ? "端侧托管已开启" + (c ? "，匹配团队案例 v" + c.Version : "") : "端侧托管已停止";
    }
    if (action === "guide") {
      if (!active(r) || !label[options.Target] || b?.Pending) throw Error("请先处理已有核验");
      r.Brain = {
        ...b,
        Checked: b?.Checked || [],
        Pending: { Focus: options.Target, Source: "人工", Message: options.Note },
      };
      return "已排入下一可用检查点：" + label[options.Target] + (options.Note ? " · " + options.Note : "");
    }
    if (action === "withdraw") {
      if (!b?.Pending) throw Error("没有排队中的核验");
      if (b.Pending.Source !== "人工") (b.Skipped ??= []).push(b.Pending.Focus);
      b.Pending = null;
      return "已撤回排队中的核验";
    }
    if (action === "next" && r?.State === "running" && b?.Pending && r.Step >= required[b.Pending.Focus]) {
      const g = b.Pending;
      b.Pending = null;
      if (g.Source.startsWith("团队案例") && published(r.Scenario)?.Version !== b.Version)
        return "旧版已失效，跳过本次复核";
      if (!b.Checked.includes(g.Focus)) b.Checked.push(g.Focus);
      b.Last =
        g.Source +
        " · 已执行" +
        label[g.Focus] +
        "：" +
        summary(r)[required[g.Focus] - 1][2] +
        (g.Message ? "（本次要求：" + g.Message + "）" : "");
      return b.Last;
    }
    return "";
  }
  function detect(r) {
    const b = r?.Brain;
    if (r.State === "cancelled" && b) {
      b.Enabled = false;
      b.Pending = null;
    }
    if (!b?.Enabled || r.State !== "running") return "";
    const handled = (k) => b.Checked.includes(k) || b.Skipped?.includes(k);
    if (r.Step >= 3 && r.Scenario === "grant" && !b.Held) {
      b.Held = true;
      r.State = "paused";
      if (!b.Pending && !handled("ledger"))
        b.Pending = {
          Focus: "ledger",
          Source:
            b.Hint === "ledger" && published(r.Scenario)?.Version === b.Version
              ? "团队案例 v" + b.Version
              : "异常检测",
        };
      return "。检测到两条发券流水，已暂停。请核对后再继续";
    }
    if (b.Pending) return "";
    if (
      b.Hint &&
      r.Step >= required[b.Hint] &&
      !handled(b.Hint) &&
      published(r.Scenario)?.Version === b.Version
    ) {
      b.Pending = { Focus: b.Hint, Source: "团队案例 v" + b.Version };
      return "。" + b.Pending.Source + " 已排入复核：" + label[b.Hint];
    }
    if (r.Step === 4 && !["clean", "grant"].includes(r.Scenario) && !handled("events")) {
      b.Pending = { Focus: "events", Source: "异常检测" };
      return "。检测到重复成功事件，已排入报表口径复核";
    }
    return "";
  }
  async function handle(value) {
    if (observing) return;
    const [op, k] = value.split(":"),
      r = live(),
      draft = local.find((row) => row.Scenario === k),
      v = latest(k);
    if (op === "brain") {
      go("brain");
      return;
    }
    if (op === "demo") {
      await send("start", { Scenario: "grant", Auto: false, Watch: true });
      return;
    }
    if (op === "guide") {
      insert(r);
      return;
    }
    if (op === "withdraw") {
      await send("withdraw");
      return;
    }
    if (op === "watch") {
      await send("watch", { Watch: !r.Brain?.Enabled });
      return;
    }
    if (op === "local" || op === "shared") {
      tab = op;
      refresh();
      return;
    }
    if (op === "distill") {
      const x = data().Runs.find((a) => a.ID === Number(k));
      if (x) edit(x, x.Scenario);
      return;
    }
    if (op === "edit") {
      edit(
        data().Runs.find((x) => x.Started === draft.Started),
        k,
      );
      return;
    }
    if (op === "use-private" || op === "use-team") {
      const choice = op === "use-private" ? draft : v,
        version = r.Version,
        run = r.ID;
      confirmAction(
        "在本次会话插入核验",
        "<p>" +
          ref(r) +
          " · " +
          method[choice.Focus] +
          "</p><p>只把这一项核验动作加入当前运行，不复制历史结论。</p>",
        "应用核验",
        () => {
          if (
            live()?.ID !== run ||
            live()?.Version !== version ||
            (op === "use-team" && published(k)?.Version !== choice.Version)
          ) {
            notify("记录已变化，请重新核对");
            return;
          }
          send("guide", { Target: choice.Focus });
        },
      );
      return;
    }
    if (op === "forget") {
      confirmAction("移除本机记录", "<p>只移除当前成员的个人方法，已提交的团队版本保留。</p>", "移除", () => {
        save(local.filter((x) => x !== draft));
        refresh();
      });
      return;
    }
    if (["accept", "return", "suspend", "sync"].includes(op)) {
      const item = op === "sync" ? draft : v;
      const title = {
        sync: file ? "模拟同步团队版本" : "提交到团队案例库",
        accept: "审核发布",
        return: "退回候选",
        suspend: "暂停后续推荐",
      }[op];
      const args = {
        Scenario: k,
        Run: item.Run,
        Base: op === "sync" ? draft.Base : v.Version,
        Version: op === "sync" ? draft.Version : 0,
        Target: op === "sync" ? draft.Focus : "",
      };
      confirmAction(
        title,
        `<p>${area.unit.name}　·　${cases[k][0]}</p><p>${method[item.Focus]}</p><p>来源 RUN-${item.Run}　·　对照团队 v${args.Base}</p><small>仅同步场景、来源和核验方式。团队发布后供同业务后续会话复用。</small>`,
        title,
        async () => {
          const ok = await send(
            { sync: "caseSubmit", accept: "caseAccept", return: "caseReturn", suspend: "caseSuspend" }[op],
            args,
          );
          if (ok) {
            tab = "shared";
            refresh();
            notify("团队案例已更新");
          }
        },
      );
    }
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-brain]");
    if (el && !el.disabled) handle(el.dataset.brain);
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "case-origin" && e.target.value) {
      handle("distill:" + e.target.value);
      e.target.value = "";
    }
  });
  return {
    small,
    render,
    detect,
    assist,
    offlineBook,
    localCount: () => local.length,
    configure: (r) => assist(r, "watch", { Watch: true }),
  };
};
