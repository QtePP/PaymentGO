const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { readFile, writeFile } = require("node:fs/promises");
const { unzipSync } = require("fflate");
async function main() {
  const chrome = await chromium.launch({ executablePath: process.env.PW_BIN });
  try {
    const p = await chrome.newPage({
      offline: true,
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("console", (e) => {
      if (["error", "warning"].includes(e.type())) {
        console.warn(e.text());
        errors.push(e.text());
      }
    });
    p.on("request", (r) => {
      if (!r.url().startsWith("file:") && !r.url().startsWith("blob:")) errors.push(r.url());
    });
    p.setDefaultTimeout(4500);
    const a = (name, label = "") => p.locator('[data-action="' + name + '"]').filter({ hasText: label });
    const click = (name, label = "", i = 0) => a(name, label).nth(i).click();
    const f = (name) => p.locator('[data-field="' + name + '"]');
    const content = () => p.locator(".content").innerText();
    const has = async (t) => assert.match(await content(), t);
    const shot = async (name) => p.screenshot({ path: resolve(__dirname, "../dist/" + name + ".png") });
    const pane = async (name) => {
      await click("tab.new");
      await p.locator('dialog [data-action="tab.open"]').filter({ hasText: name }).first().click();
    };
    const sessionId = () => p.locator(".session-info .mono").innerText();
    await p.addInitScript(() => {
      window.messages = [];
      window.addEventListener("paymentgo:wire", (evt) => window.messages.push(...evt.detail));
    });
    await p.goto(pathToFileURL(resolve(__dirname, "../dist/PaymentGo.html")).href + "?wire=1");
    await click("members");
    await click("logout");
    await click("login.select", "沈越");
    await click("login.enter");
    await click("nav", "我的待办");
    await click("issue.direct", "查看安排");
    await f("device.mode").selectOption("grid");
    await f("device.scenario").selectOption("duplicate");
    await click("device.send");
    await click("device.finish");
    await has(/漏报/);
    await has(/重报/);
    assert.equal(await a("device.toReview").count(), 0);
    await shot("mobile-telemetry");
    await click("device.clear");
    await f("device.mode").selectOption("web");
    await click("device.send");
    await click("device.finish");
    await has(/待云端证据/);
    await click("device.cloud");
    assert.equal(await a("device.toReview").count(), 0);
    await click("device.clear");
    await f("device.mode").selectOption("core");
    await f("device.scenario").selectOption("swapped");
    await click("device.send");
    await click("device.next");
    await click("device.next");
    await click("device.drop");
    await has(/回执丢失|回执未到|回执待/);
    await click("device.next");
    await click("device.finish");
    await click("device.toReview");
    await has(/第 2 个打点错序/);
    assert.ok(await a("evidence.confirm").isDisabled());
    await click("tab.activate", "真机联调");
    await click("device.clear");
    await f("device.scenario").selectOption("matched");
    await click("device.send");
    await click("device.finish");
    await click("device.toReview");
    await click("evidence.review");
    await click("evidence.confirm");
    await has(/沈越 已确认/);
    await click("tab.open", "查看交付物");
    const download = p.waitForEvent("download");
    await click("delivery.zip");
    const bundle = await download;
    const filename = resolve(__dirname, "../dist/PG-248-样例交付.zip");
    await bundle.saveAs(filename);
    const items = unzipSync(await readFile(filename));
    assert.equal(Object.keys(items).length, 12);
    const manifest = JSON.parse(Buffer.from(items["交付清单.json"]).toString());
    assert.equal(manifest.workspaceId, "ws-pg-248");
    assert.equal(manifest.signedInDemo, true);
    assert.ok(items["测试用例.xlsx"] && items["评审脑图.xmind"]);
    console.log("PASS device receipts, H5 uncertainty, confirmed report, ZIP with 12 artifacts");
    await click("art.section", "SE 方案");
    await click("nav", "交付概览");
    await click("delivery.detail", "PG-242");
    await p.locator('dialog [data-action="workspace.open"]').first().click();
    await pane("交付物");
    await click("art.section", "SE 方案");
    await has(/PG-242/);
    await has(/发券/);
    assert.equal(await p.locator(".current-tab").innerText(), "交付物");
    await pane("对话");
    const first = await sessionId();
    await f("thread").fill("帮我打开 PG-242 的日志平台");
    await click("thread.send");
    await click("tab.open", "打开日志平台");
    await has(/日志平台/);
    await click("tab.activate", "对话");
    await f("thread").fill("第一条会话的未发送草稿");
    await click("thread.pick");
    await click("thread.create", "新建本机会话");
    assert.notEqual(await sessionId(), first);
    assert.equal(await f("thread").inputValue(), "");
    await click("thread.pick");
    await click("thread.choose", "帮我打开");
    assert.equal(await sessionId(), first);
    assert.equal(await f("thread").inputValue(), "第一条会话的未发送草稿");
    console.log(
      "PASS switching requirement in-place, scoped portal suggestions, two sessions in the same workspace",
    );
    await click("nav", "团队知识库");
    await click("issue.new");
    await click("issue.apply");
    await click("brain.guide");
    await f("form.note").fill("再核对运营埋点");
    await click("brain.insert");
    await p.getByText("只读检查结束", { exact: false }).first().waitFor({ timeout: 17000 });
    await has(/存在差异/);
    await has(/再核对运营埋点/);
    await click("nav", "运行中心");
    await click("ops.tab", "本机巡检");
    await has(/节点已接收/);
    const downloadAudit = p.waitForEvent("download");
    await click("audit.export");
    const audit = await readFile(await (await downloadAudit).path(), "utf8");
    assert.doesNotMatch(audit, /再核对运营埋点|第一条会话的未发送草稿/);
    assert.ok(
      audit
        .trim()
        .split("\n")
        .map((v) => JSON.parse(v))
        .every((r) => r.workspace === "ws-pg-242"),
    );
    await click("tab.open", "核对专家节点");
    await has(/再核对运营埋点/);
    await click("members");
    await click("logout");
    await click("login.select", "许舟");
    await click("login.enter");
    await click("nav", "我的待办");
    await click("issue.new");
    assert.equal(await p.locator("dialog[open]").count(), 1);
    await click("modal.close");
    console.log(
      "PASS local Issue guidance, receipt consumption, redacted audit export, access independent of display label",
    );
    await writeFile(
      resolve(__dirname, "../dist/cross-wire.json"),
      JSON.stringify(await p.evaluate(() => window.messages)),
    );
    assert.deepEqual(errors, []);
  } finally {
    await chrome.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
