const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { writeFile, readFile } = require("node:fs/promises");
async function run() {
  const b = await chromium.launch({ executablePath: process.env.PW_BIN });
  const p = await b.newPage({ offline: true, viewport: { width: 1440, height: 940 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") errors.push(m.text());
  });
  p.on("request", (r) => {
    if (!r.url().startsWith("file:") && !r.url().startsWith("blob:")) errors.push(r.url());
  });
  p.setDefaultTimeout(4200);
  const a = (name, txt = "") => p.locator('[data-action="' + name + '"]').filter({ hasText: txt });
  const hit = async (name, txt = "", n = 0) => await a(name, txt).nth(n).click();
  const f = (k) => p.locator('[data-field="' + k + '"]');
  const shot = async (name) => {
    await p.waitForTimeout(150);
    await p.screenshot({ path: resolve(__dirname, "../dist/" + name + ".png") });
  };
  const session = () => p.locator(".session-info .mono").innerText();
  try {
    await p.addInitScript(() => {
      window.wire = [];
      window.addEventListener("paymentgo:wire", (ev) => window.wire.push(...ev.detail));
    });
    const page = pathToFileURL(resolve(__dirname, "../dist/PaymentGo.html")).href + "?wire=1";
    await p.goto(page);
    assert.equal(await p.locator(".dl-hot").count(), 3);
    assert.equal(await p.locator(".dl-axes").count(), 0);
    assert.equal(await a("portal.home").count(), 1);
    assert.equal(await p.locator(".req-card").count(), 48);
    await f("delivery.business").selectOption("服务分发");
    assert.equal(await p.locator(".req-card").count(), 10);
    const examples = p.locator(".req-card").filter({ hasText: /PG-(233|222|194)/ });
    assert.equal(await examples.count(), 3);
    await f("delivery.business").selectOption("支付业务");
    assert.equal(await p.locator(".req-card").count(), 15);
    assert.equal(await examples.count(), 0);
    assert.equal(await p.locator(".dl-count-number").innerText(), "2");
    await hit("delivery.focus");
    assert.equal(await p.locator(".req-card").count(), 2);
    await hit("delivery.detail", "PG-247");
    await hit("delivery.tab", "A2UI DSL");
    await hit("scene.sample", "版本取舍");
    await hit("scene.move", "", 1);
    const dl = p.waitForEvent("download");
    await hit("scene.export");
    const jsonl = await readFile(await (await dl).path(), "utf8");
    assert.equal(jsonl.trim().split("\n").length, 3);
    await writeFile(resolve(__dirname, "../dist/exported-panel.jsonl"), jsonl);
    await hit("scene.apply");
    await hit("block.choose", "底部半屏");
    await hit("block.check", "折叠屏");
    assert.equal(await p.locator(".ab-selected").count(), 1);
    await shot("dynamic-preview");
    await hit("delivery.tab", "A2UI DSL");
    await f("scene.editor").fill("{bad");
    await hit("scene.apply");
    assert.match(await p.locator("dialog").innerText(), /无法应用/);
    await hit("delivery.tab", "概览");
    assert.equal(await p.locator(".ab-selected").count(), 1);
    await hit("modal.close");
    await hit("delivery.detail", "PG-248");
    assert.equal(await p.locator(".ab-selected").count(), 0);
    await hit("modal.close");
    await hit("filter.clear");
    await hit("nav", "对话进度");
    await p.locator(".sf-link").filter({ hasText: "PG-247" }).first().click();
    const original = await session();
    assert.equal(await p.locator(".bubble").count(), 4);
    await f("thread").fill("保留在第一条会话的输入");
    await hit("thread.pick");
    await hit("thread.create", "新建本机会话");
    const next = await session();
    assert.notEqual(next, original);
    await f("thread").fill(
      JSON.stringify({
        标题: "夜班温度监测",
        小时值: [2, 6, 1, 5, 8],
        设备: [
          { 名称: "门口", 温度: 17 },
          { 名称: "窗边", 温度: 23 },
        ],
      }),
    );
    await hit("thread.send");
    await p.locator(".ab-table").first().waitFor();
    await p.locator(".ab-chart").first().waitFor();
    await hit("block.chart");
    await hit("block.sort");
    await hit("block.row", "窗边");
    assert.ok((await p.locator(".content").innerText()).includes("夜班温度监测"));
    await hit("nav", "对话进度");
    await shot("progress-active");
    const cards = p.locator(".sf-link").filter({ hasText: "PG-247" });
    assert.equal(await cards.count(), 2);
    await cards.filter({ hasText: "保留在第一条" }).click();
    assert.equal(await session(), original);
    assert.equal(await f("thread").inputValue(), "保留在第一条会话的输入");
    await hit("nav", "对话进度");
    await cards.filter({ hasText: "夜班温度" }).click();
    assert.equal(await session(), next);
    assert.equal(await p.locator(".ab-bars").count(), 1);
    assert.equal(await p.locator(".tab-label").filter({ hasText: "对话" }).count(), 2);
    await hit("nav", "交付概览");
    await hit("delivery.detail", "PG-247");
    await hit("delivery.tab", "A2UI DSL");
    await hit("scene.reset");
    await hit("delivery.accept");
    await hit("modal.close");
    assert.equal(await p.locator(".dl-count-number").innerText(), "2");
    await p.reload();
    assert.equal(await p.locator(".dl-count-number").innerText(), "2");
    await writeFile(
      resolve(__dirname, "../dist/generative-wire.json"),
      JSON.stringify(await p.evaluate(() => window.wire)),
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS 48 demands, filters and decisions, arbitrary data panels, interactive JSONL, preserved per-session identity and state",
    );
  } catch (e) {
    console.log(errors, (await p.locator("body").innerText()).slice(-740));
    await shot("gen-error");
    throw e;
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
