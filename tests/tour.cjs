// Generate an annotated silent walkthrough from the local demo. No post-production assets required.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn, spawnSync } = require("node:child_process");
const [binary, output] = process.argv.slice(2),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pg-capture-")),
  url = "http://127.0.0.1:48695";
const server = spawn(binary, ["-serve", "-state", path.join(tmp, "demo.json"), "-port", "48695"], {
  stdio: "inherit",
});
let chrome;
async function tour() {
  chrome = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  if (server.exitCode !== null) throw Error("port in use");
  const p = await chrome.newPage({ viewport: { width: 1536, height: 864 }, locale: "zh-CN" });
  p.setDefaultTimeout(4500);
  for (let i = 0; i < 80; i++) {
    if (server.exitCode != null) throw Error("capture service stopped");
    if (
      await fetch(url + "/api/live")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await p.waitForTimeout(100);
  }
  await p.goto(url);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const overlay = () =>
    p.evaluate(() => {
      const el = document.createElement("div");
      el.id = "caption";
      el.style.cssText =
        "position:fixed;bottom:0;left:0;right:0;z-index:99;height:81px;background:#102441;color:white;display:flex;align-items:center;gap:30px;padding:0 40px;font-size:22px;pointer-events:none";
      el.innerHTML =
        '<b style="font-size:18px;color:#9ac3ff;width:206px"></b><span></span><small style="margin-left:auto;color:#bccde4;font-size:15px">PaymentGo　/　产品演练</small>';
      document.body.append(el);
      const cursor = document.createElement("div");
      window.tourCursor = cursor;
      cursor.id = "cursor";
      cursor.style.cssText =
        "z-index:100;position:fixed;pointer-events:none;border-radius:50%;background:#306dfc22;border:2px solid #2562e2;display:grid;place-items:center;width:36px;height:36px";
      cursor.innerHTML =
        '<div style="width:10px;height:10px;border-radius:100%;background:#316af5;box-shadow:0 0 0 2px white"></div>';
      document.body.append(cursor);
    });
  await overlay();
  let x = 1300,
    y = 94,
    manifest = "",
    n = 0;
  const frame = async (d, press = false) => {
    await p.evaluate(
      ({ x, y, press }) => {
        const cur = window.tourCursor,
          parent = document.querySelector("dialog[open]") || document.body;
        if (cur.parentElement !== parent) parent.appendChild(cur);
        cur.style.left = x - 18 + "px";
        cur.style.top = y - 18 + "px";
        cur.style.background = press ? "#2161fe77" : "#306dfc22";
      },
      { x, y, press },
    );
    const file = "f" + String(n++).padStart(4, "0") + ".png";
    await p.screenshot({ path: path.join(tmp, file) });
    manifest += "file '" + file + "'\nduration " + d + "\n";
  };
  let lastCaption = [];
  const caption = async (a, b) => {
    lastCaption = [a, b];
    return p.evaluate(
      ([a, b]) => {
        document.querySelector("#caption b").textContent = a;
        document.querySelector("#caption span").textContent = b;
      },
      [a, b],
    );
  };
  const click = async (sel, d = 2.2) => {
    const t = p.locator(sel + ":visible").first();
    await t.waitFor();
    const start = await t.boundingBox();
    if (start.y + start.height > 767 || start.y < 0)
      await t.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const r = await t.boundingBox(),
      X = r.x + r.width * 0.53,
      Y = r.y + r.height * 0.48,
      x0 = x,
      y0 = y;
    for (let i = 1; i <= 9; i++) {
      let k = (1 - Math.cos((Math.PI * i) / 9)) / 2;
      x = x0 + (X - x0) * k;
      y = y0 + (Y - y0) * k;
      await frame(0.04);
    }
    await frame(0.2, true);
    if (sel.startsWith("[data-area=")) {
      await Promise.all([p.waitForEvent("load"), t.click()]);
      await p.locator("#bu-current").waitFor();
      await overlay();
      await caption(...lastCaption);
    } else await t.click();
    await p.waitForTimeout(190);
    await frame(d);
  };
  const act = (v, d) => click('[data-act="' + v + '"]', d),
    old = (v, d) => click('[data-do="' + v + '"]', d);
  await p.locator("[data-member=enter]").waitFor();
  await caption("00　团队空间", "每位成员使用独立身份。登录 PaymentGo 不会自动登录公司门户。");
  await frame(3);
  await click("[data-member=enter]", 0.6);
  await caption("00　SuperAgent", "先告诉助理想核实什么。同一个目标，既能交给助理，也能从看板推进。");
  await frame(3.6);
  await act("suggest:repeat", 3.1);
  await act("go:issues", 0.4);
  await caption("01　交付看板", "先看需要自己判断的两件事。正在执行和等待协作的任务放在一旁。");
  await frame(3.4);
  await old("issueCard:113", 2.8);
  await p.keyboard.press("Escape");
  await caption("02　独立工作台", "开发、测试和运营门户共用专用工作区。这里的标签与真机均为模拟。");
  await act("go:pcview", 3.8);
  await caption("02　浏览器导入", "选择浏览器和资料类型。密码与 Cookie 只演示开关，不会迁移。");
  await old("import-browser", 2.6);
  await click("[data-kind=extensions]", 1.1);
  await click("[data-move=import]", 1.6);
  await click("[data-move=apply]", 0.65);
  await p.waitForSelector("[data-move=manage]");
  await frame(2.0);
  await caption("02　个人资料", "浏览记录可检索、重新打开或删除。扩展只记录名称和版本。");
  await click("[data-move=manage]", 2.5);
  await click("[data-move=restart]", 0.6);
  await caption("02　书签与网址", "也可以选择书签 HTML 文件、粘贴网址，或者直接拖入一个普通链接。");
  await click("[data-move=links]", 2.3);
  await click("#imp-confirm", 1.5);
  await caption("02　专用窗口", "在门户中确认登录后，每 15 秒更新一次本地演示数据。");
  await old("login", 2.0);
  await p.waitForFunction(
    () => document.querySelector("#portal-stamp")?.textContent.includes("已刷新 2 次"),
    null,
    { timeout: 21000 },
  );
  await caption("02　状态更新", "15 秒后，构建从编译进入单元测试。登录过期时，数据更新暂停。");
  await frame(2.4);
  await old("identity", 1.8);
  await old("expire", 2.4);
  await caption("02　恢复刷新", "本人在专用窗口重新登录，恢复后继续查看构建进度。");
  await old("login", 2.3);
  await caption("03　服务端 Bot", "在同一个平台管理本机和服务端 Bot，从运行历史查看每次执行。");
  await act("go:bots", 2.6);
  await old("traceOpen", 3.4);
  await caption("04　弱网领券", "进入运行中心，选择「投递回执延迟」，核对同一领取编号 R218。");
  await act("go:lab", 1.4);
  await p.selectOption("#scenario", "receipt");
  await p.uncheck("#auto");
  await frame(1.4);
  await act("cmd:start", 1);
  await act("cmd:next", 1.6);
  await caption("05　人工介入", "先暂停，再写明复核范围。继续执行会保留先前的证据。");
  await act("cmd:pause", 1);
  await p.fill("#note", "请核实报表是否按领取编号去重");
  await frame(1.6);
  await act("cmd:note", 1);
  await act("cmd:resume", 1);
  await caption("06　分别核验", "成功页只展示一次。请求两次，权益流水却只有一条。");
  await act("cmd:next", 2.1);
  await act("cmd:next", 2.4);
  await caption("06　分别核验", "采集窗内出现两条成功事件。报表影响还得看去重回执。");
  await act("cmd:next", 3.5);
  await caption("07　群聊追问", "追问端侧专家、流水专家和运营专家。三位成员只依据这次演练的证据回答。");
  await act("go:team", 1.3);
  await act("cmd:askDevice", 2);
  await act("cmd:askLedger", 2.2);
  await act("cmd:askEvent", 2.5);
  await caption("07　单独讨论", "先单独问端侧专家，再勾选愿意共享的证据。个人备注保留在当前页。");
  await act("private:askDevice", 1.8);
  await p.fill("#local-note", "先确定口径，再同步给项目组");
  await p.check('[name=proof][value="3"]');
  await frame(2.5);
  await act("transfer", 2.4);
  await act("go:super", 2.5);
  await caption("08　报告复核", "三项用例分开判定。报告确认只授权本次模拟投递。");
  await act("go:lab", 0.7);
  await act("cmd:next", 1.1);
  await act("tab:matrix", 2.8);
  await caption("08　待我处理", "回到看板，只有需要你决定的事才会在助理旁留下提示。");
  await act("go:issues", 2.8);
  await act("go:super", 2);
  await caption("08　报告复核", "确认只对本次模拟投递有效。没有授权，不会发送。");
  await act("approve", 3.5);
  await caption("09　核对回执", "送达结果未知时，先查原编号 M-301。核对成功后不再重发。");
  await act("confirm", 3.1);
  await act("cmd:check", 2.7);
  await caption("10　转交跟进", "把本次结果带入 Issue，保留运行编号和证据版本，交由同事复核。");
  await act("go:lab", 0.8);
  await act("tab:trace", 1.1);
  await act("toIssue", 2.4);
  await old("issueSave", 2.5);
  await caption("11　会话专家树", "每个会话独立拆题。遇到重复上报，继续核验关联键和采集窗口。");
  await act("go:expertview", 2.4);
  await old("splitnode", 3.3);
  await caption("11　支付 BU", "从顶部切换业务。各自保留会话、专家树、看板和运行历史。");
  await click("#bu-current", 2.7);
  await click("[data-area=wallet]", 3.4);
  await caption("11　切回支付业务", "钱包核对权益余额。切回支付业务，继续刚才的拆题。");
  await click("#bu-current", 1.1);
  await click("[data-area=payment]", 2.5);
  await caption("12　团队复用", "确认本次调研成功，再提交脱敏摘要。审核通过后，其他同事可以复用。");
  await act("go:study", 1);
  await old("spawnkids", 1.1);
  await old("getreceipt", 1.2);
  await old("accepttree", 1.4);
  await old("sharecase", 2.2);
  await caption("12　团队复用", "复用核验方法，重新读取证据。下一次领取可能真的发了两张券。");
  await old("publishcase", 2.4);
  await old("applycase", 4);
  await caption("13　端侧大脑", "开启托管，正常步骤自动推进。同一领取出现两条有效流水时暂停。");
  await act("go:brain", 1.9);
  const assist = (key, d) => click('[data-brain="' + key + '"]', d);
  await assist("demo", 1.7);
  await p.locator(".monitor.held").waitFor({ timeout: 17000 });
  await frame(2.6);
  await caption("13　运行中介入", "撤回待执行的检查，再插入人工要求。后续动作会等到确认继续。");
  await assist("withdraw", 1.0);
  await assist("guide", 1.1);
  await p.selectOption("#guide-kind", "ledger");
  await p.fill("#guide-text", "按唯一流水号核对，保留两笔凭据的编号");
  await frame(2.1);
  await assist("insert-now", 1.8);
  await act("cmd:resume", 1.0);
  await p.locator(".brain-log").getByText("已执行唯一权益流水", { exact: false }).waitFor({ timeout: 7000 });
  await frame(2.8);
  await p.waitForSelector('[data-act="cmd:draft"]', { timeout: 12000 });
  await caption("14　本机案例", "仅存草稿，在本机提炼核验方法。个人备注和原始对话不进入案例。");
  await act("cmd:draft", 1.5);
  await assist("distill:302", 3.3);
  await assist("save-local", 2.3);
  await caption("14　同步与审核", "提交结构化方法，由管理员审核。后续会话在匹配时复用，重新取证。");
  await assist("sync:grant", 2.2);
  await act("confirm", 1.8);
  await p.waitForSelector('[data-brain="accept:grant"]');
  await assist("accept:grant", 1.8);
  await act("confirm", 2.4);
  await caption("15　跨端协同", "一笔发券、两条上报。由服务器找产品确认口径，常规进展不打扰全组。");
  await act("go:decisions", 2.4);
  await click("[data-dc=example]", 2.5);
  await p.waitForSelector('[data-dc="as:1"]');
  await frame(1.7);
  await caption("15　员工助手", "切换到产品同事的演练身份。只在模拟收件箱预览，不发送真实消息。");
  await p.click('[data-dc="as:1"]');
  await p.waitForSelector('[data-member="enter"]');
  await overlay();
  await caption("15　员工助手", "产品同事在消息卡片上做决定，协调服务检查操作人和待办状态。");
  await click("[data-member=enter]", 1.8);
  await p.waitForSelector('[data-dc="card:1:strict"]');
  await frame(2.4);
  await click('[data-dc="card:1:strict"]', 2.3);
  await act("confirm", 2.2);
  await caption("15　移交方案", "本次选择严格验收。下一位是 SE，端云回执到齐后才轮到测试。");
  await frame(3.2);
  await caption("PaymentGo", "演练结束　·　所有数据为样例，未访问企业系统、外部 Bot 或真实设备。");
  await frame(2.4);
  if (errors.length) throw Error(errors.join("\n"));
  fs.writeFileSync(
    path.join(tmp, "frames.txt"),
    manifest + "file 'f" + String(n - 1).padStart(4, "0") + ".png'\n",
  );
  await chrome.close();
  server.kill();
  const job = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      path.join(tmp, "frames.txt"),
      "-vf",
      "fps=25,format=yuv420p",
      "-c:v",
      "libx264",
      "-threads",
      "4",
      "-crf",
      "17",
      "-preset",
      "veryfast",
      "-movflags",
      "+faststart",
      output,
    ],
    { stdio: "inherit" },
  );
  if (job.status !== 0) throw Error("ffmpeg failed");
  console.log(n, "captured frames");
}
tour()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await chrome?.close();
    server.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
