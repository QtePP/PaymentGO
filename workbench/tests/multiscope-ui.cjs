/** Browser regression for the built, standalone workbench. Only use synthetic inputs in an isolated context. */
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const memberLead = "宋宁";
const memberQA = "沈越";
async function assertMember(page, member) {
  assert.match(await page.locator('[data-action="members"]').innerText(), new RegExp(member));
}
async function switchAccount(page, member) {
  await page.locator('[data-action="members"]').click();
  await page.locator('dialog[open] [data-action="logout"]').click();
  await page.locator('[data-action="login.select"]').filter({ hasText: member }).click();
  await page.locator('[data-action="login.enter"]').click();
  await assertMember(page, member);
}
async function openDelivery(page, entry, member) {
  await page.goto(entry);
  await assertMember(page, memberLead);
  assert.equal(await page.locator('[data-action="login.enter"]').count(), 0);
  assert.ok(await page.locator('.req-card[data-action="delivery.detail"]').count());
  const rail = page.locator(".rail");
  assert.equal(await rail.locator('[data-action="space.pick"],[data-action="workspace.open"]').count(), 0);
  assert.doesNotMatch(await rail.innerText(), /搜索或切换工作区|最近工作区/);
  if (member !== memberLead) await switchAccount(page, member);
}
async function enterWorkspace(page, id) {
  const home = page.locator('.rail [data-action="nav"]').filter({ hasText: "交付概览" });
  if (!(await home.isVisible())) await page.locator('.topbar [data-action="rail"]').click();
  await home.click();
  await page.locator('.req-card[data-action="delivery.detail"]').filter({ hasText: id }).click();
  await page.locator('dialog[open] [data-action="workspace.open"][aria-label="进入工作区"]').click();
  assert.ok((await page.locator(".topbar").innerText()).includes(id));
}

// --windows simulates multiple app windows sharing the same local browser profile.
async function simultaneousWindows(context, entry, issues) {
  const appWindows = [];
  const open = async (member) => {
    const page = await context.newPage();
    appWindows.push(page);
    page.setDefaultTimeout(4000);
    page.on("pageerror", (e) => issues.push(e.message));
    page.on("console", (msg) => {
      if (["warning", "error"].includes(msg.type())) issues.push(msg.text());
    });
    const action = (id) => page.locator('[data-action="' + id + '"]');
    await openDelivery(page, entry, member);
    await enterWorkspace(page, "PG-242");
    const start = action("tab.open").filter({ hasText: "继续对话" });
    if (await start.count()) await start.click();
    const input = page.locator('[data-field="thread"]');
    const session = await page.locator(".session-info .mono").innerText();
    return {
      session,
      read: () => input.inputValue(),
      async write(text) {
        await input.fill(text);
        // Step the browser timer past the debounced save. No storage or app internals are queried.
        await page.clock.runFor(1000);
        assert.equal(await input.inputValue(), text);
      },
    };
  };
  const driver = await context.newPage();
  await driver.clock.install({ time: new Date("2026-12-15T03:00:00Z") });
  await driver.clock.pauseAt(new Date("2026-12-15T03:00:05Z"));
  const lead = await open("宋宁");
  await lead.write("宋宁的第一版记录");
  const qa = await open("沈越");
  assert.notEqual(lead.session, qa.session);
  assert.equal(await qa.read(), "");
  await qa.write("沈越的第一版记录");
  await lead.write("宋宁的复核草稿");
  const qaReview = await open("沈越");
  assert.equal(await qaReview.read(), "沈越的第一版记录", "A stale window cannot erase another member's edit");
  assert.equal(qaReview.session, qa.session);
  await qa.write("沈越的最新草稿");
  await lead.write("宋宁的最终草稿");
  // Explicit navigation triggers pagehide even when closing a headless tab skips it.
  for (const page of appWindows) {
    await page.goto("about:blank");
    await page.close();
  }
  const leadCheck = await open("宋宁");
  assert.equal(leadCheck.session, lead.session);
  assert.equal(await leadCheck.read(), "宋宁的最终草稿");
  const qaCheck = await open("沈越");
  assert.equal(qaCheck.session, qa.session);
  assert.equal(await qaCheck.read(), "沈越的最新草稿");
  assert.deepEqual(issues, []);
  console.log("PASS concurrent member windows retain separate drafts through stale edits and closing");
}

async function main() {
  const entry = pathToFileURL(path.resolve(__dirname, "../dist/PaymentGo.html")).href;
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PW_BIN || undefined });
  try {
    const context = await browser.newContext({
      offline: true,
      serviceWorkers: "block",
      viewport: { width: 1366, height: 768 },
      locale: "zh-CN",
    });
    const issues = [];
    const warnings = [];
    context.on("request", (req) => {
      if (!req.url().startsWith("file:") && !req.url().startsWith("data:"))
        issues.push("Unexpected network request");
    });
    if (process.argv.includes("--windows")) {
      await simultaneousWindows(context, entry, issues);
      return;
    }
    const page = await context.newPage();
    page.on("pageerror", (err) => issues.push(err.message));
    page.on("console", (log) => {
      if (log.type() === "error") issues.push(log.text());
      if (log.type() === "warning") warnings.push(log.text());
    });
    page.setDefaultTimeout(4000);
    const action = (id, root = page) => root.locator('[data-action="' + id + '"]');
    const field = (id) => page.locator('[data-field="' + id + '"]');
    const modal = page.locator("dialog[open]");
    const content = page.locator(".content");
    const tray = page.locator(".tabs-bar");
    const tabs = (label) => action("tab.activate", tray).filter({ hasText: label });
    const localMarker = "本机核验 · 领取成功事件";
    const localDraft = "草稿 A · 核对成功页";
    const serverMarker = "服务器核验 · 按编号复核流水";
    const serverDraft = "草稿 B · 服务器核对请求";
    const noteA = "标签甲独立备注";
    const noteB = "标签乙独立备注";
    const noteQA = "测试成员独立备注";
    const note = page.getByLabel("本页备注", { exact: true });
    const search = page.getByPlaceholder("在当前页查找编号、内容或状态");
    const memo = page.locator(".pt-memo");
    const portalStatus = page.locator(".pt-actions .tag");

    const openWorkspace = (id) => enterWorkspace(page, id);
    async function sessionId() {
      const id = await page.locator(".session-info .mono").innerText();
      assert.match(id, /^session-[a-z0-9-]+$/i);
      return id;
    }
    async function openMain() {
      await action("tab.open", content).filter({ hasText: "继续对话" }).click();
      return sessionId();
    }
    async function sendThenDraft(marker, draft) {
      assert.equal(await field("thread").inputValue(), "");
      await field("thread").fill(marker);
      await action("thread.send").click();
      await page.locator(".chat-line.theirs").last().waitFor();
      assert.ok((await content.innerText()).includes(marker));
      assert.equal(await field("thread").inputValue(), "");
      await field("thread").fill(draft);
    }
    async function checkSession(id, draft, expected, excluded) {
      assert.equal(await sessionId(), id);
      assert.equal(await field("thread").inputValue(), draft);
      const body = await content.innerText();
      if (expected) assert.ok(body.includes(expected));
      for (const marker of excluded) assert.ok(!body.includes(marker), "Unrelated conversation on screen");
    }
    async function expectScopeBlock(fieldName, prompt) {
      const editor = field(fieldName);
      await page.clock.runFor(4000);
      await editor.fill(prompt);
      const before = warnings.length;
      await action(fieldName + ".send").click();
      const notice = page.getByRole("status");
      assert.ok(await notice.isVisible());
      const reason = await notice.innerText();
      assert.match(reason, /编号|工作区|范围/);
      // A rejection can also log the same message. Other browser warnings are regressions.
      if (warnings.length > before && warnings[before] === reason) warnings.splice(before, 1);
      assert.equal(await editor.inputValue(), prompt, "Keep a declined prompt for correction");
      assert.equal(await action("route.confirm").count(), 0, "No fallback target in a fixed workspace");
      assert.equal(await page.getByText(prompt, { exact: true }).and(page.locator(".bubble")).count(), 0);
    }
    async function openEvents() {
      await action("tab.new", tray).click();
      await action("tab.open", modal).filter({ hasText: "埋点" }).click();
      const url = await page.locator(".pt-url .mono").innerText();
      assert.match(url, /PG-242$/);
      return url;
    }
    async function writeNote(text) {
      await note.fill(text);
      await action("portal.write").click();
      assert.equal(await memo.innerText(), "本页记录 · " + text);
    }
    async function checkPaused() {
      assert.equal(await portalStatus.innerText(), "已暂停");
      assert.equal(await note.isDisabled(), true);
      const history = await page.locator(".pt-timeline").innerText();
      await page.clock.runFor(3000);
      assert.equal(await portalStatus.innerText(), "已暂停");
      assert.equal(await page.locator(".pt-timeline").innerText(), history);
    }
    // A controllable clock advances whole background ticks without any wall-clock races.
    await page.clock.install({ time: new Date("2026-12-15T03:00:00.000Z") });
    await page.clock.pauseAt(new Date("2026-12-15T03:00:05.000Z"));
    await openDelivery(page, entry, memberLead);
    await openWorkspace("PG-242");
    const local = await openMain();
    await expectScopeBlock("thread", "请复核 PG-248 这条需求的验收口径");
    await field("thread").fill("");
    await sendThenDraft(localMarker, localDraft);
    await page.locator('.topbar [aria-label="工作区设置"]').click();
    const serverPanel = page.locator(".soft-block").filter({ hasText: "服务器" });
    await action("tab.open", serverPanel).filter({ hasText: "打开 DSH 会话" }).click();
    const server = await sessionId();
    assert.notEqual(server, local);
    await sendThenDraft(serverMarker, serverDraft);
    await checkSession(server, serverDraft, serverMarker, [localMarker, localDraft]);
    await tabs(/^对话$/).click();
    await checkSession(local, localDraft, localMarker, [serverDraft, serverMarker]);
    // Multiple conversations in the same runtime get their own tabs and keep their own drafts.
    await action("thread.pick").click();
    await action("thread.create", modal).filter({ hasText: "新建本机会话" }).click();
    const secondary = await sessionId();
    assert.ok(![server, local].includes(secondary));
    await checkSession(secondary, "", null, [localMarker, serverMarker]);
    await field("thread").fill("本机独立的第二份对话草稿");
    await tabs(/^对话$/).click();
    await checkSession(local, localDraft, localMarker, [serverMarker]);
    await tabs(/^对话 2$/).click();
    await checkSession(secondary, "本机独立的第二份对话草稿", null, [localMarker, serverMarker]);
    await tabs(/^对话$/).click();
    console.log("PASS distinct PC and server sessions, histories and drafts");

    await openWorkspace("PG-248");
    const other = await openMain();
    assert.ok(![server, local].includes(other));
    await checkSession(other, "", null, [serverMarker, localMarker]);
    await field("thread").fill("通勤卡片草稿");
    await openWorkspace("PG-242");
    await checkSession(local, localDraft, localMarker, [serverMarker, "通勤卡片草稿"]);
    await tabs("服务器").click();
    await checkSession(server, serverDraft, serverMarker, [localMarker, "通勤卡片草稿"]);
    console.log("PASS switching requirements restores the matching tab and draft");

    const eventUrl = await openEvents();
    await action("portal.run").click();
    assert.ok(await note.isDisabled());
    await page.clock.runFor(1500);
    assert.match(await page.locator(".pt-timeline").innerText(), /定位当前页/);
    await action("portal.pause").click();
    await checkPaused();
    await action("portal.resume").click();
    await action("portal.take").click();
    assert.equal(await portalStatus.innerText(), "手工操作");
    await search.fill("领券成功");
    await action("portal.select").filter({ hasText: "领券成功" }).click();
    assert.match(await page.locator(".pt-detail").innerText(), /2 条/);
    await writeNote(noteA);
    await page.clock.runFor(3000);
    assert.equal(await note.inputValue(), noteA);
    assert.equal(await search.inputValue(), "领券成功");
    assert.equal(await portalStatus.innerText(), "手工操作");
    await page.getByRole("button", { name: "交还给 Agent", exact: true }).click();
    assert.ok(await note.isDisabled());
    await page.clock.runFor(3000);
    assert.equal(await search.inputValue(), "领券成功");
    assert.equal(await note.inputValue(), noteA);
    assert.match(await page.locator(".pt-detail").innerText(), /2 条/);
    await action("portal.take").click();
    assert.ok(await note.isEnabled());
    console.log("PASS pause, takeover, filtered handback and second takeover in the same tab");

    assert.equal(await openEvents(), eventUrl);
    assert.equal(await tabs("埋点").count(), 2);
    assert.equal(await note.inputValue(), "");
    assert.equal(await search.inputValue(), "");
    assert.equal(await memo.count(), 0);
    await writeNote(noteB);
    await action("portal.run").click();
    await tabs("埋点").first().click();
    assert.equal(await note.inputValue(), noteA);
    assert.equal(await search.inputValue(), "领券成功");
    await tabs("埋点").last().click();
    await checkPaused();
    assert.match(await memo.innerText(), new RegExp(noteB));
    await action("portal.resume").click();
    await openWorkspace("PG-248");
    await checkSession(other, "通勤卡片草稿", null, [serverMarker, localMarker]);
    assert.equal(await tabs("埋点").count(), 0);
    await openWorkspace("PG-242");
    await checkPaused();
    await action("portal.take").click();
    assert.equal(await note.inputValue(), noteB);
    await page.setViewportSize({ width: 375, height: 812 });
    for (const index of [0, 1]) {
      await action("tab.all", tray).click();
      await action("tab.activate", modal).filter({ hasText: "埋点" }).nth(index).click();
      assert.equal(await note.inputValue(), index ? noteB : noteA);
      const clipped = await page
        .locator(".topbar,.tabs-bar,.content,.pt-browser")
        .evaluateAll((nodes) => nodes.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.className));
      assert.deepEqual(clipped, [], "The narrow tab switcher and portal stay within the viewport");
    }
    await openWorkspace("PG-248");
    await checkSession(other, "通勤卡片草稿", null, [serverMarker, localMarker]);
    await openWorkspace("PG-242");
    assert.equal(await note.inputValue(), noteB);
    await page.setViewportSize({ width: 1366, height: 768 });
    console.log("PASS equal URLs retain independent page state and pause on tab or workspace change");

    await action("nav", page.locator(".rail")).filter({ hasText: "SuperAgent" }).click();
    // Entering a conversation through the common entry must not consume its unsent PC draft.
    await field("agentScope").selectOption("PG-242");
    await expectScopeBlock("assistant", "核对 PG-242 和 PG-248 的验收口径");
    await expectScopeBlock("assistant", "每天给我投递 PG-248 的质量日报");
    await field("assistant").fill("查一下 PG-242 的领券规则");
    await action("assistant.send").click();
    await checkSession(local, localDraft, "查一下 PG-242 的领券规则", [serverMarker]);
    await action("nav", page.locator(".rail")).filter({ hasText: "SuperAgent" }).click();
    await action("welink.bind").click();
    await field("form.scope").selectOption("PG-242");
    await action("bind.consent").click();
    await action("bind.apply").click();
    for (const target of ["PG-248", "PG-113", "SR10248DG", "PG-9999"]) {
      await expectScopeBlock("we", "请帮我查 " + target + " 的通勤卡片弱网缓存");
      assert.equal(await page.locator(".we-record").count(), 0);
    }
    await field("we").fill("请核验 PG-108 的领券上报");
    await action("we.send").click();
    await action("tab.open", content).filter({ hasText: "打开同一会话" }).click();
    await checkSession(server, serverDraft, "请核验 PG-108 的领券上报", [localMarker, "PG-248"]);
    await tabs("埋点").last().click();
    await action("nav", page.locator(".rail")).filter({ hasText: "WeLink 助手" }).click();
    await field("we").fill("仅宋宁可见的助手草稿");
    console.log("PASS explicit scope collisions are rejected and inbound messages preserve existing drafts");
    await switchAccount(page, memberQA);
    await action("nav", page.locator(".rail")).filter({ hasText: "WeLink 助手" }).click();
    assert.equal(await field("we").count(), 0);
    assert.equal(await page.locator(".we-record").count(), 0);
    assert.ok(!(await content.innerText()).includes("仅宋宁"));
    await openWorkspace("PG-242");
    assert.equal(await tabs("埋点").count(), 0);
    const qa = await openMain();
    assert.ok(![server, local, other].includes(qa));
    await checkSession(qa, "", null, [serverMarker, localMarker]);
    await field("thread").fill("测试用户草稿");
    assert.equal(await openEvents(), eventUrl);
    assert.equal(await memo.count(), 0);
    await writeNote(noteQA);
    await action("portal.run").click();
    await page.reload();
    await assertMember(page, memberQA);
    await openWorkspace("PG-242");
    await checkPaused();
    assert.equal(await note.inputValue(), noteQA);
    await tabs(/^对话$/).click();
    await checkSession(qa, "测试用户草稿", null, [serverMarker, localMarker]);
    console.log("PASS member-local bindings, tabs and sessions reload without resuming portal actions");

    await switchAccount(page, memberLead);
    await action("nav", page.locator(".rail")).filter({ hasText: "WeLink 助手" }).click();
    assert.equal(await field("we").inputValue(), "仅宋宁可见的助手草稿");
    await openWorkspace("PG-242");
    assert.equal(await tabs("埋点").count(), 2);
    assert.equal(await note.inputValue(), noteB);
    await tabs("埋点").first().click();
    assert.equal(await note.inputValue(), noteA);
    await tabs(/^对话$/).click();
    await checkSession(local, localDraft, localMarker, [serverMarker, "测试用户草稿"]);
    await openWorkspace("PG-248");
    const closers = action("tab.close", tray);
    const count = await closers.count();
    for (let n = count; n > 0; n--) {
      await closers.last().click();
      assert.equal(await closers.count(), n - 1);
    }
    assert.match(await content.innerText(), /已关闭所有标签/);
    await action("tab.reopen", content).click();
    assert.equal(await closers.count(), 1);
    await action("tab.close", tray).click();
    await action("tab.new", tray).click();
    await action("tab.open", modal)
      .filter({ hasText: /^对话$/ })
      .click();
    await checkSession(other, "通勤卡片草稿", null, [serverMarker, localMarker]);
    console.log("PASS close the last tab, reopen and recover the existing conversation");
    assert.deepEqual(issues, []);
    assert.deepEqual(warnings, []);
    assert.equal(context.pages().length, 1);
    assert.equal(page.url(), entry);
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
