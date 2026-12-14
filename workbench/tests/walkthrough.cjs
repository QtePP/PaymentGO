/** Record the shipped offline page. The lower third and click rings are added only in the capture context. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { writeFile } = require("node:fs/promises");
const { execFileSync } = require("node:child_process");
const fast = process.argv.includes("--check");
const output = resolve(__dirname, "../dist");
const shot = async (p, name) => p.screenshot({ path: resolve(output, "stage-" + name + ".png") });
const videoSize = { width: 1536, height: 864 };
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.PW_BIN });
  const issues = [];
  const ctx = await browser.newContext({
    offline: true,
    locale: "zh-CN",
    viewport: videoSize,
    ...(fast ? {} : { recordVideo: { dir: output, size: videoSize } }),
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => issues.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith("file:")) issues.push("Unexpected request");
  });
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) issues.push(m.text());
  });
  p.setDefaultTimeout(5200);
  const hold = (n) => p.waitForTimeout(fast ? 45 : n);
  const find = (name, text = "") =>
    p
      .locator('[data-action="' + name + '"]')
      .filter({ hasText: text })
      .first();
  const captions = [];
  const enter = Date.now();
  async function scene(part, caption) {
    const item = { part, caption, ms: Date.now() - enter };
    captions.push(item);
    await p.evaluate(({ part, caption }) => {
      document.querySelector("#chapter").textContent = part;
      document.querySelector("#caption").textContent = caption;
    }, item);
    console.log(part, caption);
  }
  async function hit(name, text = "", wait = 960, locator) {
    const loc = locator || find(name, text);
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    assert.ok(b, name + " control not visible");
    await p.evaluate(
      ({ x, y }) => {
        const ring = document.querySelector("#ring");
        ring.style.transform = "translate(" + x + "px," + y + "px)";
        ring.style.opacity = 1;
      },
      { x: b.x + b.width / 2 - 12, y: b.y + b.height / 2 - 12 },
    );
    await hold(260);
    await loc.click();
    await p.evaluate(() => (document.querySelector("#ring").style.opacity = 0));
    await hold(wait);
  }
  async function type(name, msg) {
    const input = p.locator('[data-field="' + name + '"]');
    await input.click();
    for (let k = 2; k < msg.length; k += 2) {
      await input.fill(msg.slice(0, k));
      await hold(70);
    }
    await input.fill(msg);
    await hold(810);
  }
  try {
    await p.goto(pathToFileURL(resolve(output, "PaymentGo.html")).href);
    await p.evaluate(() => {
      const style = document.createElement("style");
      style.textContent = `#root{height:calc(100vh - 76px)}#video-bar{z-index:2147483600;position:fixed;bottom:0;width:100%;height:76px;background:#12223e;color:white;display:flex;align-items:center;gap:25px;padding:0 36px;font-size:22px;pointer-events:none}#chapter{font-size:17px;color:#b8d3ff;padding-right:24px;border-right:1px solid #486184;white-space:nowrap;font-weight:600}#caption{flex:1;font-weight:520}#stamp{font-size:14px;color:#adc0db}#toast{bottom:91px}#ring{position:fixed;top:0;left:0;z-index:2147483599;opacity:0;background:#316bff30;border:2px solid #386beb;outline:7px solid #3970fd17;width:24px;height:24px;border-radius:100%;pointer-events:none;transition:opacity .16s,transform .22s ease-out}#modal{max-height:calc(100vh - 80px)} #modal.detail{inset:0 0 76px auto}#modal::backdrop{background:linear-gradient(to bottom,#15233e45 calc(100vh - 76px),transparent calc(100vh - 76px))}`;
      document.head.append(style);
      const bar = document.createElement("div");
      bar.id = "video-bar";
      for (const id of ["chapter", "caption", "stamp"]) {
        const el = document.createElement("span");
        el.id = id;
        bar.append(el);
      }
      bar.lastChild.textContent = "PaymentGo  /  离线演练";
      const ring = document.createElement("div");
      ring.id = "ring";
      document.body.append(bar, ring);
    });
    await scene("01   交付概览", "从 48 条需求里，先看当前需要你决定的 3 件事。");
    await hold(2700);
    await hit("delivery.focus", "", 1500);
    await hit("delivery.detail", "PG-247", 1900);
    await scene("01   交付概览", "打开券后价方案。在同一张卡片里查看工作区、检查点和待确认方案。");
    await hit("delivery.tab", "需求工作区", 2100);
    await hit("delivery.tab", "概览", 900);
    await hit("bind.expand", "", 1700);
    await hit("delivery.tab", "测试方案", 1500);
    await hit("block.check", "", 1000);
    await hit("delivery.tab", "概览", 800);
    await hit("delivery.accept", "", 1200);
    await hit("modal.close", "", 1100);
    await hit("delivery.focus", "", 800);
    await scene("02   对话进度", "每条对话有独立进度卡。点卡片就能回到对应的对话标签。");
    await hit("nav", "对话进度", 2150);
    await hit("tab.open", "PG-243", 1850, p.locator(".sf-link").filter({ hasText: "PG-243" }).first());
    await scene("02   工具轨迹", "回放一次真实 DSH 运行。工具只读取合成样例，保留输入、耗时和结果。");
    await hit("nav", "对话进度", 1000);
    await hit("replay.open", "查看运行轨迹", 2700);
    await scene("03   负一屏", "回看实测平板的布局。两个入口进入同一服务市场，入口来源要单独记录。");
    await hit("nav", "团队知识库", 900);
    await hit("case.switch", "业务本体", 1200);
    await hit("onto.scope", "平板观察", 2000);
    await hit("tablet.step", "服务 · 更多", 1400);
    await hit("tablet.step", "选择小游戏", 1600);
    await hit("tablet.step", "选择元服务", 1900);
    await scene(
      "03   工具实录",
      "隔离 DSH 从六个时刻的布局中核对路径。五份快照有截断，不能据此确认曝光上报。",
    );
    await hit("replay.open", "DSH 工具实录", 2700);
    await hit("onto.scope", "平板观察", 650);
    await scene("03   快照与事件", "模拟一次短暂失败。缩短取样间隔有机会看到重试提示，事件也可能漏收。");
    await hit("tablet.mode", "快照与事件", 2000);
    await hit("tablet.period", "500 ms", 1800);
    await hit("tablet.skip", "", 1500);
    await scene("03   分发核验", "位置 1 重报、位置 2 漏报时，总数仍可能正确。分别核对展示实例与去重内容。");
    await hit("onto.scope", "负一屏分发", 1100);
    await hit("onto.group", "内容分发", 2000);
    await hit("onto.example-run", "A 两个卡位", 1600);
    await scene("03   业务本体", "同一次领取下，请求、发券流水和成功事件要分别计数。");
    await hit("onto.scope", "领券核验", 1700);
    await hit("onto.mode", "证据核验", 1900);
    await scene("03   业务本体", "第二轮工具失败，保持待补证。第三轮有两笔流水，应阻断验收。");
    await hit("onto.turn", "第 2 轮", 2200);
    await hit("onto.turn", "第 3 轮", 2100);
    await hit("case.switch", "团队案例", 700);
    await hit("nav", "我的待办", 800);
    await hit("nav", "Issue 看板", 1200);
    await hit("board.view", "专注", 1200);
    await hit("board.view", "看板", 850);
    await scene("04   层级专家树", "打开弱网领券排查。一次领取出现两条上报，究竟重复在哪一环？");
    await hit("issue.open", "PG-108", 2300);
    await hit("tab.open", "层级专家树", 2400);
    await scene("04   层级专家树", "命中案例的节点保留成功编号。没命中的采集问题，先建草稿再核验。");
    await hit("tree.collect", "", 1750);
    for (let i = 0; i < 4; i++) await hit("tree.review", "复核并回传", 720);
    await hit("tree.confirm", "", 1500);
    await scene("05   团队案例", "复用已经核验的方法，为当前需求创建一条新的 Issue。");
    await hit("nav", "团队知识库", 2350);
    await hit("onto.map", "", 1550);
    await hit("modal.close", "", 700);
    await hit("issue.new", "从案例创建", 1800);
    await hit("issue.apply", "", 1550);
    await scene("05   团队案例", "本机自动取回 C42 v2 和工具清单。可以暂停，并补充本轮指导。");
    await hit("brain.guide", "", 1000);
    await type("form.note", "再按同一领取编号核对成功事件。");
    await hit("brain.insert", "", 900);
    await scene("05   团队案例", "新回执单独记录。历史成功不会替代本次确认。");
    await p.getByText("只读检查结束", { exact: false }).first().waitFor({ timeout: 16000 });
    await p.getByText("只读检查结束", { exact: false }).first().scrollIntoViewIfNeeded();
    await hold(2250);
    await scene("06   门户标签", "在同一条需求下打开多个门户。每个标签单独保存操作现场。");
    await hit("portal.home", "", 1700, p.locator('.rail [data-action="portal.home"]'));
    await hit("tab.activate", "埋点", 1350);
    await scene("06   门户标签", "助手只在可见页演练。按下暂停，接管后可以自己检查。");
    await hit("portal.run", "", 1980);
    await hit("portal.pause", "", 1050);
    await hit("portal.take", "", 1570);
    await scene("07   端云交付", "按版本或阶段切换视角。回到需求，模拟向两台鸿蒙设备下发同一个用例。");
    await hit("nav", "交付概览", 1200);
    await hit("req.view", "按版本", 1400);
    await hit("req.view", "按阶段", 800);
    await hit("delivery.detail", "PG-248", 1300);
    await hit("delivery.tab", "证据", 800);
    await hit(
      "tab.open",
      "真机联调",
      1400,
      p.locator('dialog [data-action="tab.open"]').filter({ hasText: "真机联调" }),
    );
    await hit("device.send", "", 760);
    await hit("device.next", "", 920);
    await scene("07   端云交付", "设备接单、完成操作和返回打点分别记录。再核对云侧用例身份。");
    await hit("device.finish", "", 1750);
    await hit("device.toReview", "", 1250);
    await p.locator('[data-field="evidence.cloud"]').selectOption("clone");
    await scene("07   端云交付", "即便结果为 0，跑错参考用例也不能验收。");
    await hold(2900);
    await scene("08   SuperAgent", "从统一入口提出问题，让助手匹配工作区与已复核的案例。");
    await hit("nav", "SuperAgent", 1300);
    await hit("prompt.use", "弱网领券", 1300);
    await hit("assistant.send", "", 2450);
    await scene("08   A2UI", "把本次返回的表格或新数据生成可交互的图表，再从对话进度查看结果。");
    await hit("sample.insert", "SLA 趋势", 900);
    await hit("thread.send", "", 900);
    await p.locator(".ab-chart").last().scrollIntoViewIfNeeded();
    await hold(2000);
    await hit("nav", "对话进度", 1700);
    await hit("nav", "SuperAgent", 600);
    await scene("08   SuperAgent", "可以绑定自己的 WeLink 员工助手，在两端接续同一个工作区的对话。");
    await hit("welink.bind", "", 1100);
    await hit("bind.consent", "", 650);
    await hit("bind.apply", "", 1000);
    await hit("prompt.use", "试用弱网", 640);
    await hit("we.send", "", 2060);
    await scene("09   对话创建 Bot", "先说想做什么，助手再逐项询问需求、技能、运行地点和收件人。");
    await hit("nav", "Bot 平台", 1600);
    await hit("bot.new", "", 750);
    await type("bot.input", "每天整理质量日报，把异常用例发给我");
    await hit("bot.send", "", 650);
    for (const answer of ["PG-248", "云龙 APITest", "服务器", "每天 09:00", "发给我"])
      await hit("bot.answer", answer, 730);
    await scene("09   对话创建 Bot", "试跑后从 WeLink 卡片核对结果，收到确认再上线。");
    await hit("bot.try", "", 1880);
    await hit("bot.reply", "确认收到", 1300);
    await hit("bot.publish", "上线 v1", 1600);
    await scene("10   电脑关机后", "切换到 WeLink 的服务器 Bot。模拟电脑关机，服务器仍可以执行并投递。");
    await hit("nav", "WeLink 助手", 800);
    await hit("welink.channel", "服务器 Bot", 850);
    await p.locator('[data-field="bot.we.choice"]').selectOption("BOT-01");
    await hit("bot.we.power", "", 1700);
    await hit("bot.we.run", "", 1900);
    await scene("10   电脑关机后", "直接回复「以后日报加上失败重试」。这时线上版仍保持 v1。");
    await type("bot.we.chat", "以后日报加上失败重试");
    await hit("bot.we.feedback", /^回复$/, 1550);
    await hit("bot.we.answer", "最多重试 2 次", 1470);
    await scene("10   电脑关机后", "修订版单独试跑，保留首次失败记录，由接收人回复确认。");
    await hit("bot.we.try", "", 1850);
    await hit("bot.we.as", "", 800);
    await hit("bot.we.reply", "确认收到", 1280);
    await hit("bot.we.publish", "上线 v2", 1960);
    await scene("10   电脑关机后", "v2 生效，电脑仍然离线。再次触发可以查看重试明细。");
    await hit("bot.we.run", "", 2100);
    await shot(p, "we-demo");
    await scene("11   追溯与复核", "在运行中心回看任务、版本和回执。模型请求量与延迟可单独查看。");
    await hit("nav", "运行中心", 1800);
    await hit("ops.scope", "服务器", 1750);
    await hit("ops.tab", "Agent2 API", 1800);
    await scene("11   追溯与复核", "回到交付概览。日常只处理当前需要你决定的事。");
    await hit("nav", "交付概览", 3000);
    assert.deepEqual(issues, []);
    await writeFile(resolve(output, "demo-captions.json"), JSON.stringify(captions));
    console.log("All demo paths exercised");
  } catch (err) {
    console.log("page", (await p.locator("body").innerText()).slice(-650), issues);
    await shot(p, "demo-failure");
    throw err;
  } finally {
    await ctx.close();
    await browser.close();
  }
  if (!fast) {
    const webm = await p.video().path();
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-i",
      webm,
      "-ss",
      "0.36",
      "-vf",
      "fps=25,format=yuv420p",
      "-an",
      "-c:v",
      "libx264",
      "-crf",
      "15",
      "-preset",
      "fast",
      "-movflags",
      "+faststart",
      resolve(output, "PaymentGo-演示.mp4"),
    ]);
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
