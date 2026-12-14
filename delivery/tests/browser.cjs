/** Optional scripted browser review, runs against the offline file and ephemeral demo room only. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { pathToFileURL } = require("node:url"),
  path = require("node:path");
const html = path.resolve(process.argv[2] || "dist", "PaymentGo-负一屏.html");
const url = pathToFileURL(html).href;
const shot = async (p, label) => {
  if (process.env.REVIEW_SHOTS)
    await p.screenshot({ path: path.join(process.env.REVIEW_SHOTS, label + ".png"), fullPage: true });
};
const click = async (p, action) =>
  p
    .locator(
      ((await p.locator("dialog[open]").count()) ? "dialog " : "") + '[data-do="' + action + '"]:visible',
    )
    .first()
    .click({ timeout: 2000 });
const text = async (p, t) => p.getByText(t, { exact: true }).first().waitFor({ timeout: 3000 });
const act = async (p, k, value = "") => {
  await click(p, "act:" + k);
  await click(p, "submit" + (value ? ":" + value : ""));
  await p.waitForSelector("dialog[open]", { state: "detached" });
};
(async () => {
  const { demo } = await import("../demo.mjs");
  const { scenes } = await import("../scenes.mjs");
  const b = await chromium.launch(process.env.PW_BIN ? { executablePath: process.env.PW_BIN } : {});
  const server = demo(fs.readFileSync(html), "intro", process.env.PAYMENTGO_TEST_HARMONY === "1");
  const errors = [];
  const tab = async (w = 1366, h = 900) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on("pageerror", (e) => errors.push(e.stack));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.setDefaultTimeout(3000);
    return p;
  };
  const checkPage = async (p, label) => {
    const issues = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      labels: document.querySelector("main").innerText.match(/undefined|NaN|ST-217[123]|\[object Object\]/),
      dialog:
        document.querySelector("dialog[open] .dbody")?.scrollWidth -
          document.querySelector("dialog[open] .dbody")?.clientWidth || 0,
    }));
    assert.equal(issues.overflow, 0, label + " page overflow " + issues.overflow);
    assert.equal(issues.labels, null, label + " invalid label");
    assert.equal(issues.dialog, 0, label + " dialog overflow");
  };
  try {
    const p = await tab();
    await p.goto(url);
    await click(p, "preview:new");
    await text(p, "路况已过期");
    await p.locator("#slider").press("ArrowLeft");
    await text(p, "路况已过期");
    await p.locator("#slider").press("ArrowLeft");
    await text(p, "32");
    await click(p, "card");
    await click(p, "submit:accept");
    await act(p, "sync", "unchanged");
    await text(p, "待核对 PRD");
    await act(p, "sync", "updated");
    await act(p, "design");
    await click(p, "act:ark");
    await p.locator("input[value=edge]").check();
    await click(p, "submit");
    await act(p, "java");
    await act(p, "apiPush");
    await act(p, "apiTest");
    await act(p, "appTest");
    await text(p, "待修复");
    await p.reload();
    await text(p, "待修复");
    await act(p, "ark");
    await act(p, "appTest");
    await text(p, "端侧判据待确认");
    await click(p, "act:materials");
    for (const box of await p.locator("input[name=slot]").all()) await box.check();
    await click(p, "submit");
    await text(p, "端侧判据待确认");
    assert.equal(await p.locator('[data-do="act:sign"]').count(), 0);
    await click(p, "export");
    const promise = p.waitForEvent("download");
    await click(p, "file:4");
    const dl = await promise;
    const data = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
    assert.equal(data.changedScope.accepted, false);
    assert.equal(data.changedScope.evidence.cloud.outcomeOK, true);
    assert.ok(Object.values(data.changedScope.evidence.app.slots).every(Boolean));
    await click(p, "close");
    await click(p, "page:prd");
    await click(p, "act:raise");
    await p.fill("#value", "7");
    await p.fill("#note", "重新评审");
    await click(p, "submit");
    await text(p, "待产品决策");
    await click(p, "scenes");
    const newPage = p.context().waitForEvent("page");
    await click(p, "scene:edge");
    const opened = await newPage;
    await text(opened, "待修复");
    await opened.close();
    console.log("Offline end-to-end, expiry, stale source, repair, export and branching passed");
    await p.close();
    const tracking = await tab();
    const entry = pathToFileURL(path.resolve(path.dirname(html), "PaymentGo-端侧核验.html")).href;
    await tracking.goto(entry);
    await text(tracking, "87.5%");
    await click(tracking, "trackseq:forecast");
    await tracking.locator("dialog .seq-message").filter({ hasText: "尚未读取实际打点" }).waitFor();
    assert.equal(await tracking.locator(".seq-list .seq-row").count(), 9);
    await click(tracking, "trackseq:swapped");
    await tracking.locator('dialog [role="alert"]').filter({ hasText: "首处分歧 #7" }).waitFor();
    assert.match(await tracking.locator("dialog .seq-message").innerText(), /预期 #8.*实报 #7/);
    await checkPage(tracking, "sequence-alert");
    await shot(tracking, "sequence-alert");
    const actualFile = tracking.waitForEvent("download");
    await click(tracking, "trackseqexport:actual");
    const actual = JSON.parse(fs.readFileSync(await (await actualFile).path(), "utf8"));
    assert.equal(actual.reports[6].event, "C001");
    assert.equal(actual.prediction_id.length, 64);
    const seqFile = tracking.waitForEvent("download");
    await click(tracking, "trackseqexport:result");
    const seqPath = await (await seqFile).path();
    await click(tracking, "trackseq:normal");
    await text(tracking, "打点序列一致");
    await click(tracking, "trackseq:sample");
    assert.match(await tracking.locator("dialog .seq-message").innerText(), /重报/);
    await click(tracking, "close");
    await tracking.locator("#local-result").setInputFiles(seqPath);
    await tracking.locator('dialog [role="alert"]').filter({ hasText: "首处分歧 #7" }).waitFor();
    await click(tracking, "close");
    await click(tracking, "trackbranches");
    await text(tracking, "仅填充三个服务");
    await checkPage(tracking, "branch projection");
    await click(tracking, "close");
    await click(tracking, "trackdiff");
    await text(tracking, "已解决");
    const htmlResult = tracking.waitForEvent("download");
    await click(tracking, "trackhtml");
    const downloaded = await htmlResult;
    assert.match(downloaded.suggestedFilename(), /-report\.html$/);
    const reportText = fs.readFileSync(await downloaded.path(), "utf8");
    assert.match(reportText, /固定版本对比样例/);
    assert.match(reportText, /服务 4/);
    assert.doesNotMatch(reportText, /<script|<iframe/i);
    await click(tracking, "close");
    assert.equal(await tracking.locator('[data-do="trackdevice"]').count(), 0);
    await click(tracking, "trackfilter:gaps");
    assert.equal(await tracking.locator(".track-row").count(), 2);
    await click(tracking, "trackslot:1");
    assert.match(await tracking.locator("dialog").innerText(), /#4、#6/);
    await click(tracking, "close");
    await click(tracking, "variant:batch");
    await text(tracking, "100%");
    await click(tracking, "trackrecord");
    await click(tracking, "submit:batch");
    await text(tracking, "本端包已登记");
    await tracking.reload();
    await text(tracking, "本端包已登记");
    await click(tracking, "trackplan");
    await text(tracking, "swipe_until");
    const downloadMap = tracking.waitForEvent("download");
    await click(tracking, "trackmap");
    const config = JSON.parse(fs.readFileSync(await (await downloadMap).path(), "utf8"));
    assert.equal(config.traceId, "TC-41");
    assert.equal(config.controls.service_3, "REPLACE_service_3");
    await click(tracking, "close");
    const report = tracking.waitForEvent("download");
    await click(tracking, "trackresult");
    const fn = await (await report).path();
    await tracking.locator("#local-result").setInputFiles(fn);
    await text(tracking, "本地摘要 · 只读预览");
    assert.match(await tracking.locator("dialog").innerText(), /时间越界/);
    await click(tracking, "close");
    await click(tracking, "trackcase:TC-42");
    await text(tracking, "缺云端凭证");
    await click(tracking, "trackdiff");
    assert.match(await tracking.locator("dialog").innerText(), /暂不判断版本回归/);
    await click(tracking, "close");
    await tracking.locator("#local-result").setInputFiles(fn);
    await text(tracking, "摘要归属不符");
    await click(tracking, "close");
    await click(tracking, "page:cases");
    await click(tracking, "branch:ASYNC");
    await click(tracking, "testcase:TC-31");
    await click(tracking, "trackcase:TC-31");
    await text(tracking, "同次刷新");
    await tracking.close();
    if (process.env.PAYMENTGO_TEST_HARMONY === "1") {
      config.device = "dev-000000000000";
      for (const id of Object.keys(config.controls)) config.controls[id] = "test_" + id;
      const previewServer = demo(fs.readFileSync(html), "tracking", true, config);
      await new Promise((ready) => previewServer.listen(0, "127.0.0.1", ready));
      try {
        const previewTab = await tab();
        await previewTab.goto("http://127.0.0.1:" + previewServer.address().port + "/?room&role=qa");
        await click(previewTab, "page:tracking");
        await click(previewTab, "trackdevice");
        await text(previewTab, "确认在测试机执行");
        assert.match(await previewTab.locator("dialog").innerText(), /test_service_3/);
        await click(previewTab, "close");
        await previewTab.close();
      } finally {
        previewServer.closeAllConnections();
        previewServer.close();
      }
    }
    console.log("Tracking details, batch, persistence, local file isolation, H5 and test-case links passed");
    const special = await tab();
    await special.goto(pathToFileURL(path.resolve(path.dirname(html), "PaymentGo-云龙APITest.html")).href);
    await text(special, "证据不足");
    await click(special, "proof:TC-20");
    assert.match(await special.locator("dialog").innerText(), /YL-REF-01/);
    await special.keyboard.press("Escape");
    await act(special, "apiTest");
    await text(special, "执行通过");
    await special.goto(url + "?scene=joint");
    await click(special, "act:apiPush");
    await special.locator("input[value=noId]").check();
    await click(special, "submit");
    await text(special, "推送未确认");
    assert.equal(await special.locator('[data-do="act:apiTest"]').count(), 0);
    await act(special, "apiPush");
    await text(special, "未执行");
    await click(special, "act:apiTest");
    await special.locator("input[value=copied]").check();
    await click(special, "submit");
    await special.reload();
    assert.match(await special.locator(".cloud-note").innerText(), /执行步骤与目标不符/);
    for (const [type, n, expected] of [
      ["push", 5, "内容一致"],
      ["run", 6, "执行步骤与目标不符"],
    ]) {
      await click(special, "stage:" + type);
      const prom = special.waitForEvent("download");
      await click(special, "file:" + n);
      const f = await prom;
      assert.ok(fs.readFileSync(await f.path(), "utf8").includes(expected));
      await click(special, "close");
    }
    await special.goto(pathToFileURL(path.resolve(path.dirname(html), "PaymentGo-测试设计.html")).href);
    for (const [action, name] of [
      ["file:7", "测试方案.md"],
      ["material:sheet", "测试用例.xlsx"],
      ["material:mind", "评审脑图.xmind"],
    ]) {
      const prom = special.waitForEvent("download");
      await click(special, action);
      const dl = await prom;
      assert.equal(dl.suggestedFilename(), name);
      assert.deepEqual(
        fs.readFileSync(await dl.path()),
        fs.readFileSync(path.resolve(path.dirname(html), "样例交付物", name)),
      );
    }
    await click(special, "schema");
    await special.fill("#column-search", "Testcase_LastResult");
    assert.equal(await special.locator("#column-list>div:visible").count(), 1);
    assert.match(await special.locator("#column-list>div:visible").innerText(), /最新结果/);
    await click(special, "close");
    await click(special, "branch:API");
    await click(special, "testcase:TC-20");
    assert.match(await special.locator("dialog").innerText(), /DEMO217_API_002/);
    await click(special, "proof:TC-20");
    assert.match(await special.locator("dialog").innerText(), /COMMUTE-20/);
    await special.keyboard.press("Escape");
    await special.goto(url + "?scene=archive");
    await text(special, "回读缺项");
    await click(special, "act:sdd");
    await special.locator("input[value=duplicate]").check();
    await click(special, "submit");
    await text(special, "发现重名，暂停");
    await act(special, "sdd");
    await text(special, "回读一致");
    await click(special, "route:reference");
    await text(special, "设计基线 v2.0");
    await click(special, "route:prd");
    await click(special, "ticket-type:RR");
    await click(special, "locale:en-US");
    await text(special, "--type RR --lang en-US");
    await special.fill("#doc-reference", "DTS0001");
    await click(special, "recognize");
    assert.match(await special.locator("#recognized").innerText(), /DTS/);
    assert.equal(await special.locator("#doc-reference").inputValue(), "");
    await special.close();
    console.log(
      "Three downloads match the handoff, bilingual columns, case trace, source and archive routing passed",
    );
    console.log("Yunlong identity mismatch, missing tcId, copied steps, refresh and two downloads passed");
    for (const width of [1440, 390, 320]) {
      const pg = await tab(width, width === 1440 ? 940 : 800);
      for (const scene in scenes) {
        await pg.goto(url + "?scene=" + scene);
        await checkPage(pg, scene);
        if (width !== 320) await shot(pg, "inspect-" + width + "-" + scene);
      }
      for (const to of [
        "home",
        "mine",
        "log",
        "helper",
        "memory",
        "prd",
        "se",
        "stories",
        "cases",
        "tracking",
        "qa",
        "sources",
      ]) {
        if (width < 1121) await click(pg, "nav");
        await click(pg, "page:" + to);
        await checkPage(pg, width + "-" + to);
        if (to === "tracking") {
          await click(pg, "trackcase:TC-41");
          await click(pg, "trackseq:forecast");
          await click(pg, "trackseq:swapped");
          await checkPage(pg, "sequence-" + width);
          await click(pg, "close");
        }
        if (width === 1440 && ["helper", "sources"].includes(to)) await shot(pg, "inspect-" + to);
      }
      await pg.goto(url + "?scene=joint");
      for (const a of [
        "schema",
        "testcase:TC-22",
        "mindmap",
        "trace:1",
        "proof:TC-20",
        "stage:push",
        "stage:run",
        "act:apiPush",
        "act:materials",
        "act:appTest",
        "export",
        "card",
        "help",
        "mapping",
        "scenes",
        "roles",
      ]) {
        await pg.evaluate((action) => {
          let btn = document.querySelector('[data-do="' + action + '"]');
          if (!btn) {
            btn = document.createElement("button");
            btn.dataset.do = action;
            document.body.append(btn);
          }
          btn.click();
        }, a);
        await pg.waitForSelector("dialog[open]");
        await checkPage(pg, width + "-" + a);
        await pg.keyboard.press("Escape");
      }
      await pg.close();
      console.log(width + "px scenes, views and dialogs passed");
    }
    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    const base = "http://127.0.0.1:" + server.address().port + "/?room&role=";
    const pages = await Promise.all(
      ["pm", "pm", "se", "ark", "java", "qa"].map(async (k) => {
        const t = await tab();
        await t.goto(base + k, { waitUntil: "domcontentloaded" });
        await text(t, "多人演练");
        return t;
      }),
    );
    const [pm, second, se, ark, java, qa] = pages;
    await click(second, "card");
    await act(pm, "resolve", "accept");
    await text(second, "待核对 PRD");
    await click(second, "submit:keep");
    await second.locator(".error").filter({ hasText: "更新" }).waitFor();
    await act(se, "sync", "updated");
    await act(se, "design");
    await Promise.all([text(ark, "端云开发中"), text(java, "端云开发中")]);
    await Promise.all([click(ark, "act:ark"), click(java, "act:java")]);
    await Promise.all([click(ark, "submit"), click(java, "submit")]);
    await text(qa, "待校验推送");
    await act(qa, "apiPush");
    await act(qa, "apiTest");
    await act(qa, "appTest");
    await act(qa, "materials");
    await text(pm, "端侧判据待确认");
    await click(qa, "page:tracking");
    if (process.env.PAYMENTGO_TEST_SEQUENCE === "1") {
      await click(qa, "trackseq:forecast");
      await click(qa, "trackseq:swapped");
      await qa.locator('dialog [role="alert"]').filter({ hasText: "首处分歧 #7" }).waitFor();
      await click(qa, "close");
    }
    await click(qa, "trackbranches");
    await text(qa, "曝光并点击");
    if (process.env.PAYMENTGO_TEST_HARMONY === "1")
      assert.match(await qa.locator("dialog").innerText(), /本机插件复核/);
    await click(qa, "close");
    await click(qa, "trackrecord");
    await click(qa, "submit:equal");
    await text(qa, "本端包已登记");
    await click(pm, "page:tracking");
    await text(pm, "本端包已登记");
    await java.reload({ waitUntil: "domcontentloaded" });
    await text(java, "端侧判据待确认");
    console.log("Six windows, stale decision, parallel commits, shared review and refresh passed");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
    server.closeAllConnections();
    server.close();
    if (errors.length) console.error(errors.slice(0, 3));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
