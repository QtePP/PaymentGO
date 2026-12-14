// Shared local preview for the desktop workbench and single-file delivery.
(() => {
  "use strict";

  const examples = {
    mixed: "打开测试网页并点击查看报告，然后读取鸿蒙手机控件，最后在电脑上生成测试报告",
    web: "打开测试平台网页，点击查看报告，核对本次执行结果",
    device: "读取鸿蒙手机上的负一屏控件树，核对八宫格布局",
    desktop: { darwin: "在 Mac 上用访达打开刚生成的本地报告", win32: "在 Windows 文件资源管理器中打开本地报告" },
  };

  function element(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function row(step, i) {
    const item = element("li", step.blocked ? "pgt-blocked" : "");
    const heading = element("div", "pgt-heading");
    heading.append(element("strong", "", step.title));
    if (step.blocked) heading.append(element("span", "pgt-block", "待确认"));
    if (step.tool) heading.append(element("code", "", step.tool));
    const body = element("div", "pgt-body");
    body.append(heading);
    if (step.reason) body.append(element("div", "pgt-reason", step.reason));
    if (step.check) {
      const check = element("div", "pgt-check");
      check.append(element("b", "", "核验"), document.createTextNode(step.check));
      body.append(check);
    }
    const marker = element("span", "pgt-marker", String(i + 1));
    marker.setAttribute("aria-hidden", "true");
    item.append(marker, body);
    return item;
  }

  function mount(container, { task } = {}) {
    const root = element("div", "pgt-plan");
    root.innerHTML = `
      <div class="pgt-top">
        <span>本地预演，未执行任务</span>
        <label>模拟系统
          <select data-pgt="platform" aria-label="模拟系统">
            <option value="darwin">macOS</option>
            <option value="win32">Windows</option>
          </select>
        </label>
      </div>
      <div class="pgt-editor">
        <textarea data-pgt="task" aria-label="任务描述" rows="2" maxlength="4096" autocomplete="off" spellcheck="false"
          placeholder="输入想完成的任务，查看工具建议"></textarea>
        <div class="pgt-samples" role="group" aria-label="任务示例">
          <span>试一试</span>
          <button type="button" data-pgt-sample="mixed">跨端任务</button>
          <button type="button" data-pgt-sample="web">网页</button>
          <button type="button" data-pgt-sample="device">鸿蒙</button>
          <button type="button" data-pgt-sample="desktop">桌面</button>
        </div>
      </div>
      <div class="pgt-tools" role="group" aria-label="可用工具">
        <b>可用工具</b>
        <label><input data-pgt="mcp" type="checkbox" checked>MCP</label>
        <label><input data-pgt="browser" type="checkbox" checked>Playwright</label>
        <label><input data-pgt="cli" type="checkbox" checked>Harmony Device CLI</label>
        <label><input data-pgt="desktop" type="checkbox" checked>桌面控件</label>
      </div>
      <div class="pgt-output" aria-live="polite" aria-atomic="true">
        <div class="pgt-summary"><strong>推荐步骤</strong><span data-pgt="count"></span></div>
        <div data-pgt="note"></div>
        <ol data-pgt="steps" aria-label="推荐步骤"></ol>
      </div>`;
    const get = (name) => root.querySelector('[data-pgt="' + name + '"]');
    const input = get("task"), platform = get("platform"), steps = get("steps"), note = get("note");
    const buttons = root.querySelectorAll("[data-pgt-sample]");
    const sample = (key) => key === "desktop" ? examples.desktop[platform.value] : examples[key];
    const preview = window.PaymentGoRouting;
    if (/^Win/i.test(navigator.platform)) platform.value = "win32";
    input.value = typeof task === "string" && task.trim() ? task : examples.mixed;

    function update() {
      for (const button of buttons) {
        button.setAttribute("aria-pressed", String(input.value === sample(button.dataset.pgtSample)));
      }
      const demo = preview.demoOptions(platform.value);
      const mcp = get("mcp").checked, desktop = get("desktop").checked;
      const tools = demo.tools.filter((name) => {
        if (name.startsWith("mcp__") && !mcp) return false;
        if (name === "browser_task") return get("browser").checked;
        if (name === "cua_run_code" || name === "cua" || name.startsWith("mcp__ok_use__")) return desktop;
        return true;
      });
      const result = preview.plan(input.value, { ...demo, tools, harmonyCLI: get("cli").checked });
      root.dataset.status = result.status;
      get("count").textContent = result.steps.length ? result.steps.length + " 步" : "";
      note.textContent = result.note || (result.steps.length ? "" : "输入具体任务，或选择一个示例。");
      note.hidden = !note.textContent;
      steps.replaceChildren(...result.steps.map(row));
    }

    for (const button of buttons) {
      button.onclick = () => {
        input.value = sample(button.dataset.pgtSample);
        update();
      };
    }
    input.oninput = update;
    root.onchange = (event) => {
      if (event.target === platform && Object.values(examples.desktop).includes(input.value)) {
        input.value = sample("desktop");
      }
      if (event.target !== input) update();
    };
    update();
    container.replaceChildren(root);
    return { dispose: () => root.remove() };
  }

  window.PaymentGoToolPlan = Object.freeze({ mount });
})();
