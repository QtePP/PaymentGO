const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  path = require("path"),
  { pathToFileURL } = require("url");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_BIN });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 910 }, offline: true });
    p.setDefaultTimeout(3000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 140));
    });
    const click = (a) =>
      p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .click();
    const shot = (name) => p.screenshot({ path: "dist/" + name + ".png" });
    await p.goto(pathToFileURL(path.resolve(__dirname, "dist/PaymentGo-协作工作台.html")).href);
    await shot("board");
    assert.equal(await p.locator(".card").count(), 48);
    await click("version:6.4.0");
    assert.equal(await p.locator(".card").count(), 12);
    await click("version:");
    await click("filter:block");
    assert.equal(await p.locator(".card").count(), 6);
    await click("filter:");
    await p.selectOption("#service", "wallet");
    await p.fill("#search", "限额");
    assert.equal(await p.locator(".card").count(), 1);
    await p.selectOption("#service", "");
    await p
      .locator(".stack")
      .first()
      .evaluate((n) => (n.scrollTop = 260));
    await click("open:SR-DEMO-217");
    await click("close");
    await p
      .locator(".stack")
      .first()
      .evaluate((n) => (n.scrollTop = 250));
    await click("route:bots");
    const bot = p.frameLocator("#frame-bot");
    await bot.locator(".pb-banner").waitFor();
    await shot("bots");
    await bot.locator('[data-do="botFilter:2"]').click();
    await bot.locator('.pb-banner [data-do="power"]').click();
    await bot.locator('[data-do="traceOpen"]').click();
    await bot.locator('[data-do="traceHold"]').click();
    await bot.locator('[data-do="traceTick"]').first().click();
    await bot.locator('[data-do="traceResume"]').waitFor();
    await shot("paused");
    await bot.locator('[data-do="traceResume"]').click();
    await click("route:models");
    await click("model:1");
    await shot("models");
    await click("route:board");
    await click("filter:todo");
    assert.equal(await p.locator(".card").count(), 6);
    await click("open:SR-DEMO-217");
    await shot("drawer");
    await click("tab:proto");
    await shot("proto");
    await click("tab:docs");
    await click("legacyDoc:qa");
    await p.frameLocator("#full").locator(".proof-pair").waitFor();
    await click("close");
    await click("import");
    await p.check('input[value="AR-DEMO-620"]');
    await shot("import");
    await click("confirmImport");
    assert.equal(await p.locator(".card").count(), 49);
    await click("new");
    await shot("create");
    await click("create:proto");
    await p.selectOption("[name=svc]", "pay");
    await p.fill("[name=title]", "转账提醒");
    await p.fill("[name=goal]", "展示到账时效");
    await click("outline");
    await p.click("#editor button[type=submit]");
    await p.locator(".pgp-stage iframe").waitFor();
    const frame = p.frameLocator(".pgp-stage iframe");
    await frame.locator("#offline").check();
    await frame.locator(".offline").waitFor();
    await click("attach");
    assert.match(await p.locator("#attached").innerText(), /已保存/);
    await shot("saved");
    await click("close");
    await p.reload();
    assert.equal(await p.locator(".card").count(), 50);
    await click("open:PG-001");
    await click("tab:docs");
    await click("material:se");
    await p.fill("#material textarea", "接口设计评审");
    await p.click("#material .blue");
    assert.match(await p.locator("dialog").innerText(), /接口设计评审/);
    await click("tab:proto");
    assert.match(await p.locator("#attached").innerText(), /已存档/);
    await click("tab:prd");
    const download = p.waitForEvent("download");
    await click("brief");
    assert.equal((await download).suggestedFilename(), "PG-001-PRD.md");
    await click("move");
    await p.selectOption("[name=stage]", "4");
    await p.click("#moveForm .blue");
    assert.match(await p.locator("#warning").innerText(), /测试/);
    await p.selectOption("[name=stage]", "1");
    await p.click("#moveForm .blue");
    assert.equal(await p.locator(".l1 [data-id=PG-001]").count(), 1);
    await click("route:mine");
    await p.locator(".task").first().click();
    await click("mark");
    assert.equal(await p.locator(".task").count(), 5);
    await click("route:models");
    assert.match(await p.locator(".summary").innerText(), /CodeAgent/);
    assert.ok(await p.locator('[data-a="model:4"]').isDisabled());
    await click("route:board");
    await click("import");
    assert.ok(await p.locator('input[value="AR-DEMO-620"]').isDisabled());
    await click("close");
    await click("new");
    await p.fill("[name=title]", "到账提醒");
    await p.fill("[name=goal]", "显示到账时间");
    await click("outline");
    await p.click("#editor button[type=submit]");
    assert.match(await p.locator("dialog").innerText(), /用户目标/);
    await click("close");
    await click("open:PG-002");
    await click("block");
    await p.fill("[name=reason]", "等待接口");
    await p.click("#blockForm .blue");
    await click("open:PG-002");
    await click("move");
    await p.fill("[name=note]", "已补齐");
    await p.click("#moveForm .blue");
    await click("open:AR-DEMO-311");
    await click("move");
    await p.check("[name=confirmed]");
    await p.click("#moveForm .blue");
    assert.equal(await p.locator(".l4 [data-id=AR-DEMO-311]").count(), 1);
    await p.locator(".l0 .stack").evaluate((n) => (n.scrollTop = 210));
    const offset = await p.locator(".l0 .stack").evaluate((n) => n.scrollTop);
    await click("route:models");
    await click("route:board");
    assert.equal(await p.locator(".l0 .stack").evaluate((n) => n.scrollTop), offset);
    await click("route:more");
    await click("legacy");
    await p.frameLocator("#full").locator("[data-member=enter]").click();
    await p.frameLocator("#full").locator("[data-page=super]").waitFor();
    await click("close");
    await click("route:board");
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("mobile");
    assert.deepEqual(errors, []);
    console.log("passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
