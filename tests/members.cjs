// Browser-only test with public PaymentGo fixtures. All state lives in a temporary directory.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const [app, html, shots] = process.argv.slice(2);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "paymentgo-team-"));
const base = "http://127.0.0.1:48697";
const proc = spawn(path.resolve(app), ["-serve", "-state", path.join(temp, "runs.json"), "-port", "48697"], {
  stdio: "inherit",
});
const errors = [];
let b;
async function page(url) {
  const p = await b.newPage({ viewport: { width: 1360, height: 840 }, locale: "zh-CN" });
  p.setDefaultTimeout(4800);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith(base + "/") && !r.url().startsWith("file:")) errors.push("unexpected URL");
  });
  await p.goto(url);
  await p.locator("[data-member=enter]").waitFor();
  return p;
}
const member = (p, id) =>
  p
    .locator('[data-member="' + id + '"]:visible')
    .first()
    .click();
const go = (p, id) => p.locator('[data-page="' + id + '"]').click();
const act = (p, id) =>
  p
    .locator('[data-act="' + id + '"]:visible')
    .first()
    .click();
async function login(p, id, method = "enter") {
  await p.locator('[data-pick="' + id + '"]').click();
  await member(p, method);
  await p.locator("#shell").waitFor();
}
async function logout(p) {
  await member(p, "profile");
  await member(p, "switch");
  await member(p, "confirm-switch");
  await p.locator("[data-member=enter]").waitFor();
  assert.equal(await p.locator("#shell").isVisible(), false);
}
async function image(p, name) {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await p.mouse.move(1, 1);
  await p.screenshot({ path: path.join(shots, name + ".png") });
}
async function main() {
  b = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  for (let k = 0; k < 50; k++) {
    if (proc.exitCode !== null) throw Error("test port is not available");
    if (
      await fetch(base + "/api/live")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const p = await page(pathToFileURL(path.resolve(html)).href);
  await image(p, "15-entry");
  await login(p, "lead");
  await go(p, "pcview");
  await p.locator('[data-do^="close:"]:visible').first().click();
  await go(p, "lab");
  await act(p, "cmd:start");
  await act(p, "cmd:next");
  await act(p, "cmd:next");
  await go(p, "team");
  await act(p, "private:askDevice");
  await p.fill("#local-note", "演练私聊A");
  await act(p, "close");
  await member(p, "profile");
  await member(p, "team");
  await member(p, "invite:ops");
  await member(p, "confirm-invite:ops");
  await image(p, "16-members");
  await member(p, "close");
  await logout(p);
  await p.locator("[data-pick=ops]").click();
  await image(p, "17-invite");
  await member(p, "accept");
  await p.locator("#shell").waitFor();
  await go(p, "team");
  await act(p, "private:askDevice");
  assert.equal(await p.inputValue("#local-note"), "");
  await act(p, "close");
  await go(p, "pcview");
  await p.getByText("4 标签", { exact: false }).first().waitFor();
  await logout(p);
  await login(p, "lead");
  await go(p, "pcview");
  await p.getByText("3 标签", { exact: false }).first().waitFor();
  await go(p, "team");
  await act(p, "private:askDevice");
  assert.equal(await p.inputValue("#local-note"), "演练私聊A");
  await act(p, "close");
  await logout(p);
  await login(p, "reader");
  assert.equal(await p.locator("[data-page]").count(), 2);
  assert.equal(await p.locator("#extra [data-act^='cmd:']").count(), 0);
  await p.close();
  console.log("PASS offline account switching, private notes, portal tabs, invitation and read-only access");
  const admin = await page(base),
    qa = await page(base),
    viewer = await page(base);
  await login(admin, "lead");
  await login(qa, "qa");
  await login(viewer, "reader");
  await go(admin, "lab");
  await go(qa, "lab");
  for (const cmd of ["start", "next", "next", "next", "next", "next"]) {
    const old = await qa.locator(".link-state small").innerText();
    await act(qa, "cmd:" + cmd);
    await qa.waitForFunction((v) => document.querySelector(".link-state small")?.textContent !== v, old);
  }
  await qa.locator(".need-owner").waitFor();
  assert.equal(await qa.locator("[data-act=approve]").count(), 0);
  await image(qa, "18-awaiting");
  await act(admin, "approve");
  await act(admin, "confirm");
  for (const q of [admin, qa, viewer])
    await q.locator("#extra .heading .tag").filter({ hasText: "模拟送达" }).waitFor();
  await act(viewer, "tab:log");
  assert(
    (await viewer.innerText(".events")).includes("宋宁") &&
      (await viewer.innerText(".events")).includes("沈越"),
  );
  await image(viewer, "19-audit");
  await member(admin, "profile");
  await member(admin, "team");
  await member(admin, "disable:qa");
  await member(admin, "confirm-disable:qa");
  await qa.locator("[data-member=enter]").waitFor();
  assert.equal(await qa.locator("[data-pick=qa]").count(), 0);
  assert.equal((await qa.context().request.get(base + "/api/state")).status(), 401);
  await member(admin, "close");
  await logout(admin);
  assert.equal((await admin.context().request.get(base + "/api/state")).status(), 401);
  assert.equal((await viewer.context().request.get(base + "/api/state")).status(), 200);
  assert.deepEqual(errors, []);
  console.log("PASS three independent clients, role-based review, actor labels, disabled member, logout");
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await b?.close();
    if (proc.exitCode === null)
      await new Promise((ok) => {
        proc.once("exit", ok);
        proc.kill();
      });
    fs.rmSync(temp, { recursive: true, force: true });
  });
