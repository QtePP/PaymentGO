const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { readFile, writeFile } = require("node:fs/promises");
const { unzipSync, strFromU8 } = require("fflate");
const out = (file) => resolve(__dirname, "../dist", file);
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.PW_BIN });
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, offline: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) errors.push(m.text());
  });
  page.on("request", (r) => {
    if (!/^(file|blob):/.test(r.url())) errors.push("external request");
  });
  page.setDefaultTimeout(4400);
  const select = (a, label = "") => page.locator('[data-action="' + a + '"]').filter({ hasText: label });
  const click = async (a, label = "", i = 0) => select(a, label).nth(i).click();
  const f = (k) => page.locator('[data-field="' + k + '"]');
  const content = page.locator(".content");
  const contains = async (regex) => assert.match(await content.innerText(), regex);
  const shot = async (name) => {
    await page.waitForTimeout(140);
    await page.screenshot({ path: out(name + ".png") });
  };
  async function save(name, action) {
    const take = page.waitForEvent("download");
    await click(action);
    const dl = await take;
    await dl.saveAs(out(name));
    return readFile(out(name));
  }
  async function fit(view) {
    for (const width of [320, 390, 768, 1100, 1366, 1440]) {
      await page.setViewportSize({ width, height: 960 });
      const overflow = await page.evaluate(() => {
        const el = document.querySelector(".content");
        const subjects = Array.from(
          el.querySelectorAll(
            ".panel, .tb-shell, .hb-group, .tb-event-table, .am-example, .am-path, .tb-steps",
          ),
        );
        const out = subjects
          .filter(
            (n) => n.getBoundingClientRect().right > innerWidth + 1 || n.getBoundingClientRect().left < -1,
          )
          .map((n) => n.className);
        if (el.scrollWidth > el.clientWidth + 1) out.push("content-" + (el.scrollWidth - el.clientWidth));
        return out;
      });
      assert.deepEqual(overflow, [], view + " at " + width + " px " + JSON.stringify(overflow));
    }
  }
  try {
    await page.addInitScript(() => {
      window.wire = [];
      window.addEventListener("paymentgo:wire", (event) => window.wire.push(...event.detail));
    });
    await page.goto(pathToFileURL(out("PaymentGo-负一屏分发.html")).href + "?wire=1");
    await contains(/实机结构回放/);
    await contains(/2 行 × 4 列/);
    await fit("tablet");
    await shot("tablet-start");
    await click("tablet.step", "向上滑动");
    await contains(/340 px/);
    await click("tablet.step", "服务 · 更多");
    await contains(/新页面出现市场标题/);
    await click("tablet.step", "小游戏");
    await contains(/小游戏分类/);
    await fit("market");
    await shot("tablet-games");
    await click("tablet.step", "选择元服务");
    await contains(/同一个市场/);
    assert.deepEqual(
      JSON.parse(await save("tablet-layout.json", "tablet.export")),
      require("../tablet/geometry.json"),
    );
    await click("replay.open", "DSH 工具实录");
    await contains(/pg_tablet_layout/);
    assert.match(await page.locator(".topbar").innerText(), /PG-233/);
    await shot("tablet-tool");
    await click("replay.open", "实录对话");
    await contains(/模拟本轮快照不可用/);
    await click("replay.open", "查看本轮轨迹", 1);
    await contains(/SAMPLE_UNAVAILABLE/);
    await click("onto.scope", "平板观察");
    await click("tablet.mode", "快照与事件");
    await contains(/快照漏掉/);
    await fit("compare");
    await shot("tablet-time");
    await click("tablet.period", "500 ms");
    await contains(/快照刚好采到/);
    await click("tablet.skip");
    await contains(/未收到 · 未知/);
    await click("onto.show-distribution");
    await contains(/打开失败，已显示重试入口/);
    for (const [id, source, issue] of [
      ["PG-233", "游戏推荐", /进入游戏待核实/],
      ["PG-222", "元服务", /打开失败/],
      ["PG-194", "内容分发", /曝光实例重复/],
    ]) {
      await click("onto.group", source);
      await contains(issue);
      await fit("domain " + id);
      await shot(id + "-proof");
      for (let i = 0; i < 3; i++) await click("onto.example-run", "", i);
      await click("onto.example-run", "", 0);
      await click("delivery.detail", "查看需求");
      assert.match(await page.locator("dialog").innerText(), new RegExp(id));
      await click("bind.expand");
      await shot(id + "-phone");
      await click("modal.close");
    }
    const domain = unzipSync(await save("HiBoard-OWL.zip", "onto.distribution-export"));
    const data = JSON.parse(strFromU8(domain["results.json"]));
    assert.ok(data.groups.every((g) => g.runs.length === 3 && g.runs.every((r) => r.accepted === false)));
    assert.match(strFromU8(domain["distribution.ttl"]), /owl:Ontology/);
    await click("tab.open", "真机联调");
    await click("device.pick", "LAB-03");
    await f("device.scenario").selectOption("duplicate");
    await click("device.send");
    await click("device.finish");
    await contains(/位置 1 · A 曝光/);
    await contains(/位置 2 · A 曝光/);
    await contains(/漏报/);
    await shot("hb-report");
    await click("nav", "交付概览");
    await click("delivery.hiboard", "负一屏");
    assert.equal(await page.locator(".dl-card").count(), 5);
    await shot("hiboard-lanes");
    await click("onto.scope", "平板实测路径");
    await click("onto.scope", "通勤验收");
    await click("method.trial");
    await contains(/9\/9/);
    await click("method.pick", "参考用例");
    await contains(/云侧不符/);
    await fit("trial");
    await shot("commute-clone");
    const packet = unzipSync(await save("PG-248-clone-OWL.zip", "method.export"));
    const sample = JSON.parse(strFromU8(packet["sample.json"]));
    assert.equal(sample.cloud.execution.caseResults[0].result, 0);
    assert.notEqual(sample.cloud.target.tcId, sample.cloud.execution.caseResults[0].tcId);
    await click("method.ack");
    await contains(/已核对 R1 的方法/);
    await click("method.pick", "回到当前材料");
    await contains(/待人工复核/);
    await click("tab.open", "查看 PRD");
    await click("art.edit");
    await f("art.draft").fill("断网时显示缓存提示\n超过 360 秒隐藏估时\n恢复后刷新");
    await click("art.save");
    await click("nav", "团队知识库");
    await click("onto.scope", "通勤验收");
    await contains(/359 \/ 360 \/ 361/);
    await contains(/旧凭证已失效/);
    assert.ok(await select("method.ack").isDisabled());
    await click("nav", "SuperAgent");
    await f("assistant").fill("游戏推荐有点击就能算到达吗？");
    await click("assistant.send");
    await contains(/匹配到 C171/);
    await contains(/本体依据 · 游戏推荐/);
    await click("knowledge.view");
    await contains(/进入游戏待核实/);
    await click("nav", "SuperAgent");
    await f("assistant").fill("PG-248 通勤验收如何核对？");
    await click("assistant.send");
    await contains(/本体依据 · 负一屏端云验收/);
    await click("knowledge.view");
    await contains(/旧凭证已失效/);
    assert.deepEqual(errors, []);
    const wire = await page.evaluate(() => window.wire);
    await writeFile(out("hiboard-wire.json"), JSON.stringify(wire));
    console.log(
      "PASS tablet observations, sampled vs event, nine OWL distribution examples, R2, independent rules, case routing, 6 widths, " +
        wire.length +
        " messages.",
    );
  } catch (err) {
    await shot("hiboard-failure");
    console.error(errors, (await content.innerText()).slice(-700));
    throw err;
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
