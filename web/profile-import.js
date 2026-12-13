// The browser picker uses public fixtures. File import accepts only declared history and extension metadata.
window.createBrowserImport = ({ normalize, cleanTitle, escapeText: esc, ico, showLinks, openVisit }) => {
  const $ = (id) => document.getElementById(id);
  const modal = $("browser-data");
  const member = window.memberUI.id;
  const key = "pg-browser-list-v1:" + member + window.pgArea.suffix;
  const sources = [
    {
      browser: "Google Chrome",
      label: "工作资料 · 示例",
      style: "chrome",
      visits: [
        ["构建中心", "https://build.example/dashboard"],
        ["支付监控", "https://monitor.example/payments"],
        ["版本发布", "https://release.example/plans"],
        ["测试计划", "https://plans.example/mobile"],
      ],
      extensions: [
        ["页面标注助手", "2.3"],
        ["项目快捷入口", "1.4"],
      ],
    },
    {
      browser: "Google Chrome",
      label: "测试环境 · 示例",
      style: "chrome",
      visits: [
        ["鸿蒙设备池", "https://device.example/lab"],
        ["测试计划", "https://plans.example/mobile"],
        ["回归报告", "https://quality.example/reports"],
      ],
      extensions: [["用例记录器", "1.6"]],
    },
    {
      browser: "Microsoft Edge",
      label: "默认资料 · 示例",
      style: "edge",
      visits: [
        ["支付监控", "https://monitor.example/payments"],
        ["数据质量", "https://quality.example/metrics"],
        ["版本发布", "https://release.example/plans"],
      ],
      extensions: [
        ["表格阅读助手", "1.2"],
        ["页面标注助手", "2.3"],
      ],
    },
  ];
  const categories = [
    ["passwords", "已保存的密码", "key-round"],
    ["cookies", "Cookie", "cookie"],
    ["visits", "浏览记录", "history"],
    ["extensions", "扩展程序", "puzzle"],
  ];
  const caps = { visits: 500, extensions: 100 };
  const blank = () => ({ visits: [], extensions: [] });
  const fixture = (n) => ({
    visits: sources[n].visits.map(([title, url], i) => ({
      title,
      url,
      visitedAt: new Date(Date.now() - 60000 * (3 + i * 18)).toISOString(),
    })),
    extensions: sources[n].extensions.map(([name, version]) => ({ name, version })),
  });
  const icons = () => lucide.createIcons({ attrs: { width: 18, height: 18 } });
  const action = (op, title, style = "") =>
    `<button type="button" data-move="${op}" class="${style}">${title}</button>`;
  const heading = (title, subtitle = "") =>
    `<header><h2 id="move-title">${title}</h2>${action("close", ico("x") + '<span class="sr">关闭</span>', "mi-close")}</header>${subtitle ? `<p class="mi-sub">${subtitle}</p>` : ""}`;
  const footer = (lead, back, primary) => `<footer><div>${lead}</div>${back}${primary}</footer>`;
  const stamp = (s) =>
    new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(s));
  const rowKey = (type, r) => (type === "visits" ? r.url : r.name.toLowerCase() + " / " + r.version);
  const ordered = (rows) => rows.sort((a, b) => Date.parse(b.visitedAt) - Date.parse(a.visitedAt));
  let mode = "pick",
    index = 0,
    flags = {},
    stored = blank(),
    incoming = blank(),
    selected = blank(),
    current = "visits",
    query = "",
    timer,
    epoch = 0,
    error = "",
    invalid = 0,
    volatile = false;
  function decode(obj) {
    const isRecord = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
    if (
      !isRecord(obj) ||
      !Object.keys(obj).length ||
      Object.keys(obj).some((k) => !Object.hasOwn(caps, k) || !Array.isArray(obj[k]))
    )
      throw Error("文件结构不匹配。请使用示例格式的浏览记录或扩展清单。");
    const rows = blank();
    let skipped = 0;
    for (const type of Object.keys(caps)) {
      const group = obj[type] || [];
      if (group.length > caps[type]) throw Error("文件最多包含 500 条浏览记录和 100 项扩展名称。");
      const fields = type === "visits" ? ["title", "url", "visitedAt"] : ["name", "version"];
      for (const raw of group) {
        if (
          !isRecord(raw) ||
          Object.keys(raw).some((k) => !fields.includes(k)) ||
          fields.some((k) => typeof raw[k] !== "string")
        ) {
          skipped++;
          continue;
        }
        if (type === "visits") {
          const row = normalize({ name: raw.title, url: raw.url });
          const time = Date.parse(raw.visitedAt);
          if (!row || !Number.isFinite(time) || !/^\d{4}-\d\d-\d\dT/.test(raw.visitedAt)) {
            skipped++;
            continue;
          }
          rows.visits.push({ title: row.name, url: row.url, visitedAt: new Date(time).toISOString() });
        } else {
          const name = cleanTitle(raw.name);
          if (!name || !/^[0-9]{1,5}(?:\.[0-9]{1,5}){0,3}$/.test(raw.version)) {
            skipped++;
            continue;
          }
          rows.extensions.push({ name, version: raw.version });
        }
      }
    }
    ordered(rows.visits);
    return { rows, skipped };
  }
  function load() {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) stored = decode(JSON.parse(raw)).rows;
    } catch (err) {
      volatile = true;
    }
  }
  load();
  function persist() {
    try {
      if (!stored.visits.length && !stored.extensions.length) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(stored));
      volatile = false;
    } catch (err) {
      volatile = true;
    }
  }
  const isFile = () => index === sources.length;
  function mount(html, kind, focus) {
    mode = kind;
    modal.dataset.phase = kind;
    modal.innerHTML = html;
    icons();
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    if (focus) modal.querySelector(focus)?.focus({ preventScroll: true });
  }
  function close() {
    clearTimeout(timer);
    epoch++;
    incoming = blank();
    selected = blank();
    flags = {};
    query = "";
    error = "";
    invalid = 0;
    modal.close();
    modal.replaceChildren();
  }
  function reset(n) {
    epoch++;
    index = n;
    invalid = 0;
    error = "";
    flags = { passwords: !isFile(), cookies: !isFile(), visits: true, extensions: false };
    incoming = isFile() ? blank() : fixture(n);
    selected = { visits: incoming.visits.map(() => true), extensions: incoming.extensions.map(() => true) };
  }
  function usable(type) {
    return type === "visits" || type === "extensions";
  }
  const keys =
    '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M10 4A5.1 5.1 0 0 0 3 11v7l3.5 3.5L10 18v-6.5A5 5 0 0 0 10 4Z"/><path d="M14 4a5.1 5.1 0 0 1 7 7v7l-3.5 3.5L14 18v-6.5A5 5 0 0 1 14 4Z"/><path d="M7 6.8v.7m10-.7v.7"/></svg>';
  const glyph = (id, symbol) => (id === "passwords" ? keys : ico(symbol));
  function choices() {
    return categories
      .map(([type, title, symbol]) => {
        const auth = !usable(type);
        const blocked = auth && isFile();
        const count = !auth && isFile() ? `<small>${incoming[type].length} 项</small>` : "";
        return `<label class="mi-option">${glyph(type, symbol)}<span>${title}</span>${count}${auth ? (blocked ? "<small>不可迁移</small>" : "<small>仅演示，不迁移</small>") : ""}<input type="checkbox" role="switch" aria-label="${title}" data-kind="${type}" ${flags[type] ? "checked" : ""} ${blocked ? "disabled" : ""}></label>`;
      })
      .join("");
  }
  function drawPicker(focus = false) {
    const src = sources[index];
    const selector = sources
      .map((s, i) => `<option value="${i}" ${index === i ? "selected" : ""}>${s.browser}　${s.label}</option>`)
      .join("");
    const field = `<label class="mi-from"><span>从</span><span class="mi-select"><i class="mi-logo ${src?.style || "file"}"></i><select id="move-source" aria-label="导入来源">${selector}<option value="${sources.length}" ${isFile() ? "selected" : ""}>本地清单文件（JSON）</option></select>${ico("chevron-down")}</span></label>`;
    const file = `<div class="mi-upload"><input id="move-file" type="file" accept=".json,application/json" aria-label="选择清单文件">${action("template", "下载格式示例", "mi-link")}</div>`;
    const status = isFile()
      ? "仅接受标题、网址、访问时间及扩展名称和版本。"
      : `导入前，模拟关闭 ${src.browser}`;
    mount(
      heading("从浏览器导入", "选择要导入到内置浏览器中的数据") +
        field +
        `<p class="mi-info">${status}</p>${isFile() ? file : ""}<div class="mi-group">${choices()}</div>
       ${isFile() ? '<div class="mi-note">只处理清单，不安装扩展。数据仅在当前成员的本地标签页中保留。</div>' : ""}
       <div id="move-error" role="status"></div>` +
        footer(
          action("links", "书签与网址", "mi-link"),
          action("close", "取消", "mi-cancel"),
          action("import", isFile() ? "预览" : "导入", "mi-primary"),
        ),
      "pick",
      focus ? "#move-source" : ".mi-cancel",
    );
    syncPicker();
  }
  function syncPicker() {
    const valid =
      (flags.visits && incoming.visits.length > 0) || (flags.extensions && incoming.extensions.length > 0);
    modal.querySelector('[data-move="import"]').disabled = !valid;
    $("move-error").textContent =
      error ||
      (!valid && (!isFile() || incoming.visits.length + incoming.extensions.length > 0)
        ? "请选择浏览记录或扩展程序清单。"
        : invalid
          ? "已跳过 " + invalid + " 项不支持的内容。"
          : "");
  }
  async function localFile(file) {
    const seq = ++epoch;
    incoming = blank();
    selected = blank();
    invalid = 0;
    error = "";
    if (!file) {
      drawPicker(true);
      return;
    }
    if (!/\.json$/i.test(file.name) || file.size > 1024 * 1024) {
      error = "请选择不超过 1 MB 的 JSON 清单。";
      drawPicker(true);
      return;
    }
    try {
      const s = await file.text();
      if (seq !== epoch || mode !== "pick" || !modal.open) return;
      const result = decode(JSON.parse(s));
      incoming = result.rows;
      invalid = result.skipped;
      selected = { visits: incoming.visits.map(() => false), extensions: incoming.extensions.map(() => false) };
      flags.visits = !!incoming.visits.length;
      flags.extensions = !!incoming.extensions.length;
      if (!flags.visits && !flags.extensions) error = "未找到有效的清单项目，请查看格式示例。";
      modal.querySelector(".mi-group").innerHTML = choices();
      icons();
      syncPicker();
    } catch (err) {
      if (seq !== epoch || !modal.open) return;
      error = "无法识别文件。请对照格式示例检查，仅选择浏览记录或扩展名称清单。";
      syncPicker();
    }
  }
  function preview() {
    const types = Object.keys(caps).filter((t) => flags[t] && incoming[t].length);
    const body = types
      .map(
        (t) =>
          `<div class="mi-pick-head"><b>${t === "visits" ? "浏览记录" : "扩展清单"}</b>${action("all:" + t, "全选 / 取消", "mi-link")}</div><div class="mi-items">${incoming[t].map((r, i) => `<label class="mi-choice"><input type="checkbox" data-item="${i}" data-group="${t}" ${selected[t][i] ? "checked" : ""}><span>${esc(r.title || r.name)}<small>${esc(r.url || r.version)}</small></span></label>`).join("")}</div>`,
      )
      .join("");
    mount(
      heading("确认导入项目", "勾选需要的内容，已有项目会保留，不会覆盖。") +
        body +
        '<div id="move-error" role="status"></div>' +
        footer("", action("back", "返回", "mi-cancel"), action("apply", "导入", "mi-primary")),
      "preview",
    );
    syncPreview();
  }
  function syncPreview() {
    const n = Object.keys(caps).reduce(
      (sum, t) => sum + (flags[t] ? selected[t].filter(Boolean).length : 0),
      0,
    );
    const submit = modal.querySelector('[data-move="apply"]');
    submit.disabled = !n;
    submit.textContent = n ? "导入 " + n + " 项" : "导入";
  }
  function simulateClose() {
    mount(
      heading("浏览器正在运行", sources[index].browser + " · " + sources[index].label) +
        `<div class="mi-alert">${ico("monitor")}<p>演练关闭来源浏览器后再导入。你的真实浏览器和所有标签页会保持原样。</p></div>` +
        footer("", action("back", "返回", "mi-cancel"), action("apply", "模拟关闭并继续", "mi-primary")),
      "wait",
      ".mi-primary",
    );
  }
  function apply() {
    const op = ++epoch;
    mount(
      heading("正在整理浏览器数据", "检查重复记录和可用容量。") +
        '<progress class="mi-progress" aria-label="正在整理"></progress>' +
        footer("", "", action("close", "取消", "mi-cancel")),
      "working",
    );
    timer = setTimeout(() => {
      if (!modal.open || op !== epoch) return;
      let duplicates = 0,
        limited = 0;
      const added = { visits: 0, extensions: 0 };
      for (const t of Object.keys(caps)) {
        if (!flags[t]) continue;
        const seen = new Set(stored[t].map((r) => rowKey(t, r)));
        incoming[t].forEach((r, i) => {
          if (!selected[t][i]) return;
          const k = rowKey(t, r);
          if (seen.has(k)) {
            duplicates++;
            return;
          }
          if (stored[t].length >= caps[t]) {
            limited++;
            return;
          }
          stored[t].push(r);
          seen.add(k);
          added[t]++;
        });
      }
      ordered(stored.visits);
      persist();
      current = added.visits || !flags.extensions ? "visits" : "extensions";
      const lines = categories
        .filter(([type]) => flags[type])
        .map(
          ([type, title, symbol]) =>
            `<div class="mi-option">${glyph(type, symbol)}<span>${title}</span><small>${usable(type) ? (type === "visits" ? "新增 " : "仅清单 · 新增 ") + added[type] + " 项" : "未迁移"}</small></div>`,
        )
        .join("");
      const result = [
        duplicates ? "跳过 " + duplicates + " 项重复" : "",
        limited ? "容量不足，跳过 " + limited + " 项" : "",
        invalid ? "忽略 " + invalid + " 项无效数据" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      mount(
        heading(
          "导入完成",
          isFile()
            ? "本地清单 · " + label()
            : "样例资料 · " + sources[index].browser + " · " + sources[index].label,
        ) +
          `<div class="mi-group">${lines}</div><p class="mi-info" role="status">${result || "已整理到当前成员的浏览器资料。"}</p><p class="mi-note">${ico("shield-check")}${volatile ? "浏览器存储不可用，本次结果仅在当前页面保留。" : "登录状态未改变。受限门户仍需由本人在专用窗口登录。"}</p>` +
          footer("", action("close", "完成", "mi-cancel"), action("manage", "查看浏览器资料", "mi-primary")),
        "done",
        ".mi-primary",
      );
      incoming = blank();
      selected = blank();
    }, 550);
  }
  const label = () => window.memberUI.name(member);
  function manage() {
    query = "";
    mount(
      heading("浏览器资料", label() + " · " + window.pgArea.unit.name + " · 仅当前标签页，不同步到团队。") +
        `<div class="mi-tabs">${action("tab:visits", "浏览记录 " + stored.visits.length, current === "visits" ? "on" : "")}${action("tab:extensions", "扩展清单 " + stored.extensions.length, current === "extensions" ? "on" : "")}</div>
   <div class="mi-search"><input type="search" id="move-search" aria-label="搜索我的浏览器资料" placeholder="${current === "visits" ? "搜索标题或网址" : "搜索扩展名称"}" autocomplete="off"></div>
   <div class="mi-items" id="move-list"></div><div class="mi-note">${ico("info")}${current === "visits" ? "打开会创建或定位演练标签页，不访问真实网站。" : "只记录扩展名称和版本，不安装、不加载任何代码。"}</div>
   <div id="move-error" role="status">${volatile ? "存储不可用，更改可能无法保留。" : ""}</div>` +
        footer(
          stored[current].length ? action("clear", "清空此类记录", "mi-link") : "",
          action("close", "完成", "mi-cancel"),
          action("restart", "从浏览器导入", "mi-primary"),
        ),
      "manage",
    );
    showItems();
  }
  function showItems() {
    $("move-list").innerHTML =
      stored[current]
        .map((r, i) => {
          const main = r.title || r.name,
            desc = r.url || "版本 " + r.version;
          if (!(main + " " + desc).toLowerCase().includes(query.trim().toLowerCase())) return "";
          const content = `<strong>${esc(main)}</strong><small>${esc(desc)}</small>`;
          return `<div class="mi-line">${current === "visits" ? action("open:" + i, content, "mi-page") + `<small>${stamp(r.visitedAt)}</small>` : "<span>" + content + "</span>"}${action("remove:" + i, ico("trash-2") + '<span class="sr">移除 ' + esc(main) + "</span>", "mi-remove")}</div>`;
        })
        .join("") || `<p class="mi-empty">${query ? "没有匹配项" : "暂时没有导入记录"}</p>`;
    icons();
  }
  function template() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(fixture(0), null, 2)], { type: "application/json" }),
    );
    link.download = "PaymentGo-BrowserList.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  modal.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  modal.addEventListener("input", (e) => {
    if (e.target.id === "move-search") {
      query = e.target.value;
      showItems();
    }
  });
  modal.addEventListener("change", (e) => {
    const input = e.target;
    if (input.id === "move-source") {
      reset(Number(input.value));
      drawPicker(true);
    } else if (input.id === "move-file") localFile(input.files[0]);
    else if (input.dataset.kind) {
      flags[input.dataset.kind] = input.checked;
      syncPicker();
    } else if (input.dataset.group) {
      selected[input.dataset.group][Number(input.dataset.item)] = input.checked;
      syncPreview();
    }
  });
  modal.onclick = (e) => {
    const el = e.target.closest("[data-move]");
    if (!el) return;
    const [op, arg] = el.dataset.move.split(":");
    switch (op) {
      case "close":
        close();
        break;
      case "restart":
        show();
        break;
      case "back":
        if (isFile()) {
          reset(index);
        }
        drawPicker();
        break;
      case "links":
        close();
        showLinks();
        break;
      case "template":
        template();
        break;
      case "import":
        isFile() ? preview() : simulateClose();
        break;
      case "apply":
        apply();
        break;
      case "all":
        selected[arg].fill(!selected[arg].every(Boolean));
        preview();
        break;
      case "manage":
        manage();
        break;
      case "tab":
        current = arg;
        manage();
        break;
      case "open": {
        const r = stored.visits[Number(arg)];
        if (openVisit({ name: r.title, url: r.url })) close();
        else $("move-error").textContent = "门户库已满，请先移出不使用的入口。";
        break;
      }
      case "remove":
        stored[current].splice(Number(arg), 1);
        persist();
        {
          const old = query;
          manage();
          $("move-search").value = query = old;
          showItems();
        }
        break;
      case "clear":
        mount(
          heading(
            "清空这类记录？",
            "只移除当前成员的" +
              (current === "visits" ? "浏览记录" : "扩展清单") +
              "。已添加的门户入口不受影响。",
          ) + footer("", action("manage", "取消", "mi-cancel"), action("erase", "确认清空", "mi-primary")),
          "clearing",
          ".mi-cancel",
        );
        break;
      case "erase":
        stored[current] = [];
        persist();
        manage();
        break;
    }
  };
  function show() {
    reset(0);
    drawPicker();
  }
  return { show, manage };
};
