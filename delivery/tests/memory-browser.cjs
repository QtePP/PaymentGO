/** UI probe with a synthetic oscillator. No device or real browser profile is opened. */
const { chromium } = require("playwright");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
(async () => {
  const { createMemoryServer } = await import("../memory/server.mjs");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "wm-probe-"));
  const file = path.resolve(process.argv[2] || "dist", "PaymentGo-工作记忆.html");
  const server = createMemoryServer({ html: fs.readFileSync(file, "utf8"), home: directory });
  const origin = await server.start();
  const b = await chromium.launch(process.env.PW_BIN ? { executablePath: process.env.PW_BIN } : {});
  const errors = [];
  const screen = async (p, label) => {
    if (process.env.WM_SHOTS) await p.screenshot({ path: path.join(process.env.WM_SHOTS, label + ".png") });
  };
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 964 } });
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(3500);
    await p.addInitScript(() => {
      const simulate = () => {
        const ctx = new AudioContext();
        const dest = ctx.createMediaStreamDestination(),
          source = ctx.createOscillator();
        source.frequency.value = 330;
        source.connect(dest);
        source.start();
        void ctx.resume();
        window.testTracks = dest.stream.getTracks();
        window.testMicCalls++;
        return dest.stream;
      };
      window.testMicCalls = 0;
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => simulate() });
      Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", {
        value: async () => {
          throw Error("unexpected display capture");
        },
      });
      Object.defineProperty(navigator.permissions, "query", { value: async () => ({ state: "granted" }) });
    });
    const click = async (a) =>
      p
        .locator(((await p.locator("dialog[open]").count()) ? "dialog " : "") + '[data-do="' + a + '"]:visible')
        .first()
        .click();
    const wait = async (t) => p.getByText(t, { exact: true }).first().waitFor();
    const confirm = async (op) => {
      await click("wm-review:" + op);
      await click("wm-apply");
      await p.locator("dialog").waitFor({ state: "hidden" });
    };
    await p.goto(pathToFileURL(file).href);
    await wait("今日时间线");
    await screen(p, "wm-offline");
    await click("wm-toggle:wm-mic");
    assert.equal(await p.evaluate(() => window.testMicCalls), 0);
    await click("close");
    await p.goto(origin);
    await wait("今日时间线");
    await screen(p, "wm-home");
    assert.equal(await p.evaluate(() => window.testMicCalls), 0);
    await click("wm-toggle:wm-link");
    await click("wm-apply");
    await wait("演练入口已开 · 未连接企业");
    await confirm("confirm");
    await confirm("baseline");
    await click("wm-tab:findings");
    await wait("0 条");
    await screen(p, "wm-findings");
    await confirm("delay");
    await confirm("defer");
    await wait("等待暂停");
    await confirm("ack-pause");
    await wait("已暂停");
    await confirm("resume");
    await confirm("ack-resume");
    await click("wm-tab:promises");
    await confirm("done");
    await wait("重新打开");
    await click("wm-tab:privacy");
    await screen(p, "wm-privacy");
    await click("wm-toggle:wm-mic");
    await click("wm-start");
    assert.equal(await p.evaluate(() => window.testMicCalls), 0);
    await p.check("#wm-consent");
    await click("wm-start");
    await p.waitForSelector("#mic-bar.recording");
    await click("page:cases");
    await click("page:memory");
    await click("wm-tab:privacy");
    await p.waitForFunction(() => document.querySelector("#wm-space")?.textContent !== "0 KB 已写入", null, {
      timeout: 10000,
    });
    await screen(p, "wm-recording");
    await click("wm-bookmark");
    await p.waitForFunction(
      () =>
        document.querySelector("#wm-space")?.textContent.includes("KB") &&
        parseInt(document.querySelector("#wm-space").textContent) > 30,
      null,
      { timeout: 11000 },
    );
    await click("wm-safe-close");
    await p.waitForSelector("#mic-bar.off", { timeout: 10000 });
    await p.waitForSelector(".local-row");
    assert.ok(await p.evaluate(() => window.testTracks.every((t) => t.readyState === "ended")));
    const files = () => fs.readdirSync(directory).filter((f) => f.endsWith(".webm"));
    assert.equal(files().length, 1);
    assert.ok(fs.statSync(path.join(directory, files()[0])).size > 2000);
    await p.locator('[data-do^="wm-index:"]').first().click();
    await p.waitForSelector("#wm-listen");
    await p.setInputFiles("#wm-listen", path.join(directory, files()[0]));
    await p.waitForFunction(() => document.querySelector("#wm-player")?.readyState >= 1);
    await wait("手动书签");
    await click("close");
    if (process.env.WM_SHOTS)
      fs.copyFileSync(path.join(directory, files()[0]), path.join(process.env.WM_SHOTS, "oscillator.webm"));
    await p.reload();
    await p.waitForSelector("#mic-bar.recording");
    assert.equal(await p.evaluate(() => window.testMicCalls), 1);
    await click("wm-stop");
    await p.waitForSelector("#mic-stop[hidden]", { state: "attached" });
    await p.waitForSelector("#mic-bar.off", { timeout: 10000 });
    await p.reload();
    await wait("演练入口已开 · 未连接企业");
    await p.waitForTimeout(350);
    assert.equal(await p.evaluate(() => window.testMicCalls), 0);
    await click("wm-toggle:wm-link");
    await click("wm-apply");
    await wait("已关闭 · 不接收新事件");
    await click("wm-tab:privacy");
    await click("wm-forget");
    await click("wm-apply");
    await p.locator("dialog").waitFor({ state: "hidden" });
    await click("wm-tab:today");
    await wait("没有待核对事项");
    await click("wm-import");
    await click("wm-fill");
    await p.check("#wm-authorized");
    await click("wm-analyze");
    await click("wm-apply");
    await wait("八宫格曝光时长需要调整吗？");
    await p.setViewportSize({ width: 390, height: 844 });
    for (const t of ["today", "decisions", "promises", "findings", "privacy"]) {
      await click("wm-tab:" + t);
      await screen(p, "wm-mobile-" + t);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, t);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Offline, real Opus encoding from a synthetic tone, startup toggles, stop, WeLink, decisions, host acknowledgments, erase and five mobile views passed",
    );
  } finally {
    if (errors.length) console.error(errors);
    await b.close();
    await server.close();
    fs.rmSync(directory, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
