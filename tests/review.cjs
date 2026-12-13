// Run against a freshly built binary and the single-file edition.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const [bin, html, imageDir] = process.argv.slice(2);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pg-ui-"));
const port = Number(process.env.PG_TEST_PORT || 48692),
  base = "http://127.0.0.1:" + port;
const errors = [];
let server, browser;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function start() {
  server = spawn(
    path.resolve(bin),
    ["-serve", "-port", String(port), "-state", path.join(temp, "state.json")],
    { stdio: "inherit" },
  );
  for (let k = 0; k < 60; k++) {
    if (server.exitCode != null) throw Error("process stopped");
    if (
      (await fetch(base + "/api/live")
        .then((r) => r.text())
        .catch(() => null)) === "PaymentGo-Review/3"
    )
      return;
    await wait(100);
  }
  throw Error("startup timeout");
}
async function stop() {
  if (server?.exitCode === null && !server.signalCode)
    await new Promise((ok) => {
      server.once("exit", ok);
      server.kill();
    });
}
function check(p) {
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 220));
  });
  p.on("request", (r) => {
    if (!r.url().startsWith(base + "/") && !r.url().startsWith("file:")) errors.push(r.url().slice(0, 80));
  });
}
async function walkthrough(p, served) {
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]:visible')
      .first()
      .click();
  const old = (a) =>
    p
      .locator('[data-do="' + a + '"]:visible')
      .first()
      .click();
  const go = (id) => p.locator('[data-page="' + id + '"]').click();
  const shot = async (label) => {
    if (!served || !imageDir) return;
    fs.mkdirSync(imageDir, { recursive: true });
    await p.mouse.move(1, 1);
    await wait(150);
    await p.screenshot({ path: path.join(imageDir, label + ".png") });
  };
  const has = (s, page = p) =>
    page.getByText(s, { exact: false }).filter({ visible: true }).first().waitFor({ state: "visible" });
  const live = (s) =>
    p
      .locator("#extra")
      .getByText(s, { exact: false })
      .filter({ visible: true })
      .first()
      .waitFor({ state: "visible" });
  const seq = (q) => q.locator(".link-state small").innerText();
  const step = async (a) => {
    const v = await seq(p);
    await click("cmd:" + a);
    await p.waitForFunction((x) => document.querySelector(".link-state small")?.textContent !== x, v);
  };
  await p.locator("[data-member=enter]").click();
  await has("这次想确认什么");
  await shot("00-home");
  await p.fill("#goal", "帮我整理下周的产品反馈");
  await click("plan");
  await live("其他任务可以先建成");
  await click("suggest:repeat");
  await p.selectOption("#mode", "manual");
  await shot("12-plan");
  await go("issues");
  await has("待我处理");
  await shot("01-board");
  await old("issueCard:113");
  await shot("02-focus");
  await p.keyboard.press("Escape");
  await p.keyboard.press("Control+k");
  await p.fill("#spot", "PG-108");
  await p.keyboard.press("Enter");
  await has("目标与验收标准");
  await go("issues");
  await old("issueNew");
  await old("issueSave");
  await has("请填写任务标题");
  await p.fill("#fw-iTitle", "跟进 HM-07 演练");
  await go("super");
  await go("issues");
  assert.equal(await p.inputValue("#fw-iTitle"), "跟进 HM-07 演练");
  await p.fill("#fw-iRef", "ST-482");
  await old("issueSave");
  await has("跟进 HM-07 演练");
  await go("pcview");
  await shot("03-portals");
  for (let k = 0; k < 4; k++) await p.locator('[data-do^="close:"]:visible').first().click();
  assert.equal(await p.locator('[data-do^="close:"]').count(), 0);
  await has("0 标签");
  await p.reload();
  await has("0 标签");
  await click("role");
  await old("switch");
  await has("运营岗");
  await go("bots");
  await old("traceOpen");
  await shot("04-run");
  await old("traceBack");
  await old("botNew");
  await p.fill("#fw-botName", "交付观察员");
  await old("botSave");
  await has("交付观察员");
  await go("expertview");
  await old("splitnode");
  await shot("05-tree");
  await old("newsession");
  await p.fill("#fw-ask", "核对成功事件并查找关联编号");
  await old("ask");
  await go("study");
  for (const op of [
    "spawnkids",
    "getreceipt",
    "accepttree",
    "sharecase",
    "publishcase",
    "applycase",
    "feedbackcase",
  ])
    await old(op);
  await shot("06-share");
  await go("library");
  await p.fill("#casequery", "H-871");
  await click("reapply");
  await p.locator("#fw-iTitle").waitFor();
  await old("issueCancel");
  await go("serverview");
  await shot("07-server");
  console.log("PASS board, portal, bot, tree, cases", served ? "http" : "file");
  await go("lab");
  let second;
  if (served) {
    const ready = p.context().waitForEvent("page");
    await click("observer");
    second = await ready;
    check(second);
    await has("实时同步", second);
    await second.locator('[data-act="mute"]:visible').click();
    await has("已暂停接收", second);
  }
  await p.selectOption("#scenario", "receipt");
  await step("start");
  await go("team");
  await step("askLedger");
  await live(served ? "缺少权益流水" : "等待权益记录");
  await go("lab");
  await step("next");
  await step("pause");
  await p.fill("#note", "跟踪去重窗口");
  await step("note");
  if (served) {
    assert.equal(await seq(second), "序号 0");
    await second.locator('[data-act="mute"]:visible').click();
    await has("序号 5", second);
    assert.equal(await second.locator('[data-act^="cmd:"]').count(), 0);
    await second.close();
  }
  await p.reload();
  await live("已暂停");
  await step("resume");
  for (let k = 0; k < 3; k++) await step("next");
  await shot("08-proof");
  await go("super");
  await live("成功事件 2 条");
  await shot("13-super");
  await go("issues");
  await has("验收演练 · RUN-301");
  await old("issueCard:108");
  await click("delegate");
  await live("RUN-301");
  await click("inspect:3");
  await live("EV-731");
  await go("team");
  await step("askLedger");
  await step("askEvent");
  await shot("09-room");
  await click("private:askDevice");
  await p.fill("#local-note", "仅本页可见的备注");
  await click("transfer");
  await has("需要填写共享背景");
  await p.check('[name=proof][value="2"]');
  await shot("14-private");
  await click("transfer");
  await live("未分享我需要的证据");
  await click("private:askDevice");
  assert.equal(await p.inputValue("#local-note"), "仅本页可见的备注");
  await p.check('[name=proof][value="3"]');
  await click("transfer");
  await live("V-318");
  await p.waitForFunction(() => document.querySelector(".link-state small")?.textContent === "序号 13");
  assert(!(await p.innerText("#thread")).includes("仅本页可见的备注"));
  if (served) {
    const snapshot = await p.context().request.get(base + "/api/state");
    assert(snapshot.ok());
    assert(!(await snapshot.text()).includes("仅本页可见的备注"));
  }
  await go("lab");
  await step("next");
  await click("tab:matrix");
  await shot("10-matrix");
  await go("issues");
  const indicator = p.locator(".decision-mark");
  assert.equal(await indicator.innerText(), "待审");
  await go("super");
  await live("报告已就绪");
  assert.equal(await indicator.count(), 0);
  await go("lab");
  await click("approve");
  await shot("11-review");
  await click("confirm");
  await live("投递待核实");
  assert.equal(await p.locator('[data-act="approve"]').count(), 0);
  await go("library");
  assert.equal(await indicator.innerText(), "核对");
  await go("lab");
  await step("check");
  await live("模拟送达");
  await go("issues");
  assert.equal(await indicator.count(), 0);
  await go("lab");
  await click("tab:trace");
  await click("toIssue");
  await old("issueSave");
  await p.locator('[data-act^="reviewRun:301:16:"]').click();
  await live("事件记录");
  const download = p.waitForEvent("download");
  await click("export");
  assert.equal((await download).suggestedFilename(), "PaymentGo-RUN-301.json");
  for (const scene of ["usb", "repeat", "grant", "clean"]) {
    await p.selectOption("#scenario", scene);
    await step("start");
    await step("next");
    await step("next");
    if (scene === "usb") {
      await live("等待设备");
      await step("device");
    }
    for (let i = 0; i < 3; i++) await step("next");
    await click("tab:matrix");
    if (scene === "grant") await live("实际发券 2 次");
    if (scene === "clean") assert.equal(await p.locator("#extra .matrix .pass").count(), 3);
    await step("draft");
  }
  await p.selectOption("#history", "301");
  await live("历史快照");
  await p.selectOption("#history", "0");
  await step("start");
  await click("cancel");
  await click("confirm");
  await live("已取消");
  console.log("PASS 5 scenes, callbacks, report and history", served ? "http" : "file");
  if (served) {
    await go("super");
    await click("rewrite");
    await p.fill("#goal", "核实 R218 是否重复发券");
    await click("plan");
    assert.equal(await p.inputValue("#scenario"), "grant");
    await click("cmd:start");
    await live("我在核对这次领取");
    const api = p.context().request;
    await p.close();
    await wait(4300);
    const before = (await (await api.get(base + "/api/state")).json()).Runs[0];
    assert.equal(before.ID, 307);
    assert(before.Step > 0);
    await stop();
    await start();
    assert.equal((await api.get(base + "/api/state")).status(), 401);
    assert(
      (
        await api.post(base + "/api/demo-members", {
          headers: { Origin: base },
          data: { Action: "enter", ID: "lead" },
        })
      ).ok(),
    );
    const after = (await (await api.get(base + "/api/state")).json()).Runs[0];
    assert(after.Step >= before.Step);
    console.log("PASS two windows, SSE resync, browser closed, service restart");
  }
}
async function main() {
  await start();
  browser = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  for (const served of [true, false]) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
      locale: "zh-CN",
    });
    const p = await ctx.newPage();
    check(p);
    await p.goto(served ? base : pathToFileURL(path.resolve(html)).href);
    try {
      await walkthrough(p, served);
    } catch (e) {
      if (!p.isClosed()) console.error((await p.locator("body").innerText()).slice(-390));
      throw e;
    }
    await ctx.close();
  }
  const p = await browser.newPage();
  check(p);
  await p.goto(pathToFileURL(path.resolve(html)).href);
  await p.locator("[data-member=enter]").click();
  for (const w of [320, 390, 768, 1024, 1280, 1440, 1920]) {
    await p.setViewportSize({ width: w, height: w < 400 ? 800 : 900 });
    for (const id of [
      "super",
      "issues",
      "decisions",
      "pcview",
      "serverview",
      "lab",
      "brain",
      "bots",
      "team",
      "expertview",
      "library",
      "study",
    ]) {
      await p.evaluate((id) => document.querySelector('[data-page="' + id + '"]').click(), id);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const delta = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (delta > 0) errors.push(id + " overflows at " + w + " by " + delta);
    }
  }
  assert.deepEqual(errors, []);
  console.log("PASS 84 viewport and page combinations, no external requests");
}
main()
  .catch((e) => {
    console.error(e, errors.slice(0, 3));
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    await stop();
    fs.rmSync(temp, { recursive: true, force: true });
  });
