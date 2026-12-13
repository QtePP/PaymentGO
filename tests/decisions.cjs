// The mock employee assistant has no outbound WeLink transport.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { chromium } = require("playwright"),
  { spawn } = require("node:child_process"),
  { pathToFileURL } = require("node:url");
const [bin, html, shots] = process.argv.slice(2),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pg-decision-")),
  root = "http://127.0.0.1:48705";
const proc = spawn(path.resolve(bin), ["-serve", "-port", "48705", "-state", path.join(tmp, "state.json")], {
  stdio: "inherit",
});
const errors = [];
let browser;
const pick = (p, k) => p.locator('[data-dc="' + k + '"]:visible').first();
const dc = (p, k) => pick(p, k).click();
const login = (p) => p.locator("[data-member=enter]").click();
const clickCard = async (p, id, k) => {
  await dc(p, "card:" + id + ":" + k);
  await p.click("[data-act=confirm]");
};
const agree = async (p, id, k) => {
  await dc(p, "detail:" + id);
  await p.check('[name=dc-answer][value="' + k + '"]');
  await dc(p, "submit:" + id);
};
const shot = async (p, n) => {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await p.mouse.move(1, 1);
  await p.waitForTimeout(130);
  await p.screenshot({ path: path.join(shots, n + ".png") });
};
async function page(id, file = false, width = 1440) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: "zh-CN" });
  const p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (req) => {
    if (!req.url().startsWith("file:") && !req.url().startsWith(root + "/")) errors.push("unexpected request");
  });
  await p.goto((file ? pathToFileURL(path.resolve(html)).href : root + "/") + "#decisions");
  await p.click('[data-pick="' + id + '"]');
  await login(p);
  await p.waitForSelector("#extra .dc-entry,#extra .dc-work");
  return p;
}
async function main() {
  browser = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  for (let i = 0; i < 50; i++) {
    if (proc.exitCode !== null) throw Error("service failed to start");
    if (
      await fetch(root + "/api/live")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  const offline = await page("lead", true, 360);
  await dc(offline, "example");
  await dc(offline, "late:1");
  await offline.getByText("已生成给宋宁", { exact: false }).waitFor();
  await dc(offline, "as:1");
  await login(offline);
  await clickCard(offline, 1, "evidence");
  await dc(offline, "as:2");
  await login(offline);
  await clickCard(offline, 2, "attached");
  await dc(offline, "as:3");
  await login(offline);
  await clickCard(offline, 3, "report");
  await dc(offline, "as:4");
  await login(offline);
  await clickCard(offline, 4, "passed");
  await offline.getByText("复验结果已回到原运行").waitFor();
  assert(await offline.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await offline.close();
  console.log("PASS offline proof and report path, one escalation and role switch");
  const lead = await page("lead");
  await dc(lead, "example");
  await pick(lead, "as:1").waitFor();
  await shot(lead, "33-coordination");
  const pm = await page("pm", false, 390);
  await pick(pm, "card:1:strict").waitFor();
  await shot(pm, "34-card");
  const href = await pick(pm, "detail:1").getAttribute("href");
  await clickCard(pm, 1, "strict");
  await pick(lead, "as:2").waitFor();
  const replay = await pm.context().newPage();
  await replay.goto(href);
  await replay.waitForSelector(".dc-closed");
  await replay.close();
  const se = await page("se");
  await clickCard(se, 2, "dual");
  await pick(lead, "as:3").waitFor();
  await shot(lead, "35-parallel");
  const left = await page("client"),
    right = await page("cloud");
  await dc(left, "detail:3");
  await left.check("[value=fixed]");
  await left.fill("#dc-comment", "APP-319 回执");
  await agree(right, 4, "fixed");
  await lead.locator(".dc-log").getByText("提交云侧回执").waitFor();
  assert.equal(await left.inputValue("#dc-comment"), "APP-319 回执");
  await dc(left, "submit:3");
  await pick(lead, "as:5").waitFor();
  const qa = await page("qa", false, 390);
  await dc(qa, "detail:5");
  await qa.check("[value=passed]");
  await shot(qa, "36-qa-phone");
  await dc(qa, "submit:5");
  await lead.getByText("复验结果已回到原运行").waitFor();
  await shot(lead, "37-complete");
  const result = await (await lead.context().request.get(root + "/api/state")).json();
  assert.equal(result.Runs[0].State, "review");
  assert.equal(result.Runs[0].Decisions.Tickets.length, 5);
  assert.equal(result.Runs[0].Decisions.Status, "verified");
  assert.equal(result.Runs[0].Decisions.Tickets[0].Via, "card");
  assert.equal(result.Runs[0].Decisions.Tickets[4].Via, "detail");
  assert.deepEqual(errors, []);
  console.log(
    "PASS six local identities, interactive card, stale-link handling, parallel receipts, mobile verification, no release or outbound traffic",
  );
}
main()
  .catch((e) => {
    console.error(e.message, e.stack?.slice(-430), errors.slice(0, 3));
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    if (proc.exitCode === null)
      await new Promise((ok) => {
        proc.once("exit", ok);
        proc.kill();
      });
    fs.rmSync(tmp, { recursive: true, force: true });
  });
