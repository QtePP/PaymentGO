/**
 * Offline Chromium UI comparison. Run after node build.mjs, optionally with PW_BIN set
 * to Chromium. node tests/latency.cjs > dist/latency.json retains the raw samples.
 * Use --samples 20 for a smoke check. One disposable context, no real portals or profiles.
 */
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { parseArgs } = require("node:util");
const { chromium } = require("playwright");

const { values } = parseArgs({ options: { samples: { type: "string", default: "100" } } });
const count = Number(values.samples);
assert.ok(Number.isInteger(count) && count >= 20 && count <= 2000, "--samples 应在 20 到 2000 之间");
const warmups = 6;
const entry = resolve(__dirname, "../dist/PaymentGo.html");
const url = pathToFileURL(entry).href;
const desktop = { width: 1366, height: 768 };
const small = { width: 1100, height: 700 };
const portals = ["WiseDevOps", "鸿蒙真机", "云服务", "埋点"];
const reqA = "PG-242";
const reqB = "PG-248";
const report = {
  scope: "仅测独立 HTML 的无头 Chromium UI。未测 Windows WebView2、原生窗口合成、企业门户与模型耗时。",
  method:
    "页面内合成点击或整段输入，到第二个 requestAnimationFrame 回调。resize 从页面收到 resize 事件起算。同步派发单列，均不含 Playwright 定位或等待。",
  units: "ms",
  percentile: "nearest rank，预热与失败样本不参与分位数计算",
  environment: {
    os: process.platform,
    arch: process.arch,
    node: process.version,
    playwright: require("playwright/package.json").version,
  },
  sha256: createHash("sha256").update(readFileSync(entry)).digest("hex"),
  setup: { viewport: desktop, resizeTo: small, requests: 48, portals, warmups, attemptsPerScenario: count },
  results: {},
  errors: [],
};
const round = (n) => Math.round(n * 100) / 100;
function percentiles(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (fraction) => (sorted.length ? round(sorted[Math.ceil(fraction * sorted.length) - 1]) : null);
  return { p50: rank(0.5), p95: rank(0.95), max: rank(1) };
}

// Deliberately time only the observable page, never a Playwright command round-trip.
// The second callback is a frame-boundary proxy. It cannot certify compositor presentation.
function instrument() {
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(performance.now())));
  const check = (condition, reason) => {
    if (!condition) throw Error(reason);
  };
  const tabs = () => [...document.querySelectorAll(".tabs-bar .tab-label")];
  const doc = () => document.querySelector('[data-field^="portal.find."]')?.dataset.field;
  const cards = () => document.querySelectorAll(".content .req-card");
  const assertPortal = ({ req, portal, tabCount, docId }) => {
    check(document.querySelector(".topbar").textContent.includes(req), "工作区编号不匹配");
    check(document.querySelector(".pt-url .mono")?.textContent.endsWith("/" + req), "当前页面地址未切换");
    check(document.querySelector(".current-tab .tab-label")?.textContent.includes(portal), "活动标签不匹配");
    check(document.querySelector(".pt-page h3")?.textContent === portal, "内容与标签不匹配");
    check(tabs().length === tabCount, "标签数不匹配");
    const field = document.querySelector('[data-field^="portal.find."]');
    check(field && !field.disabled && field.getBoundingClientRect().width > 0, "目标表单不可交互");
    check(!document.querySelector("dialog[open]"), "操作后弹窗未关闭");
    if (docId) check(doc() === docId, "文档未恢复");
  };
  function prepare({ kind, target }) {
    if (kind === "filter") {
      const search = document.querySelector('[data-field="search"]');
      check(search && search.value !== target, "筛选条件未改变");
      check(cards().length === (target ? 48 : 1), "筛选前需求行数异常");
      return {
        trigger() {
          search.value = target;
          search.dispatchEvent(new Event("input", { bubbles: true }));
        },
        verify() {
          const rows = cards();
          check(rows.length === (target ? 1 : 48), "筛选后需求行数异常");
          check(!target || rows[0].textContent.includes(target), "筛选后需求编号错误");
          check(document.querySelector('[data-field="search"]').value === target, "筛选框未更新");
        },
      };
    }
    if (kind === "detailOpen" || kind === "detailClose") {
      const opening = kind === "detailOpen";
      const dialog = () => document.querySelector("dialog[open]");
      const card = [...cards()].find((row) => row.querySelector(".dl-id")?.textContent === target);
      const item = opening ? card : dialog()?.querySelector('[data-action="modal.close"]');
      check(cards().length === 48 && item && !item.disabled, "详情测试的看板或控件不完整");
      if (opening) check(!dialog() && card.dataset.action === "delivery.detail", "需求详情已经打开或入口已变");
      else check(dialog()?.textContent.includes(target), "待关闭的详情不属于目标需求");
      return {
        trigger: () => item.click(),
        verify() {
          check(cards().length === 48, "需求明细操作后看板数据缺失");
          if (opening) {
            check(
              dialog()?.textContent.includes(target) &&
                dialog().querySelector('[data-action="delivery.tab"]')?.getClientRects().length,
              "目标详情未打开",
            );
          } else
            check(!dialog() && document.querySelector(".req-card")?.getClientRects().length, "未恢复交付概览");
        },
      };
    }
    const before = doc();
    let item;
    if (kind === "new") {
      item = [...document.querySelectorAll('dialog[open] [data-action="tab.open"]')].find(
        (b) => b.textContent === target.portal,
      );
      check(tabs().length === target.tabCount - 1, "新建前标签数异常");
    } else {
      item = tabs()[target.index];
      check(!item?.closest(".current-tab"), "已在目标标签");
    }
    check(item && !item.disabled && item.getClientRects().length, "找不到可用控件");
    return {
      trigger: () => item.click(),
      verify() {
        check(doc() !== before, "未切换文档");
        assertPortal(target);
      },
    };
  }
  window.uiBench = {
    frame,
    doc,
    async measure(step) {
      const { trigger, verify } = prepare(step);
      // Align with the same frame phase, excluding DOM lookups and target setup.
      await frame();
      const start = performance.now();
      trigger();
      const dispatched = performance.now();
      await frame();
      const end = await frame();
      verify();
      return { frameMs: end - start, dispatchMs: dispatched - start };
    },
    beginResize(size) {
      check(innerWidth !== size.width && cards().length === 48, "视口或初始内容不匹配");
      window.afterSize = new Promise((resolve) => {
        const changed = async () => {
          const start = performance.now();
          await frame();
          const end = await frame();
          const ok =
            innerWidth === size.width &&
            innerHeight === size.height &&
            cards().length === 48 &&
            document.querySelector(".content").getBoundingClientRect().right <= innerWidth + 1;
          clearTimeout(timer);
          resolve(ok ? { frameMs: end - start } : { error: "视口尺寸或需求布局不匹配" });
        };
        const timer = setTimeout(() => {
          removeEventListener("resize", changed);
          resolve({ error: "未收到 resize 或帧回调" });
        }, 3000);
        addEventListener("resize", changed, { once: true });
      });
    },
  };
}

async function scenario(name, run) {
  const failures = [],
    samples = [];
  for (let i = -warmups; i < count; i++) {
    try {
      const { frameMs, dispatchMs } = await run(i + warmups);
      assert.ok(Number.isFinite(frameMs) && frameMs >= 0);
      if (i >= 0)
        samples.push({
          i,
          frameMs: round(frameMs),
          ...(dispatchMs === undefined ? {} : { dispatchMs: round(dispatchMs) }),
        });
    } catch (error) {
      failures.push({ i, reason: error.message.split("\n")[0] });
      // Stop this series when its preconditions cannot be recovered. Never count missing runs as wins.
      if (i < 0 || failures.length >= 3) break;
    }
  }
  const result = {
    success: samples.length,
    failed: failures.filter((f) => f.i >= 0).length,
    warmupFailed: failures.filter((f) => f.i < 0).length,
    frameMs: percentiles(samples.map((s) => s.frameMs)),
    ...(samples[0]?.dispatchMs === undefined ? {} : { dispatchMs: percentiles(samples.map((s) => s.dispatchMs)) }),
    failures,
    samples,
  };
  result.unmeasured = count - result.success - result.failed;
  report.results[name] = result;
  if (failures.length) throw Error(name + " 首次失败 " + failures[0].reason);
}

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PW_BIN || undefined });
  try {
    report.environment.chromium = browser.version();
    const context = await browser.newContext({
      viewport: desktop,
      deviceScaleFactor: 1,
      locale: "zh-CN",
      offline: true,
      serviceWorkers: "block",
    });
    await context.route("**/*", (route) => {
      if (route.request().url() === url) return route.continue();
      report.errors.push("发现非预期请求 " + route.request().resourceType());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    page.on("pageerror", (error) => report.errors.push(error.message));
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) report.errors.push(message.text().slice(0, 150));
    });
    let navigations = 0;
    page.on("framenavigated", () => navigations++);
    await page.goto(url);
    await page.evaluate(instrument);
    const action = (name, root = page) => root.locator('[data-action="' + name + '"]');
    const active = page.locator(".current-tab");
    const tray = page.locator(".tabs-bar");
    const picker = page.locator("dialog[open]");
    const requests = () => action("nav", page.locator(".rail")).filter({ hasText: "交付概览" }).click();
    const openMenu = () => action("tab.new", tray).click();
    const dispatch = (step) => page.evaluate((args) => window.uiBench.measure(args), step);
    const doc = () => page.evaluate(() => window.uiBench.doc());
    const openPortal = async (portal) => {
      await openMenu();
      await action("tab.open", picker).filter({ hasText: portal }).click();
      assert.equal(await page.locator(".pt-page h3").innerText(), portal);
      const id = await doc();
      assert.ok(id);
      return id;
    };
    assert.equal(await page.locator(".req-card").count(), 48);
    await action("portal.home", page.locator(".rail")).click();
    const before = await action("tab.activate", tray).allTextContents();
    assert.equal(before.filter((label) => portals.includes(label)).length, 4);
    const knownIndexes = portals.map((p) => before.indexOf(p));
    const allDocs = [];
    for (const index of knownIndexes) {
      assert.ok(index >= 0);
      await action("tab.activate", tray).nth(index).click();
      const id = await doc();
      assert.ok(id);
      allDocs.push(id);
    }
    assert.equal(new Set(allDocs).size, 4);
    const tabTarget = (k, tabCount) => ({
      index: knownIndexes[k],
      req: reqA,
      portal: portals[k % 4],
      docId: allDocs[k],
      tabCount,
    });
    await scenario("tabSwitch4", (i) => dispatch({ kind: "switch", target: tabTarget(i % 4, before.length) }));
    await scenario("newPortal", async () => {
      await openMenu();
      const sample = await dispatch({
        kind: "new",
        target: { req: reqA, portal: "日志平台", tabCount: before.length + 1 },
      });
      await action("tab.close", active).click();
      assert.equal(await action("tab.activate", tray).count(), before.length);
      return sample;
    });
    // Repeat the four domains and switch by exact document ID, including overflowed tabs.
    for (let i = 4; i < 20; i++) {
      allDocs.push(await openPortal(portals[i % 4]));
      knownIndexes.push((await action("tab.activate", tray).count()) - 1);
    }
    assert.equal(new Set(allDocs).size, 20);
    await scenario("tabSwitch20", (i) =>
      dispatch({ kind: "switch", target: tabTarget((i * 7) % 20, before.length + 16) }),
    );
    await requests();
    for (const name of ["detailOpen", "detailClose"]) {
      await scenario(name, async (i) => {
        const target = i % 2 ? reqA : reqB;
        const open = await dispatch({ kind: "detailOpen", target });
        const close = await dispatch({ kind: "detailClose", target });
        return name === "detailOpen" ? open : close;
      });
    }
    await scenario("filter48To1", async (i) => {
      const sample = await dispatch({ kind: "filter", target: i % 2 ? reqA : reqB });
      await dispatch({ kind: "filter", target: "" });
      return sample;
    });
    await scenario("clear1To48", async (i) => {
      await dispatch({ kind: "filter", target: i % 2 ? reqA : reqB });
      return dispatch({ kind: "filter", target: "" });
    });
    await scenario("viewportResize48", async (i) => {
      const size = i % 2 ? desktop : small;
      await page.evaluate((size) => window.uiBench.beginResize(size), size);
      await page.setViewportSize(size);
      const result = await page.evaluate(() => window.afterSize);
      if (result.error) throw Error(result.error);
      return result;
    });
    report.navigations = navigations;
    assert.equal(navigations, 1, "操作期间发生额外页面导航");
    assert.equal(context.pages().length, 1);
    assert.equal(page.url(), url);
    assert.equal(
      createHash("sha256").update(readFileSync(entry)).digest("hex"),
      report.sha256,
      "测试期间 HTML 已更新，请复测",
    );
  } finally {
    await browser.close();
  }
}
main()
  .catch((error) => report.errors.push(error.message))
  .finally(() => {
    report.ok = !report.errors.length;
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  });
