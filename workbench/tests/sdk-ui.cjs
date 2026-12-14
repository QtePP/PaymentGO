const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { writeFile } = require("node:fs/promises");
const { resolve } = require("node:path");

async function run() {
  assert.ok(process.env.PAYMENTGO_DSH_SDK, "需要指定同版 SDK 的 lib/index.js");
  const { serve } = await import("../server.mjs");
  const app = await serve();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.PW_BIN });
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [],
      outbound = [];
    await p.addInitScript(() => {
      const original = window.fetch.bind(window);
      window.framesSeen = [];
      window.fetch = async (...args) => {
        const response = await original(...args);
        if (response.url.endsWith("/runtime/run")) {
          const copy = response.clone();
          const lines = copy.headers.get("content-type").includes("ndjson");
          window.framesSeen.push(
            copy.text().then((raw) =>
              lines
                ? raw
                    .trim()
                    .split("\n")
                    .map((line) => JSON.parse(line))
                : [{ type: "result", value: JSON.parse(raw) }],
            ),
          );
        }
        return response;
      };
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (["error", "warning"].includes(m.type())) errors.push(m.text());
    });
    await p.route("**/*", (route) => {
      if (route.request().url().startsWith(app.url)) return route.continue();
      outbound.push(route.request().url());
      return route.abort();
    });
    p.setDefaultTimeout(7000);
    const hit = (name, label = "") =>
      p
        .locator('[data-action="' + name + '"]')
        .filter({ hasText: label })
        .first()
        .click();
    const field = (name) => p.locator('[data-field="' + name + '"]');
    const check = (value) =>
      p.locator(".content").getByText(value, { exact: false }).first().waitFor({ timeout: 35000 });
    await p.goto(app.url);

    assert.match(await p.locator(".demo").textContent(), /本机联调/);
    await hit("nav", "SuperAgent");
    await field("assistant").fill("PG-242 弱网领券是否有重复请求？");
    const received = p.waitForResponse((r) => r.url().endsWith("/runtime/run") && r.ok(), { timeout: 35000 });
    await hit("assistant.send");
    await hit("nav", "交付概览");
    await received;
    await p.evaluate(() => Promise.all(window.framesSeen));
    await p.locator(".dl-overview").waitFor();
    await hit("nav", "对话进度");
    await p.locator(".sf-link").filter({ hasText: "PG-242" }).first().click();
    await check("已收到第 1 条输入");
    await hit("tab.open", "查看本轮回执");
    await check("pg_coupon_check");
    await check("DSH 本轮实测");
    await p.screenshot({ path: resolve(__dirname, "../dist/sdk-tools.png") });
    await hit("tab.open", "查看 DSH 会话");
    await field("thread").fill("在这一轮补充约束");
    await hit("thread.send");
    await check("已收到第 2 条输入");
    await p.screenshot({ path: resolve(__dirname, "../dist/sdk-chat.png") });
    await hit("nav", "SuperAgent");
    await field("assistant").fill("PG-248 请列出端侧验收口径");
    await hit("assistant.send");
    await check("已收到第 1 条输入");
    await hit("nav", "团队知识库");
    await hit("issue.new");
    await hit("issue.apply");
    await check("隔离运行已完成");
    await hit("nav", "SuperAgent");
    await field("assistant").fill("PG-233 游戏推荐有点击就能说明落地吗？");
    await hit("assistant.send");
    await check("平板结构 · DSH 读取随包观测");
    await check("是否进入游戏待核实");
    await hit("tab.open", "查看本轮回执");
    await check("pg_tablet_layout");
    await check("服务行数");
    await p.screenshot({ path: resolve(__dirname, "../dist/sdk-tablet.png") });
    const responses = (await p.evaluate(() => Promise.all(window.framesSeen))).map((sequence) => {
      const last = sequence.pop();
      assert.equal(last.type, "result");
      if (sequence.length)
        assert.deepEqual(
          sequence.map((frame) => frame.event),
          last.value.trajectory,
        );
      return last.value;
    });
    assert.equal(responses.length, 5);
    const [one, two, other, manual, tablet] = responses;
    assert.match(tablet.workspaceId, /ws-pg-233-/);
    const measurement = tablet.trajectory.find(
      (e) => e.type === "tool/result" && e.tool === "pg_tablet_layout",
    );
    assert.ok(measurement?.ok);
    assert.equal(measurement.output.serviceSlots, 8);
    assert.equal(measurement.output.accepted, false);
    assert.equal(measurement.output.telemetry, "UNVERIFIED");
    assert.equal(one.sessionId, two.sessionId);
    assert.notEqual(one.workspaceId, other.workspaceId);
    assert.notEqual(one.sessionId, other.sessionId);
    assert.equal(manual.workspaceId, one.workspaceId);
    for (const row of responses) {
      assert.deepEqual(
        row.events.map((e) => e.type),
        ["agent/inbox/spliced", "turn/start", "assistant/message", "turn/end"],
      );
      assert.equal(row.surface[0].createSurface.surfaceId, "receipt-" + row.requestId);
      assert.equal(row.trajectory.filter((e) => e.type === "tool/result").length, 2);
      assert.ok(row.trajectory.every((e) => e.sessionId === row.sessionId && e.requestId === row.requestId));
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(outbound, []);
    await writeFile(
      resolve(__dirname, "../dist/host-wire.json"),
      JSON.stringify(responses.flatMap((r) => r.surface)),
    );
    console.log(
      "PASS DSH " +
        one.version +
        " · 5 turns, three workspaces, tablet sample, one navigation during run, one automatic Issue, zero external requests",
    );
  } finally {
    await browser?.close();
    await app.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
