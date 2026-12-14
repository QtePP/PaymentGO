// node tests/tool-plan.cjs <PaymentGo.html> <PaymentGo-负一屏.html>
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const [main = "PaymentGo.html", delivery = "delivery/PaymentGo-负一屏.html"] = process.argv.slice(2);
const panel = (page) => page.locator(".pgt-plan:visible");
const field = (page, key) => panel(page).locator('[data-pgt="' + key + '"]');
const names = async (page) => (await field(page, "steps").locator("code").allTextContents()).join(" ");
const state = (page) => panel(page).getAttribute("data-status");
const sample = (page, key) => panel(page).locator('[data-pgt-sample="' + key + '"]').click();

async function checkPanel(page) {
  await panel(page).waitFor();
  assert.equal(await state(page), "ready");
  const initial = await names(page);
  for (const name of ["browser_task", "mcp__harmony_device__layout", "bash"]) {
    assert.ok(initial.includes(name), "Missing " + name + " in " + initial);
  }
  const task = field(page, "task");
  await task.fill("查看云龙 APITest 执行结果");
  assert.equal(await names(page), "mcp__yunlong__read_status");
  await field(page, "mcp").uncheck();
  assert.equal(await state(page), "blocked");
  assert.doesNotMatch(await names(page), /browser_task|cua_run_code/);
  await field(page, "mcp").check();
  await task.fill("读取当前门户标签的状态");
  assert.equal(await names(page), "readStatus");
  await task.fill("在当前门户标签点击提交");
  assert.equal(await state(page), "blocked");
  assert.equal(await names(page), "");

  await task.fill("读取 https://example.org/help 的网页正文并总结");
  assert.match(await names(page), /web_fetch/);
  assert.doesNotMatch(await names(page), /browser_task|cua_run_code/);

  await sample(page, "web");
  assert.match(await names(page), /browser_task/);
  await field(page, "browser").uncheck();
  assert.equal(await state(page), "blocked");
  assert.doesNotMatch(await names(page), /cua_run_code/);
  await field(page, "browser").check();
  assert.equal(await state(page), "ready");

  await sample(page, "device");
  assert.match(await names(page), /mcp__harmony_device__layout/);
  await field(page, "mcp").uncheck();
  assert.match(await field(page, "steps").innerText(), /harmony-device/i);
  assert.doesNotMatch(await names(page), /mcp__/);
  await field(page, "cli").uncheck();
  assert.equal(await state(page), "blocked");
  await field(page, "mcp").check();
  assert.equal(await state(page), "ready");

  await field(page, "platform").selectOption("darwin");
  await sample(page, "desktop");
  assert.match(await task.inputValue(), /访达/);
  assert.match(await names(page), /cua_run_code/);
  await field(page, "desktop").uncheck();
  assert.equal(await state(page), "blocked");
  await field(page, "desktop").check();
  await field(page, "platform").selectOption("win32");
  assert.match(await task.inputValue(), /Windows/);
  assert.equal(await state(page), "ready");
  assert.doesNotMatch(await field(page, "steps").innerText(), /访达/);

  await task.fill("手动关闭了浏览器，请停止操作，不要再打开网页");
  assert.notEqual(await state(page), "ready");
  assert.equal(await field(page, "steps").locator("li").count(), 0);
  assert.ok((await field(page, "note").innerText()).trim());
  // A pasted markup fragment stays plain text and cannot create DOM nodes.
  const markup = '打开网页并点击查看报告 </textarea><b id="pg-untrusted">标签</b>';
  await task.fill(markup);
  assert.equal(await task.inputValue(), markup);
  assert.equal(await page.locator("#pg-untrusted").count(), 0);
  await sample(page, "mixed");
  assert.equal(await names(page), initial);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await panel(page).evaluate((root) => ({
      window: document.documentElement.scrollWidth - innerWidth,
      panel: root.scrollWidth - root.clientWidth,
    }));
    assert.ok(overflow.window <= 1 && overflow.panel <= 1, width + "px overflow " + JSON.stringify(overflow));
  }
}

async function scenario(browser, file, entry) {
  const errors = [];
  const context = await browser.newContext({ locale: "zh-CN", viewport: { width: 1440, height: 900 } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => errors.push(e.message));
    context.on("page", () => errors.push("Unexpected window during offline preview"));
    await context.route(/^https?:/, (route) => {
      errors.push("External request during offline preview");
      return route.abort();
    });
    const url = pathToFileURL(path.resolve(file)).href;
    await page.goto(url + "#" + entry);
    if (file === main) {
      await page.locator("[data-pick=lead]").click();
      await page.locator("[data-member=enter]").click();
    }
    if (entry === "tools") await checkPanel(page);
    else {
      const goal = page.locator("#goal");
      const request = "打开网页点击查看报告";
      await goal.fill(request);
      await goal.press("Enter");
      await panel(page).waitFor();
      assert.equal(await field(page, "task").inputValue(), request);
      assert.match(await names(page), /browser_task/);
      await page.locator("[data-page=super]").click();
      await goal.fill("/prototype 支付结果");
      await goal.press("Enter");
      await page.locator("#prototype-chat iframe:visible").waitFor();
      assert.equal(await panel(page).count(), 0);
      await page.locator("[data-page=super]").click();
      await goal.fill("核验 ST-482 弱网领券");
      await goal.press("Enter");
      await page.locator('[data-act="cmd:start"]:visible').waitFor();
      assert.equal(await panel(page).count(), 0);
    }
    assert.deepEqual(errors, []);
    console.log("PASS", path.basename(file), "#" + entry);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PW_BIN || undefined });
  try {
    await scenario(browser, main, "tools");
    await scenario(browser, delivery, "tools");
    await scenario(browser, main, "super");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
