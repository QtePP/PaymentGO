// Replay the compact navigation with actual touch events.
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const path = require("node:path");
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  try {
    for (const width of [320, 390, 1024]) {
      const p = await browser.newPage({
        hasTouch: true,
        isMobile: width < 900,
        viewport: { width, height: width === 320 ? 670 : 844 },
        locale: "zh-CN",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(3500);
      await p.goto(pathToFileURL(path.resolve(process.argv[2])).href);
      await p.locator("[data-member=enter]").tap();
      const tap = (name) =>
        p
          .locator('[data-act="' + name + '"]:visible')
          .first()
          .tap();
      const view = async (name) => {
        if (width < 900) await tap("toggle");
        await p.locator('[data-page="' + name + '"]').tap();
      };
      await tap("suggest:usb");
      await p.selectOption("#mode", "manual");
      await tap("cmd:start");
      await tap("cmd:next");
      await tap("cmd:next");
      await view("issues");
      if (width < 900) await tap("toggle");
      assert.equal(await p.locator(".decision-mark").innerText(), "设备");
      assert(await p.locator("#sidebar").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      await p.locator('[data-page="super"]').tap();
      await tap("cmd:device");
      for (let i = 0; i < 3; i++) await tap("cmd:next");
      await view("team");
      await tap("private:askDevice");
      await p.locator('[name=proof][value="3"]').check();
      await tap("transfer");
      await view("super");
      await tap("approve");
      await tap("confirm");
      await p
        .locator("#extra h1")
        .getByText("已核对模拟回执", { exact: false })
        .or(p.locator("#extra h1").filter({ hasText: "已核对模拟回执" }))
        .first()
        .waitFor();
      assert.deepEqual(errors, []);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log("PASS touch", width);
      await p.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
