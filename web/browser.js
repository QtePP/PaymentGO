// Explicit link transfer for the local preview. No browser-profile access or network client.
window.createPortalLibrary = ({
  ports,
  sections,
  order,
  stars,
  escapeText,
  ico,
  btn,
  state,
  current,
  blocked,
  attach,
  redraw,
}) => {
  const $ = (id) => document.getElementById(id);
  const dlg = $("browser-import"),
    storageKey = "pg-imported-v1:" + window.memberUI.id + window.pgArea.suffix;
  const limits = { file: 8 * 1024 * 1024, links: 200, portals: 48, roundMs: 15000 };
  const samples = [
    { name: "构建中心", url: "https://build.example/dashboard" },
    { name: "支付监控", url: "https://monitor.example/payments" },
    { name: "版本发布", url: "https://release.example/plans" },
  ];
  const icons = () => window.lucide.createIcons({ attrs: { width: 17, height: 17 } });
  const cleanTitle = (t) =>
    t
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu, " ")
      .replace(/\s+/gu, " ")
      .trim()
      .slice(0, 60);
  function normalize(row) {
    if (typeof row?.url !== "string" || row.url.length > 384 || !/^https?:\/\/[^\s\\?#]+$/i.test(row.url))
      return null;
    let url;
    try {
      url = new URL(row.url);
    } catch (error) {
      return null;
    }
    if (!url.hostname || url.username || url.password || url.search || url.hash || url.href.length > 384)
      return null;
    return { name: (typeof row.name === "string" && cleanTitle(row.name)) || url.hostname, url: url.href };
  }
  // Accept anchors from exported Netscape bookmark files as plain text. Never mount imported markup.
  function bookmarks(text) {
    if (!/NETSCAPE-Bookmark-file-1/i.test(text.slice(0, 512)))
      throw Error("请选择 Chrome 或 Edge 导出的 HTML 书签文件。");
    const entities = { amp: "&", quot: '"', lt: "<", gt: ">", apos: "'", "#39": "'" };
    const plain = (t) => t.replace(/&(amp|quot|lt|gt|apos|#39);/g, (_, key) => entities[key]);
    const rows = [];
    for (const match of text.matchAll(/<dt>\s*<a\s+([^<>]*)>([^<]*)<\/a\s*>/gi)) {
      const link = match[1].match(/(?:^|\s)href\s*=\s*["']([^"']+)["']/i);
      if (link) rows.push({ name: plain(match[2]), url: plain(link[1]) });
      if (rows.length > limits.links) throw Error("书签超过 200 项。请缩小范围，或改用粘贴网址。");
    }
    if (!rows.length) throw Error("文件中没有可识别的浏览器书签。");
    return rows;
  }
  const imports = () => ports.filter((x) => x.imported && !x.removed);
  const urls = () => new Set(ports.filter((x) => !x.removed).map((x) => x.url || "https://" + x.host + x.path));
  const info = new Map();
  function item(p) {
    if (!info.has(p)) info.set(p, { auto: false, last: 0, count: 0, expired: false });
    return info.get(p);
  }
  function create(row) {
    const u = new URL(row.url);
    const record = {
      custom: true,
      imported: true,
      remember: row.remember === true,
      label: row.name,
      name: escapeText(row.name),
      url: row.url,
      host: escapeText(u.host),
      path: escapeText(u.pathname),
      identity: "导入的门户",
      aliases: row.name,
      ico: "globe",
      tint: "var(--blue)",
    };
    const p = ports.push(record) - 1;
    sections.push("自定义");
    order.unshift(p);
    state().logins[p] = false;
    if (row.favorite) stars.add(p);
    item(p).auto = !!row.auto;
    return p;
  }
  function restore() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (!Array.isArray(stored)) throw Error("无法识别门户列表");
      const seen = urls();
      for (const row of stored.slice(0, limits.portals).reverse()) {
        const entry = normalize(row);
        if (!entry || seen.has(entry.url)) continue;
        create({ ...entry, remember: true, auto: row.auto === true, favorite: row.favorite === true });
        seen.add(entry.url);
      }
    } catch (e) {
      window.pgNotify?.("未能载入本成员的已保存入口，请检查浏览器存储。");
    }
  }
  function save() {
    const saved = order
      .filter((p) => ports[p].imported && ports[p].remember && !ports[p].removed)
      .map((p) => ({ name: ports[p].label, url: ports[p].url, auto: item(p).auto, favorite: stars.has(p) }));
    try {
      if (saved.length) localStorage.setItem(storageKey, JSON.stringify(saved));
      else localStorage.removeItem(storageKey);
      return true;
    } catch (e) {
      window.pgNotify?.("本地保存失败，关闭页面前请确认门户列表。");
      return false;
    }
  }
  function resetLogin() {
    ports.forEach((a, p) => {
      if (a.imported) {
        state().logins[p] = false;
        info.set(p, { auto: item(p).auto, last: 0, count: 0, expired: false });
      }
    });
  }
  let picked = [],
    generation = 0;
  function preview(rows, select = false) {
    picked = [];
    const seen = urls();
    let duplicate = 0,
      invalid = 0;
    for (const input of rows) {
      const row = normalize(input);
      if (!row) {
        invalid++;
        continue;
      }
      if (seen.has(row.url)) {
        duplicate++;
        continue;
      }
      seen.add(row.url);
      picked.push(row);
    }
    $("imp-stats").textContent = [
      picked.length + " 项可选",
      duplicate ? "已跳过 " + duplicate + " 项重复" : "",
      invalid ? "已跳过 " + invalid + " 项不支持的地址" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    $("imp-list").innerHTML = picked
      .map(
        (row, i) =>
          `<label class="transfer-row"><input type="checkbox" data-row="${i}" ${select ? "checked" : ""}><span><strong>${escapeText(row.name)}</strong><small>${escapeText(row.url)}</small></span></label>`,
      )
      .join("");
    $("imp-all").disabled = !picked.length;
    $("imp-error").textContent = "";
    tally();
  }
  function tally() {
    const n = dlg.querySelectorAll("[data-row]:checked").length,
      available = limits.portals - imports().length;
    $("imp-all").checked = !!n && n === picked.length;
    $("imp-all").indeterminate = !!n && n < picked.length;
    $("imp-confirm").disabled = !n || n > available;
    $("imp-confirm").textContent = n ? "导入 " + n + " 项" : "导入";
    $("imp-count").textContent = n > available ? "本成员还可添加 " + available + " 项" : "";
  }
  function source() {
    generation++;
    const mode = $("imp-mode").value;
    $("imp-fields").innerHTML =
      mode === "sample"
        ? ""
        : mode === "html"
          ? '<label class="transfer-input">选择浏览器导出的书签 HTML 文件（不超过 8 MB）<input type="file" id="imp-file" accept=".html,.htm,text/html"></label>'
          : '<label class="transfer-input">每行一个 HTTP 或 HTTPS 网址<textarea id="imp-text" rows="3" maxlength="16000" autocomplete="off" spellcheck="false" placeholder="https://build.example/dashboard"></textarea></label>';
    preview(mode === "sample" ? samples : [], mode === "sample");
    if (mode === "html")
      $("imp-file").onchange = async (e) => {
        const f = e.target.files[0],
          id = ++generation;
        preview([]);
        if (!f) return;
        if (!/\.html?$/i.test(f.name) || f.size > limits.file) {
          $("imp-error").textContent = "请使用 8 MB 以内的 HTML 书签文件。";
          return;
        }
        try {
          const text = await f.text();
          if (id !== generation || !dlg.open) return;
          preview(bookmarks(text));
        } catch (error) {
          if (id === generation && dlg.open) $("imp-error").textContent = error.message || "无法读取书签。";
        }
      };
    if (mode === "paste")
      $("imp-text").oninput = (e) => {
        const lines = e.target.value
          .split(/\r?\n/)
          .map((x) => x.trim())
          .filter(Boolean);
        if (lines.length > limits.links) {
          preview([]);
          $("imp-error").textContent = "一次最多预览 200 项。";
          return;
        }
        preview(lines.map((url) => ({ url })));
      };
  }
  function showLinks(dropped = "") {
    dlg.innerHTML = `<header><h2 id="imp-title">导入书签与网址</h2><button id="imp-x" aria-label="关闭导入窗口" class="flat">${ico("x")}</button></header>
   <p>添加到 ${window.memberUI.name(window.memberUI.id)} 的个人门户库，只在本机处理。</p>
   <label class="transfer-source">来源<select id="imp-mode"><option value="sample">体验样例</option><option value="html">Chrome / Edge 书签文件</option><option value="paste">粘贴门户网址</option></select></label>
   <div id="imp-fields"></div>
   <div class="transfer-head"><label><input type="checkbox" id="imp-all">全选</label><span id="imp-stats" role="status"></span></div>
   <div id="imp-list"></div>
   <div class="import-options">
    <label>${ico("star")}加入我的收藏<input type="checkbox" role="switch" id="imp-star"></label>
    <label>${ico("refresh-cw")}登录后自动刷新演示数据<input type="checkbox" role="switch" checked id="imp-auto"></label>
    <label>${ico("monitor")}在此设备记住入口<input type="checkbox" role="switch" id="imp-remember"></label>
   </div>
   <div class="transfer-help">${ico("shield-check")}<span>只导入标题和普通网址。带账号、查询参数或片段的地址会跳过。密码和 Cookie 留在原浏览器，请在专用窗口单独登录。</span></div>
   <div id="imp-error" role="alert"></div>
   <footer><small id="imp-count"></small><button id="imp-cancel">取消</button><button class="primary" id="imp-confirm">导入</button></footer>`;
    if (dropped) $("imp-mode").value = "paste";
    source();
    if (dropped) {
      $("imp-text").value = dropped;
      $("imp-text").dispatchEvent(new Event("input"));
    }
    icons();
    $("imp-mode").onchange = source;
    $("imp-x").onclick = $("imp-cancel").onclick = dismiss;
    $("imp-all").onchange = (e) => {
      dlg.querySelectorAll("[data-row]").forEach((x) => (x.checked = e.target.checked));
      tally();
    };
    $("imp-list").onchange = tally;
    $("imp-confirm").onclick = () => {
      const rows = [...dlg.querySelectorAll("[data-row]:checked")].map((x) => picked[Number(x.dataset.row)]);
      if (!rows.length || rows.length + imports().length > limits.portals) return;
      const opts = {
        auto: $("imp-auto").checked,
        remember: $("imp-remember").checked,
        favorite: $("imp-star").checked,
      };
      let first;
      for (const row of rows.reverse()) first = create({ ...row, ...opts });
      const saved = !opts.remember || save();
      dismiss();
      attach(first);
      window.pgNotify(
        saved ? "已导入 " + rows.length + " 项，已打开首个门户。" : "入口仅保留在本页，本机保存失败。",
      );
    };
    dlg.showModal();
  }
  function dismiss() {
    dlg.close();
    generation++;
    picked = [];
    dlg.replaceChildren();
  }
  dlg.oncancel = (event) => {
    event.preventDefault();
    dismiss();
  };
  const available = (p) =>
    !!ports[p] && !ports[p].removed && (ports[p].imported || [0, 2, 3, 5, 6, 7, 8].includes(p));
  function zone(p) {
    if (!available(p)) return "";
    return `<div class="portal-feed"><div><b>演示数据</b><span id="portal-stamp"></span></div>
    <div>${btn("feed-auto", ico(item(p).auto ? "toggle-right" : "toggle-left") + "自动刷新", item(p).auto ? "fw-sel" : "fw-out")}
    ${btn("feed-now", ico("refresh-cw") + "立即刷新", "fw-out", "", !state().logins[p] || !!blocked())}</div></div>`;
  }
  const demoDetails = [
    {
      title: "CI-318　·　弱网领券构建",
      series: [
        ["编译中", "1 / 4"],
        ["执行单元测试", "2 / 4"],
        ["准备安装包", "3 / 4"],
        ["构建完成", "4 / 4"],
      ],
    },
    {
      title: "支付链路　·　最近一分钟",
      series: [
        ["请求成功率", "99.93%"],
        ["请求成功率", "99.96%"],
        ["请求成功率", "99.98%"],
        ["请求成功率", "99.95%"],
      ],
    },
    {
      title: "ST-482　·　版本发布",
      series: [
        ["核对构建号", "1 / 3"],
        ["检查部署版本", "2 / 3"],
        ["等待发布复核", "3 / 3"],
      ],
    },
  ];
  function details(p) {
    const idx = samples.findIndex((row) => row.url === ports[p].url);
    if (idx < 0) return "";
    const model = demoDetails[idx],
      x = item(p);
    const pos =
      idx === 1 ? (x.count - 1) % model.series.length : Math.min(x.count - 1, model.series.length - 1);
    const [label, value] = model.series[pos] || ["等待首次刷新", "—"];
    return (
      '<div class="preview-info"><small>本地业务样例</small><h3>' +
      model.title +
      "</h3><div><span>" +
      label +
      "</span><b>" +
      value +
      '</b></div><progress aria-label="演练进度" value="' +
      (idx === 1 ? Number.parseFloat(value) || 0 : pos + 1) +
      '" max="' +
      (idx === 1 ? 100 : model.series.length) +
      '"></progress></div>'
    );
  }
  function paintStamp(p) {
    const stamp = $("portal-stamp");
    if (!stamp || !available(p)) return;
    const x = item(p);
    const stampText = x.last
      ? new Date(x.last).toLocaleTimeString("zh-CN", { hour12: false }) + " · 已刷新 " + x.count + " 次"
      : "尚未刷新";
    const next = !state().logins[p] ? "等待本人登录" : blocked() ? "已暂停" : x.auto ? "每 15 秒" : "手动";
    stamp.textContent = next + "　" + stampText;
    const version = $("sample-revision");
    if (version)
      version.innerHTML =
        details(p) ||
        (x.last ? "本地样例 · 第 " + x.count + " 次更新，不访问实际网址" : "仅预览，不访问真实站点");
    const toggle = document.querySelector('[data-do="feed-auto"]');
    if (toggle) toggle.setAttribute("aria-pressed", String(x.auto));
  }
  function tick(force = false) {
    const p = current();
    if (!available(p) || !$("portal-stamp") || document.hidden || blocked() || !state().logins[p]) return;
    const x = item(p),
      now = Date.now();
    if (!force && (!x.auto || now - x.last < limits.roundMs)) return;
    x.last = now;
    x.count++;
    paintStamp(p);
  }
  function toggle(p) {
    item(p).auto = !item(p).auto;
    if (ports[p].remember) save();
    redraw();
    tick();
  }
  function note(p) {
    return item(p).expired ? "登录已过期" : "需要本人登录";
  }
  function login(p, active) {
    if (!available(p)) return;
    item(p).expired = !active;
    if (active && item(p).auto) item(p).last = 0;
  }
  function paint() {
    const p = current();
    if (available(p) && $("portal-stamp")) {
      paintStamp(p);
      tick();
    }
  }
  setInterval(() => tick(), 1000);
  document.addEventListener("visibilitychange", () => tick());
  const data = window.createBrowserImport({
    normalize,
    cleanTitle,
    escapeText,
    ico,
    showLinks,
    openVisit: (row) => {
      const existing = ports.findIndex(
        (a) => !a.removed && (a.url || "https://" + a.host + a.path) === row.url,
      );
      if (existing < 0 && imports().length >= limits.portals) return false;
      const p = existing >= 0 ? existing : create({ ...row, auto: true });
      queueMicrotask(() => attach(p));
      return true;
    },
  });
  return {
    restore,
    show: data.show,
    manage: data.manage,
    showLinks,
    zone,
    paint,
    tick,
    toggle,
    note,
    login,
    resetLogin,
    save,
  };
};
