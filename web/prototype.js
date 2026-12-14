// PaymentGo's local conversation and the adapter for completed DSH replies share one renderer.
(() => {
  "use strict";

  const maxBytes = 200 * 1024;
  const maxTurns = 8;
  const views = new WeakMap();
  const conversations = new Map();
  const fixed = window.PaymentGoFrame;
  const icons = {
    shape: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M9 9v11"/>',
    back: '<path d="m15 5-7 7 7 7"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    reset: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
    full: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
    fit: '<rect x="2" y="4" width="20" height="15" rx="2"/><path d="M9 22h6"/>',
    close: '<path d="M6 6l12 12M6 18 18 6"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/>',
    export: '<path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M12 18v-7m-3 3 3-3 3 3"/>',
    send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
    quote: '<path d="M4 12c0-4 2-6 6-7m-6 7h6v7H4zm10 0c0-4 2-6 6-7m-6 7h6v7h-6z"/>',
    chat: '<path d="M4 17a8 8 0 1 1 5 3l-6 1z"/><path d="M9 12h6m-3-3v6"/>',
    route: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h9a3 3 0 0 1 0 6H6a3 3 0 0 0 0 6h9"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h3"/>',
  };
  const icon = name => `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  function button(action, label, glyph = "", hideText = false) {
    return `<button type="button" data-pgp="${action}" aria-label="${label}" title="${label}">${glyph ? icon(glyph) : ""}${hideText ? "" : `<span>${label}</span>`}</button>`;
  }

  function limit(text) {
    if (new TextEncoder().encode(text).length > maxBytes) throw Error("原型超过 200 KB，请精简后再试。");
  }

  // Ignore nested examples and unclosed fences. Raw HTML requires an explicit local import.
  function readReply(text, allowHTML) {
    limit(text);
    if (allowHTML && /^\s*<(?:!doctype\s+html\b|[a-z][\w:-]*\b|!--)/i.test(text)) return [{html: text, title: ""}];
    const lines = text.split(/\r\n?|\n/);
    const replies = [];
    let opened;
    for (const [index, line] of lines.entries()) {
      const fence = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
      if (!fence) continue;
      const [, indent, marker, info] = fence;
      if (!opened) {
        if (marker[0] === "`" && info.includes("`")) continue;
        const target = /^(?:dsh-)?prototype(?:\s+(.*))?$/i.exec(info.trim());
        opened = { marker, indent: indent.length, index, target };
      } else if (marker.startsWith(opened.marker) && !info.trim()) {
        if (opened.target) {
          const html = lines.slice(opened.index + 1, index).map(value =>
            value.slice(Math.min(opened.indent, value.search(/[^ ]|$/)))).join("\n");
          if (html.trim()) replies.push({html, title: opened.target[1] || ""});
        }
        opened = undefined;
      }
    }
    if (opened?.target) throw Error("原型代码块还没有结束，请粘贴完整的回复。");
    if (!replies.length) throw Error("未找到完整原型。请粘贴 DSH 的 prototype 代码块或单文件 HTML。");
    if (replies.length > maxTurns) throw Error("一次最多导入 8 个原型，请分开导入。");
    return replies;
  }

  // Only the built-in controller gets a nonce. Imported scripts never enter the live document.
  function prepare(source, exporting = false) {
    limit(source);
    const purifier = window.DOMPurify(window);
    let omitted = false;
    purifier.addHook("uponSanitizeElement", (_, {tagName}) => {
      if (["script", "iframe", "object", "embed", "link"].includes(tagName)) omitted = true;
    });
    purifier.addHook("uponSanitizeAttribute", (_, attr) => {
      if (/^on/i.test(attr.attrName)) omitted = true;
      if (attr.attrName === "src" && !/^data:image\/(?:png|webp|jpeg|gif|avif);base64,/i.test(attr.attrValue)) {
        attr.keepAttr = false;
        omitted = true;
      }
    });
    const root = purifier.sanitize(source, {
      WHOLE_DOCUMENT: true, RETURN_DOM: true,
      FORBID_TAGS: ["script", "base", "meta", "link", "noscript", "template", "iframe", "frame", "frameset",
        "object", "embed", "set", "animate", "animateMotion", "animateTransform", "foreignObject", "audio", "video", "source"],
      FORBID_ATTR: ["href", "xlink:href", "srcset", "target", "ping", "formaction", "formtarget", "action",
        "download", "autofocus", "nonce", "contenteditable", "data-pg-controls"],
    });
    const doc = root.ownerDocument;
    const head = root.querySelector("head");
    const body = root.querySelector("body");
    if (!body || !head || !(body.textContent.trim() || body.querySelector("input,textarea,select,button,svg,img,details,main,div,section"))) {
      throw Error("没有可显示的内容。请提供包含界面的 HTML，不能只包含脚本。");
    }
    for (const item of body.querySelectorAll("form,input,textarea")) item.setAttribute("autocomplete", "off");
    for (const input of body.querySelectorAll("input[type=password i],input[type=file i]")) {
      input.disabled = true;
      input.removeAttribute("value");
      omitted = true;
    }
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
    const charset = doc.createElement("meta");
    charset.setAttribute("charset", "utf-8");
    const policy = doc.createElement("meta");
    policy.httpEquiv = "Content-Security-Policy";
    policy.content = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'; object-src 'none'; worker-src 'none'`;
    const viewport = doc.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width,initial-scale=1";
    const defaults = doc.createElement("style");
    defaults.textContent = "body{display:flow-root;font:15px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}img,svg,input,select,textarea{max-width:100%}button,select,summary{cursor:pointer}[hidden]{display:none!important}@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}";
    head.prepend(charset, policy, viewport, defaults);
    const script = doc.createElement("script");
    script.setAttribute("nonce", nonce);
    script.setAttribute("data-pg-controls", "");
    if (fixed.url && !exporting && location.protocol !== "file:") script.src = fixed.url;
    else script.textContent = fixed.source;
    body.append(script);
    return {
      html: "<!doctype html>\n" + root.outerHTML,
      title: head.querySelector("title")?.textContent.trim() || "",
      omitted,
    };
  }

  function fence(turn) {
    const ticks = "`".repeat((turn.source.match(/`{3,}/g) || []).reduce((n, m) => Math.max(n, m.length + 1), 3));
    return ticks + "prototype " + turn.title + "\n" + turn.source + "\n" + ticks;
  }
  function saveFile(turn) {
    const data = prepare(turn.source, true);
    const url = URL.createObjectURL(new Blob([data.html], {type:"text/html;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "PaymentGo-" + turn.title.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 60) + ".html";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  const layout = `
    <div class="pgp-head">
      <div class="pgp-heading">${icon("chat")}<strong>原型对话</strong><span title="仅本页保留最近 8 个原型，刷新前请先下载或复制">仅本页</span></div>
      <div class="pgp-tools">
        ${button("import","导入原型","file")}
        <input type="file" hidden accept=".html,.htm,.md,.txt" aria-label="选择 DSH 回复或 HTML 文件">
      </div>
    </div>
    <div class="pgp-turns" hidden>
      ${button("prev","上一个原型","back",true)}
      <select aria-label="查看历史原型"></select>
      ${button("next","下一个原型","next",true)}
    </div>
    <div class="pgp-user" dir="auto"></div>
    <div class="pgp-speaker"><b></b><span></span></div>
    <div class="pgp-reply">
      <div class="pgp-card" role="region" aria-label="交互原型">
        <div class="pgp-bar">
          <div class="pgp-title">${icon("shape")}<strong></strong></div>
          <div class="pgp-switch">${button("preview","预览")}${button("source","源码")}</div>
          ${button("expand","放大预览","full",true)}
        </div>
        <div class="pgp-stage"></div>
        <textarea class="pgp-editor" aria-label="编辑原型源码" spellcheck="false" hidden></textarea>
        <div class="pgp-error" role="alert" hidden></div>
        <div class="pgp-controls">
          <div class="pgp-view">${button("phone","手机宽度","phone")}${button("reset","重置交互","reset",true)}</div>
          <div class="pgp-edit" hidden>${button("apply","应用修改")}${button("restore","恢复原稿")}</div>
          <div class="pgp-tools">
            ${button("copy","复制源码","copy",true)}
            ${button("export","下载 HTML","export",true)}
            ${button("quote","引用到对话","quote")}
          </div>
        </div>
        <div class="pgp-note" hidden></div>
      </div>
    </div>
    <div class="pgp-compose">
      <div class="pgp-attachment" hidden>${icon("quote")}<span></span>${button("detach","取消引用","close",true)}</div>
      <textarea rows="1" aria-label="原型对话输入框" placeholder="输入 /prototype 支付结果，或粘贴 DSH 回复、HTML"></textarea>
      <div class="pgp-composebar">
        ${button("commute","通勤卡片","route")}${button("payment","支付结果","card")}
        <div class="pgp-tools">${button("handoff","复制给 DSH","copy")}${button("send","发送","send")}</div>
      </div>
    </div>
    <div class="pgp-feedback" role="status" hidden></div>`;

  function mount(container, options) {
    const previous = views.get(container);
    if (previous?.scope === options.scope && conversations.has(options.scope)) {
      previous.update(options);
      return previous;
    }
    previous?.dispose();
    const scope = options.scope;
    const state = conversations.get(scope) || {turns: [], index: 0, question: "", quote: null};
    conversations.set(scope, state);
    const lifetime = new AbortController();
    const {signal} = lifetime;
    const host = document.createElement("div");
    host.className = "pgp";
    host.innerHTML = layout;
    container.replaceChildren(host);
    const find = selector => host.querySelector(selector);
    const action = name => find('[data-pgp="' + name + '"]');
    const editor = find(".pgp-editor");
    const stage = find(".pgp-stage");
    const card = find(".pgp-card");
    const question = find(".pgp-compose textarea");
    const files = find("input[type=file]");
    const chooser = find(".pgp-turns select");
    const current = () => state.turns[state.index];
    let context = options, frame, task = 0, expanded = false, generation = 0;
    const active = () => !signal.aborted && host.isConnected && host.getClientRects().length > 0;
    const say = (text, error = false) => {
      const out = find(".pgp-feedback");
      out.hidden = !text;
      out.textContent = text;
      out.dataset.error = String(error);
    };

    function mode() {
      const turn = current();
      const source = turn.editing;
      const dirty = turn.draft !== turn.source;
      stage.hidden = source;
      editor.hidden = !source;
      action("source").setAttribute("aria-pressed", String(source));
      action("preview").setAttribute("aria-pressed", String(!source));
      action("preview").textContent = dirty ? "应用并预览" : "预览";
      find(".pgp-view").hidden = source;
      find(".pgp-edit").hidden = !source;
      action("export").hidden = source;
      action("apply").disabled = !dirty;
      action("restore").disabled = turn.draft === turn.original && turn.source === turn.original;
      const note = [];
      if (source) note.push(dirty ? "尚未应用修改" : "本地编辑不会改写原回复");
      else if (turn.source !== turn.original) note.push("本地修改");
      if (turn.omitted) note.push("已停用自定义脚本与外部资源。请使用原生控件或内置交互。");
      if (turn.variant === "commute" && turn.revision !== snapshot()) note.push("演练条件已更新，点「通勤卡片」按新条件预览。");
      const label = find(".pgp-note");
      label.hidden = !note.length;
      label.textContent = note.join("　");
    }
    function snapshot() {
      return JSON.stringify([context.minutes, context.proposed]);
    }
    function toggleWidth() {
      const phone = current().phone;
      stage.dataset.phone = String(phone);
      const control = action("phone");
      control.setAttribute("aria-pressed", String(phone));
      control.innerHTML = icon(phone ? "fit" : "phone") + (phone ? "自适应" : "手机宽度");
    }
    function refresh(prepared = prepare(current().source)) {
      const turn = current();
      turn.omitted = prepared.omitted;
      frame = document.createElement("iframe");
      frame.title = "交互原型 · " + turn.title;
      frame.setAttribute("sandbox", "allow-scripts");
      frame.setAttribute("allow", "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'");
      frame.referrerPolicy = "no-referrer";
      frame.srcdoc = prepared.html;
      stage.replaceChildren(frame);
      mode();
    }
    function attach() {
      find(".pgp-attachment").hidden = !state.quote;
      find(".pgp-attachment span").textContent = state.quote?.title || "";
    }
    function show(index, prepared) {
      state.index = index;
      const turn = current();
      chooser.replaceChildren(...state.turns.map((item, i) => new Option((i + 1) + " · " + item.title, String(i))));
      chooser.value = String(index);
      find(".pgp-turns").hidden = state.turns.length < 2;
      action("prev").disabled = index === 0;
      action("next").disabled = index === state.turns.length - 1;
      find(".pgp-user").hidden = !turn.prompt;
      find(".pgp-user").textContent = turn.prompt;
      find(".pgp-speaker b").textContent = context.title || "协作助手";
      find(".pgp-speaker span").textContent = turn.intro;
      find(".pgp-title strong").textContent = turn.title;
      editor.value = turn.draft;
      find(".pgp-error").hidden = true;
      toggleWidth();
      refresh(prepared);
    }
    function append(rows) {
      const turns = rows.map(row => {
        const prepared = prepare(row.html);
        const title = (row.title || prepared.title || "导入的交互原型").replace(/\s+/g, " ").slice(0, 100);
        return {
          prepared,
          turn: {title, prompt: row.prompt, intro: row.intro, variant: row.variant, revision: snapshot(),
            source: row.html, original: row.html, draft: row.html, phone: false, editing: false},
        };
      });
      if (state.turns.length === 1 && state.turns[0].initial && !state.turns[0].editing &&
        state.turns[0].source === state.turns[0].original) state.turns.length = 0;
      state.turns.push(...turns.map(row => row.turn));
      if (state.turns.length > maxTurns) state.turns.splice(0, state.turns.length - maxTurns);
      show(state.turns.length - turns.length, turns[0].prepared);
      say(turns.length > 1 ? "已导入 " + turns.length + " 个原型，可在上方切换。" : "");
    }
    function example(variant, prompt) {
      const row = variant === "requirement" ? context.requirementPreview : window.PaymentGoExamples[variant](context);
      append([{...row, variant, prompt: prompt || row.prompt, intro: "本地示例 · " + row.intro}]);
    }
    function receive(text, allowHTML = false, filename = "", incoming = false) {
      const rows = readReply(text, allowHTML);
      append(rows.map(row => ({...row,
        prompt: incoming ? "" : filename ? "查看文件 · " + filename : "预览导入的原型",
        intro: (incoming ? "DSH 回复" : "本地解析") + " · 原型操作不会写入共享记录。",
      })));
    }
    function open(text = "") {
      if (signal.aborted) return false;
      const content = text.trim();
      if (!content) return;
      try {
        limit(content);
        if (/^(?:<|`{3,}|~{3,})|\n {0,3}(?:`{3,}|~{3,})/i.test(content)) {
          receive(text, true);
          return true;
        }
        const prompt = content.replace(/^\/(?:prototype|demo-ui)(?:\s+|$)/i, "").trim();
        if (!prompt) example(context.variant);
        else if (/通勤|负一屏|路况|缓存|AC-02/i.test(prompt)) example("commute", prompt);
        else if (/支付|领券|发券|到账|ST-482/i.test(prompt)) example("payment", prompt);
        else {
          state.question = question.value = content;
          say("当前为离线演练。可点「复制给 DSH」生成创作指令，再将模型回复粘贴回来。");
          question.focus();
          return;
        }
        if (state.quote) say("显示匹配的本地示例。要根据引用修改原型，可点「复制给 DSH」。");
      } catch (error) {
        state.question = question.value = content;
        say(error.message, true);
        return;
      }
      return true;
    }
    function edit(source) {
      const prepared = prepare(source);
      const turn = current();
      turn.source = turn.draft = editor.value = source;
      turn.editing = false;
      refresh(prepared);
    }
    function editMode(wanted) {
      const turn = current();
      if (!wanted && turn.draft !== turn.source) edit(turn.draft);
      else { turn.editing = wanted; mode(); }
      if (wanted) editor.focus({preventScroll:true});
    }
    function expand(wanted) {
      if (expanded === wanted) return;
      const control = action("expand");
      expanded = wanted;
      if (!wanted) mode();
      if (wanted) {
        card.setAttribute("popover", "manual");
        if (card.showPopover) card.showPopover();
      } else {
        if (card.hidePopover && card.matches(":popover-open")) card.hidePopover();
        card.removeAttribute("popover");
      }
      card.classList.toggle("pgp-expanded", wanted);
      control.innerHTML = icon(wanted ? "close" : "full");
      control.title = wanted ? "退出放大" : "放大预览";
      control.setAttribute("aria-label", control.title);
      control.focus({preventScroll:true});
    }
    async function copy(value, label) {
      if (!navigator.clipboard?.writeText) {
        const box = document.createElement("textarea");
        box.value = value;
        card.append(box);
        box.select();
        try {
          if (!document.execCommand("copy")) throw Error("复制失败，请在源码中手动选择。");
        } finally {
          box.remove();
        }
      } else {
        try { await navigator.clipboard.writeText(value); }
        catch (error) { throw Error("未能写入剪贴板，请允许复制后重试。", {cause:error}); }
      }
      if (active()) {
        if (expanded) {
          find(".pgp-note").textContent = label;
          find(".pgp-note").hidden = false;
        } else say(label);
      }
    }
    function handle(name) {
      const turn = current();
      find(".pgp-error").hidden = true;
      say("");
      switch (name) {
        case "source": editMode(true); break;
        case "apply":
        case "preview": editMode(false); break;
        case "restore": edit(turn.original); break;
        case "reset": refresh(); break;
        case "phone": turn.phone = !turn.phone; toggleWidth(); break;
        case "expand": expand(!expanded); break;
        case "prev": show(state.index - 1); break;
        case "next": show(state.index + 1); break;
        case "import": files.click(); break;
        case "copy": return copy(turn.draft, "已复制原型源码。");
        case "export": saveFile(turn); break;
        case "quote":
          state.quote = {source: turn.draft, title:turn.title};
          expand(false);
          attach();
          question.focus();
          break;
        case "detach": state.quote = null; attach(); break;
        case "handoff": {
          const request = question.value.trim().replace(/^\/prototype(?:\s+|$)/i,"") || "请根据以下原型继续改进交互细节";
          if (!question.value.trim() && !state.quote) { say("先输入需求，或引用一个原型。"); question.focus(); break; }
          return copy("/prototype " + request + (state.quote ? "\n\n" + fence(state.quote) : ""),
            "已复制指令，可粘贴到 DSH。将生成的 prototype 回复带回这里即可预览。");
        }
        case "payment":
        case "commute": ++task; example(name); break;
        case "send":
          ++task;
          if (state.quote && !/^(?:[<`~]|\/(?:demo-ui|prototype)\b)/.test(question.value.trim()) &&
            !/\n {0,3}(?:`{3,}|~{3,})/.test(question.value)) {
            say("已保留引用和修改要求。请点「复制给 DSH」，再把生成的回复粘贴回来。");
            break;
          }
          if (!question.value.trim()) { say("请输入需求或粘贴原型源码。"); question.focus(); break; }
          if (open(question.value)) {
            state.question = question.value = "";
            state.quote = null;
            attach();
          }
          break;
      }
    }
    function failure(error) {
      if (signal.aborted) return;
      if (!current().editing) return say(error.message, true);
      const out = find(".pgp-error");
      out.textContent = error.message;
      out.hidden = false;
    }
    host.addEventListener("click", event => {
      const button = event.target.closest("button[data-pgp]");
      if (!button || button.disabled) return;
      event.stopPropagation();
      try { Promise.resolve(handle(button.dataset.pgp)).catch(failure); } catch (error) { failure(error); }
    }, {signal});
    files.addEventListener("change", async () => {
      const file = files.files[0];
      files.value = "";
      if (!file) return;
      const sequence = ++task;
      try {
        if (file.size > maxBytes) throw Error("文件超过 200 KB，请精简后再试。");
        const text = await file.text();
        if (signal.aborted || sequence !== task) return;
        receive(text, /\.html?$/i.test(file.name), file.name);
      } catch (error) { if (sequence === task) failure(error); }
    }, {signal});
    question.value = state.question;
    question.oninput = () => { state.question = question.value; };
    editor.oninput = () => { current().draft = editor.value; mode(); };
    chooser.onchange = () => { show(Number(chooser.value)); };
    host.addEventListener("keydown", event => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape" && expanded) {
        event.preventDefault();
        event.stopPropagation();
        expand(false);
      }
      if (event.key === "Enter" && ((event.target === question && !event.shiftKey) ||
        (event.target === editor && (event.metaKey || event.ctrlKey)))) {
        event.preventDefault();
        event.stopPropagation();
        action(event.target === question ? "send" : "apply").click();
      }
    }, {signal});
    window.addEventListener("message", event => {
      if (!frame?.contentWindow || event.source !== frame.contentWindow || event.origin !== "null") return;
      if (event.data?.kind === "paymentgo-prototype/escape" && expanded) {
        expand(false);
        return;
      }
      if (event.data?.kind === "paymentgo-prototype/height" && Number.isFinite(event.data.height) && event.data.height > 0) {
        frame.style.height = Math.max(154, Math.min(640, Math.round(event.data.height))) + "px";
      } else if (event.data?.kind === "paymentgo-prototype/error") say("原型未能完成交互，请检查源码。", true);
    }, {signal});
    const view = {
      scope, open,
      collapse() { ++task; ++generation; expand(false); },
      receiver() {
        const bound = generation;
        return markdown => {
          if (!active() || generation !== bound || typeof markdown !== "string") return false;
          try {
            ++task;
            receive(markdown, false, "", true);
            return true;
          } catch (error) {
            failure(error);
            return false;
          }
        };
      },
      update(next) { context = next; mode(); },
      dispose() {
        if (signal.aborted) return;
        lifetime.abort();
        if (expanded) expand(false);
        container.replaceChildren();
        views.delete(container);
      },
    };
    views.set(container, view);
    attach();
    if (state.turns.length) show(state.index);
    else { example(context.variant); current().initial = true; }
    return view;
  }
  function clearScope(scope) {
    conversations.delete(scope);
  }

  // Obtain the callback when binding a visible conversation. A role change or navigation retires it.
  function receiver(container) {
    if (!container?.isConnected || !container.getClientRects().length) return null;
    return views.get(container)?.receiver() ?? null;
  }

  window.PaymentGoPrototype = Object.freeze({mount, clearScope, receiver});
})();
