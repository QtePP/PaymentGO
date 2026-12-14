// Replay inline prototypes in the single-file workbench and an isolated Go service.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const [bin, html] = process.argv.slice(2);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pg-prototype-"));
const errors = [];
let browser, server, base;

async function start() {
  const probe = net.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((done) => probe.close(done));
  base = "http://127.0.0.1:" + port;
  server = spawn(path.resolve(bin), ["-serve", "-port", String(port), "-state", path.join(temp, "runs.json")], {
    stdio: "inherit",
  });
  await once(server, "spawn");
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error("PaymentGo stopped during startup");
    if (await fetch(base + "/api/live").then((r) => r.ok).catch(() => false)) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  throw Error("PaymentGo startup timed out");
}

async function page(context, url, member) {
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith(url.startsWith("file:") ? "file:" : base + "/")) errors.push("Unexpected request");
  });
  await p.goto(url);
  if (member) {
    await p.click('[data-pick="' + member + '"]');
    await p.click("[data-member=enter]");
  }
  await p.locator("#shell").waitFor();
  return p;
}

const act = (p, op) => p.locator('[data-act="' + op + '"]:visible').first().click();
const preview = (p) => p.frameLocator("#prototype-chat iframe");
const draft = (p) => p.getByRole("textbox", { name: "原型对话输入框" });

async function advance(context, p) {
  const lab = await page(context, base + "/#lab");
  const seq = (n) => lab.locator(".link-state small").filter({ hasText: "序号 " + n }).waitFor();
  await seq(0);
  await lab.selectOption("#scenario", "usb");
  for (const [index, action] of ["start", "next", "next"].entries()) {
    await act(lab, "cmd:" + action);
    await seq(index + 1);
  }
  // Wait for the event in the original window, not just the command response in the second.
  await p.locator("[data-page=super] .decision-mark").filter({ hasText: "设备" }).waitFor();
  const state = await context.request.get(base + "/api/state");
  assert.equal(state.status(), 200);
  assert.ok(!(await state.text()).includes("原型私有草稿"));
  await lab.close();
}

async function scenario(url) {
  const served = url.startsWith("http:");
  const context = await browser.newContext({ locale: "zh-CN" });
  const p = await page(context, url, "lead");
  await p.fill("#goal", "/prototype 查看支付结果");
  await p.press("#goal", "Enter");
  const frame = preview(p);
  await frame.locator("#fixed").check();
  assert.equal(await p.locator("[data-page=super]").getAttribute("aria-current"), "page");
  assert.equal(new URL(p.url()).hash, "#prototype");
  const first = await p.locator("#prototype-chat iframe").elementHandle();
  await draft(p).fill("原型私有草稿");
  if (served) await advance(context, p);
  await act(p, "go:super");
  if (served) await p.locator('[data-act="cmd:device"]').waitFor();
  else assert.equal(await p.inputValue("#goal"), "");
  await act(p, "go:prototype");
  assert.equal(await first.evaluate((el) => el.isConnected), true);
  assert.equal(await frame.locator("#fixed").isChecked(), true);
  assert.equal(await draft(p).inputValue(), "原型私有草稿");

  const tiny = '<input id="qty" type="number" value="1"><button data-step="qty">加一</button><output data-text="qty"></output>';
  await draft(p).fill(["```prototype 联动示例", tiny, "```"].join("\n"));
  await p.click("[data-pgp=send]");
  await frame.getByRole("button", { name: "加一" }).click();
  await frame.getByText("2", { exact: true }).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await draft(p).fill("支付业务专用草稿");
  await p.click("#bu-current");
  await p.click("[data-area=wallet]");
  await p.waitForFunction(() => document.getElementById("bu-current")?.textContent === "钱包");
  await frame.locator("#retry").waitFor();
  assert.equal(await draft(p).inputValue(), "");
  assert.equal(await frame.locator("#qty").count(), 0);

  // A different member in the same tab and BU must not see the previous member's editor or draft.
  await draft(p).fill("管理员专用草稿");
  await frame.locator("#fixed").check();
  await p.click("#toolbar [data-member=profile]");
  await p.click("[data-member=switch]");
  await p.click("[data-member=confirm-switch]");
  await p.click("[data-pick=qa]");
  await p.click("[data-member=enter]");
  await p.click("#bu-current");
  await p.click("[data-area=wallet]");
  await p.waitForFunction(() => document.getElementById("bu-current")?.textContent === "钱包");
  await act(p, "go:prototype");
  await frame.locator("#retry").waitFor();
  assert.equal(await frame.locator("#retry").isChecked(), true);
  assert.equal(await draft(p).inputValue(), "");
  await context.close();
  console.log("PASS inline controls, navigation, BU and member isolation", served ? "HTTP + SSE" : "offline");
}

async function main() {
  await start();
  browser = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  for (const url of [pathToFileURL(path.resolve(html)).href, base + "/"]) {
    await scenario(url);
    const p = await page(await browser.newContext(), url + "#prototype", "reader");
    await p.locator("[data-page=lab][aria-current=page]").waitFor();
    assert.equal(await p.locator("#prototype-chat iframe").count(), 0);
    assert.equal(await p.locator('[data-act="go:prototype"]').count(), 0);
    await p.context().close();
  }
  assert.deepEqual(errors, []);
  console.log("PASS observer exclusion and no external requests");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    if (server?.pid && server.exitCode === null && !server.signalCode) {
      const closed = once(server, "exit");
      server.kill();
      await closed;
    }
    fs.rmSync(temp, { recursive: true, force: true });
  });
