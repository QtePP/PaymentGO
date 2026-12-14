// Browser walkthrough of the standalone build. All content is synthetic.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const { writeFile } = require("node:fs/promises");
const source = pathToFileURL(resolve(__dirname, "../dist/PaymentGo.html")).href + "?wire=1";
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.PW_BIN });
  const failures = [];
  const p = await browser.newPage({ offline: true, viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(4500);
  p.on("pageerror", (err) => failures.push(err.message));
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type())) failures.push(m.text());
  });
  const outbound = [];
  p.on("request", (request) => {
    if (!request.url().startsWith("file:")) outbound.push(request.url());
  });
  const action = (name, text = "") => {
    const row = p.locator('[data-action="' + name + '"]');
    return text ? row.filter({ hasText: text }) : row;
  };
  const click = async (name, text = "", n = 0) => {
    await action(name, text).nth(n).click();
  };
  const input = (name) => p.locator('[data-field="' + name + '"]');
  const contains = async (str, where = ".content") =>
    await p.locator(where).getByText(str, { exact: false }).first().waitFor();
  const snap = async (name) => {
    await p.screenshot({ path: resolve(__dirname, "../dist/" + name + ".png") });
  };
  try {
    await p.addInitScript(() => {
      window.records = [];
      window.addEventListener("paymentgo:wire", (e) => window.records.push(...e.detail));
    });
    await p.goto(source);
    assert.equal(await p.locator(".req-card").count(), 48);
    await click("nav", "我的待办");
    await click("nav", "Issue 看板");
    await contains("待我处理");
    assert.deepEqual(
      await p.locator(".lane-list").evaluateAll((els) => els.map((l) => l.children.length)),
      [2, 2, 3],
    );
    await click("board.view", "专注");
    await click("focus.next");
    await contains("安排鸿蒙端二次回归");
    await click("board.view", "列表");
    assert.equal(await p.locator(".issue-line").count(), 8);
    await click("board.view", "看板");
    await click("issue.open", "PG-108");
    await click("tab.open", "层级专家树");
    await contains("采集了几条");
    await snap("expert");
    await click("tree.missing");
    await contains("本次回执缺失");
    await click("tree.collect");
    for (let i = 0; i < 4; i++) await click("tree.review", "复核并回传");
    await click("tree.confirm");
    await click("tree.pick", "采集了几条");
    await click("case.propose");
    await click("nav", "团队知识库");
    await click("case.switch", "案例回流");
    await click("case.publish");
    await click("bind.consent");
    await click("case.approve");
    await contains("C181 v1");
    await input("caseSearch").fill("H-736");
    await click("case.select", "C42");
    await click("case.history");
    await contains("历史复核摘要", "dialog");
    await click("modal.close");
    await click("issue.new", "从案例创建");
    assert.equal(await input("form.id").inputValue(), "PG-242");
    await click("issue.apply");
    await click("brain.pause");
    await contains("已暂停");
    await click("brain.resume");
    await p.locator(".activity-list").getByText("只读检查结束", { exact: false }).waitFor({ timeout: 16000 });
    await contains("从团队库拉取");
    await snap("issue-run");
    assert.equal(await p.locator("[role=checkbox][aria-checked=true]").count(), 0);
    await click("issue.check", "按领取编号");
    await click("issue.check", "核对实际发券");
    await click("issue.move", "确认完成");
    await contains("重新打开");
    await click("nav", "SuperAgent");
    await click("prompt.use", "弱网领券");
    await click("assistant.send");
    await contains("匹配到 C120");
    await click("tab.open", "运行轨迹");
    await contains("C120 v2");
    await click("tab.open", "查看 DSH 会话");
    await input("thread").fill("把按钮文案改为 重新加载");
    await click("thread.send");
    await click("agent.apply");
    await contains("重新加载");
    await snap("proto-case");
    await click("nav", "SuperAgent");
    await input("assistant").fill("继续帮我分析");
    await click("assistant.send");
    await contains("确认工作区");
    await input("routeTarget").selectOption("PG-248");
    await click("route.confirm");
    await contains("PG-248");
    await click("nav", "SuperAgent");
    await click("welink.bind");
    await click("bind.consent");
    await click("bind.apply");
    await contains("已绑定");
    await click("prompt.use", "试用弱网");
    await click("we.send");
    await contains("已回复");
    await click("welink.continue");
    await input("we").fill("把当前验收口径列给我");
    await click("we.send");
    await snap("welink");
    await click("tab.open", "打开同一会话", 1);
    await contains("把当前验收口径列给我");
    await contains("服务器");
    await click("nav", "WeLink 助手");
    await click("welink.bind");
    await click("bind.remove");
    await contains("关联一个员工助手");
    await click("nav", "SuperAgent");
    await click("prompt.use", "汇总回归结果");
    await click("assistant.send");
    await contains("Bot 平台");
    await click("more");
    await click("debug");
    await contains("A2UI 1.0", "dialog");
    await click("modal.close");
    const wire = await p.evaluate(() => window.records);
    await writeFile(resolve(__dirname, "../dist/wire.json"), JSON.stringify(wire));
    const kinds = new Set(wire.map((m) => Object.keys(m).find((k) => k !== "version")));
    assert.equal(kinds.size, 5);
    assert.deepEqual(failures, []);
    assert.deepEqual(outbound, []);
    console.log(
      "PASS board, expert tree, case review, issue auto-check, workspace chat, routing, WeLink, Bot launch, " +
        wire.length +
        " A2UI messages",
    );
  } catch (e) {
    console.log("errors", failures, "page", (await p.locator("body").innerText()).slice(-850));
    await snap("browser-failure");
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
