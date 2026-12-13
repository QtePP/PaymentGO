// Five Payment BU spaces and the import UI can be reviewed without a live portal.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { spawn } = require("node:child_process"),
  { pathToFileURL } = require("node:url");
const [bin, html, out] = process.argv.slice(2);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pg-business-")),
  base = "http://127.0.0.1:48699";
const proc = spawn(path.resolve(bin), ["-serve", "-port", "48699", "-state", path.join(tmp, "tests.json")], {
  stdio: "inherit",
});
let browser;
const errors = [];
const scopes = { distribution: "服务分发", common: "公共", wallet: "钱包", risk: "风控", payment: "支付业务" };
const cases = {
  distribution: "弱网重试路由",
  common: "公共消息投递",
  wallet: "钱包权益到账",
  risk: "风控重试计数",
  payment: "弱网领券",
};
const select = (p, q) => p.locator(q + ":visible").first();
const act = (p, k) => select(p, '[data-act="' + k + '"]').click();
const old = (p, k) => select(p, '[data-do="' + k + '"]').click();
const move = (p, k) => select(p, '[data-move="' + k + '"]').click();
const go = (p, k) => select(p, '[data-page="' + k + '"]').click();
const member = (p, k) => select(p, '[data-member="' + k + '"]').click();
const visible = (p, q) => select(p, q).waitFor();
const unit = async (p, id) => {
  await p.click("#bu-current");
  await p.click('[data-area="' + id + '"]');
  await p.waitForFunction((name) => document.getElementById("bu-current")?.textContent === name, scopes[id]);
};
function check(p) {
  p.setDefaultTimeout(5500);
  p.on("request", (r) => {
    if (!r.url().startsWith("file:") && !r.url().startsWith(base + "/"))
      errors.push("unexpected network activity");
  });
  p.on("pageerror", (e) => errors.push(e.message));
}
async function test(served) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "zh-CN" });
  const p = await ctx.newPage();
  check(p);
  const shot = async (name) => {
    if (!out || !served) return;
    fs.mkdirSync(out, { recursive: true });
    await p.mouse.move(1, 1);
    await p.waitForTimeout(180);
    await p.screenshot({ path: path.join(out, name + ".png") });
  };
  const dest = served ? base + "/" : pathToFileURL(path.resolve(html)).href;
  await p.goto(dest + "#expertview");
  await member(p, "enter");
  await visible(p, "#fw-session");
  assert.equal(await p.innerText("#bu-current"), "支付业务");
  await p.click("#bu-current");
  assert.deepEqual(await p.locator("[data-area] span").allTextContents(), Object.values(scopes));
  await shot("23-payment-bu");
  await p.keyboard.press("Escape");
  for (const id of ["distribution", "common", "wallet", "risk", "payment"]) {
    await unit(p, id);
    await visible(p, "#fw-session");
    assert((await p.locator("#fw-session option:checked").innerText()).includes(cases[id]));
    assert((await p.locator("[data-page=expertview]").getAttribute("aria-current")) === "page");
  }
  await unit(p, "wallet");
  await shot("24-wallet");
  await old(p, "newsession");
  await p.fill("#fw-ask", "钱包演示记录甲");
  await old(p, "ask");
  await p.fill("#fw-ask", "尚未发送，仅钱包可见");
  await unit(p, "risk");
  assert.equal(await p.inputValue("#fw-ask"), "");
  assert(!(await p.innerText("#fw-experts")).includes("钱包演示记录甲"));
  await unit(p, "wallet");
  assert.equal(await p.inputValue("#fw-ask"), "尚未发送，仅钱包可见");
  assert((await p.innerText("#fw-experts")).includes("钱包演示记录甲"));
  await go(p, "issues");
  await old(p, "issueNew");
  await p.fill("#fw-iTitle", "钱包专属草稿验收");
  await old(p, "issueSave");
  await unit(p, "risk");
  assert(
    !(await p.evaluate(() => window.paymentDesk.issues().map((v) => v.title))).includes("钱包专属草稿验收"),
  );
  await unit(p, "wallet");
  assert(
    (await p.evaluate(() => window.paymentDesk.issues().map((v) => v.title))).includes("钱包专属草稿验收"),
  );
  await go(p, "lab");
  await act(p, "cmd:start");
  await visible(p, '[data-act="cmd:next"]');
  await act(p, "cmd:next");
  await p.locator(".link-state small").filter({ hasText: "序号 2" }).waitFor();
  await unit(p, "risk");
  await visible(p, '[data-act="cmd:start"]');
  await p.selectOption("#scenario", "grant");
  await act(p, "cmd:start");
  await visible(p, '[data-act="cmd:next"]');
  if (served) {
    const w = await ctx.newPage();
    check(w);
    await w.goto(base + "/?bu=wallet#lab");
    await w.locator(".link-state small").filter({ hasText: "序号 2" }).waitFor();
    await act(w, "cmd:pause");
    await visible(w, '[data-act="cmd:resume"]');
    assert.equal(await p.innerText(".link-state small"), "序号 1");
    assert.equal((await ctx.request.get(base + "/api/state?bu=unknown")).status(), 400);
    assert.equal((await (await ctx.request.get(base + "/api/state?bu=common")).json()).Seq, 0);
    await w.close();
  }
  await unit(p, "wallet");
  await visible(p, served ? '[data-act="cmd:resume"]' : '[data-act="cmd:next"]');
  assert.equal(await p.innerText(".link-state small"), served ? "序号 3" : "序号 2");
  await go(p, "pcview");
  await old(p, "import-browser");
  await shot("25-picker");
  const inputs = p.locator("#browser-data [role=switch]");
  assert.deepEqual(await inputs.evaluateAll((rows) => rows.map((x) => x.checked)), [true, true, true, false]);
  await p.uncheck("[data-kind=visits]");
  assert(await p.isDisabled("[data-move=import]"));
  await p.selectOption("#move-source", "2");
  await p.check("[data-kind=extensions]");
  await move(p, "import");
  await move(p, "apply");
  await move(p, "close");
  await old(p, "browser-manage");
  assert.match(await p.innerText(".mi-tabs"), /浏览记录 0/);
  await move(p, "restart");
  await p.selectOption("#move-source", "2");
  await p.check("[data-kind=extensions]");
  await move(p, "import");
  await move(p, "apply");
  await visible(p, '[data-move="manage"]');
  await shot("26-imported");
  assert.match(await p.innerText("#browser-data"), /未迁移/);
  await move(p, "manage");
  await move(p, "tab:extensions");
  assert.equal(await p.locator(".mi-line").count(), 2);
  await move(p, "tab:visits");
  assert.equal(await p.locator(".mi-line").count(), 3);
  await p.fill("#move-search", "数据质量");
  assert.equal(await p.locator(".mi-line").count(), 1);
  await p.fill("#move-search", "");
  await shot("27-history");
  await move(p, "open:0");
  await visible(p, '[data-do="login"]');
  await old(p, "home");
  await old(p, "import-browser");
  await p.selectOption("#move-source", "2");
  await move(p, "import");
  await move(p, "apply");
  await p.locator("#browser-data").getByText("跳过 3 项重复").waitFor();
  await move(p, "close");
  await old(p, "import-browser");
  await p.selectOption("#move-source", "3");
  assert(await p.isDisabled("[data-kind=passwords]"));
  assert(await p.isDisabled("[data-kind=cookies]"));
  const upload = async (o) =>
    p.setInputFiles("#move-file", {
      name: "list.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(o)),
    });
  await upload({ unused: [] });
  await p.locator("#move-error").filter({ hasText: "无法识别" }).waitFor();
  const v = { title: "虚构历史 5", url: "https://test.example/area", visitedAt: "2026-10-01T12:00:00Z" };
  await upload({
    visits: [v, { ...v, url: "https://ignore.example/a?d=8" }],
    extensions: [{ name: "阅读助手", version: "3.1" }],
  });
  await p.locator("#move-error").filter({ hasText: "跳过 1 项" }).waitFor();
  await move(p, "import");
  assert(await p.isDisabled('[data-move="apply"]'));
  await p.check('[data-group="visits"]');
  await move(p, "apply");
  await move(p, "manage");
  assert.equal(await p.locator(".mi-line").count(), 4);
  await move(p, "remove:0");
  assert.equal(await p.locator(".mi-line").count(), 3);
  await move(p, "close");
  await old(p, "home");
  await p.locator(".pg-shelf").evaluate((node) => {
    const dt = new DataTransfer();
    dt.setData("text/uri-list", "https://drag.example/report");
    node.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
  });
  assert.equal(await p.inputValue("#imp-text"), "https://drag.example/report");
  assert(await p.isDisabled("#imp-confirm"));
  await p.click("#imp-cancel");
  await unit(p, "common");
  await old(p, "browser-manage");
  assert.equal(await p.locator(".mi-line").count(), 0);
  await move(p, "close");
  await unit(p, "wallet");
  await old(p, "browser-manage");
  assert.equal(await p.locator(".mi-line").count(), 3);
  await move(p, "clear");
  await move(p, "erase");
  assert.equal(await p.locator(".mi-line").count(), 0);
  await move(p, "close");
  await p.setViewportSize({ width: 320, height: 680 });
  await p.click("#bu-current");
  await p.keyboard.press("Home");
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => document.querySelector("#bu-current")?.textContent === "服务分发");
  await old(p, "import-browser");
  assert(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector("#browser-data").scrollWidth <=
          document.querySelector("#browser-data").clientWidth,
    ),
  );
  await p.keyboard.press("Escape");
  await ctx.close();
  console.log(
    "PASS",
    served ? "service" : "file",
    "five areas, personal questions, drafts, board, runs, history, extensions, files, cancellation, duplicate, removal, drag/drop, compact keyboard menu",
  );
}
async function main() {
  browser = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  for (let i = 0; i < 50; i++) {
    if (proc.exitCode !== null) throw Error("test port in use");
    if (
      await fetch(base + "/api/live")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  await test(false);
  await test(true);
  assert.deepEqual(errors, []);
}
main()
  .catch((e) => {
    console.error(e, errors);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    if (proc.exitCode === null)
      await new Promise((ok) => {
        proc.once("exit", ok);
        proc.kill();
      });
    fs.rmSync(tmp, { recursive: true, force: true });
  });
