/** Browser checks for the offline entry points and an isolated two-role demo room. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const dist = path.resolve(process.argv[2] || "dist");
const file = (name) => path.join(dist, "PaymentGo-" + name + ".html");
const action = (page, name) => page.locator('[data-do="' + name + '"]:visible').first().click();
const price = [
  "下面是报价原型。",
  "```prototype 价格",
  '<label>份数<input id="qty" type="number" value="2"></label><input id="price" value="45">',
  '<output data-product="qty price"></output>',
  "```",
].join("\n");

function assistant(page) {
  const chat = page.getByRole("region", { name: "协作助手对话" });
  const frame = chat.locator("iframe:visible").last().contentFrame();
  return {
    chat,
    frame,
    draft: chat.getByRole("textbox", { name: "原型对话输入框" }),
    click: (name) => chat.getByRole("button", { name, exact: true }).last().click(),
    radio: (name) => frame.getByRole("radio", { name, exact: true }),
  };
}

async function offline(page, name, touch) {
  const network = [];
  page.on("request", (r) => { if (!r.url().startsWith("file:")) network.push(r.url()); });
  const url = pathToFileURL(file(name)).href;
  await page.goto(url + (name === "交互原型" ? "" : "#prototype"));
  const { chat, frame, click, draft, radio } = assistant(page);
  const due = radio("刚好到期");
  if (touch) await due.tap();
  else await due.check();
  await frame.getByText("路况已过期", { exact: true }).waitFor();
  await click("放大预览");
  await chat.getByRole("button", { name: "退出放大" }).waitFor();
  assert.ok(await due.isChecked());
  await page.keyboard.press("Escape");
  await chat.getByRole("button", { name: "放大预览" }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);

  if (name === "交互原型") await roundtrip(page);
  if (name === "负一屏") {
    await draft.fill("产品草稿");
    await action(page, "page:home");
    assert.equal(page.url(), url);
    await page.getByRole("button", { name: "试用交互原型" }).click();
    assert.ok(await due.isChecked());
    await click("源码");
    const source = chat.getByRole("textbox", { name: "编辑原型源码" });
    await source.fill((await source.inputValue()).replaceAll("通勤路况卡片", "产品本地修改"));
    await click("应用修改");
    await frame.getByText("产品本地修改", { exact: true }).waitFor();
    await click("引用到对话");
    const attached = chat.getByRole("button", { name: "取消引用" });
    await attached.waitFor();
    await action(page, "role:se");
    assert.equal(await draft.inputValue(), "");
    assert.ok(!(await attached.isVisible()));
    await draft.fill("SE 草稿");
    await action(page, "role:pm");
    await frame.getByText("产品本地修改", { exact: true }).waitFor();
    assert.equal(await draft.inputValue(), "产品草稿");
    await attached.waitFor();
    await action(page, "reset");
    await action(page, "clear");
    await action(page, "page:helper");
    assert.equal(await draft.inputValue(), "");
    assert.ok(!(await attached.isVisible()));
    await action(page, "role:se");
    assert.equal(await draft.inputValue(), "");
  }

  await draft.fill(price);
  await click("发送");
  await frame.getByText("90", { exact: true }).waitFor();
  await frame.getByRole("spinbutton", { name: "份数" }).fill("4");
  assert.equal(await frame.locator("output").innerText(), "180");
  assert.equal(await draft.inputValue(), "");
  assert.deepEqual(network, []);
  await page.close();
}


async function roundtrip(page) {
  const { chat, frame, draft, click } = assistant(page);
  const receiver = await page.evaluateHandle(() => window.PaymentGoPrototype.receiver(document.querySelector("#helper-prototype")));
  const deliver = (text) => page.evaluate(([accept, text]) => accept(text), [receiver, text]);
  assert.equal(await deliver("```html\n<strong>普通代码</strong>\n```"), false);
  assert.equal(await deliver(price), true);
  await frame.getByText("90", { exact: true }).waitFor();
  await frame.getByRole("spinbutton", { name: "份数" }).fill("3");
  await click("手机宽度");
  await click("源码");
  await click("预览");
  assert.equal(await frame.locator("output").innerText(), "135");
  await action(page, "page:home");
  await action(page, "page:helper");
  assert.equal(await deliver(price), false);
  await draft.fill("```prototype 未闭合\n<p>内容</p>");
  await click("发送");
  await chat.getByText(/代码块还没有结束/).waitFor();
  assert.equal(await frame.locator("output").innerText(), "135");

  const source = '<button data-step="n">增加</button><input type="number" id="n" value="1"><output data-text="n"></output>' +
    '<script>document.body.textContent = "custom code ran"</script>';
  await chat.locator("input[type=file]").setInputFiles({
    name: "计数.html", mimeType: "text/html", buffer: Buffer.from(source),
  });
  await chat.getByText(/已停用自定义脚本/).waitFor();
  await frame.getByRole("button", { name: "增加" }).click();
  assert.equal(await frame.locator("output").innerText(), "2");
  const pending = page.waitForEvent("download");
  await click("下载 HTML");
  const download = await pending;
  const html = fs.readFileSync(await download.path(), "utf8");
  assert.ok(!html.includes("custom code ran"));
  const standalone = await page.context().browser().newPage();
  try {
    standalone.setDefaultTimeout(4500);
    await standalone.setContent(html);
    await standalone.getByRole("button", { name: "增加" }).click();
    assert.equal(await standalone.locator("output").innerText(), "2");
  } finally {
    await standalone.close();
  }
}

async function shared(se, pm, origin) {
  const posts = [];
  se.on("request", (r) => { if (r.method() === "POST") posts.push(r.url()); });
  await se.goto(origin + "/?room&role=se#prototype");
  const { chat, draft, radio, click } = assistant(se);
  await radio("建议 3 分钟").check();
  await radio("刚好到期").check();
  await draft.fill("不共享的本地草稿");
  await pm.goto(origin + "/?room&role=pm");
  await action(pm, "card");
  await action(pm, "submit:accept");
  await chat.getByText(/演练条件已更新/).waitFor();
  assert.ok(await radio("建议 3 分钟").isChecked());
  assert.ok(await radio("刚好到期").isChecked());
  await click("通勤卡片");
  await radio("现行 5 分钟").waitFor();
  assert.equal(await radio("建议 3 分钟").count(), 0);
  assert.equal(await draft.inputValue(), "不共享的本地草稿");
  assert.deepEqual(posts, []);
}

(async () => {
  const { demo } = await import("../demo.mjs");
  const server = demo(fs.readFileSync(file("负一屏")), "intro");
  const browser = await chromium.launch(process.env.PW_BIN ? { executablePath: process.env.PW_BIN } : {});
  const errors = [];
  async function tab(width = 1440) {
    const mobile = width < 500;
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: mobile, isMobile: mobile });
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    return page;
  }
  try {
    for (const [name, width] of Object.entries({
      交互原型: 1366, 负一屏: 1440, 工作记忆: 390, 端侧核验: 320, 云龙APITest: 1024, 测试设计: 390,
    })) await offline(await tab(width), name, width < 500);
    await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
    await shared(await tab(), await tab(), "http://127.0.0.1:" + server.address().port);
    assert.deepEqual(errors, []);
    console.log("Six offline entries, touch, role isolation, reset, inline prices and live snapshot retention passed");
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
