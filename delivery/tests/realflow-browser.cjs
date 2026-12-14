/** Offline sample, then an isolated loopback service fed exclusively by test fixtures. */
const { chromium } = require("playwright");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const dist = path.resolve(process.argv[2] || "dist");
const entry = path.join(dist, "PaymentGo-终端云服务.html");
const probe = fs.readFileSync(path.resolve(__dirname, "../realflow/view-probe.js"), "utf8");
(async () => {
  const { createMemoryServer } = await import("../memory/server.mjs");
  const { contractFixture } = await import("./realflow-fixture.mjs");
  const { flowSample } = await import("../realflow/sample.mjs");
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "flow-browser-"));
  let read = () => ({ state: "unconfigured" }),
    resolveLate;
  const server = createMemoryServer({
    home,
    html: fs.readFileSync(entry, "utf8"),
    readWiseDevOps: () => read(),
  });
  const base = await server.start();
  const b = await chromium.launch(process.env.PW_BIN ? { executablePath: process.env.PW_BIN } : {});
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, permissions: [] });
    p.setDefaultTimeout(5000);
    const errors = [],
      outbound = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (r.url().startsWith("http") && !r.url().startsWith(base + "/")) outbound.push(r.url());
    });
    await p.addInitScript(() => {
      window.captureAttempts = 0;
      if (navigator.mediaDevices)
        for (const k of ["getUserMedia", "getDisplayMedia"]) {
          Object.defineProperty(navigator.mediaDevices, k, {
            value: () => {
              window.captureAttempts++;
              throw Error("capture disabled");
            },
          });
        }
    });
    const screen = async (name) => {
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, name);
      if (process.env.FLOW_SHOTS)
        await p.screenshot({ path: path.join(process.env.FLOW_SHOTS, name + ".png") });
    };
    const click = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .click();
    const title = (msg) => p.getByRole("heading", { name: msg, exact: true }).first().waitFor();
    const expectNumber = async (sel, n) => assert.equal(await p.locator(sel).count(), n, sel);
    const bench = async (label, n) => {
      await p.evaluate(probe);
      await p.waitForFunction(() => window.paymentGoViewProbe?.state !== "running", null, { timeout: 30000 });
      const { samples, ...result } = await p.evaluate(() => window.paymentGoViewProbe);
      assert.equal(result.state, "complete", result.reason);
      assert.equal(result.sameDocument, true);
      assert.equal(result.navigations, 1);
      assert.equal(samples.length, n);
      assert.equal(await p.evaluate(() => window.captureAttempts), 0);
      console.log(label, b.version(), samples.length, result);
      if (process.env.FLOW_SHOTS)
        fs.writeFileSync(
          path.join(process.env.FLOW_SHOTS, label + ".json"),
          JSON.stringify({ ...result, samples }, null, 2) + "\n",
        );
    };
    const choose = async (kind, id) => {
      await click("scope:" + kind);
      await click("choose:" + id);
      await expectNumber("#scope-picker:popover-open", 0);
    };
    const selected = async (service, id, module) => {
      assert.equal(await p.locator("#scope-service .scope-value").textContent(), service);
      assert.equal(await p.locator("#scope-requirement .scope-value").textContent(), id);
      assert.equal(await p.locator("nav [aria-current=page]").getAttribute("data-do"), "page:" + module);
    };
    const ticket = "SR-DEMO-217",
      commute = "通勤路况服务";
    const url = pathToFileURL(entry).href;
    await p.goto(url);
    await title(/^通勤路况卡片/);
    await selected(commute, ticket, "home");
    await expectNumber("nav [data-do^='page:']", 13);
    await expectNumber(".members button", 5);
    await expectNumber(".phone, .matrix", 2);
    await screen("home");
    await click("scope:service");
    await expectNumber(".scope-option", 8);
    await screen("service-picker");
    await click("scope:service");
    await expectNumber("#scope-picker:popover-open", 0);
    await click("scope:service");
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => document.activeElement.id), "scope-service");
    await click("scope:requirement");
    await screen("requirement-picker");
    await p.fill("#scope-picker input", "no-such-ticket");
    await expectNumber(".scope-option", 0);
    await p.mouse.click(1160, 540);
    await expectNumber("#scope-picker:popover-open", 0);
    await selected(commute, ticket, "home");
    await choose("service", "cards");
    await selected("负一屏卡片", ticket, "home");
    assert.match(await p.locator(".scope-caption").innerText(), /负一屏卡片 · ArkTS/);
    await choose("service", "commute");
    await p.locator("#slider").press("ArrowRight");
    await click("page:stories");
    await click("filter:ark");
    await click("scope:requirement");
    await p.fill("#scope-picker input", "304");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    await selected(commute, "AR-DEMO-304", "stories");
    assert.match(await p.locator(".board").innerText(), /路线去重/);
    await choose("service", "wallet");
    await selected("钱包卡包", "SR-DEMO-252", "stories");
    await expectNumber(".scope-story", 2);
    await screen("wallet-stories");
    await click("scope-filter:java");
    await expectNumber(".scope-story", 1);
    await choose("service", "commute");
    await selected(commute, "AR-DEMO-304", "stories");
    await choose("requirement", ticket);
    await selected(commute, ticket, "stories");
    assert.equal(await p.locator(".filters .picked").innerText(), "ArkTS");
    await click("page:home");
    assert.equal(await p.locator("#slider").inputValue(), "5");
    await click("page:prd");
    await choose("requirement", "SR-DEMO-252");
    await selected("钱包卡包", "SR-DEMO-252", "prd");
    assert.match(await p.locator("#workspace-view").innerText(), /零额度/);
    await screen("wallet-prd");
    await click("page:stories");
    await expectNumber(".scope-story", 1);
    await p.reload();
    await selected("钱包卡包", "SR-DEMO-252", "stories");
    await click("page:qa");
    assert.doesNotMatch(await p.locator("main").innerText(), /TC-2|通勤路况|目标断言回读/);
    await choose("requirement", ticket);
    await selected(commute, ticket, "qa");
    await expectNumber(".proof-pair", 1);
    await click("page:helper");
    const draft = p.getByRole("textbox", { name: "原型对话输入框" });
    await draft.fill("通勤草稿");
    await choose("service", "wallet");
    assert.equal(await draft.inputValue(), "");
    await draft.fill("钱包草稿");
    await choose("service", "commute");
    assert.equal(await draft.inputValue(), "通勤草稿");
    await choose("service", "wallet");
    assert.equal(await draft.inputValue(), "钱包草稿");
    await click("page:tools");
    const input = p.locator("[data-pgt=task]");
    await input.fill("钱包工具输入");
    await choose("service", "commute");
    assert.doesNotMatch(await input.inputValue(), /钱包/);
    await choose("service", "wallet");
    assert.equal(await input.inputValue(), "钱包工具输入");
    await click("page:home");
    await choose("requirement", "SR-DEMO-261");
    await selected("全部服务", "SR-DEMO-261", "home");
    await expectNumber('[data-do="scope-doc:0"]', 0);
    await choose("service", "commute");
    await selected(commute, ticket, "home");
    for (const width of [1440, 1280, 1121, 1024, 921, 768, 650, 390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await screen("home-" + width);
      await click("scope:requirement");
      const r = await p.locator("#scope-picker").boundingBox();
      assert.ok(
        r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= 844,
        "picker fits " + width,
      );
      await click("choose:SR-DEMO-226");
      await selected(commute, "SR-DEMO-226", "home");
      await screen("requirement-" + width);
      await choose("requirement", ticket);
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    const modules = await p
      .locator("nav [data-do^='page:']")
      .evaluateAll((rows) => rows.map((row) => row.dataset.do));
    const repeat = async (name) => {
      await click(name);
      const role = await p.locator(".members .current").innerText();
      for (const { id } of [...flowSample().items.slice(1), { id: ticket }]) {
        await choose("requirement", id);
        assert.equal(await p.locator("nav [aria-current=page]").getAttribute("data-do"), name);
        assert.equal(await p.locator(".members .current").innerText(), role);
        assert.equal(await p.locator("#scope-requirement .scope-value").textContent(), id);
        const body = await p.locator("main").innerText();
        assert.doesNotMatch(body, /undefined|NaN|\[object Object\]/);
        if (id !== ticket) {
          assert.match(body, new RegExp(id));
          assert.doesNotMatch(body, /通勤草稿|SR-DEMO-217.*待产品决策/);
        }
      }
    };
    for (const name of modules) await repeat(name);
    console.log(modules.length * flowSample().items.length, "module and requirement combinations checked");
    await click("page:home");
    await bench("offline", 65);
    await p.goto(base);
    await title("尚未接入 WiseDevOps");
    await expectNumber(".members,.phone,.scope-story", 0);
    const refresh = async (provider, heading) => {
      read = provider;
      await click("scope-refresh");
      await title(heading);
    };
    await refresh(() => ({ state: "stale", items: contractFixture().items }), "WiseDevOps 未登录");
    await screen("signin");
    await p.evaluate(() => {
      window.sent = [];
      window.chrome ??= {};
      Object.defineProperty(window.chrome, "webview", { value: { postMessage: (v) => window.sent.push(v) } });
    });
    await click("scope-portal:wisedevops");
    assert.deepEqual(await p.evaluate(() => window.sent), [
      { type: "paymentgo.portal.open", version: 1, portalId: "wisedevops" },
    ]);
    await title("WiseDevOps 未登录");
    await refresh(() => flowSample(), "无法核实数据来源或内容");
    await refresh(() => contractFixture(), /^联调验证/);
    await choose("service", "edge");
    await selected("联调端", "SR123", "home");
    await click("page:se");
    await click("scope-doc:0");
    await title("SE 方案");
    await click("close");
    await refresh(() => ({ state: "blocked" }), "当前身份无权读取");
    assert.doesNotMatch(await p.locator("#root").innerText(), /通勤路况服务|联调端|联调验证|DEMO-217/);
    await refresh(() => {
      const packet = contractFixture();
      packet.expiresAt = new Date(Date.now() + 1400).toISOString();
      return packet;
    }, /^联调验证/);
    await click("scope-doc:0");
    await title("数据已过期");
    await expectNumber("dialog[open], .scope-detail", 0);
    await refresh(() => {
      const packet = contractFixture();
      Object.assign(packet, { scope: "todo", services: [], todoCount: 4 });
      Object.assign(packet.items[0], {
        stage: null,
        serviceIds: [],
        artifacts: [],
        title: "联调检查 <em>标题</em>",
      });
      return packet;
    }, /^联调检查/);
    await expectNumber(".notice", 1);
    await expectNumber("h1 em", 0);
    await screen("todo");
    await refresh(() => ({ ...contractFixture(), services: [], items: [] }), "暂无关联需求");
    read = () =>
      new Promise((resolve) => {
        resolveLate = resolve;
      });
    await click("scope-refresh");
    await title("正在读取 WiseDevOps");
    for (let tries = 0; !resolveLate && tries < 100; tries++)
      await new Promise((resolve) => setTimeout(resolve, 10));
    assert.ok(resolveLate);
    await refresh(() => ({ state: "unauthenticated" }), "未登录 WiseDevOps");
    const late = p.waitForResponse((r) => r.url().endsWith("/v1/wisedevops/board"));
    resolveLate(contractFixture());
    await late;
    await title("未登录 WiseDevOps");
    await expectNumber(".scope-detail", 0);
    await refresh(() => contractFixture(), /^联调验证/);
    await bench("loopback", 65);
    assert.deepEqual(errors, []);
    assert.deepEqual(outbound, []);
    console.log(
      "Original shell, scoped content, linked selection, draft isolation, keyboard, stale and late responses passed.",
    );
  } finally {
    await b.close();
    await server.close();
    fs.rmSync(home, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
