// Controlled bookmarks and a fake clock exercise file import, expiry, and isolation.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { spawn } = require("node:child_process"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { pathToFileURL } = require("node:url");
const [bin, html, out] = process.argv.slice(2),
  root = "http://127.0.0.1:48698";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pg-portals-"));
const proc = spawn(path.resolve(bin), ["-serve", "-port", "48698", "-state", path.join(tmp, "state.json")], {
  stdio: "inherit",
});
const errors = [];
let browser;
async function test(file) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.on("request", (r) => {
    if (!r.url().startsWith("file:") && !r.url().startsWith(root + "/")) errors.push("external request");
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(4000);
  const shot = async (id) => {
    if (out && !file) {
      fs.mkdirSync(out, { recursive: true });
      await p.mouse.move(1, 1);
      await p.screenshot({ path: path.join(out, id + ".png") });
    }
  };
  const click = (name) =>
    p
      .locator('[data-do="' + name + '"]:visible')
      .first()
      .click();
  const btn = (key) =>
    p
      .locator('[data-member="' + key + '"]:visible')
      .first()
      .click();
  const login = async (key) => {
    await p.click('[data-pick="' + key + '"]');
    await btn("enter");
    await p.click("[data-page=pcview]");
  };
  const change = async (key) => {
    await btn("profile");
    await btn("switch");
    await btn("confirm-switch");
    await login(key);
  };
  const status = () => p.innerText("#portal-stamp");
  await p.clock.install();
  await p.goto(file ? pathToFileURL(path.resolve(html)).href : root);
  await login("lead");
  await click("import-browser");
  await p.click('[data-move="links"]');
  await shot("20-import");
  await p.setViewportSize({ width: 320, height: 720 });
  assert(
    await p.evaluate(() => {
      const d = document.querySelector("#browser-import");
      return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth;
    }),
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.uncheck("#imp-all");
  assert(await p.isDisabled("#imp-confirm"));
  await p.check('[data-row="0"]');
  await p.check("#imp-star");
  await p.check("#imp-remember");
  await p.click("#imp-confirm");
  assert(await p.locator('[data-do="feed-now"]').isDisabled());
  await click("login");
  assert.match(await status(), /已刷新 1 次/);
  await p.clock.fastForward(17000);
  assert.match(await status(), /已刷新 2 次/);
  assert.match(await p.innerText("#sample-revision"), /执行单元测试/);
  await shot("21-refresh");
  await click("feed-auto");
  await p.clock.fastForward(17000);
  assert.match(await status(), /已刷新 2 次/);
  await click("feed-now");
  assert.match(await status(), /已刷新 3 次/);
  await click("feed-auto");
  await click("identity");
  await click("expire");
  assert.match(await status(), /等待本人登录/);
  await p.clock.fastForward(34000);
  assert.match(await status(), /已刷新 3 次/);
  assert.equal(await p.locator("#sample-revision").count(), 0);
  await shot("22-expired");
  await click("login");
  assert.match(await status(), /已刷新 4 次/);
  await p.click("[data-page=issues]");
  await p.clock.fastForward(17000);
  assert.match(await status(), /已刷新 4 次/);
  await p.click("[data-page=pcview]");
  assert.match(await status(), /已刷新 5 次/);
  await click("home");
  await click("import-browser");
  await p.click('[data-move="links"]');
  await p.selectOption("#imp-mode", "paste");
  await p.fill(
    "#imp-text",
    "https://build.example/dashboard\nhttps://abc.example/path\nhttps://ABC.example/path\nhttps://skip.example/x?q=1\nhttps://skip.example/a#top\nfile:///mock",
  );
  assert.equal(await p.locator("#imp-list label").count(), 1);
  assert.match(await p.innerText("#imp-stats"), /跳过 2 项重复/);
  await p.click("#imp-cancel");
  assert.equal(await p.locator("#imp-text").count(), 0);
  await click("import-browser");
  await p.click('[data-move="links"]');
  await p.selectOption("#imp-mode", "html");
  const upload = (data) =>
    p.setInputFiles("#imp-file", { name: "links.html", mimeType: "text/html", buffer: Buffer.from(data) });
  await upload("Unsupported file");
  await p.locator("#imp-error").filter({ hasText: "书签文件" }).waitFor();
  await upload(
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<DL><p>\n<DT><A HREF="https://test.example/portal" ADD_DATE="100" ICON="data:image/png;base64,Mock">研发 &amp; 运营</A>\n<DT><A HREF="https://TEST.example/portal">副本</A>\n<DT><A HREF="https://skip.example/abc?a=1">略过</A>\n<DT><A HREF="https://plan.example">计划</A>\n</DL>',
  );
  await p.locator("#imp-list label").filter({ hasText: "研发 & 运营" }).waitFor();
  assert.equal(await p.locator("#imp-list label").count(), 2);
  assert(await p.isDisabled("#imp-confirm"));
  await p.check('[data-row="0"]');
  await p.click("#imp-confirm");
  assert.match(await p.innerText("#fw-web"), /研发 & 运营/);
  await click("home");
  await change("qa");
  assert.equal(await p.getByRole("button", { name: "新标签打开 构建中心" }).count(), 0);
  await change("lead");
  await click("group:1");
  await p.getByRole("button", { name: "新标签打开 构建中心" }).click();
  assert.match(await status(), /等待本人登录/);
  await p.locator('[data-do^="remove:"]:visible').first().click();
  await p.reload();
  await p.locator("#fw-find").waitFor();
  await p.fill("#fw-find", "构建中心");
  assert.equal(await p.locator(".pg-entry").count(), 0);
  await p.close();
  console.log(
    "PASS",
    file ? "file" : "service",
    "HTML bookmarks, URL filtering, manual / automatic refresh, expiry, re-entry, member scope, removal",
  );
}
async function main() {
  browser = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  for (let i = 0; i < 50; i++) {
    if (proc.exitCode !== null) throw Error("test port unavailable");
    if (
      await fetch(root + "/api/live")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  await test(true);
  await test(false);
  assert.deepEqual(errors, []);
}
main()
  .catch((e) => {
    console.error(e);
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
