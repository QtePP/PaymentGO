import { tabletEvidence } from "./ui/tablet.mjs";
import { graphFile, verificationZip } from "./ui/graph-file.mjs";
import { acceptanceSample, replayMethod, confirmMethod } from "./logic/acceptance.mjs";
import { mappingDraft } from "./logic/rdf.mjs";
import { ontologyAction, validationSnapshot, mappingEditor } from "./ui/semantic.mjs";
import {
  caseSources,
  scopeCatalog,
  semanticSource,
  acceptanceSource,
  distributionSource,
  boundKnowledge,
} from "./logic/knowledge.mjs";
import tbox from "./ontology/paymentgo.ttl";
import { bindingAction, workspaceBindings } from "./ui/bindings.mjs";
import { bindNative, resources } from "./logic/bindings.mjs";
import {
  memberById,
  addIssue,
  moveIssue,
  uid,
  taskColumns,
  runtimeName,
  stages,
  businessUnits,
  importable,
  makeRequest,
  timeNow,
} from "./logic/domain.mjs";
import {
  guideRun,
  checkSilence,
  allCases,
  findCases,
  recipe,
  toolSet,
  routeQuestion,
  startBrain,
  resumeBrain,
  pauseBrain,
  stepBrain,
} from "./logic/routing.mjs";
import {
  allThreads,
  selectSession,
  sessionById,
  ensureSpace,
  ensureSession,
  currentTab,
  activateTab,
  addTab,
  closeTab,
  reopenTab,
  recordActivity,
} from "./logic/workspaces.mjs";
import { sessionTree, startTurn, logEvent, connectIssue, launchIssue } from "./logic/conversation.mjs";
import { loadDB, newState, newDb, profileFor, storageKey } from "./logic/storage.mjs";
import { createMessage } from "./logic/protocol.mjs";
import { renderer } from "./ui/render.mjs";
import { col, row, txt, btn, tap, ico, empty, field, select, tag, check, node } from "./ui/dsl.mjs";
import {
  pages,
  login,
  layout,
  overview,
  spaceSettings,
  addTabMenu,
  tabList,
  moreTools,
  dialogBox,
  guide,
} from "./ui/shell.mjs";
import { capturedRequest, playbackView, playbackAction } from "./ui/replay.mjs";
import { samples } from "./logic/auto-blocks.mjs";
import { detailView, editScene } from "./ui/detail.mjs";
import { blockAction } from "./ui/blocks.mjs";
import { currentScene, modelId, overviewBlocks } from "./logic/scenes.mjs";
import { toLines, isPanelText } from "./logic/panels.mjs";
import { board, activeTasks, requestsPage, requestForm, reqOptions, segmented } from "./ui/board.mjs";
import { caseView, caseHistory, issueView, issueForm, localSettings } from "./ui/cases.mjs";
import { studio, progressView, studioAction } from "./ui/studio.mjs";
import { traceView, traceAction } from "./ui/traces.mjs";
import { sessionView, agentPage, welinkPage, bindView } from "./ui/chat.mjs";
import { botsView, botsAction, beginBot, botRuns, botWeLinkView } from "./ui/bots.mjs";
import { opsView, opsAction } from "./ui/ops.mjs";
import { initPrototype, prototypeAction, prototypeView, applyPrototypeHint } from "./ui/prototype.mjs";
import { initEvidence, evidenceAction, evidenceView } from "./ui/evidence.mjs";
import { artifactsView } from "./ui/artifacts.mjs";
import { buildDelivery } from "./logic/export.mjs";
import { readArtifacts, changeArtifacts, canRelease } from "./logic/baseline.mjs";
import { initDecision, decisionView, decisionAction } from "./ui/decision.mjs";
import { deviceView, deviceAction, initDevice, reviewScenario } from "./ui/device.mjs";
import { memoryView, memoryAction } from "./ui/memory.mjs";
import { treeView, treeAction, treeProposal } from "./ui/tree.mjs";
import { portalLibraryView, portalView, portalAction, portalTick, pausePortal } from "./ui/portals.mjs";
import { reconcile, Conflict } from "./logic/merge.mjs";
import { auditText } from "./ui/inspection.mjs";
let base, stored, lastTabId;
const watch = { pulse: 0 };
const sdk = document.querySelector("meta[name=pg-host]").content === "sdk";
const modal = document.getElementById("modal");
const toastNode = document.getElementById("toast");
let timer,
  saveTimer,
  db,
  s = newState(),
  saving = true,
  modalVersion = 0,
  lastAction,
  renderError = false;
const logWire = new URL(location.href).searchParams.has("wire") && !sdk;
function report(messages) {
  if (logWire) window.dispatchEvent(new CustomEvent("paymentgo:wire", { detail: messages }));
  for (const msg of messages)
    if (msg.action && !msg.action.surfaceId.startsWith("pg-modal-")) lastAction = msg;
}
const screen = renderer(document.getElementById("root"), dispatch, report);
const popup = renderer(modal, dispatch, report);
function toast(message) {
  if (!message || typeof message !== "string") return;
  clearTimeout(timer);
  if (modal.open) {
    const notice = modal.querySelector(".modal-feedback") || document.createElement("div");
    notice.className = "modal-feedback";
    notice.setAttribute("role", "status");
    notice.textContent = message;
    modal.appendChild(notice);
    timer = setTimeout(() => notice.remove(), 4200);
  } else {
    toastNode.hidden = false;
    toastNode.textContent = message;
    timer = setTimeout(() => (toastNode.hidden = true), 3500);
  }
}
function save() {
  clearTimeout(saveTimer);
  if (!saving || !db || !base) return;
  try {
    const latest = localStorage.getItem(storageKey);
    let next = db;
    if (latest && stored !== latest) next = reconcile(base, db, JSON.parse(latest));
    const serialized = JSON.stringify(next);
    if (serialized !== latest) localStorage.setItem(storageKey, serialized);
    stored = serialized;
    base = JSON.parse(stored);
    if (next !== db) {
      db = next;
      render();
    }
  } catch (error) {
    saving = false;
    toast(error instanceof Conflict ? error.message : "浏览器暂时无法保存，后续操作仅保留在当前页面。");
  }
}
function request(id) {
  return db.reqs.find((r) => r.id === id);
}
function issue(id) {
  return db.issues.find((r) => r.id === id);
}
function lookup(id) {
  return allCases(db).find((entry) => entry.id === id);
}
function context() {
  const member = memberById(s.memberId);
  if (!member) return {};
  const p = profileFor(db, member),
    req = s.page === "space" ? request(s.reqId) : null;
  const ws = req && ensureSpace(p, req, member);
  const tab = currentTab(ws);
  return { p, member, req, ws, tab };
}
function show(type, props = {}) {
  const { tab } = context();
  pausePortal(tab);
  s.modal = { ...props, type };
  s.mobile = false;
  modalVersion++;
}
function close() {
  s.modal = null;
}
function nav(page) {
  if (!Object.hasOwn(pages, page)) throw Error("没有此页面");
  pausePortal(context().tab);
  close();
  s.page = page;
  s.reqId = "";
  s.mobile = false;
  s.route = null;
}
function enter(id, kind, key = "", duplicate = false, section) {
  const { p, member, tab } = context();
  const r = request(id);
  if (!r) throw Error("请先选定具体需求");
  if (s.page !== "space") s.back = s.page;
  if (s.reqId !== id) pausePortal(tab);
  const space = ensureSpace(p, r, member);
  if (s.business && s.business !== r.business) s.business = r.business;
  s.page = "space";
  s.reqId = id;
  s.mobile = false;
  s.route = null;
  close();
  p.recent = [space.id, ...p.recent.filter((x) => x !== space.id)].slice(0, 18);
  if (!space.opened) {
    space.opened = true;
    if (kind !== "library") addTab(p, space, r, "overview");
    recordActivity(space, "建立独立工作区 " + r.id);
  }
  if (kind === "library" && !space.portalsOpened && id === "PG-242") {
    space.portalsOpened = true;
    for (const port of ["wise", "device", "cloud", "events"]) addTab(p, space, r, "portal", port);
  }
  if (kind === "artifacts" && section) readArtifacts(r, space).section = section;
  if (kind === "session" || kind === "trace" || kind === "tree") ensureSession(space, r, key || "main");
  if (kind) addTab(p, space, r, kind, key, duplicate);
  return space;
}
function seedConversation(ws, r) {
  const t = ensureSession(ws, r);
  if (
    t.messages.length ||
    t.draft ||
    t.pending ||
    t.events.length ||
    Object.keys(ws.archive || {}).length ||
    !r.proto?.messages?.length
  )
    return;
  t.demo = true;
  t.messages = r.proto.messages.map((m) => ({
    id: uid(),
    role: m.role,
    name: m.who,
    text: m.text,
    time: m.time,
    via: "sample",
  }));
}
function selectedThread(ws, req, tab) {
  const key = tab?.key === "server" ? "server" : "main";
  if (tab?.sessionId) return selectSession(ws, req, key, tab.sessionId);
  return ensureSession(ws, req, key);
}
function workspacePage({ p, member, ws, req, tab }) {
  if (!tab)
    return empty(
      "已关闭所有标签",
      "工作区和会话仍然保留。",
      btn("新建标签页", "tab.new", {}, "btn primary", "plus"),
      ws.closed.length > 0 && btn("重新打开上一个", "tab.reopen", {}, "btn", "undo-2"),
    );
  if (ws.id !== tab.workspaceId) throw Error("工作区不一致");
  const getThread = () => selectedThread(ws, req, tab);
  switch (tab.kind) {
    case "playback":
      return playbackView(db, ws);
    case "overview":
      return overview(req, db, ws);
    case "issue":
      return issueView(db, p, req, issue(tab.key));
    case "bindings":
      return workspaceBindings(req, ws);
    case "artifacts":
      return artifactsView(req, readArtifacts(req, ws));
    case "prototype":
      return prototypeView(req, (ws.proto ??= initPrototype(req)));
    case "evidence":
      return evidenceView(req, (db.reviews[req.id] ??= initEvidence(req)), member.name);
    case "session":
      return sessionView(
        req,
        ws,
        getThread(),
        sdk,
        db.issues.filter((i) => i.run?.running && i.run.sessionId === getThread().id),
      );
    case "tree":
      return treeView(req, sessionTree(db, req, getThread()), scopeCatalog(req, allCases(db)));
    case "trace":
      return traceView(db, req, ws, getThread());
    case "device":
      return deviceView(req, (ws.device ??= initDevice(req)), db.bots.offline);
    case "memory":
      return memoryView(p.memory, req, member.name);
    case "decision":
      return decisionView(req, (db.decisions[req.id] ??= initDecision(req)), member.name);
    case "settings":
      return spaceSettings(req, ws);
    case "library":
      return portalLibraryView(p.portals, req, ws.tabs);
    case "portal":
      return portalView(p.portals, req, tab);
    default:
      throw Error("请重新打开此标签");
  }
}
function content(ctx) {
  const { p, member } = ctx;
  switch (s.page) {
    case "board":
    case "todos":
      return board(db, s, s.page === "todos");
    case "requests":
      return requestsPage(db, s, p);
    case "agent":
      return agentPage(db, p, s);
    case "space":
      return workspacePage(ctx);

    case "cases":
      return caseView(db, p, s);
    case "studio":
      return studio(db, s, p);
    case "progress":
      return progressView(db, s, p);
    case "bots":
      return botsView(db.bots, db.reqs, member.name);
    case "ops":
      return opsView(p.ops, db.reqs, botRuns(db.bots), [db, p, watch]);
    case "welink":
      return col(
        "gap20 welink-wrap",
        row(
          "between wrap",
          segmented(
            [
              ["assistant", "员工助手", "messages-square"],
              ["server", "服务器 Bot", "server"],
            ],
            s.channel,
            "welink.channel",
          ),
          s.channel === "server" && btn("管理 Bot", "nav", { page: "bots" }, "btn quiet", "arrow-up-right"),
        ),
        s.channel === "server"
          ? col("panel we-server", botWeLinkView(db.bots, db.reqs, member.name))
          : welinkPage(db, p, s, member),
      );
    default:
      throw Error("请返回看板");
  }
}
function renderModal({ p, member, req, ws }) {
  const d = s.modal;
  const wrap = (h, b, narrow = true) => dialogBox(h, b, narrow);
  switch (d.type) {
    case "detail": {
      const r = request(d.id);
      const space = ensureSpace(p, r, member);
      if (d.pane === "trace") seedConversation(space, r);
      return detailView(db, r, space, d);
    }
    case "members":
      return wrap(
        "个人与团队",
        col(
          "gap16",
          txt(member.name + " · 演练成员", "strong"),
          field("form.labels", d.labels, "填写标签，如 全栈、测试、产品", { maxLength: 36 }),
          txt("标签只用于显示。每个人可以参与多个环节，复核与回复按实际操作人记录。", "sub"),
          btn("保存标签", "members.save", {}, "btn primary", "check"),
          row(
            "wrap",
            btn("切换成员", "logout", {}, "btn", "users"),
            btn("绑定 WeLink 助手", "welink.bind", {}, "btn", "messages-square"),
          ),
        ),
      );
    case "business":
      return wrap(
        "支付 BU",
        col(
          "gap8",
          [["", "所有业务"], ...businessUnits.map((v) => [v, v])].map(([id, label]) =>
            btn(
              label,
              "business.apply",
              { id },
              "btn left " + (id === s.business ? "on" : ""),
              id === s.business ? "circle-check" : "folder",
            ),
          ),
        ),
      );

    case "quick":
      return wrap(
        "选择需求工作区",
        col(
          "gap16",
          txt("将在选定的工作区打开此工具。", "muted"),
          select("form.id", d.id, reqOptions(db.reqs), "工作区"),
          d.kind === "session" &&
            select(
              "form.runtime",
              d.runtime,
              [
                ["main", "本机"],
                ["server", "服务器"],
              ],
              "运行位置",
            ),
          row("end", btn("打开", "quick.confirm", {}, "btn primary", "arrow-right")),
        ),
      );
    case "guide":
      return wrap("PaymentGo 使用指引", guide(sdk), false);
    case "more":
      return wrap("更多工具", moreTools(req));
    case "tabs":
      return wrap("当前工作区的标签", tabList(ws));
    case "new-tab":
      return wrap("新建标签页", addTabMenu(req, p), false);
    case "issue":
      return wrap("创建 Issue", issueForm(db, d));
    case "issue-match":
      return wrap(
        "选择已复核案例",
        col(
          "gap16",
          select(
            "form.caseId",
            d.caseId,
            scopeCatalog(req, allCases(db)).map((c) => [c.id, c.id + " · " + c.title]),
            "选择案例",
          ),
          txt("将按所选方法重新执行只读检查，保留既有运行历史。", "sub"),
          btn("开始核验", "issue.match.apply", {}, "btn primary"),
        ),
      );
    case "local":
      return wrap("本机自动推进", localSettings(p));
    case "thread-list": {
      const t = selectedThread(ws, req, currentTab(ws));
      return wrap(
        "工作区会话",
        col(
          "gap12",
          txt(req.id + " · 每条会话都有独立的专家树和上下文。", "sub"),
          allThreads(ws).map((n) =>
            tap(
              "tool-pick",
              "thread.choose",
              { id: n.id, key: n.runtime },
              ico(n.runtime === "server" ? "server" : "monitor"),
              col(
                "grow gap4",
                txt(n.messages.find((x) => x.role === "user")?.text || "新对话", "strong ellipsis"),
                txt(
                  runtimeName[n.runtime] + " · " + n.id.slice(-8) + " · " + n.messages.length + " 条消息",
                  "small muted",
                ),
              ),
              t.id === n.id && tag("当前", "blue"),
            ),
          ),
          row(
            "wrap end",
            btn("新建本机会话", "thread.create", { key: "main" }, "btn", "plus"),
            btn("新建服务器会话", "thread.create", { key: "server" }, "btn primary", "plus"),
          ),
        ),
      );
    }
    case "instruct":
      return wrap(
        "补充本轮指导",
        col(
          "gap16",
          txt("已暂停 " + d.id + "。只修改本次核验，不会覆盖团队案例。", "sub"),
          field("form.note", d.note, "例如，再对照同一领取编号的原始上报。", {
            multiline: true,
            autofocus: true,
            rows: 3,
            maxLength: 320,
          }),
          select("form.tool", d.tool, Object.entries(toolSet), "补充核查工具"),
          row(
            "end",
            btn("保持暂停", "modal.close"),
            btn("插入并继续", "brain.insert", {}, "btn primary", "play"),
          ),
        ),
      );
    case "case-history":
      return wrap("来源会话", caseHistory(lookup(d.id)));
    case "semantic-map":
      return wrap("映射已复核方法", mappingEditor(d), false);
    case "publish":
      return wrap(
        "复核团队案例",
        col(
          "gap16",
          txt(d.title, "strong"),
          txt("发布后，团队可检索条件、检查步骤和工具清单。原始会话不随案例发布。", "sub"),
          select(
            "form.library",
            d.library,
            caseSources.map((v) => [v.ref, v.label]),
            "沉淀到案例库",
          ),
          field("form.exception", d.exception, "填写不适用情况或反例", { maxLength: 240 }),
          check("我已核对证据与适用范围", d.accepted, "bind.consent"),
          row(
            "end",
            btn("取消", "modal.close"),
            btn("发布案例", "case.approve", {}, "btn primary", "check", { disabled: !d.accepted }),
          ),
        ),
      );
    case "request":
    case "import":
      return wrap(d.type === "import" ? "从 WiseDevOps 导入" : "新建需求", requestForm(db, d), false);
    case "bind":
      return wrap("绑定 WeLink 助手", bindView(db, p, member, d));
    case "reset":
      return wrap(
        "重置本机演练数据？",
        col(
          "gap16",
          txt("将清除本页保存的演练成员草稿、案例、任务和模拟绑定。原始文件不受影响。"),
          row("end", btn("取消", "modal.close"), btn("重置演练", "reset.confirm", {}, "btn danger")),
        ),
      );
    case "debug": {
      const { id, layout, batch } = screen.current();
      const messages =
        d.view === "layout" ? [createMessage(id, layout)] : d.view === "event" ? [lastAction || {}] : batch;
      const raw = JSON.stringify(messages, null, 2);
      return wrap(
        "界面检查 · A2UI 1.0",
        col(
          "gap12",
          txt(id + " · " + layout.components.length + " 个组件 · PaymentGo 本地目录", "muted small"),
          segmented(
            [
              ["layout", "当前布局", "panels-top-left"],
              ["data", "最近更新", "refresh-cw"],
              ["event", "上行动作", "mouse-pointer-2"],
            ],
            d.view,
            "debug.select",
          ),
          node("Code", {
            text: raw.slice(0, 9500) + (raw.length > 9500 ? "\n…预览已截短，可下载完整消息。" : ""),
            cls: "dsl-source",
          }),
          row(
            "between wrap",
            txt("该文件可能含本地演练文本。", "muted small"),
            btn("导出 JSON", "debug.save", {}, "btn", "download"),
          ),
        ),
        false,
      );
    }
    default:
      throw Error("找不到操作面板");
  }
}
let boardTop = 0,
  boardLeft = 0,
  wasBoard = false;
function render() {
  const boardBefore = document.querySelector(".page-requests");
  if (wasBoard && boardBefore && s.page !== "requests") {
    boardTop = boardBefore.scrollTop;
    boardLeft = boardBefore.querySelector(".dl-lanes")?.scrollLeft || 0;
  }
  const ctx = context();
  const { p, member, req, ws, tab } = ctx;
  if (!member) screen.render(login(s), "login");
  else
    screen.render(
      layout(db, p, s, member, req, ws, content(ctx), sdk),
      [member.id, s.page, ws?.id, tab?.id].join("-"),
    );
  if (!wasBoard && s.page === "requests") {
    const home = document.querySelector(".page-requests");
    if (home) {
      home.scrollTop = boardTop;
      const lanes = home.querySelector(".dl-lanes");
      if (lanes) lanes.scrollLeft = boardLeft;
    }
  }
  wasBoard = s.page === "requests";
  modal.classList.toggle("detail", s.modal?.type === "detail");
  if (s.modal) {
    popup.render(renderModal(ctx), "dlg-" + modalVersion);
    if (!modal.open) {
      toastNode.hidden = true;
      modal.showModal();
      modal.querySelector("[data-auto=yes]")?.focus();
    }
  } else if (modal.open) {
    modal.close();
    popup.clear();
  }
  if (tab?.id !== lastTabId) {
    lastTabId = tab?.id;
    if (tab)
      requestAnimationFrame(() => {
        const active = document.querySelector(".current-tab");
        if (!active) return;
        const bar = active.parentNode;
        if (
          active.offsetLeft < bar.scrollLeft ||
          active.offsetLeft + active.offsetWidth > bar.scrollLeft + bar.clientWidth
        )
          bar.scrollLeft = active.offsetLeft - bar.clientWidth / 2 + active.offsetWidth / 2;
      });
  }
  renderError = false;
}
function refresh() {
  try {
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 100);
  } catch (err) {
    renderError = true;
    console.error(err);
    toast("当前内容未能更新，请返回看板。" + err.message);
  }
}
function moveToCase(id) {
  nav("cases");
  s.caseView = "team";
  s.caseGroup = "";
  s.caseId = id;
  s.caseSearch = "";
}
function startLocal(i, member, p, caseId) {
  if (!p.brain.enabled) throw Error("请先开启本机自动推进");
  if (db.bots.offline) throw Error("本机已模拟关机，恢复后可继续。");
  const r = request(i.reqId),
    space = ensureSpace(p, r, member);
  if (i.run && !i.run.running) (i.prior ??= []).push(structuredClone(i.run));
  startBrain(db, i, r, member.id, caseId);
  launchIssue(db, r, space, i, member, sdk, refresh);
}
function bringIn(req) {
  if (
    db.reqs.some((r) => r.id === req.id || r.workspaceId === req.workspaceId || (req.rr && r.rr === req.rr))
  )
    throw Error("需求已存在");
  db.reqs.unshift(req);
  s.business = s.version = s.search = s.service = "";
  s.attention = false;
  ensureSpace(context().p, req, context().member);
}
function writeFile(name, data) {
  const url = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function runQuery(via, forced) {
  const { p, member, req, ws, tab } = context();
  const we = via === "we";
  const local = via === "thread";
  const thread = local ? selectedThread(ws, req, tab) : null;
  const query = (forced?.query ?? (we ? p.weDraft : local ? thread.draft : p.agentDraft)).trim();
  if (!query) throw Error("请先输入要处理的问题");
  if (we && !p.binding) throw Error("请先绑定一个员工助手");
  const scope = local ? req.id : we ? p.replyTo?.reqId || p.binding.scope : p.agentScope;
  const structured = isPanelText(query) || query.startsWith("生成看板");
  const route =
    forced ||
    (structured
      ? { query, reqId: scope || "", reason: "选择本次数据归属的需求，界面会随数据生成。", why: "业务数据" }
      : routeQuestion(db, query, scope, p.brain));
  if (route.blocked) throw Error(route.reason);
  const id = forced ? route.target : route.reqId;
  if (!id && (!route.bot || we)) {
    if (local) throw Error("该编号属于其他工作区，请在 SuperAgent 中重新选择。");
    s.route = { ...route, via, target: scope || "" };
    return;
  }
  if (we && p.binding.scope && p.binding.scope !== id) throw Error("当前员工助手只绑定到 " + p.binding.scope);
  const key = local ? thread.runtime : we ? p.replyTo?.runtime || "server" : p.agentRuntime;
  if (route.bot && !we) {
    beginBot(db.bots, query, id, db.reqs, member.name);
    if (thread) thread.draft = "";
    else p.agentDraft = "";
    nav("bots");
    return;
  }
  if (!id) throw Error("请注明要处理的需求编号");
  if (db.bots.offline && key === "main") throw Error("本机已模拟关机，请恢复或选择服务器");
  const r = request(id);
  if (!r) throw Error("找不到所选需求");
  const space = ensureSpace(p, r, member);
  if (we && p.replyTo?.sessionId) selectSession(space, r, key, p.replyTo.sessionId);
  startTurn({
    db,
    p,
    member,
    req: r,
    ws: space,
    key,
    query,
    caseId: route.caseId,
    why: route.why,
    via: we ? "welink" : "pc",
    sdk,
    refresh,
    clearDraft: local,
  });
  s.route = null;
  if (we) {
    p.weDraft = "";
    p.replyTo = null;
    return;
  }
  if (!local) {
    p.agentDraft = "";
    enter(id, "session", key);
  }
}
function handle(name, c = {}) {
  const { member, p, req, ws, tab } = context(),
    d = s.modal;
  const thread = () => selectedThread(ws, req, tab);

  if (
    (name.startsWith("bind.") && !["bind.apply", "bind.consent", "bind.remove"].includes(name)) ||
    (name === "field" && c.field.startsWith("bind."))
  ) {
    const target = d?.type === "detail" ? request(d.id) : req;
    const space = ensureSpace(p, target, member);
    if (name === "bind.expand") {
      d.expanded = !d.expanded;
      return;
    }
    if (name === "bind.preview") {
      if (!resources(target, "prototype").some((item) => item.id === c.asset)) return "原型已解除绑定";
      space.selectedDesign = c.asset;
      show("detail", { id: target.id, pane: "overview", expanded: true });
      modal.scrollTop = 0;
      return;
    }
    if (name === "bind.ask") {
      const t = ensureSession(space, target);
      t.draft = [t.draft, "核对当前需求绑定的知识库、代码仓和原型。"]
        .filter(Boolean)
        .join("\n")
        .slice(0, 8000);
      enter(target.id, "session", "main");
      return;
    }
    const note = bindingAction(target, space, member.name, name === "field" ? "bind.field" : name, c);
    if (name === "bind.add" || name === "bind.edit" || name === "bind.ask-remove") {
      if (d) modal.scrollTop = 0;
      else document.querySelector(".content").scrollTop = 0;
    }
    return note;
  }
  if (name === "field") {
    const { field: k, value: v } = c;
    if (k === "caseGroup") {
      s.caseGroup = v;
      s.caseSearch = "";
      return;
    }
    if (k === "delivery.business") {
      s.business = v;
      s.service = "";
      return;
    }
    if (k.startsWith("form.")) {
      const key = k.slice(5);
      if (!d || !Object.hasOwn(d, key)) throw Error("此输入已失效");
      d[key] = v;
      if (d.type === "request") d.preview = null;
      return;
    }
    if (["search", "version", "service", "caseSearch", "spaceQuery", "spaceService"].includes(k)) {
      s[k] = v;
      return;
    }
    if (k === "agentScope" || k === "agentRuntime") {
      p[k] = v;
      s.route = null;
      return;
    }
    if (k === "routeTarget") {
      s.route.target = v;
      return;
    }
    if (k === "assistant") {
      p.agentDraft = v;
      s.route = null;
      return;
    }
    if (k === "thread") {
      thread().draft = v;
      return;
    }
    if (k === "we") {
      p.weDraft = v;
      s.route = null;
      return;
    }
    if (k === "issue.memo") {
      issue(tab.key).memo = v;
      return;
    }
    name = k.split(".")[0] + ".field";
  }
  switch (name) {
    case "login.select":
      s.picked = c.id;
      return;
    case "login.enter":
      s.memberId = s.picked;
      nav("requests");
      rememberMember(s.memberId);
      return;
    case "logout":
      pausePortal(tab);
      memoryAction(p.memory, null, member.name, "memory.stop", {});
      for (const i of db.issues) if (i.run?.actor === member.id) pauseBrain(i, "已切换演练成员");
      s = { ...newState(), picked: member.id };
      lastAction = null;
      return;
    case "nav":
      nav(c.page);
      return;
    case "rail":
      pausePortal(tab);
      if (matchMedia("(max-width: 1000px)").matches) s.mobile = !s.mobile;
      else s.collapsed = !s.collapsed;
      return;
    case "guide":
    case "members":
    case "business":
    case "more":
      show(name, name === "members" ? { labels: p.labels ?? member.role } : {});
      return;
    case "members.save":
      p.labels = d.labels.trim().slice(0, 36);
      close();
      return "已更新显示标签";
    case "delivery.detail":
    case "scene.library": {
      const r = request(c.id || req?.id || "PG-247");
      if (!r) throw Error("找不到该需求");
      ensureSpace(p, r, member);
      show("detail", { id: r.id, pane: name === "scene.library" ? "dsl" : "overview" });
      return;
    }
    case "delivery.tab": {
      if (d?.type !== "detail") return;
      d.pane = c.key;
      modal.scrollTop = 0;
      return;
    }
    case "delivery.accept": {
      if (d?.id !== c.id) return;
      const target = request(c.id);
      if (target.health !== "attention" || target.stage === "verify") return;
      target.resolvedText = "已采用「" + c.choice + "」";
      target.signal = target.resolvedText;
      target.health = "ok";
      target.updated = "刚刚";
      const space = ensureSpace(p, target, member);
      prototypeAction(target, (space.proto ??= initPrototype(target)), "proto.variant", {
        variant: c.choice,
      });
      recordActivity(space, member.name + " · " + target.resolvedText, "decision");
      return target.resolvedText;
    }
    case "scene.export": {
      const r = request(d.id),
        space = ensureSpace(p, r, member);
      const scene = currentScene(space, r);
      const body = toLines(modelId(r), scene.previewBlocks || overviewBlocks(db, r, space));
      writeFile(r.id + "-A2UI.jsonl", new Blob([body + "\n"], { type: "application/x-ndjson" }));
      return;
    }
    case "business.apply":
      s.business = c.id;
      s.service = s.version = s.search = "";
      nav("requests");
      return;
    case "filter.toggle":
      s.filters = !s.filters;
      return;
    case "filter.clear":
      s.business = s.search = s.service = s.version = "";
      s.filters = false;
      s.attention = false;
      s.showService = false;
      return;
    case "focus.next": {
      const list = activeTasks(db, s).filter((i) => i.status !== "done");
      s.focusId = list[(list.findIndex((i) => i.id === c.id) + 1) % list.length]?.id || "";
      return;
    }
    case "delivery.hiboard":
      s.service = c.enable ? "负一屏" : "";
      s.showService = !!c.enable;
      s.business = s.version = s.search = "";
      s.attention = false;
      nav("requests");
      return;
    case "tablet.step":
      s.tabletIndex = c.index;
      return;
    case "tablet.mode":
      s.tabletCompare = c.compare;
      return;
    case "tablet.skip":
      s.skipEvent = !s.skipEvent;
      return;
    case "tablet.period":
      s.tabletPeriod = c.ms;
      return;
    case "tablet.export":
      writeFile("PaymentGo-平板结构.json", tabletEvidence);
      return;
    case "delivery.focus":
      s.attention = !s.attention;
      return;
    case "delivery.service":
      s.showService = !s.showService;
      if (!s.showService) s.service = "";
      return;
    case "board.completed":
      s.completed = !s.completed;
      return;
    case "board.view":
      s.boardView = c.key;
      return;
    case "req.view":
      s.reqView = c.key;
      return;
    case "modal.close":
      close();
      return;
    case "space.back":
      nav(s.back);
      return;
    case "workspace.open": {
      enter(c.id, c.home ? "overview" : "");
      return;
    }
    case "quick.open":
      if (req) enter(req.id, c.kind);
      else
        show("quick", {
          kind: c.kind,
          id: db.reqs.find((r) => r.workspaceId === p.recent[0])?.id || "PG-242",
          runtime: "main",
        });
      return;
    case "quick.confirm":
      enter(d.id, d.kind, d.kind === "session" ? d.runtime : "");
      return;
    case "tab.open": {
      const recording = capturedRequest(c.sessionId);
      if (recording) {
        if (c.id && c.id !== recording) throw Error("实录与需求不一致");
        if (c.kind === "tree") return enter(recording, "tree", "main");
        return handle("replay.open", { id: recording, mode: c.kind === "session" ? "session" : "trace" });
      }
      const r = request(c.id || req.id);
      const target = ensureSpace(p, r, member);
      if (c.demo && c.kind === "session") seedConversation(target, r);
      if (c.sessionId) {
        selectSession(target, r, c.key || "main", c.sessionId);
        if (c.nodeId) {
          const t = sessionTree(db, r, ensureSession(target, r, c.key || "main"));
          if (t.nodes.some((n) => n.id === c.nodeId)) t.selected = c.nodeId;
        }
      }
      enter(r.id, c.kind, c.key || "", c.kind === "portal" && c.duplicate !== false, c.section);
      return;
    }
    case "thread.source": {
      const msg = thread().messages.find((m) => m.id === c.id);
      if (msg?.source) msg.expanded = !msg.expanded;
      return;
    }
    case "thread.more": {
      const t = thread();
      t.visible = Math.min(t.messages.length, (t.visible || 12) + 10);
      return;
    }
    case "thread.pick":
      show("thread-list");
      return;
    case "thread.create":
    case "thread.choose": {
      selectSession(ws, req, c.key, c.id);
      enter(req.id, "session", c.key);
      recordActivity(ws, (name === "thread.create" ? "新建" : "切换") + runtimeName[c.key] + "会话");
      return;
    }
    case "replay.open": {
      const replayId = c.id || (tab?.kind === "playback" ? req.id : "PG-242");
      if (!["PG-233", "PG-242"].includes(replayId)) throw Error("未找到对应的会话实录。");
      const space = enter(replayId, "playback");
      return playbackAction(db, space, name, c);
    }
    case "sample.insert": {
      const sample = samples[c.index];
      if (!sample) throw Error("样例不存在");
      if (c.where === "thread") thread().draft = sample.raw;
      else {
        p.agentDraft = sample.raw;
        if (!p.agentScope) p.agentScope = "PG-248";
      }
      s.route = null;
      return;
    }
    case "message.trace": {
      const t = thread();
      t.trace = { focus: c.requestId };
      enter(req.id, "trace", t.runtime);
      return;
    }
    case "message.layout": {
      const r = thread().messages.find((m) => m.id === c.id);
      if (!r?.blocks?.length) return;
      const scene = currentScene(ws, req);
      scene.editor = toLines(modelId(req), r.blocks);
      scene.previewBlocks = structuredClone(r.blocks);
      scene.preview = {};
      show("detail", { id: req.id, pane: "dsl" });
      return;
    }
    case "tab.new":
      show("new-tab");
      return;
    case "tab.all":
      show("tabs");
      return;
    case "tab.activate":
      activateTab(ws, c.id);
      close();
      return;
    case "tab.close":
      closeTab(ws, c.id);
      if (!ws.tabs.length) close();
      return;
    case "tab.reopen":
      reopenTab(p, ws, req);
      close();
      return;
    case "portal.home": {
      const recent = p.recent
        .map((key) => db.reqs.find((r) => r.workspaceId === key))
        .find(
          (r) => r && (!s.business || s.business === r.business) && (!s.service || s.service === r.service),
        );
      const target =
        req ||
        recent ||
        ((s.business || s.service) &&
          db.reqs.find(
            (r) => (!s.business || s.business === r.business) && (!s.service || s.service === r.service),
          )) ||
        request("PG-242");
      enter(target.id, "library");
      return;
    }
    case "portal.group":
      for (const key of c.keys.split(",")) addTab(p, ws, req, "portal", key);
      return "研发联调组已打开";
    case "repo.toggle":
      ws.repos[c.key] = !ws.repos[c.key];
      return;
    case "delivery.zip": {
      if (req.id !== c.id || ws.art?.editing) throw Error("请先保存当前需求的草稿");
      const file = buildDelivery(req, readArtifacts(req, ws), db.reviews[req.id]);
      writeFile(file.filename, new Blob([file.bytes], { type: "application/zip" }));
      return "已生成 " + req.id + " · R" + (req.revision ?? 1) + " 演练交付包";
    }
    case "stage.next": {
      if (req.id !== c.id || req.stage === "release") return;
      if (req.health === "blocked") return "还有外部依赖，请先在协同决策中收齐回执。";
      if (req.health === "attention" && req.stage !== "verify") {
        show("detail", { id: req.id, pane: "overview" });
        return "请先处理本次待决定事项。";
      }
      if (req.stage === "verify" && !canRelease(db, req)) {
        enter(req.id, "evidence");
        return "请先由测试确认本次验收";
      }
      const keys = Object.keys(stages);
      req.stage = keys[keys.indexOf(req.stage) + 1];
      req.signal = "进入" + stages[req.stage];
      delete req.resolvedText;
      req.health = "ok";
      req.evidenceDone = req.stage === "release" ? 5 : Math.min(4, keys.indexOf(req.stage) + 1);
      recordActivity(ws, req.signal);
      return req.signal;
    }
    case "request.new":
      show("request", {
        kind: c.kind || "prd",
        title: "",
        summary: "",
        version: "v1.0",
        service: s.service || "负一屏",
        preview: null,
      });
      return;
    case "request.kind":
      d.kind = c.key;
      d.preview = null;
      return;
    case "request.preview": {
      if (!d.title.trim() || !d.summary.trim()) return "请补充标题和场景";
      const business = businessUnits.includes(d.service) ? d.service : "支付业务";
      d.preview = makeRequest({
        id: "PG-" + (db.next + 1),
        title: d.title.trim(),
        summary: d.summary.trim(),
        service: d.service,
        business,
        version: d.version,
        owner: member.name,
        source: "新建",
        stage: "discover",
        health: "ok",
        evidenceDone: 1,
        updated: "刚刚",
        signal: "等待需求澄清",
      });
      return;
    }
    case "request.apply": {
      if (!d.preview || d.preview.id !== "PG-" + (db.next + 1)) throw Error("请先更新草稿");
      const r = d.preview;
      if (d.kind === "prototype") r.includesPrototype = true;
      bringIn(r);
      db.next++;
      enter(r.id, d.kind === "prototype" ? "prototype" : "artifacts", "", "", "prd");
      return "已创建独立工作区 " + r.id;
    }
    case "import.new":
      show("import", { selected: [] });
      return;
    case "import.toggle":
      d.selected = d.selected.includes(c.id) ? d.selected.filter((id) => id !== c.id) : [...d.selected, c.id];
      return;
    case "import.apply": {
      const items = importable.filter((r) => d.selected.includes(r.id) && !request(r.id));
      for (const r of items.reverse()) bringIn(structuredClone(r));
      nav("requests");
      return "已导入 " + items.length + " 条需求，每条对应独立工作区";
    }
    case "issue.direct": {
      const i = issue(c.id);
      enter(i.reqId, "issue", i.id);
      if (i.kind === "evidence") enter(i.reqId, "evidence");
      else if (i.kind === "schedule") enter(i.reqId, "device");
      else if (i.hint === "请选案例") handle("issue.match", { id: i.id });
      return;
    }
    case "issue.open": {
      const i = issue(c.id);
      if (!i) throw Error("任务不存在");
      enter(i.reqId, "issue", i.id);
      return;
    }
    case "issue.new": {
      const item = lookup(c.caseId);
      const recommended = item && findCases(item.id, allCases(db))[0]?.reqId;
      show("issue", {
        caseId: c.caseId || "",
        title: c.title || item?.title || "",
        id: c.id || req?.id || recommended || "",
        note: "",
        bot: c.bot || "",
        auto: p.brain.enabled && !db.bots.offline,
      });
      return;
    }
    case "form.auto":
      d.auto = !d.auto;
      return;
    case "issue.apply": {
      const item = lookup(d.caseId);
      if (item && d.id && !scopeCatalog(request(d.id), allCases(db)).some((c) => c.id === item.id))
        return "当前需求没有绑定此案例库，请先在需求工作区绑定。";
      const i = addIssue(db, {
        reqId: d.id,
        title: d.title,
        actor: d.bot || member.name,
        steps: item?.steps || ["确认任务范围与目标", "核对本次结果和证据"],
        caseId: item?.id,
        history: item?.history,
        source: d.bot ? "Bot" : item ? "团队案例" : "手动创建",
      });
      i.note = d.note;
      if (d.auto && !p.brain.enabled) p.brain.enabled = true;
      if (d.auto && !db.bots.offline) startLocal(i, member, p);
      enter(d.id, "issue", i.id);
      return "已创建 " + i.id;
    }
    case "issue.check": {
      const i = issue(c.id);
      if (i.reqId !== req.id || i.status === "done") return;
      i.checked = i.checked.includes(c.n) ? i.checked.filter((n) => n !== c.n) : [...i.checked, c.n];
      return;
    }
    case "issue.move": {
      const i = issue(c.id);
      if (i.run?.running) pauseBrain(i, "人工处理，自动检查暂停");
      moveIssue(db, i, c.target);
      if (c.target === "waiting") {
        enter(req.id, "decision");
        return "可以在此发起协作";
      }
      return "已更新为" + taskColumns[c.target];
    }
    case "brain.settings":
      show("local");
      return;
    case "brain.toggle":
      p.brain[c.key] = !p.brain[c.key];
      return;
    case "brain.tool":
      p.brain.enabledTools = p.brain.enabledTools.includes(c.id)
        ? p.brain.enabledTools.filter((t) => t !== c.id)
        : [...p.brain.enabledTools, c.id];
      return;
    case "brain.start":
      startLocal(issue(c.id), member, p);
      return;
    case "brain.guide": {
      const i = issue(c.id);
      if (i.reqId !== req.id || i.run?.actor !== member.id) return "请回到发起任务的工作区";
      pauseBrain(i, "等待成员补充指导");
      show("instruct", { id: i.id, runId: i.run.id, note: "", tool: "events" });
      return;
    }
    case "brain.insert": {
      if (db.bots.offline) return "本机已离线";
      const i = issue(d.id);
      const answer = guideRun(i, req, member.id, d.runId, d.note, d.tool);
      const t = sessionById(ws, "main", i.run.sessionId);
      if (t) {
        logEvent(t, "人工引导", answer.text, d.runId);
        t.messages.push({
          id: uid(),
          role: "user",
          name: member.name,
          text: "补充给 " + i.id + " · " + answer.text,
          time: timeNow(),
        });
        const node = t.tree?.nodes.find((n) => n.id === i.run.node);
        if (node) {
          node.plan.steps.push(answer.text);
          node.plan.method = node.plan.steps.join(" ");
          if (!node.plan.tools.includes(toolSet[answer.tool])) node.plan.tools.push(toolSet[answer.tool]);
        }
      }
      close();
      return "已加入本轮检查";
    }
    case "brain.pause":
      pauseBrain(issue(c.id));
      return;
    case "brain.resume":
      if (db.bots.offline) return "本机当前离线";
      resumeBrain(issue(c.id), req, member.id);
      return;
    case "issue.match":
      {
        const allowed = scopeCatalog(req, allCases(db));
        if (!allowed.length) {
          show("detail", { id: req.id, pane: "bindings" });
          return "请先绑定一个案例库。";
        }
        const ref = issue(c.id).run?.caseId;
        show("issue-match", { id: c.id, caseId: allowed.some((x) => x.id === ref) ? ref : allowed[0].id });
      }
      return;
    case "issue.match.apply":
      startLocal(issue(d.id), member, p, d.caseId);
      close();
      return;
    case "knowledge.view": {
      nav("cases");
      s.caseSearch = "";
      if ([semanticSource, acceptanceSource, distributionSource].some((v) => v.ref === c.ref)) {
        s.caseView = "ontology";
        s.ontoScope =
          c.ref === acceptanceSource.ref
            ? "acceptance"
            : c.ref === distributionSource.ref
              ? "distribution"
              : "coupon";
        s.acceptanceExample = "current";
        s.hiGroup = c.reqId;
        s.hiRun = null;
        s.hiRelation = null;
        s.ontoPage = "model";
        s.ontoConcept = "Claim";
        s.ontoQuery = "";
      } else {
        s.caseView = "team";
        s.caseGroup = c.ref;
      }
      return;
    }
    case "method.pick":
      s.acceptanceExample = c.key;
      return;
    case "method.trial":
      s.trial = replayMethod(request("PG-248"));
      return "已按当前修订完成方法回放。";
    case "method.ack":
      confirmMethod(request("PG-248"), s.trial, member);
      return "已记录核验方法，未改变测试确认。";
    case "method.export": {
      const sample = acceptanceSample(request("PG-248"), db.reviews["PG-248"], c.key);
      writeFile("PG-248-R" + sample.revision + "-" + c.key + "-OWL.zip", verificationZip(sample));
      return;
    }
    case "onto.distribution-export":
      writeFile("PaymentGo-HiBoard-OWL.zip", verificationZip());
      return;
    case "onto.map":
      show("semantic-map", mappingDraft(lookup(c.id), validationSnapshot));
      return;
    case "mapping.field": {
      if (d?.type !== "semantic-map") return;
      const item = d.steps[Number(c.field.split(".")[1])];
      if (item) {
        item.tool = c.value;
        d.accepted = false;
      }
      return;
    }
    case "onto.map-save":
      if (d?.type !== "semantic-map") return;
      writeFile("PaymentGo-" + d.id.replace(" ", "-") + "-OWL.zip", graphFile(d, lookup(d.id)));
      close();
      return "已导出方法和复核脚本";
    case "onto.export":
      writeFile("PaymentGo-OWL.ttl", new Blob([tbox], { type: "text/turtle" }));
      return;
    case "onto.report":
      writeFile("PaymentGo-OWL-验证.json", validationSnapshot);
      return;
    case "case.view":
      moveToCase(c.id);
      return;
    case "case.select":
      s.caseId = c.id;
      return;
    case "case.clear":
      s.caseSearch = "";
      return;
    case "case.switch":
      s.caseView = c.key;
      return;
    case "case.history":
      show("case-history", { id: c.id });
      return;
    case "case.sync":
    case "case.pull": {
      if (!p.brain.serverOnline) return "团队案例库离线";
      const entries = name === "case.pull" ? [lookup(c.id)] : allCases(db);
      for (const e of entries) if (!p.brain.cache.some((v) => v.id === e.id)) p.brain.cache.push(recipe(e));
      return "已保存到本机演练库";
    }
    case "case.propose": {
      const tree = sessionTree(db, req, thread());
      const proposal = treeProposal(tree, c.nodeId);
      if (!proposal) return "请先完成上级复核";
      const n = tree.nodes.find((n) => n.id === c.nodeId);
      n.proposed = true;
      db.proposals.unshift({
        ...proposal,
        id: uid(),
        reqId: req.id,
        sourceId: tree.sessionId,
        nodeId: c.nodeId,
        author: member.name,
        status: "待复核",
      });
      return "已提交到「团队知识库 → 案例回流」";
    }
    case "case.publish":
      {
        const proposal = db.proposals.find((item) => item.id === c.id);
        const library = boundKnowledge(request(proposal.reqId)).find((v) => v.source === "案例库");
        show("publish", {
          id: c.id,
          title: proposal.title,
          library: library?.ref || caseSources[0].ref,
          exception: "新一轮凭证不完整时，保留待补证状态。",
          accepted: false,
        });
      }
      return;
    case "case.return": {
      const item = db.proposals.find((row) => row.id === c.id);
      if (item.status === "待复核") {
        item.status = "已退回";
        for (const owner of Object.values(db.profiles))
          for (const space of Object.values(owner.spaces))
            for (const t of allThreads(space)) {
              if (t.id !== item.sourceId) continue;
              const n = t.tree?.nodes.find((n) => n.id === item.nodeId);
              if (n) n.proposed = false;
            }
      }
      return;
    }
    case "case.approve": {
      const draft = db.proposals.find((item) => item.id === d.id);
      if (!draft || !d.accepted || draft.status !== "待复核") return "请先复核案例";
      if (!p.brain.serverOnline) return "团队案例库离线，请恢复后再发布";
      const owner = Object.values(db.profiles).find(
        (profile) => memberById(profile.id).name === draft.author,
      );
      const basis = allThreads(owner.spaces[request(draft.reqId).workspaceId]).find(
        (t) => t.id === draft.sourceId,
      );
      const reviewed = basis?.tree?.nodes.find((n) => n.id === draft.nodeId);
      if (!reviewed?.proposed || reviewed.stage !== "verified" || reviewed.receipt?.history !== draft.history)
        throw Error("节点证据已变更，请先完成新版复核");
      if (draft.tools.some((label) => !Object.values(toolSet).includes(label)))
        throw Error("含未登记工具，请退回修改后再发布");
      const [code, v] = draft.baseId.split(" v");
      const id = code ? code + " v" + (Number(v) + 1) : "C" + ++db.nextCase + " v1";
      if (lookup(id)) return "团队已有新版本，请先核对差异后重新提报。";
      draft.status = "已发布 " + id;
      const { title, history, lesson, steps, condition, tools, reqId } = draft;
      db.published.unshift({
        id,
        title,
        history,
        lesson,
        steps,
        condition,
        tools,
        reqId,
        library: d.library,
        exception: d.exception,
        reviewer: member.name,
        sourceId: draft.sourceId,
        sourceNode: draft.nodeId,
      });
      moveToCase(id);
      return "模拟发布 " + id;
    }
    case "assistant.send":
      return runQuery("assistant");
    case "we.send":
      return runQuery("we");
    case "thread.send":
      return runQuery("thread");
    case "route.cancel":
      s.route = null;
      return;
    case "route.confirm":
      return runQuery(s.route.via, s.route);
    case "prompt.use":
      if (c.key === "thread") thread().draft = c.text;
      else if (c.key === "we") p.weDraft = c.text;
      else p.agentDraft = c.text;
      s.route = null;
      return;
    case "agent.apply": {
      const msg = thread().messages.find((m) => m.id === c.id);
      if (!msg || msg.used) return;
      const proto = (ws.proto ??= initPrototype(req));
      const result = applyPrototypeHint(req, proto, msg.hint);
      if (result) {
        msg.used = true;
        recordActivity(ws, result);
      }
      enter(req.id, "prototype");
      return result || "没有识别到可应用的变化，请在原型中编辑。";
    }
    case "welink.bind":
      show("bind", {
        assistant: p.binding?.name || "交付协作助手",
        scope: p.binding?.scope || "",
        accepted: false,
      });
      return;
    case "bind.consent":
      d.accepted = !d.accepted;
      return;
    case "bind.apply": {
      if (!d.accepted) return;
      p.binding = { id: uid(), member: member.id, name: d.assistant, scope: d.scope };
      p.inbox = [];
      p.replyTo = null;
      p.weDraft = "";
      nav("welink");
      s.channel = "assistant";
      return "已完成本地模拟绑定";
    }
    case "bind.remove":
      p.binding = p.replyTo = null;
      p.weDraft = "";
      p.inbox = [];
      close();
      return "已解除模拟绑定";
    case "welink.continue":
      p.replyTo = p.inbox.find((item) => item.id === c.id);
      return;
    case "welink.end":
      p.replyTo = null;
      return;
    case "welink.decision": {
      const r = request(c.id);
      enter(r.id, "decision");
      return decisionAction(r, db.decisions[r.id], member.name, "decision.card", { id: c.card });
    }
    case "welink.channel":
      s.channel = c.key;
      return;
    case "guide.bot":
      nav("welink");
      s.channel = "server";
      return;
    case "device.toReview": {
      if (tab.kind !== "device" || req.id !== c.id || reviewScenario(req, ws.device) !== c.scenario)
        throw Error("测试回执与当前需求不符");
      const ev = (db.reviews[req.id] ??= initEvidence(req));
      if (ev.stale) {
        enter(req.id, "evidence");
        return "请先在新口径下重新核验";
      }
      const run = ws.device.run;
      Object.assign(ev, {
        reviewer: "",
        confirmed: false,
        confirmedBy: "",
        device: c.scenario,
        deviceRun: run.id,
        devicePhones: run.targets.map((t) => t.phone),
      });
      recordActivity(ws, run.id + " · 设备回执已带入待复核报告");
      enter(req.id, "evidence");
      return "本次设备回执已更新，请测试重新复核";
    }
    case "memory.insert": {
      if (!req || c.id !== req.id) return "请回到记录所属需求";
      const t = ensureSession(ws, req);
      t.draft = [t.draft, c.text].filter(Boolean).join("\n").slice(0, 2000);
      p.memory.pending = null;
      enter(req.id, "session", "main");
      return "已带入草稿，尚未发送";
    }
    case "audit.export":
      writeFile("PaymentGo-本机核验.jsonl", new Blob([auditText(db, p)], { type: "application/x-ndjson" }));
      return;
    case "debug":
      show("debug", { view: "layout" });
      return;
    case "debug.select":
      d.view = c.key;
      return;
    case "debug.save": {
      const { id, layout, batch } = screen.current();
      writeFile(
        id + ".json",
        d.view === "layout" ? [createMessage(id, layout)] : d.view === "event" ? [lastAction || {}] : batch,
      );
      return;
    }
    case "reset.ask":
      show("reset");
      return;
    case "reset.confirm":
      db = newDb();
      db.epoch = uid();
      stored = localStorage.getItem(storageKey);
      base = structuredClone(db);
      s = newState();
      s.memberId = "lead";
      rememberMember("lead");
      lastAction = null;
      saving = true;
      return "已重置演练";
  }
  if (d?.type === "detail") {
    const r = request(d.id),
      space = ensureSpace(p, r, member);
    if (name.startsWith("scene.")) return editScene(r, space, db, d, name, c);
    if (name.startsWith("trace.")) return traceAction(db, r, space, ensureSession(space, r), name, c);
    if (name.startsWith("proto.")) return prototypeAction(r, (space.proto ??= initPrototype(r)), name, c);
  }
  if (name.startsWith("block.")) {
    if (c.location === "asset") {
      const target = request(d.id),
        space = ensureSpace(p, target, member);
      if (!resources(target, "prototype").some((r) => r.id === c.asset && r.mode === "blocks")) return;
      space.assetStates ??= {};
      return blockAction((space.assetStates[c.asset] ??= {}), name, c);
    }
    if (c.location === "message") {
      const message = thread().messages.find((x) => x.id === c.message);
      if (!message || c.session !== thread().id) return;
      return blockAction((message.interaction ??= {}), name, c);
    }
    const target = request(d?.type === "detail" ? d.id : req.id),
      space = ensureSpace(p, target, member);
    const state = currentScene(space, target);
    if (!["preview", "work", "evidence", "interaction"].includes(c.location) || c.id !== target.id) return;
    return blockAction((state[c.location] ??= {}), name, c);
  }
  if (name.startsWith("onto.")) {
    if (s.page !== "cases") nav("cases");
    s.caseView = "ontology";
    return ontologyAction(s, name, c);
  }
  if (name.startsWith("studio.")) return studioAction(s, name, c);
  if (name.startsWith("trace.") && tab?.kind === "playback") return playbackAction(db, ws, name, c);
  if (name.startsWith("trace.")) return traceAction(db, req, ws, thread(), name, c);
  if (name.startsWith("ops.")) return opsAction(p.ops, name, c);
  if (name.startsWith("bot.")) {
    if (name === "bot.card") nav("bots");
    const result = botsAction(db.bots, name, c, db.reqs, member.name);
    if (db.bots.offline) for (const item of db.issues) pauseBrain(item, "本机已离线，恢复后可继续。");
    return result;
  }
  if (name.startsWith("portal.")) return portalAction(p.portals, req, tab, name, c);
  if (name === "proto.save" && !resources(req, "prototype").some((item) => item.mode === "native"))
    bindNative(req, ws, member.name);
  if (name.startsWith("proto.")) return prototypeAction(req, ws.proto, name, c);
  if (name.startsWith("device.")) return deviceAction(req, ws.device, name, c, db.bots.offline);
  if (name.startsWith("memory.")) return memoryAction(p.memory, req, member.name, name, c);
  if (name.startsWith("tree."))
    return treeAction(req, sessionTree(db, req, thread()), name, c, scopeCatalog(req, allCases(db)));
  if (name.startsWith("decision.")) {
    const decision = db.decisions[req.id];
    const note = decisionAction(req, decision, member.name, name, c);
    if (decision.stage === "closed" && req.health === "blocked") {
      req.health = "ok";
      req.signal = "已收到协作回执";
    }
    return note;
  }
  if (name.startsWith("art.")) return changeArtifacts(db, req, ws, name, c);
  if (name.startsWith("evidence.")) return evidenceAction(req, db.reviews[req.id], member.name, name, c);
  throw Error("没有处理此动作 " + name);
}
function dispatch(name, c) {
  try {
    const notice = handle(name, c);
    refresh();
    if (notice) toast(notice);
  } catch (error) {
    toast(error.message);
    console.warn(error.message);
  }
}
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  dispatch("modal.close");
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dispatch("modal.close");
  }
});
document.addEventListener("keydown", (e) => {
  if (e.isComposing || !s.memberId) return;
  if (e.key === "Escape" && !s.modal && s.mobile) {
    s.mobile = false;
    refresh();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    dispatch("nav", { page: "requests" });
    document.querySelector('[data-field="search"]')?.focus();
    return;
  }
  if (s.modal) return;
  if (e.key === "/" && !e.target.matches("textarea,input,select")) {
    const search = document.querySelector('[data-field="search"]');
    if (search) {
      e.preventDefault();
      search.focus();
      return;
    }
  }
  const k = e.target.dataset.field;
  if (k && e.key === "Enter" && !e.shiftKey) {
    const submit =
      { assistant: "assistant.send", thread: "thread.send", we: "we.send", "bot.we.input": "bot.weSend" }[
        k
      ] ||
      (["bot.we.input", "bot.we.chat", "bot.we.reply"].includes(k)
        ? "bot.weSend"
        : k.startsWith("bot.") && !k.includes("search") && !k.startsWith("bot.we.")
          ? "bot.send"
          : null);
    if (submit) {
      e.preventDefault();
      dispatch(submit);
    }
  }
});
function background() {
  if (!s.memberId || renderError) return;
  const { member, p, tab, req } = context();
  if (!db.bots.offline) watch.pulse = Date.now();
  let changed = s.page === "ops" && p.ops.tab === "local" && !db.bots.offline;
  if (!s.modal && !s.mobile && tab?.kind === "portal" && tab.doc.mode === "running") {
    changed =
      document.hidden || !document.hasFocus() || db.bots.offline ? pausePortal(tab) : portalTick(req, tab);
  }
  if (!db.bots.offline)
    for (const i of db.issues) {
      if (!i.run?.running || i.run.actor !== member.id) continue;
      if (checkSilence(i, Date.now())) {
        changed = true;
        continue;
      }
      if (i.run.awaiting) continue;
      const r = request(i.reqId);
      const advanced = stepBrain(db, p, i, r, member.id);
      if (advanced) {
        if (r) connectIssue(db, ensureSpace(p, r, member), r, i);
        changed = true;
      }
    }
  if (changed) refresh();
}
function suspend() {
  const { tab } = context();
  if (pausePortal(tab)) refresh();
  save();
}
window.addEventListener("blur", suspend);
window.addEventListener("pagehide", suspend);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) suspend();
});
window.addEventListener("storage", (event) => {
  if (event.key === storageKey && event.newValue && saving && event.newValue !== stored) save();
});
try {
  db = loadDB();
  stored = localStorage.getItem(storageKey);
  base = structuredClone(db);
} catch {
  db = newDb();
  saving = false;
  toast("本机记录读取失败，已保留原数据。当前演练仅在页面内有效。");
}
function rememberMember(id) {
  try {
    sessionStorage.setItem("pg-demo-member", id);
  } catch (error) {
    /* An ephemeral window can still switch local personas. */
  }
}
if (!new URL(location.href).searchParams.has("login")) {
  let selected;
  try {
    selected = sessionStorage.getItem("pg-demo-member");
  } catch (error) {
    /* Defaults are local to this run. */
  }
  s.memberId = memberById(selected)?.id || "lead";
}
if (!sdk && document.querySelector('meta[name="portal-demo"]')) {
  s.memberId = "lead";
  enter("PG-242", "library");
}
const launchPage = location.hash || (document.querySelector('meta[name="hiboard-demo"]') ? "#tablet" : "");
if (
  !sdk &&
  s.memberId &&
  ["#tablet", "#hiboard", "#ontology", "#acceptance", "#coupon"].includes(launchPage)
) {
  if (launchPage === "#hiboard") {
    s.service = "负一屏";
    s.showService = true;
  } else {
    s.page = "cases";
    s.caseView = "ontology";
    s.ontoScope =
      launchPage === "#tablet"
        ? "tablet"
        : launchPage === "#acceptance"
          ? "acceptance"
          : launchPage === "#coupon"
            ? "coupon"
            : "distribution";
  }
}
render();
setInterval(background, 1400);
