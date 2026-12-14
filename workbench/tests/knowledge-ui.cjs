const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { writeFile, readFile } = require("node:fs/promises");
const { createHash } = require("node:crypto");
async function run() {
  const b = await chromium.launch({ executablePath: process.env.PW_BIN });
  const p = await b.newPage({ offline: true, viewport: { width: 1440, height: 960 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) errors.push(m.text());
  });
  p.on("request", (r) => {
    if (!r.url().startsWith("file:") && !r.url().startsWith("blob:")) errors.push(r.url());
  });
  p.setDefaultTimeout(4200);
  const click = async (name, label = "", idx = 0) =>
    await p
      .locator('[data-action="' + name + '"]')
      .filter({ hasText: label })
      .nth(idx)
      .click();
  const f = (k) => p.locator('[data-field="' + k + '"]');
  const text = async () => p.locator(".content").innerText();
  const shot = async (name) => {
    await p.waitForTimeout(130);
    await p.screenshot({ path: resolve(__dirname, "../dist/" + name + ".png") });
  };
  try {
    await p.addInitScript(() => {
      window.wire = [];
      window.addEventListener("paymentgo:wire", (ev) => window.wire.push(...ev.detail));
    });
    await p.goto(pathToFileURL(resolve(__dirname, "../dist/PaymentGo.html")).href + "?wire=1");
    await click("delivery.detail", "PG-242");
    await click("delivery.tab", "需求工作区");
    assert.match(await p.locator("dialog").innerText(), /业务本体 · OWL/);
    await click("knowledge.view", "查看本体");
    await shot("ontology");
    assert.match(await text(), /发券流水/);
    await p.locator('.onto-map [data-action="onto.class"]').filter({ hasText: "发券流水" }).click();
    await f("onto.query").fill("Claim");
    assert.equal(await p.locator(".onto-class").count(), 1);
    await click("onto.class", "领取");
    const download = p.waitForEvent("download");
    await click("onto.export");
    const downloaded = await readFile(await (await download).path());
    assert.equal(downloaded.compare(await readFile(resolve(__dirname, "../ontology/paymentgo.ttl"))), 0);
    await click("onto.mode", "交互试算");
    for (const [name, decision] of [
      ["同次重试", "重复上报"],
      ["缺少发券回执", "待补证"],
      ["两笔独立流水", "疑似重复发券"],
    ]) {
      await click("onto.example", name);
      assert.ok((await text()).includes(decision));
    }
    await click("onto.mode", "证据核验");
    for (const [n, decision] of [
      [1, "重复上报"],
      [2, "待补证"],
      [3, "疑似重复发券"],
    ]) {
      await click("onto.turn", "第 " + n + " 轮");
      assert.ok((await p.locator(".onto-verdict").innerText()).includes(decision));
      if (n === 2) await shot("unknown");
    }
    await shot("proof");
    const reportDownload = p.waitForEvent("download");
    await click("onto.report");
    const json = JSON.parse(await readFile(await (await reportDownload).path(), "utf8"));
    assert.equal(
      json.source.sha256,
      createHash("sha256")
        .update(await readFile(resolve(__dirname, "../fixtures/runtime-replay.json")))
        .digest("hex"),
    );
    assert.ok(json.checks.every((row) => row.passed));
    assert.ok(json.runs.every((row) => !row.accepted));
    await click("replay.open", "查看本轮工具回执");
    assert.ok((await text()).includes("pg_coupon_check"));
    assert.ok((await text()).includes(json.runs[2].callId));
    await click("replay.open", "实录对话");
    assert.match(await text(), /缺少可用的核对结果/);
    await click("nav", "团队知识库");
    await click("case.switch", "团队案例");
    await click("case.select", "C42");
    assert.match(await text(), /专家经验 · 判断依据/);
    await shot("case-knowledge");
    await click("onto.map");
    assert.ok(await aDisabled());
    async function aDisabled() {
      return p.locator('[data-action="onto.map-save"]').isDisabled();
    }
    await click("bind.consent");
    const graphDownload = p.waitForEvent("download");
    await click("onto.map-save");
    await (await graphDownload).saveAs(resolve(__dirname, "../dist/C42-v2-OWL.zip"));
    await click("nav", "交付概览");
    await click("delivery.detail", "PG-242");
    await click("delivery.tab", "需求工作区");
    await p.locator('[data-action="bind.ask-remove"][aria-label*="交付与领券"]').click();
    await click("bind.detach");
    await p.locator('[data-action="bind.ask-remove"][aria-label*="支付与权益"]').click();
    await click("bind.detach");
    await click("tab.open", "对话");
    await f("thread").fill("PG-242 弱网领券两次请求，需要阻断吗");
    await click("thread.send");
    assert.doesNotMatch(await text(), /匹配到 C120|本体依据/);
    await click("nav", "交付概览");
    await click("delivery.detail", "PG-242");
    await click("delivery.tab", "需求工作区");
    for (const label of ["支付与权益核验", "交付与领券语义"]) {
      await click("bind.add", "绑定知识库");
      await click("bind.source", label);
      await click("bind.commit");
    }
    await click("tab.open", "对话");
    await f("thread").fill("PG-242 弱网领券两次请求，需要阻断吗");
    await click("thread.send");
    assert.match(await text(), /匹配到 C120/);
    assert.match(await text(), /本体依据/);
    assert.deepEqual(errors, []);
    await writeFile(
      resolve(__dirname, "../dist/knowledge-wire.json"),
      JSON.stringify(await p.evaluate(() => window.wire)),
    );
    console.log(
      "PASS real OWL export, active bindings, rule playback and drill-down to corresponding DSH call; no network",
    );
  } catch (e) {
    console.error(errors, (await text()).slice(-830));
    await shot("knowledge-failure");
    throw e;
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
