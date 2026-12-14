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
    await p.goto(pathToFileURL(entry).href);
    await title("服务目录");
    await expectNumber(".rf-item", 7);
    await expectNumber('[data-do^="role:"], [data-do="roles"]', 0);
    await screen("services");
    await click("flow-scope:commute");
    await expectNumber(".rf-subject", 3);
    await click("flow-ticket:SR-DEMO-217");
    await expectNumber(".rf-doc", 8);
    await screen("detail");
    await click("flow-jump:cards");
    assert.equal(await p.locator(".rf-info h2").innerText(), "负一屏卡片");
    await expectNumber(".rf-task", 4);
    await p.selectOption("#rf-area", "钱包");
    await expectNumber(".rf-item", 1);
    await click("flow-view:requirements");
    await expectNumber(".rf-subject", 1);
    await p.selectOption("#rf-area", "");
    await expectNumber(".rf-subject", 8);
    await screen("requirements");
    await click("flow-filter:blocked");
    await expectNumber(".rf-subject", 2);
    await click("flow-filter:review");
    await expectNumber(".rf-subject", 3);
    await expectNumber('[data-do="flow-ticket:SR-DEMO-217"] .rf-blocked', 1);
    await click("flow-filter:unlinked");
    await expectNumber(".rf-subject", 1);
    await click("flow-filter:");
    await p.fill("#rf-search", "sr-demo-226");
    await expectNumber(".rf-subject", 1);
    await p.fill("#rf-search", "无此单号");
    await title("没有匹配的结果");
    await click("flow-all");
    await expectNumber(".rf-subject", 8);
    for (const w of [1280, 1121, 1024, 871, 768, 390, 320]) {
      await p.setViewportSize({ width: w, height: 844 });
      await screen("requirements-" + w);
      await click("flow-view:services");
      await screen("services-" + w);
      assert.ok(
        await p.locator(".rf-item[aria-pressed=true]").evaluate((e) => {
          const r = e.getBoundingClientRect(),
            parent = e.parentElement.getBoundingClientRect();
          return r.left >= parent.left - 1 && r.right <= parent.right + 1;
        }),
        "Selected service must stay visible",
      );
      await click("flow-view:requirements");
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    await click("flow-portal:wisedevops");
    await title("WiseDevOps");
    await click("close");
    await bench("service-requirement", 100);
    await click("page:memory");
    await title(/^工作记忆/);
    await click("flow-home");
    await title("需求看板");
    await p.goto(pathToFileURL(path.join(dist, "PaymentGo-负一屏.html")).href);
    await bench("offline", 65);
    await p.goto(base);
    await title("尚未接入 WiseDevOps");
    await expectNumber(".rf-item,.rf-subject,.members", 0);
    const refresh = async (provider, heading) => {
      read = provider;
      await click("flow-refresh");
      await title(heading);
    };
    await refresh(() => ({ state: "stale", items: contractFixture().items }), "WiseDevOps 未登录");
    await screen("signin");
    await expectNumber(".rf-item,.rf-subject,.members", 0);
    await p.evaluate(() => {
      window.sent = [];
      window.chrome ??= {};
      Object.defineProperty(window.chrome, "webview", { value: { postMessage: (v) => window.sent.push(v) } });
    });
    await click("flow-portal:wisedevops");
    assert.deepEqual(await p.evaluate(() => window.sent), [
      { type: "paymentgo.portal.open", version: 1, portalId: "wisedevops" },
    ]);
    await title("WiseDevOps 未登录");
    await refresh(() => flowSample(), "无法核实数据来源或内容");
    await refresh(() => contractFixture(), "联调端");
    await expectNumber(".rf-item", 2);
    await click("flow-ticket:SR123");
    await title("联调验证");
    await click("close");
    await refresh(() => ({ state: "blocked" }), "当前身份无权读取");
    assert.doesNotMatch(await p.locator("#root").innerText(), /通勤路况服务|联调端|联调验证|DEMO-217/);
    await refresh(() => {
      const packet = contractFixture();
      packet.expiresAt = new Date(Date.now() + 1200).toISOString();
      return packet;
    }, "联调端");
    await click("flow-ticket:SR123");
    await title("数据已过期");
    await expectNumber("dialog[open],.rf-item,.rf-doc", 0);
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
    }, "需求看板");
    await p.locator(".rf-limit").waitFor();
    await expectNumber(".rf-subject", 1);
    await expectNumber(".rf-subject em,.rf-ready", 0);
    await screen("todo");
    await refresh(() => ({ ...contractFixture(), services: [], items: [] }), "当前范围没有 SR 或 AR");
    await expectNumber(".rf-item,.rf-subject", 0);
    read = () =>
      new Promise((resolve) => {
        resolveLate = resolve;
      });
    await click("flow-refresh");
    await title("正在读取 WiseDevOps");
    for (let attempts = 0; !resolveLate && attempts < 100; attempts++)
      await new Promise((resolve) => setTimeout(resolve, 10));
    assert.ok(resolveLate);
    await click("page:memory");
    await title(/^工作记忆/);
    const late = p.waitForResponse((r) => r.url().endsWith("/v1/wisedevops/board"));
    resolveLate(contractFixture());
    await late;
    await expectNumber(".rf-item,.rf-subject", 0);
    await bench("loopback", 65);

    read = () => ({ state: "unauthenticated" });
    await click("flow-home");
    await title("未登录 WiseDevOps");
    await expectNumber(".rf-item,.rf-subject", 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(outbound, []);
    console.log(
      "Service and requirement views, portal request, stale, invalid, empty and late data checked.",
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
