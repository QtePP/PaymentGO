/** Offline integration checks against the distributable, with a fresh, ephemeral browser profile. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

async function check(browser) {
  const url = pathToFileURL(resolve(__dirname, "../dist/PaymentGo.html")).href;
  const context = await browser.newContext({
    offline: true,
    serviceWorkers: "block",
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const issues = [];
  await context.route("**/*", async (route) => {
    if (route.request().url() === url) return route.continue();
    issues.push("Unexpected request " + route.request().resourceType());
    return route.abort();
  });
  page.on("pageerror", (err) => issues.push(err.message));
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type())) issues.push(msg.text().slice(0, 256));
  });
  page.setDefaultTimeout(4000);
  const content = page.locator(".content");
  const field = (key) => page.locator('[data-field="' + key + '"]');
  const action = (key, text) => {
    const target = page.locator('button[data-action="' + key + '"]');
    return text ? target.filter({ hasText: text }) : target;
  };
  const click = (key, text) => action(key, text).first().click();
  const contains = async (pattern) => assert.match(await content.innerText(), pattern);
  const pane = async (name) => {
    await click("tab.new");
    await page.locator('dialog [data-action="tab.open"]').filter({ hasText: name }).click();
    assert.equal(await page.locator(".current-tab").innerText(), name);
  };
  const cards = content.locator('.req-card[data-action="delivery.detail"]');
  const openRequest = async (id) => {
    await click("nav", "交付概览");
    await field("search").fill(id);
    await cards.filter({ hasText: id }).click();
    const dialog = page.locator("dialog[open]");
    assert.ok((await dialog.innerText()).includes(id));
    await dialog.locator('[data-action="workspace.open"]').click();
    assert.ok((await page.locator(".topbar").innerText()).includes(id));
  };
  const switchMember = async (name) => {
    await click("members");
    await click("logout");
    await click("login.select", name);
    await click("login.enter");
    assert.match(await page.locator(".my-profile").innerText(), new RegExp(name));
  };
  const clean = (phase) => {
    assert.deepEqual(issues, []);
    console.log("✓", phase);
  };
  try {
    await page.goto(url);
    await contains(/交付概览/);
    assert.equal(await action("login.enter").count(), 0);
    assert.equal(await action("space.pick").count(), 0);
    assert.doesNotMatch(await page.locator(".rail").innerText(), /搜索或切换工作区|最近工作区/);
    assert.equal(await cards.count(), 48);
    assert.match(await action("members").innerText(), /宋宁/);
    await click("members");
    await field("form.labels").fill("全栈 · 体验");
    await click("members.save");
    assert.match(await action("members").innerText(), /全栈 · 体验/);
    await click("delivery.focus");
    assert.equal(await cards.count(), 3);
    await click("filter.clear");
    await field("delivery.business").selectOption("风控");
    await click("delivery.service");
    await field("service").selectOption("风控");
    const risk = await cards.allInnerTexts();
    assert.ok(risk.length > 1 && risk.length < 48 && risk.every((item) => item.includes("风控")));
    await click("req.view", "按版本");
    await field("version").selectOption("v3");
    const v3 = await cards.allInnerTexts();
    assert.ok(v3.length && v3.every((item) => item.includes("v3.")));
    await click("filter.clear");
    await click("req.view", "按阶段");
    assert.equal(await content.locator(".demand-column").count(), 5);
    await click("import.new");
    for (const ref of ["SR10249DG", "SR10250DG"]) await click("import.toggle", ref);
    await click("import.apply");
    assert.equal(await cards.count(), 50);
    await click("import.new");
    for (const ref of ["SR10249DG", "SR10250DG"]) assert.ok(await action("import.toggle", ref).isDisabled());
    assert.ok(await action("import.apply").isDisabled());
    await click("modal.close");
    await field("search").fill("SR10249DG");
    assert.equal(await cards.count(), 1);
    assert.match(await cards.innerText(), /停车缴费/);
    await click("filter.clear");
    clean("统一交付概览、身份标签、48 条需求、聚焦与交叉筛选、批量导入和防重复");

    const create = async (helper, title, description) => {
      await click("request.new");
      await click("request.kind", helper);
      await field("form.title").fill(title);
      await field("form.summary").fill(description);
      await click("request.preview");
      assert.ok((await page.locator("dialog").innerText()).includes(description));
      await click("request.apply");
      assert.ok((await content.innerText()).includes(title));
    };
    await create("产品需求助手", "班车预约入口", "仅向已预约成员展示候车卡片");
    await click("art.edit");
    await field("art.draft").fill("首次展示剩余分钟\n取消后隐藏入口");
    await click("art.save");
    await contains(/工作区修订 R2/);
    await click("art.section", "SE 方案");
    await contains(/ArkTS[\s\S]*Java 微服务[\s\S]*取消后隐藏入口/);
    await click("art.section", "端云 Story");
    await contains(/story-client.md[\s\S]*story-server.md/);
    await action("art.story").nth(0).click();
    await action("art.story").nth(3).click();
    assert.equal((await content.innerText()).match(/1 \/ 3/g)?.length, 2);
    await click("art.section", "测试设计");
    for (const branch of ["MGMT", "SCHD", "ASYNC", "API"]) {
      await click("art.branch", branch);
      await click("art.review");
      await contains(new RegExp("_" + branch + "_001"));
    }
    await contains(/4 \/ 4/);
    await click("art.document", "xlsx");
    await contains(/53 列/);
    await click("art.document", "xmind");
    await contains(/运营管理台[\s\S]*定时任务[\s\S]*异步任务/);
    clean("产品助手、修订 R2、端云 Story、测试设计三件套和四类检查点");

    await click("nav", "交付概览");
    await create("原型助手", "通勤预约结果", "按线路展示发车时间");
    await field("proto.cta").fill("检查调整后的文案");
    await click("proto.toggle");
    await click("proto.save");
    await contains(/v2 · 已保存/);
    const prototypeId = (await page.locator(".topbar").innerText()).match(/PG-\d+/)[0];
    await openRequest("PG-248");
    await pane("交互原型");
    assert.notEqual(await field("proto.cta").inputValue(), "检查调整后的文案");
    await click("proto.variant", "刚好到期");
    await contains(/刷新/);
    await openRequest(prototypeId);
    assert.equal(await page.locator(".current-tab").innerText(), "交互原型");
    assert.equal(await action("space.pick").count(), 0);
    await contains(/v2 · 已保存/);
    assert.equal(await field("proto.cta").inputValue(), "检查调整后的文案");
    await openRequest("PG-248");
    await pane("工作记忆");
    await click("memory.sample");
    const summary = page.locator('[data-field^="memory.summary."]').first();
    await summary.fill("人工复核后的摘要，待确认缓存过期处理。");
    await click("memory.review");
    await click("memory.insert");
    assert.match(await field("thread").inputValue(), /人工复核后的摘要/);
    assert.equal(await content.locator(".mine").count(), 0, "草稿不应自动发送");
    await openRequest("PG-242");
    await pane("对话");
    assert.equal(await field("thread").inputValue(), "");
    await openRequest("PG-248");
    assert.match(await field("thread").inputValue(), /人工复核后的摘要/);
    await page.reload();
    assert.match(await action("members").innerText(), /全栈 · 体验/);
    await openRequest("PG-248");
    assert.match(await field("thread").inputValue(), /人工复核后的摘要/);
    await openRequest(prototypeId);
    assert.equal(await field("proto.cta").inputValue(), "检查调整后的文案");
    await openRequest("PG-248");
    clean("原型助手与版本、展开需求与重载标签、工作记忆仅填入当前会话草稿");

    await click("tab.activate", "需求概览");
    await click("stage.next");
    await contains(/待人工复核/);
    const confirm = action("evidence.confirm");
    assert.ok(await confirm.isDisabled());
    for (const [value, expected] of [
      ["duplicate", /重报「弱网命中缓存」.*漏报「缓存过期」/],
      ["swapped", /第 2 个打点错序/],
    ]) {
      await field("evidence.device").selectOption(value);
      await contains(expected);
      assert.ok(await confirm.isDisabled());
    }
    await field("evidence.device").selectOption("matched");
    for (const [value, expected] of [
      ["missing", /未确认推送/],
      ["pushed", /尚无执行报告/],
      ["changed", /回读断言与目标不符/],
      ["failed", /执行结果未返回 0/],
      ["clone", /实跑用例与目标不符/],
    ]) {
      await field("evidence.cloud").selectOption(value);
      await contains(expected);
      assert.ok(await confirm.isDisabled());
    }
    await field("evidence.cloud").selectOption("passed");
    await contains(/TASK-PG-248-01/);
    assert.ok(await confirm.isDisabled());
    await click("evidence.review");
    await confirm.click();
    await contains(/宋宁 已确认/);
    await click("evidence.revoke");
    assert.ok(await confirm.isDisabled());
    await click("evidence.review");
    await confirm.click();
    await field("evidence.cloud").selectOption("clone");
    assert.ok(await confirm.isDisabled());
    await field("evidence.cloud").selectOption("passed");
    await click("evidence.review");
    assert.ok(await confirm.isEnabled());
    await switchMember("林芮");
    await openRequest("PG-248");
    await pane("测试验收");
    assert.ok(await confirm.isDisabled(), "不能沿用另一位成员的手工复核");
    assert.equal(await action("evidence.review").getAttribute("aria-checked"), "false");
    await click("evidence.review");
    await confirm.click();
    await contains(/林芮 已确认/);
    clean("PG-248 打点错序与漏重相抵、五类云侧反例、签收失效、不同成员各自手工复核");

    // A stale instance of PRD in another member's tabs must refresh to the shared baseline.
    await switchMember("宋宁");
    await openRequest("PG-248");
    await contains(/林芮 已确认/);
    assert.equal(await action("evidence.revoke").count(), 0, "其他成员不能撤销林芮的签收");
    await pane("交付物");
    await contains(/工作区修订 R1/);
    await click("art.edit");
    await field("art.draft").fill("宋宁未提交草稿 450 秒");
    await switchMember("林芮");
    await openRequest("PG-248");
    await pane("交付物");
    await click("art.edit");
    await field("art.draft").fill("超过 360 秒隐藏预计时长");
    await click("art.save");
    await contains(/工作区修订 R2/);
    await switchMember("宋宁");
    await openRequest("PG-248");
    await pane("交付物");
    await contains(/工作区修订 R2[\s\S]*超过 360 秒隐藏预计时长/);
    assert.equal(await field("art.draft").inputValue(), "宋宁未提交草稿 450 秒");
    await click("art.save");
    assert.match(await page.locator("#toast").innerText(), /已有新修订/);
    await click("art.cancel");
    assert.doesNotMatch(await content.innerText(), /450 秒/);
    await click("art.section", "SE 方案");
    await contains(/达到 360 秒/);
    await click("art.section", "测试设计");
    await click("art.branch", "SCHD");
    await contains(/359、360、361 秒/);
    await click("art.branch", "API");
    await contains(/有效时长为 360 秒/);
    await pane("测试验收");
    assert.equal(await action("evidence.review").count(), 0);
    assert.equal(await page.locator('[data-action="evidence.confirm"]:enabled').count(), 0);
    await switchMember("沈越");
    await openRequest("PG-248");
    await click("tab.activate", "需求概览");
    await click("stage.next");
    assert.equal(await page.locator(".current-tab").innerText(), "测试验收");
    assert.equal(await page.locator('[data-action="evidence.confirm"]:enabled').count(), 0);
    await contains(/旧凭证已失效[\s\S]*超过 360 秒隐藏预计时长/);
    await click("evidence.refresh");
    const fresh = await content.innerText();
    assert.equal(fresh.match(/expiresAfterSec eq 360/g)?.length, 2, "回读和实跑均需匹配新时限");
    assert.equal(fresh.match(/criteriaRevision eq R2/g)?.length, 2);
    assert.match(fresh, /TASK-PG-248-01-R2/);
    assert.doesNotMatch(fresh, /expiresAfterSec eq 600/);
    assert.ok(await confirm.isDisabled());
    await click("evidence.review");
    await confirm.click();
    await contains(/沈越 已确认/);
    await click("tab.activate", "需求概览");
    await click("stage.next");
    await contains(/进入交付回看/);
    clean("PG-248 跨成员 PRD 基线与签收人约束、旧证据失效、重新核验后交付");

    await openRequest("PG-242");
    await pane("协同决策");
    await click("decision.start");
    await click("nav", "WeLink 助手");
    assert.equal(await action("welink.decision").count(), 0, "未指定成员不得代领产品卡片");
    const receipt = async (name, choice) => {
      await switchMember(name);
      await click("nav", "WeLink 助手");
      assert.equal(await action("welink.decision").count(), 1);
      await click("welink.decision");
      await click("decision.receive");
      assert.ok(await action("decision.submit").isDisabled());
      await click("decision.choose", choice);
      await click("decision.submit");
    };
    await receipt("林芮", "按单次上报验收");
    await receipt("高远", "端云并行");
    await switchMember("沈越");
    await click("nav", "WeLink 助手");
    assert.equal(await action("welink.decision").count(), 0);
    await receipt("顾川", "提交部署回执");
    assert.equal(await action("decision.pick", "沈越").count(), 0);
    await receipt("李沐", "提交构建回执");
    assert.equal(await action("decision.pick", "沈越").count(), 1);
    await contains(/APP-242-R1[\s\S]*SVC-242-R1/);
    await receipt("沈越", "本轮复验通过");
    await contains(/已回传复验结论/);
    await contains(/正式验收需另行核对/);
    clean("PG-242 五位成员通过 WeLink 演练产品、SE、云端先回、端侧后回、单次测试复验");

    await click("nav", "运行中心");
    await click("ops.pause");
    await click("ops.resume");
    await click("ops.retry");
    await click("ops.next");
    await click("ops.scope", "服务器");
    await contains(/服务/);
    await click("ops.tab", "Agent2 API");
    await contains(/成功率[\s\S]*P95[\s\S]*Token 用量/);
    assert.equal(await page.locator('[data-action="ops.default"]:disabled').count(), 1);
    const daily = await content.innerText();
    await click("ops.range", "7 天");
    assert.notEqual(await content.innerText(), daily);
    await click("ops.range", "30 天");
    const next = action("ops.default").nth(1);
    await next.click();
    await contains(/当前默认\s*Qwen3 Coder/);
    clean("本机 Bot 暂停、继续、重试，服务器任务和 Agent2 API 用量与默认模型");

    await openRequest("PG-248");
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      for (const name of ["交付物", "交互原型", "测试验收", "协同决策", "工作记忆", "运行轨迹", "对话"]) {
        await pane(name);
        const dims = await content.evaluate((d) => [d.scrollWidth, d.clientWidth]);
        assert.ok(dims[0] <= dims[1] + 1, width + "px " + name + " overflow: " + dims);
      }
    }
    clean("360、768、1280 三种宽度的七类需求标签页");
  } finally {
    await context.close();
  }
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  try {
    await check(browser);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
