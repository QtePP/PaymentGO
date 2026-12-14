const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { writeFile } = require("node:fs/promises");
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.PW_BIN });
  const p = await browser.newPage({ offline: true, viewport: { width: 1440, height: 950 } });
  const errors = [];
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type())) errors.push(m.text());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith("file:")) errors.push("network");
  });
  p.setDefaultTimeout(3000);
  const find = (name, label = "") => p.locator('[data-action="' + name + '"]').filter({ hasText: label });
  const click = (name, label = "", n = 0) => find(name, label).nth(n).click();
  const input = (k) => p.locator('[data-field="' + k + '"]');
  const snap = async (n) => {
    await p.waitForTimeout(180);
    await p.screenshot({ path: resolve(__dirname, "../dist/" + n + ".png") });
  };
  try {
    await p.addInitScript(() => {
      window.wire = [];
      window.addEventListener("paymentgo:wire", (ev) => window.wire.push(...ev.detail));
    });
    await p.goto(pathToFileURL(resolve(__dirname, "../dist/PaymentGo.html")).href + "?wire=1");
    await click("delivery.detail", "PG-240");
    await snap("workspace-detail");
    assert.equal(await find("bind.expand").count(), 1);
    await click("bind.expand");
    await find("proto.variant").first().waitFor();
    await snap("attached");
    await click("delivery.tab", "需求工作区");
    await snap("bindings");
    await click("bind.add", "绑定代码库");
    await input("bind.label").fill("payment/checkout-lab");
    await input("bind.channel").selectOption("测试自动化");
    await input("bind.branch").fill("release/2.8");
    await input("bind.path").fill("tests/checkout");
    await click("bind.commit");
    await click("bind.add", "绑定知识库");
    await click("bind.source", "打点与运营经验");
    await click("bind.commit");
    await click("bind.ask");
    await click("thread.send");
    const body = () => p.locator(".content").innerText();
    assert.match(await body(), /checkout-lab/);
    assert.match(await body(), /打点与运营经验/);
    await click("nav", "交付概览");
    await click("delivery.detail", "PG-245");
    assert.equal(await find("bind.expand").count(), 0);
    await click("delivery.tab", "需求工作区");
    assert.doesNotMatch(await p.locator("dialog").innerText(), /checkout-lab|打点与运营经验/);
    await click("bind.add", "绑定原型");
    await input("bind.mode").selectOption("blocks");
    await click("bind.sample");
    await click("bind.commit");
    await click("delivery.tab", "概览");
    await click("bind.expand");
    await click("block.choose", "就地展开");
    await click("block.check", "覆盖折叠屏");
    assert.equal(await p.locator('.attached-prototype [role="checkbox"][aria-checked=true]').count(), 1);
    await snap("a2ui-bound");
    await p.reload();
    await click("delivery.detail", "PG-245");
    await click("bind.expand");
    assert.equal(await p.locator('.attached-prototype [role="checkbox"][aria-checked=true]').count(), 1);
    await click("delivery.tab", "需求工作区");
    await p
      .locator(".bind-group")
      .filter({ hasText: "绑定原型" })
      .locator('[data-action="bind.ask-remove"]')
      .click();
    await click("bind.detach");
    await click("delivery.tab", "概览");
    assert.equal(await find("bind.expand").count(), 0);
    await click("modal.close");
    await click("delivery.detail", "PG-240");
    await click("delivery.tab", "需求工作区");
    assert.match(await p.locator("dialog").innerText(), /checkout-lab/);
    await writeFile(
      resolve(__dirname, "../dist/binding-wire.json"),
      JSON.stringify(await p.evaluate(() => window.wire)),
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS scoped bindings, knowledge and branch retrieval, optional interactive prototypes, removal and refresh",
    );
  } catch (e) {
    console.error(errors, (await p.locator("body").innerText()).slice(-640));
    await snap("bind-failed");
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
