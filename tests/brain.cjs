// Exercise one actual loopback coordinator with two member profiles, plus the offline simulation.
const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
const { spawn } = require("node:child_process"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { pathToFileURL } = require("node:url");
const [exe, html, shots] = process.argv.slice(2);
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "pg-brain-"));
const root = "http://127.0.0.1:48701",
  errors = [];
const proc = spawn(
  path.resolve(exe),
  ["-serve", "-port", "48701", "-state", path.join(scratch, "state.json")],
  { stdio: "inherit" },
);
let browser;
const action = (p, op) =>
  p
    .locator('[data-act="' + op + '"]:visible')
    .first()
    .click();
const brain = (p, op) =>
  p
    .locator('[data-brain="' + op + '"]:visible')
    .first()
    .click();
const text = (p, needle, timeout = 6000) =>
  p.getByText(needle, { exact: false }).filter({ visible: true }).first().waitFor({ timeout });
const go = (p, id) => p.locator('[data-page="' + id + '"]').click();
const shot = async (p, name) => {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await p.waitForTimeout(180);
  await p.screenshot({ path: path.join(shots, name + ".png") });
};
async function launch(local, person) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "zh-CN" });
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (req) => {
    if (!req.url().startsWith("file:") && !req.url().startsWith(root + "/")) errors.push("external request");
  });
  if (local) await p.clock.install();
  await p.goto((local ? pathToFileURL(path.resolve(html)).href : root + "/") + "#brain");
  await p.click('[data-pick="' + person + '"]');
  await p.click("[data-member=enter]");
  await p.waitForSelector(".monitor");
  return p;
}
async function run(local) {
  const pc = await launch(local, local ? "lead" : "qa");
  const reviewer = local ? pc : await launch(false, "lead");
  await brain(pc, "demo");
  if (local) for (let i = 0; i < 3; i++) await pc.clock.fastForward(4000);
  await text(pc, "已暂停，等你核对", 16600);
  if (!local) await shot(pc, "28-supervision");
  await brain(pc, "withdraw");
  await brain(pc, "guide");
  await pc.selectOption("#guide-kind", "ledger");
  await pc.fill("#guide-text", "本次只复核已生效流水");
  await brain(pc, "insert-now");
  await text(pc, "本次只复核已生效流水");
  if (!local) await shot(pc, "29-steer");
  await action(pc, "cmd:resume");
  if (local) for (let i = 0; i < 3; i++) await pc.clock.fastForward(4000);
  await text(pc, "草稿已生成", 16600);
  await text(pc, "已执行唯一权益流水");
  await action(pc, "cmd:draft");
  await brain(pc, "distill:301");
  await text(pc, "提炼本机案例");
  if (!local) await shot(pc, "30-pc-method");
  await brain(pc, "save-local");
  await text(pc, "本机 · PC-03 v1");
  if (!local) {
    assert(!(await reviewer.innerText("#extra")).includes("本机 · PC-03 v1"));
    await brain(reviewer, "shared");
  }
  await brain(pc, "sync:grant");
  await action(pc, "confirm");
  await text(reviewer, "审核发布");
  if (!local) assert.equal(await pc.locator('[data-brain^="accept:"]').count(), 0);
  await brain(reviewer, "accept:grant");
  await action(reviewer, "confirm");
  await text(pc, "已发布");
  await brain(pc, "local");
  await brain(pc, "edit:grant");
  await pc.selectOption("#method-focus", "device");
  await brain(pc, "save-local");
  await brain(pc, "sync:grant");
  await action(pc, "confirm");
  if (local) await brain(reviewer, "shared");
  await text(reviewer, "团队 · PC-03 v2");
  await brain(reviewer, "accept:grant");
  await action(reviewer, "confirm");
  await text(pc, "可复用团队 v2");
  if (!local) {
    await shot(reviewer, "31-team-case");
    const payload = await (await pc.context().request.get(root + "/api/state")).json();
    assert.equal(payload.Book.length, 2);
    assert(!JSON.stringify(payload.Book).includes("本次只复核"));
  }
  await brain(reviewer, "demo");
  await text(reviewer, "启动时匹配团队 v2");
  if (local) for (let i = 0; i < 3; i++) await pc.clock.fastForward(4000);
  await text(reviewer, "已执行成功页断言", 16500);
  if (!local) {
    await shot(reviewer, "32-reuse");
    await reviewer.close();
  }
  await pc.close();
  console.log(
    "PASS",
    local ? "offline" : "two members via HTTP/SSE",
    "auto-hold, withdraw, insert, resume, distill, publish v1 and v2, reuse",
  );
}
async function main() {
  browser = await chromium.launch({ executablePath: process.env.PW_BIN || undefined });
  for (let k = 0; k < 70; k++) {
    if (proc.exitCode !== null) throw Error("service exited");
    if (
      await fetch(root + "/api/live")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  await run(true);
  await run(false);
  assert.deepEqual(errors, []);
}
main()
  .catch((e) => {
    console.error(e, errors);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    if (proc.exitCode === null)
      await new Promise((ok) => {
        proc.once("exit", ok);
        proc.kill();
      });
    fs.rmSync(scratch, { recursive: true, force: true });
  });
