// Plain CommonJS client module. build.mjs wraps this in DSH's __ModuleLoader__.load.
const React = require("react");
const PAYMENTGO_HTML = __PAYMENTGO_HTML__;

const PANEL_KEY = "paymentgo-workbench";
const PLUGIN_ID = "@local/paymentgo-workbench";

// Demo mapping used by the local bundle. Replace this with the real
// requirement -> DSH session bindings from your backend. Every mock
// conversation here points at the current DSH design conversation so the
// jump can be verified end-to-end. If a message carries a sessionId that
// value wins over this table.
const SESSION_MAP = {
  "PG-243": "session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed",
  "PG-247": "session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed",
  "PG-248": "session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed",
  "PG-242": "session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed",
  "PG-239": "session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed",
  "PG-232": "session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed",
};
const FALLBACK_SESSION_ID = "session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed";

// Host-level state for the persistent PaymentGo rail. The rail lives in the
// DSH shell overlay (not in the iframe), so it stays visible even when the
// main view is a real DSH conversation and the PaymentGo panel is unmounted.
let activePage = "dsh";
let hostBadges = { dsh: 0, todos: 0 };
const railStateListeners = new Set();
const iframeNavHandlers = new Set();

const PAGE_ITEMS = [
  { page: "dsh", label: "SuperAgent", icon: "chat", badge: "dsh" },
  { page: "board", label: "交付概览", icon: "board" },
  { page: "todos", label: "我的待办", icon: "todo", badge: "todos" },
  { page: "portals", label: "快捷入口", icon: "grid" },
  { page: "studio", label: "原型工坊", icon: "spark" },
  { page: "reflow", label: "案例回流", icon: "repeat" },
  { page: "ops", label: "运行中心", icon: "pulse" },
];
const ICON_PATHS = {
  chat: '<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a9 9 0 0 1 9-9 9 9 0 0 1 9 9z"/><path d="M8 11h8M8 15h5"/>',
  board: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="10" rx="1.5"/><path d="M14 18h7"/>',
  todo: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.4 2.4 4.8-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  spark: '<path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z"/><path d="M19 15.5l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  pulse: '<path d="M3 12h4l2.3-6 4.2 12 2.4-6H21"/>',
};
const HOST_RAIL_CSS = `
.pghr-root{position:fixed;inset:0 auto 0 0;width:210px;z-index:60;display:flex;flex-direction:column;padding:22px 14px 16px;background:linear-gradient(180deg,#f7f4ec 0%,#f2eee4 100%);border-right:1px solid #e1dbce;color:#52657b;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;box-sizing:border-box;overflow-y:auto}
.pghr-root *{box-sizing:border-box}
.pghr-brand{display:flex;align-items:center;gap:10px;padding:0 8px 4px;color:#172b42}
.pghr-brand-mark{display:inline-flex;flex:none}
.pghr-brand-name{display:block;font-size:16.5px;font-weight:650;letter-spacing:-.01em;line-height:1.15;color:#172b42}
.pghr-brand-sub{display:block;font-size:10.5px;color:#7a8a9d;margin-top:3px;letter-spacing:.06em}
.pghr-section{padding:0 11px;margin:27px 0 7px;font-size:10.5px;letter-spacing:.14em;color:#8f9aab}
.pghr-nav{display:flex;flex-direction:column;gap:2px}
.pghr-btn{display:flex;align-items:center;gap:11px;width:100%;padding:10px 11px;border:0;border-radius:10px;background:transparent;color:#52657b;text-align:left;font-size:13.5px;font-family:inherit;font-weight:500;cursor:pointer;position:relative;line-height:1.3}
.pghr-btn:hover{background:#e9e4d9;color:#172b42}
.pghr-btn.active{background:#e6f1f7;color:#14283e;box-shadow:inset 0 0 0 1px #cfe1eb;font-weight:650}
.pghr-btn.active::before{content:"";position:absolute;left:-14px;top:10px;bottom:10px;width:2px;border-radius:0 3px 3px 0;background:linear-gradient(180deg,#1e86b0,#d49a33)}
.pghr-badge{margin-left:auto;min-width:21px;height:19px;padding:0 6px;border-radius:10px;background:#f2cf86;color:#50340a;font-size:10.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.pghr-spacer{flex:1}
.pghr-foot{padding:0 10px;font-size:10px;line-height:1.6;color:#8f9aab}
.pghr-user{display:flex;align-items:center;gap:10px;padding:12px 10px 4px;margin-top:8px;border-top:1px solid #d5cfc2}
.pghr-avatar{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#1f6f86;color:#fff;font-size:12px;font-weight:700;flex:none}
.pghr-user b{display:block;font-size:12.5px;color:#172a40;font-weight:600;line-height:1.25}
.pghr-user small{display:block;font-size:10.5px;color:#8ea0b8;margin-top:2px}
`;
const BRAND_MARK = '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#ffffff"/><path d="M9 24V8h9.2a6.2 6.2 0 0 1 0 12.4H13v-5h4.6a1.5 1.5 0 1 0 0-3H13V24Z" fill="#13233c"/><circle cx="23.2" cy="23.2" r="2.6" fill="#ff9a5c"/></svg>';

function PaymentGoIcon({ size = 18 }) {
  return React.createElement(
    "svg",
    { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
    React.createElement("rect", { x: 3, y: 4, width: 18, height: 16, rx: 3 }),
    React.createElement("path", { d: "M7 9h5M7 13h3M14 9h3v6h-3z" }),
  );
}

function RailGlyph({ name, size = 18 }) {
  return React.createElement("svg", {
    width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
    dangerouslySetInnerHTML: { __html: ICON_PATHS[name] || "" },
  });
}

function broadcastRail() {
  const snapshot = { page: activePage, badges: { ...hostBadges } };
  for (const listener of railStateListeners) {
    try { listener(snapshot); } catch (error) { console.error("[paymentgo-workbench] rail listener failed", error); }
  }
}

function postHostPage(page) {
  activePage = page;
  for (const handler of iframeNavHandlers) {
    try { handler(page); } catch (error) { console.error("[paymentgo-workbench] iframe nav handler failed", error); }
  }
  broadcastRail();
}

function PaymentGoPanel({ listSessions, watchSessions }) {
  const frameRef = React.useRef(null);
  const sendSessions = () => {
    const frame = frameRef.current;
    if (!frame || !frame.contentWindow) return;
    try {
      frame.contentWindow.postMessage({ type: "paymentgo:dsh-sessions", source: "paymentgo-host", sessions: listSessions() }, "*");
    } catch (error) {
      console.error("[paymentgo-workbench] post sessions failed", error);
    }
  };
  const postToFrame = (message) => {
    const frame = frameRef.current;
    if (!frame || !frame.contentWindow) return;
    try { frame.contentWindow.postMessage(message, "*"); } catch (error) { console.error("[paymentgo-workbench] post to iframe failed", error); }
  };
  const hydrateFrame = () => {
    sendSessions();
    postToFrame({ type: "paymentgo:host-mode", source: "paymentgo-host", hostRail: true });
    postToFrame({ type: "paymentgo:navigate", source: "paymentgo-host", page: activePage });
  };
  React.useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      if (event.data && event.data.type === "paymentgo:ready") hydrateFrame();
    };
    window.addEventListener("message", onMessage);
    const navHandler = (page) => postToFrame({ type: "paymentgo:navigate", source: "paymentgo-host", page });
    iframeNavHandlers.add(navHandler);
    let stop = null;
    try {
      stop = watchSessions(sendSessions);
    } catch (error) {
      console.error("[paymentgo-workbench] watch sessions failed", error);
    }
    return () => {
      window.removeEventListener("message", onMessage);
      iframeNavHandlers.delete(navHandler);
      if (typeof stop === "function") stop();
    };
  }, []);
  return React.createElement(
    "div",
    { style: { position: "relative", width: "100%", height: "100%", minHeight: "70vh", flex: "1 1 auto", background: "#f7f4ed" } },
    React.createElement("iframe", {
      ref: frameRef,
      title: "DSH 看板 · PaymentGo 样例",
      srcDoc: PAYMENTGO_HTML,
      onLoad: hydrateFrame,
      style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "#f7f4ed" },
      sandbox: "allow-scripts allow-forms allow-modals",
    }),
  );
}

function PaymentGoHostRail({ goTo }) {
  const [snap, setSnap] = React.useState({ page: activePage, badges: { ...hostBadges } });
  React.useEffect(() => {
    const listener = (next) => setSnap(next);
    railStateListeners.add(listener);
    listener({ page: activePage, badges: { ...hostBadges } });
    return () => railStateListeners.delete(listener);
  }, []);

  // Replace the DSH sidebar for every view (conversation included) with a
  // fixed 210px placeholder track and the host-level PaymentGo rail. The
  // native sidebar stays in the DOM (visibility:hidden) so programmatic
  // "DSH 宿主" portal commands can still invoke its buttons.
  React.useEffect(() => {
    let saved = null;
    const apply = () => {
      const slot = document.querySelector('[data-slot="sidebar"]');
      const col = slot && slot.parentElement;
      const frame = col && col.parentElement;
      if (!slot || !col || !frame) return;
      if (!saved || saved.slot !== slot) {
        saved = { slot, col, frame, visibility: slot.style.visibility, columns: frame.style.gridTemplateColumns };
      }
      if (slot.style.visibility !== "hidden") slot.style.visibility = "hidden";
      if (frame.style.gridTemplateColumns !== "210px minmax(0, 1fr) 0px") frame.style.gridTemplateColumns = "210px minmax(0, 1fr) 0px";
    };
    apply();
    const timer = setInterval(apply, 800);
    return () => {
      clearInterval(timer);
      if (saved) {
        saved.slot.style.visibility = saved.visibility || "";
        if (saved.columns) saved.frame.style.gridTemplateColumns = saved.columns;
        else saved.frame.style.removeProperty("grid-template-columns");
      }
    };
  }, []);

  const navButton = (item) => React.createElement(
    "button",
    {
      key: item.page,
      type: "button",
      className: "pghr-btn" + (snap.page === item.page ? " active" : ""),
      onClick: () => goTo(item.page),
      "aria-current": snap.page === item.page ? "page" : undefined,
    },
    React.createElement(RailGlyph, { name: item.icon, size: 19 }),
    React.createElement("span", null, item.label),
    item.badge && snap.badges[item.badge] ? React.createElement("span", { className: "pghr-badge" }, String(snap.badges[item.badge])) : null,
  );
  const topItems = PAGE_ITEMS.slice(0, 3);
  const bottomItems = PAGE_ITEMS.slice(3);
  return React.createElement(
    React.Fragment,
    null,
    React.createElement("style", null, HOST_RAIL_CSS),
    React.createElement(
      "aside",
      { className: "pghr-root", "aria-label": "PaymentGo 常驻导航" },
      React.createElement(
        "div",
        { className: "pghr-brand" },
        React.createElement("span", { className: "pghr-brand-mark", dangerouslySetInnerHTML: { __html: BRAND_MARK } }),
        React.createElement("span", null,
          React.createElement("span", { className: "pghr-brand-name" }, "PaymentGo"),
          React.createElement("span", { className: "pghr-brand-sub" }, "交付工作台"),
        ),
      ),
      React.createElement("div", { className: "pghr-section" }, "每天看"),
      React.createElement("nav", { className: "pghr-nav" }, topItems.map(navButton)),
      React.createElement("div", { className: "pghr-section" }, "按需进入"),
      React.createElement("nav", { className: "pghr-nav" }, bottomItems.map(navButton)),
      React.createElement("div", { className: "pghr-spacer" }),
      React.createElement("div", { className: "pghr-user" },
        React.createElement("span", { className: "pghr-avatar" }, "林"),
        React.createElement("span", null,
          React.createElement("b", null, "林芮"),
          React.createElement("small", null, "产品 · 支付业务"),
        ),
      ),
      React.createElement("div", { className: "pghr-foot" }, "演练数据 · 全部为模拟"),
    ),
  );
}

function apply(ctx) {
  const listSessions = () => {
    try {
      const snapshot = ctx.sessions.list.getSnapshot();
      return snapshot.ids
        .map((id) => snapshot.byId[id])
        .filter((s) => s && !s.blank)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .slice(0, 36)
        .map((s) => ({
          id: String(s.id),
          title: s.title || s.displayTitle || String(s.id),
          displayTitle: s.displayTitle || s.title || String(s.id),
          cwd: s.cwd || "",
          running: !!s.running,
          updatedAt: s.updatedAt || 0,
          parentId: s.parentId || null,
          origin: s.origin || null,
        }));
    } catch (error) {
      console.error("[paymentgo-workbench] list sessions failed", error);
      return [];
    }
  };
  const watchSessions = (handler) => {
    try {
      return ctx.sessions.list.subscribe(handler);
    } catch (error) {
      console.error("[paymentgo-workbench] watch sessions failed", error);
      return () => {};
    }
  };

  const goTo = (page) => {
    activePage = page;
    broadcastRail();
    try {
      ctx.layout.selectPanel(PANEL_KEY);
    } catch (error) {
      console.error("[paymentgo-workbench] selectPanel failed", error);
    }
    for (const handler of iframeNavHandlers) {
      try { handler(page); } catch (error) { console.error("[paymentgo-workbench] navigate iframe failed", error); }
    }
  };

  const runHostCommand = (data) => {
    const command = typeof data.command === "string" ? data.command : "";
    try {
      if (command === "new-session") {
        activePage = "dsh";
        broadcastRail();
        ctx.uiWorkspace.startSession();
        return;
      }
      if (command.indexOf("panel:") === 0) {
        const label = command.slice("panel:".length);
        const button = Array.from(document.querySelectorAll("button")).find((el) => el.getAttribute("aria-label") === label);
        if (button) button.click();
        else console.warn("[paymentgo-workbench] host panel button not found", label);
      }
    } catch (error) {
      console.error("[paymentgo-workbench] host command failed", error);
    }
  };

  const notifyApp = (payload) => {
    try {
      for (const frame of document.querySelectorAll("iframe")) {
        if (frame.title === "DSH 看板 · PaymentGo 样例" && frame.contentWindow) {
          frame.contentWindow.postMessage({ source: "paymentgo-host", ...payload }, "*");
        }
      }
    } catch (error) {
      console.error("[paymentgo-workbench] notify app failed", error);
    }
  };

  // DSH SuperAgent 总管（用户分身）对真实 Session 的动作。全部走客户端公开的
  // session face：prompt / cancel / create；不碰 session 文件，不伪造回执。
  const runSuperAgentCommand = async (data) => {
    const command = typeof data.command === "string" ? data.command : "";
    const ids = Array.isArray(data.ids) ? data.ids.filter((id) => typeof id === "string") : [];
    try {
      if (command === "new") {
        const text = typeof data.text === "string" ? data.text.trim() : "";
        const snapshot = ctx.sessions.list.getSnapshot();
        const recent = snapshot.ids
          .map((id) => snapshot.byId[id])
          .filter((s) => s && !s.blank && s.cwd)
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
        const newId = await ctx.sessions.create(recent && recent.cwd ? { cwd: recent.cwd } : {});
        if (text) {
          let ref;
          try {
            ref = ctx.sessions.retain(newId, { source: "controllerOperation" });
            await ref.ready;
            const result = await ref.binding.session.prompt([{ type: "text", text }], "queue");
            if (result && result.ok === false) throw new Error(result.error && result.error.message || "新 SuperAgent 的 prompt 被拒绝");
          } finally {
            try { if (ref && typeof ref.release === "function") ref.release(); } catch (error) { console.error("[paymentgo-workbench] release new session failed", error); }
          }
        }
        notifyApp({ type: "paymentgo:superagent-result", command, message: `总管已新建 SuperAgent · ${String(newId).slice(-8)}${text ? " · 已派出首个任务" : " · 空白会话"}` });
        activePage = "dsh";
        broadcastRail();
        ctx.uiWorkspace.openSession(newId);
        return;
      }
      if (command === "prompt" || command === "cancel") {
        const text = typeof data.text === "string" ? data.text.trim() : "";
        if (command === "prompt" && !text) {
          notifyApp({ type: "paymentgo:superagent-result", command, message: "派任务需要任务文本" });
          return;
        }
        const results = await Promise.all(ids.map(async (id) => {
          let ref;
          try {
            ref = ctx.sessions.retain(id, { source: "controllerOperation" });
            await ref.ready;
            const session = ref.binding && ref.binding.session;
            if (!session) throw new Error("Session 还未就绪");
            const result = command === "prompt"
              ? await session.prompt([{ type: "text", text }], "queue")
              : await session.cancel();
            if (result && result.ok === false) throw new Error(result.error && result.error.message || "宿主拒绝");
            return { id, ok: true };
          } catch (error) {
            return { id, ok: false, message: String(error && error.message || error) };
          } finally {
            try { if (ref && typeof ref.release === "function") ref.release(); } catch (error) { console.error("[paymentgo-workbench] release session failed", error); }
          }
        }));
        const ok = results.filter((r) => r.ok).length;
        const failures = results.filter((r) => !r.ok);
        if (failures.length) console.warn("[paymentgo-workbench] superagent failures", failures);
        notifyApp({
          type: "paymentgo:superagent-result", command, ok, total: ids.length,
          message: command === "prompt"
            ? `总管已派发 ${ok}/${ids.length} 个 SuperAgent${failures.length ? ` · ${failures.length} 个失败` : ""}`
            : `总管已停止 ${ok}/${ids.length} 个 SuperAgent${failures.length ? ` · ${failures.length} 个失败` : ""}`,
        });
        return;
      }
    } catch (error) {
      console.error("[paymentgo-workbench] superagent command failed", error);
      notifyApp({ type: "paymentgo:superagent-result", command, message: `总管执行失败：${String(error && error.message || error)}` });
    }
  };

  let sessionSearchAbort = null;
  const runSessionSearch = async (data) => {
    const requestId = data.requestId;
    const query = typeof data.query === "string" ? data.query.trim() : "";
    if (!query) {
      notifyApp({ type: "paymentgo:session-search-result", requestId, query, error: "搜索关键词为空" });
      return;
    }
    if (sessionSearchAbort) sessionSearchAbort.abort();
    const abort = new AbortController();
    sessionSearchAbort = abort;
    try {
      if (!ctx.sessions || typeof ctx.sessions.search !== "function") {
        notifyApp({ type: "paymentgo:session-search-result", requestId, query, error: "当前 DSH 客户端没有 ctx.sessions.search" });
        return;
      }
      const result = await ctx.sessions.search(query, abort.signal);
      if (abort.signal.aborted) return;
      if (result && result.ok === true) {
        notifyApp({
          type: "paymentgo:session-search-result", requestId, query,
          items: (result.value && result.value.items) || [],
          hasMore: !!(result.value && result.value.hasMore),
        });
      } else {
        const failure = result && result.error;
        const text = [failure && failure.code, failure && failure.message].filter(Boolean).join(" · ") || "SQLite 会话搜索失败";
        notifyApp({ type: "paymentgo:session-search-result", requestId, query, error: text });
      }
    } catch (error) {
      if (!abort.signal.aborted) {
        notifyApp({ type: "paymentgo:session-search-result", requestId, query, error: String(error && error.message || error) });
      }
    }
  };

  ctx.effect(() => {
    const onMessage = (event) => {
      const data = event && event.data;
      if (!data || data.source !== "paymentgo-redesign") return;
      if (data.type === "paymentgo:open-dsh-session") {
        const reqId = typeof data.reqId === "string" ? data.reqId : "";
        const sessionId = (typeof data.sessionId === "string" && data.sessionId) || SESSION_MAP[reqId] || FALLBACK_SESSION_ID;
        if (!sessionId) return;
        activePage = "dsh";
        broadcastRail();
        try {
          ctx.uiWorkspace.openSession(sessionId);
        } catch (error) {
          console.error("[paymentgo-workbench] openSession failed", error);
        }
        return;
      }
      if (data.type === "paymentgo:page-changed") {
        if (typeof data.page === "string") activePage = data.page;
        if (data.badges && typeof data.badges === "object") {
          hostBadges = { dsh: Number(data.badges.dsh) || 0, todos: Number(data.badges.todos) || 0 };
        }
        broadcastRail();
        return;
      }
      if (data.type === "paymentgo:host-command") runHostCommand(data);
      if (data.type === "paymentgo:superagent-command") void runSuperAgentCommand(data);
      if (data.type === "paymentgo:search-sessions") void runSessionSearch(data);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  });

  ctx.slots.inject("shell.overlay", () => ctx.slots.register({
    name: "shell.overlay",
    id: "paymentgo-host-rail",
    inject: () => ({ goTo }),
  }, PaymentGoHostRail));

  ctx.slots.inject("main", () => {
    const dispose = ctx.slots.register({
      name: "main",
      key: PANEL_KEY,
      inject: () => ({ listSessions, watchSessions }),
    }, PaymentGoPanel);
    // Entering the Web DSH lands directly on the PaymentGo panel.
    queueMicrotask(() => {
      try {
        ctx.layout.selectPanel(PANEL_KEY);
      } catch (error) {
        console.warn("[paymentgo-workbench] could not select default panel", error);
      }
    });
    return dispose;
  });
  ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
    name: "sidebar.panellist",
    id: PANEL_KEY,
    order: 5,
    label: () => "DSH 看板",
  }, PaymentGoIcon));
}

module.exports = { inject: ["slots", "uiWorkspace", "sessions", "layout"], apply, PLUGIN_ID, SESSION_MAP, FALLBACK_SESSION_ID };
