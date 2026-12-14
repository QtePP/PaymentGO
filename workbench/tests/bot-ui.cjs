/** Offline smoke against the shipped file only. No workspace, profile or service is opened. */
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");

const target = pathToFileURL(resolve(__dirname, "../dist/PaymentGo.html"));

async function openWorkbench(browser) {
  const page = await browser.newPage({ offline: true, viewport: { width: 1380, height: 850 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) errors.push(m.text());
  });
  page.on("request", (r) => {
    if (/^https?:/i.test(r.url())) errors.push("External request from the offline demo");
  });
  const button = (name, text) => {
    const locator = page.locator('button[data-action="' + name + '"]');
    return text ? locator.filter({ hasText: text }) : locator;
  };
  const click = (...args) => button(...args).click();
  const nav = (label) => page.locator(".rail").getByText(label, { exact: true }).click();
  const field = (name) => page.locator('[data-field="' + name + '"]');
  const has = async (selector, re) => assert.match(await page.locator(selector).innerText(), re);
  const absent = async (name) => assert.equal(await button(name).count(), 0, "Unexpected action " + name);
  await page.goto(target.href);
  await has(".rail .nav-line.active", /交付概览/);
  await has(".rail .my-profile", /宋宁/);
  return { page, button, click, nav, field, has, absent, errors };
}

async function serverRevision(browser) {
  const { page, button, click, nav, field, has, absent, errors } = await openWorkbench(browser);
  const panel = ".bp-remote";
  const version = (n) => has(panel, new RegExp("v" + n + " · PG-248"));
  const remote = async () => {
    await nav("WeLink 助手");
    await click("welink.channel", "服务器 Bot");
    await field("bot.we.choice").selectOption("BOT-01");
  };
  await remote();
  await version(1);
  await click("bot.we.power");
  await has(panel, /本机离线/);
  await click("bot.we.run");
  await has(".bp-welink", /接收人 · 沈越/);
  await has(panel, /BOT-01-R1 · v1/);
  await field("bot.we.chat").fill("以后日报加上失败重试");
  await click("bot.we.feedback", /^回复$/);
  await has(panel, /最多重试几次/);
  await click("bot.we.answer", "最多重试 2 次");
  await absent("bot.we.publish");
  await has(panel, /重试，最多 2 次/);
  await click("bot.we.chat");
  await version(1);
  await click("bot.we.configure");
  await click("bot.we.try");
  await has(panel, /BOT-01-R2 · v2/);
  await has(panel, /保留原始失败记录/);
  await absent("bot.we.publish");
  await click("bot.we.as");
  await click("bot.we.reply", "请补充明细");
  await has(panel, /WL-2-1/);
  await absent("bot.we.publish");

  // A double-click must not add a second receipt or publish the draft.
  await button("bot.we.reply", "确认收到").dblclick();
  await has(panel, /沈越 · WL-2-2/);
  await absent("bot.we.reply");
  assert.equal(await page.locator(".bp-response").filter({ hasText: "已记录确认" }).count(), 1);
  await click("bot.we.chat");
  await version(1);
  await click("bot.we.configure");
  await click("bot.we.publish", "上线 v2");
  await version(2);
  await has(panel, /失败最多重试 2 次/);
  await has(panel, /本机离线/);
  await click("bot.we.run");
  await has(panel, /BOT-01-R3 · v2/);
  await has(panel, /保留原始失败记录/);

  for (const width of [375, 768, 1380]) {
    await page.setViewportSize({ width, height: 815 });
    assert.equal(
      await page.locator(panel).evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      true,
      "Card overflow at " + width,
    );
  }

  await nav("运行中心");
  const rows = page.locator(".ops-task").filter({ hasText: "质量日报" });
  await click("ops.scope", "本机 Bot");
  assert.equal(await rows.count(), 0);
  await click("ops.scope", "服务器 Bot");
  assert.equal(await rows.count(), 3);
  for (const state of ["等待 WeLink 回复", "回复已确认", "旧版已失效"]) {
    assert.equal(await rows.filter({ hasText: state }).count(), 1, state);
  }
  await rows.filter({ hasText: "回复已确认" }).getByText("查看记录", { exact: true }).click();
  await has(".bp-main", /BOT-01-R2 · v2/);
  await has(".bp-main", /WL-2-2/);
  await click("bot.trace");
  await has(".bp-log", /WeLink 上线确认/);
  assert.equal(
    await page
      .locator(".bp-log")
      .getByText(/WL-2-2/)
      .count(),
    1,
  );
  await click("bot.card", "BOT-01-R1");
  await has(".bp-main", /旧版已失效/);
  await absent("bot.reply");
  await click("bot.select", "鸿蒙真机助手");
  await click("bot.run", "模拟触发");
  await has(".bp-main", /本机离线，已跳过/);
  await absent("bot.reply");

  await page.reload();
  await has(".rail .nav-line.active", /交付概览/);
  await has(".rail .my-profile", /宋宁/);
  await remote();
  await version(2);
  await has(panel, /本机离线/);
  assert.deepEqual(errors, []);
  await page.close();
}

async function createViaDialogue(browser) {
  const { page, button, click, nav, field, has, absent, errors } = await openWorkbench(browser);
  await nav("Bot 平台");
  assert.equal(await button("bot.select").count(), 5);
  await click("bot.new");
  await field("bot.input").fill("每天整理质量日报，把异常用例发给我");
  await click("bot.send");
  await absent("bot.try");
  await click("bot.answer", "PG-248");
  await click("bot.answer", "云龙 APITest");
  await click("bot.answer", "服务器");
  await click("bot.answer", "每天 09:00");
  await click("bot.answer", "发给我");
  await click("bot.fail");
  await click("bot.try");
  await has(".bp-main", /技能未就绪/);
  await absent("bot.publish");
  await click("bot.edit", "补齐技能");
  await click("bot.answer", "云龙 APITest");
  await click("bot.try");
  await has(".bp-welink", /接收人 · 宋宁/);
  await click("bot.reply", "确认收到");
  await click("bot.publish", "上线 v1");
  await has(".bp-main", /BOT-06/);
  await nav("WeLink 助手");
  await click("bot.card", "质量日报");
  await has(".bp-main", /BOT-06-R2 · v1/);
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_BIN });
  try {
    await serverRevision(browser);
    await createViaDialogue(browser);
    console.log(
      "Bot UI passed: offline PC, server WeLink v1 → v2, duplicate click, run history, scoped inbox, guided setup",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
