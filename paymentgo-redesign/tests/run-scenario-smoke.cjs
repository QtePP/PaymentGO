#!/usr/bin/env node
'use strict';

/**
 * PaymentGo 重设计原型 · 场景冒烟用例
 *
 * 这些用例直接跑在提交的单文件 HTML 上（file://），不依赖 DSH 宿主。
 * 在 Windows CI 上可以用 msedge channel 跑同一组用例。
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'dist-3b1b-light', 'index.html');
const PAGE_URL = pathToFileURL(HTML).href;

const sleep = (page, ms) => page.waitForTimeout(ms);
const text = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();

async function go(page, name) {
  await page.locator(`[data-action="nav"][data-page="${name}"]`).click();
  await sleep(page, 220);
}

const scenarios = [];
function scenario(id, name, run) { scenarios.push({ id, name, run }); }

scenario('S1', '交付概览首屏：48 条需求 + 只看需我处理 3 条', async (page) => {
  assert.equal(await page.locator('.page-head h1').innerText(), '交付概览');
  assert.equal(await page.locator('.req-card').count(), 48);
  assert.equal(await page.locator('#focus-toggle').isChecked(), false);
  await page.locator('#focus-toggle').check({ force: true });
  await sleep(page, 220);
  assert.equal(await page.locator('.req-card').count(), 3);
  assert.equal((await text(page.locator('#result-count'))), '3 / 48');
});

scenario('S2', '注意力坐标：3 个象限图例 + 需你决定 3 条', async (page) => {
  await page.locator('[data-action="open-attention-map"]').click();
  await sleep(page, 220);
  assert.match(await page.locator('.modal h2').innerText(), /坐标系/);
  assert.equal(await page.locator('.am-legend-card').count(), 3);
  assert.equal(await page.locator('.am-legend-card').nth(0).getAttribute('data-quadrant'), 'attn');
  assert.match(await text(page.locator('.am-legend-card').nth(0)), /需你决定 · 3/);
  assert.equal(await page.locator('.attention-map-chart .a2ui-surface').count(), 1);
  await page.locator('.modal [data-action="close-modal"]').last().click();
  await sleep(page, 150);
});

scenario('S3', '快捷入口 → 内部精选插件市场：12 精选 / 筛选 / 搜索 / 详情 / 安装', async (page) => {
  await go(page, 'portals');
  assert.equal(await page.locator('.page-head h1').innerText(), '快捷入口');
  assert.equal(await page.locator('.portal-card').count(), 14);
  assert.equal(await page.locator('.portal-market-banner').count(), 1);
  assert.match(await text(page.locator('.portal-market-banner')), /内部精选插件市场/);

  await page.locator('.portal-market-banner').click();
  await sleep(page, 250);
  assert.equal(await page.locator('.page-head h1').innerText(), '内部精选插件市场');
  assert.equal(await page.locator('.pm-card').count(), 12);
  assert.equal(await page.locator('.pm-pick-badge').count(), 1);
  assert.equal((await page.locator('.pm-stats b').allInnerTexts()).join('|'), '12|6|12/12|4');

  await page.locator('.pm-cat').filter({ hasText: '已安装' }).click();
  await sleep(page, 220);
  assert.equal(await page.locator('.pm-card').count(), 6);

  await page.locator('.pm-card').first().locator('[data-action="market-toggle"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.pm-card').count(), 5);
  assert.match(await text(page.locator('#toast')), /已卸载 SQLite 会话搜索/);

  await page.locator('.pm-cat').filter({ hasText: '全部' }).click();
  await sleep(page, 200);
  await page.locator('#market-search-input').fill('SQLite');
  await sleep(page, 220);
  assert.equal(await page.locator('.pm-card').count(), 1);
  assert.equal(await text(page.locator('#market-count')), '1 个插件');
  assert.match(await text(page.locator('.pm-card .pm-title-line b').first()), /SQLite 会话搜索/);

  await page.locator('.pm-card [data-action="market-detail"]').first().click();
  await sleep(page, 220);
  assert.equal(await page.locator('.modal h2').innerText(), 'SQLite 会话搜索');
  assert.equal(await page.locator('.pm-detail-section').count(), 2);
  assert.equal(await page.locator('.pm-detail-state').innerText(), '未安装');
  await page.locator('.modal [data-action="market-toggle"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.pm-detail-state').innerText(), '已安装');
  await page.locator('.modal [data-action="close-modal"]').last().click();
  await sleep(page, 180);
  assert.equal(await page.locator('.pm-card').count(), 1);
  await page.locator('#market-search-input').fill('');
  await sleep(page, 220);
  assert.equal(await page.locator('.pm-card').count(), 12);
});

scenario('S4', 'WeLink → 采纳本体 → 加入待办 → 分身代回', async (page) => {
  await go(page, 'portals');
  await page.locator('[data-action="portal-open"][data-id="welink"]').first().click();
  await sleep(page, 250);
  assert.equal(await page.locator('.page-head h1').innerText(), 'WeLink 消息');
  assert.equal(await page.locator('.wl-thread').count(), 4);
  assert.equal(await page.locator('.wl-msg').count(), 3);

  await page.locator('[data-action="welink-onto-accept"]').first().click();
  await sleep(page, 220);
  assert.match(await text(page.locator('.wl-cand-done').first()), /已写入本体/);
  assert.match(await text(page.locator('#toast')), /已写入本体/);

  await page.locator('[data-action="welink-todo-add"]').first().click();
  await sleep(page, 220);
  assert.match(await text(page.locator('#toast')), /已加入我的待办/);

  await page.locator('[data-action="welink-twin-reply"]').click();
  await sleep(page, 250);
  assert.equal(await page.locator('.wl-msg').count(), 4);
  assert.match(await text(page.locator('.wl-msg').last()), /我（用户分身）/);
  assert.match(await text(page.locator('.wl-msg').last()), /收到，我下午确认 PG-243 的分级提醒方向/);
  assert.match(await text(page.locator('#toast')), /分身已代你回复/);

  await go(page, 'todos');
  assert.equal(await page.locator('.page-head h1').innerText(), '我的待办');
  assert.equal(await page.getByText('确认 PG-243 分级提醒方向与测试口径', { exact: true }).count(), 1);
  assert.equal(await page.locator('.todo-check').count(), 4);

  await go(page, 'dsh');
  assert.match(await text(page.locator('.sa-manager-copy')), /8 组 16 个事实/);
});

scenario('S5', '全局预设 → 极简局部入口 → 本体对话 → 记住并确认写入', async (page) => {
  await go(page, 'dsh');
  assert.equal(await page.locator('.sa-preset-pill').count(), 1);
  assert.match(await text(page.locator('.sa-preset-pill')), /预设：交付优先 · 例外驱动/);
  assert.match(await text(page.locator('.sa-preset-pill')), /唯一全局预设/);
  await page.locator('.sa-preset-pill').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.modal h2').innerText(), '预设：交付优先 · 例外驱动');
  assert.equal(await page.locator('.preset-local-card').count(), 4);

  await page.locator('[data-action="preset-minimal"]').click();
  await sleep(page, 250);
  assert.equal(await page.locator('.page-head h1').innerText(), '交付概览');
  assert.equal(await page.locator('#focus-toggle').isChecked(), true);
  assert.equal(await page.locator('.req-card').count(), 3);

  await go(page, 'dsh');
  await page.locator('[data-action="ontology-chat-open"]').first().click();
  await sleep(page, 240);
  assert.equal(await page.locator('.modal h2').innerText(), '和本体对话');
  await page.locator('.oc-quick .chip').filter({ hasText: '我的沟通偏好是什么？' }).click();
  await sleep(page, 220);
  assert.match(await text(page.locator('.oc-msg').last()), /pref\.comm/);
  assert.match(await text(page.locator('.oc-msg').last()), /pref\.attention/);

  await page.locator('#ontology-chat-input').fill('记住：pref.comm = 周报只发结论和风险');
  await page.locator('[data-action="ontology-chat-send"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.oc-pending').count(), 1);
  assert.match(await text(page.locator('.oc-pending')), /待确认写入/);
  await page.locator('[data-action="ontology-chat-commit"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.oc-pending').count(), 0);
  assert.match(await text(page.locator('.oc-msg').last()), /已写入本体/);
  await page.locator('.modal [data-action="close-modal"]').last().click();
  await sleep(page, 200);
  assert.match(await text(page.locator('.sa-manager-copy')), /8 组 16 个事实/);
});

scenario('S6', '本体代办：验收确认被拦 + 确认后代回 WeLink', async (page) => {
  await go(page, 'dsh');
  await page.locator('[data-action="ontology-chat-open"]').first().click();
  await sleep(page, 220);
  await page.locator('#ontology-chat-input').fill('回复高远：验收通过，同意发布');
  await page.locator('[data-action="ontology-chat-send"]').click();
  await sleep(page, 220);
  assert.match(await text(page.locator('.oc-msg').last()), /不能代发/);
  assert.equal(await page.locator('[data-action="ontology-action-execute"]').count(), 0);

  await page.locator('.oc-quick .chip').filter({ hasText: '代回高远' }).click();
  await sleep(page, 220);
  assert.equal(await page.locator('.oc-action-pending').count(), 1);
  assert.match(await text(page.locator('.oc-action-pending')), /WeLink 代回「高远」/);
  await page.locator('[data-action="ontology-action-execute"]').click();
  await sleep(page, 260);
  assert.match(await text(page.locator('.oc-msg').last()), /已用 WeLink 助手代你回复/);
  await page.locator('.modal [data-action="close-modal"]').last().click();
  await sleep(page, 180);

  await go(page, 'portals');
  await page.locator('[data-action="portal-open"][data-id="welink"]').first().click();
  await sleep(page, 250);
  assert.equal(await page.locator('.wl-msg').count(), 4);
  assert.match(await text(page.locator('.wl-msg').last()), /收到，我下午确认 PG-243 的分级提醒方向/);
});

scenario('S7', 'Windows 壳元数据与独立 HTML 无宿主降级', async (page) => {
  assert.equal(await page.locator('meta[name="pg-host"]').getAttribute('content'), 'offline');
  await go(page, 'dsh');
  assert.match(await text(page.locator('.sa-manager-copy')), /总管所有 0 个 SuperAgent/);
  assert.equal(await page.locator('[data-action="open-dsh-session"]').count(), 0);
  // "新建一个 subagent" is a host action; in a standalone file it must explain, not fake success.
  await page.locator('[data-action="ontology-chat-open"]').first().click();
  await sleep(page, 200);
  await page.locator('.oc-quick .chip').filter({ hasText: '新建一个 subagent' }).click();
  await sleep(page, 200);
  await page.locator('[data-action="ontology-action-execute"]').click();
  await sleep(page, 220);
  assert.match(await text(page.locator('.oc-msg').last()), /独立 HTML 预览没有 DSH 宿主/);
});

scenario('S8', '浏览器工作台门户：Agent 输入权 → 我来接管 → 交还给 Agent → 输入即接管', async (page) => {
  await go(page, 'portals');
  await page.locator('.ptab[data-id="wisedevops"]').click();
  await sleep(page, 250);
  assert.equal(await page.locator('.page-head h1').innerText(), 'WiseDevOps');
  assert.equal(await page.locator('.ptake-bar.agent').count(), 1);
  assert.match(await text(page.locator('.ptake-bar')), /Agent 正在操作这个门户/);
  assert.equal(await page.locator('[data-action="portal-takeover"]').count(), 1);
  assert.equal(await page.locator('[data-action="portal-handback"]').count(), 0);

  await page.locator('[data-action="portal-takeover"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.ptake-bar.user').count(), 1);
  assert.match(await text(page.locator('.ptake-bar')), /你已接管这个门户/);
  assert.equal(await page.locator('[data-action="portal-handback"]').count(), 1);
  assert.match(await text(page.locator('[data-action="portal-handback"]')), /交还给 Agent/);
  assert.match(await text(page.locator('#toast')), /你已接管/);
  assert.equal(await page.locator('.ptab[data-id="wisedevops"] .ptab-takeover-dot').count(), 1);

  // 每个门户标签的输入权独立：切到别的标签不影响你接管的 WiseDevOps。
  await page.locator('.ptab[data-id="harmony"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.ptake-bar.agent').count(), 1);
  await page.locator('.ptab[data-id="wisedevops"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.ptake-bar.user').count(), 1);
  assert.match(await text(page.locator('.ptake-bar')), /你已接管这个门户/);

  await page.locator('[data-action="portal-handback"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.ptake-bar.agent').count(), 1);
  assert.match(await text(page.locator('.ptake-bar')), /Agent 正在操作这个门户/);
  assert.match(await text(page.locator('#toast')), /已交还给 Agent/);
  assert.equal(await page.locator('.ptab[data-id="wisedevops"] .ptab-takeover-dot').count(), 0);

  // 交还后你再次输入，会重新接管输入权。
  await page.locator('[data-portal-demo-input="wisedevops"]').fill('按回执筛选');
  await sleep(page, 260);
  assert.equal(await page.locator('.ptake-bar.user').count(), 1);
  assert.match(await text(page.locator('#toast')), /你一输入，就接管了这个门户/);

  await page.locator('[data-action="portal-handback"]').click();
  await sleep(page, 220);
  assert.equal(await page.locator('.ptake-bar.agent').count(), 1);
  assert.equal(await page.locator('[data-portal-demo-input="wisedevops"]').inputValue(), '按回执筛选');
});

async function launchBrowser() {
  const options = { headless: true };
  if (process.env.PG_BROWSER_CHANNEL) {
    options.channel = process.env.PG_BROWSER_CHANNEL;
    return chromium.launch(options);
  }
  const candidates = [
    process.env.PG_CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (found) options.executablePath = found;
  return chromium.launch(options);
}

(async () => {
  if (!fs.existsSync(HTML)) throw new Error('missing built HTML: ' + HTML);
  const browser = await launchBrowser();
  let failed = 0;
  try {
    for (const s of scenarios) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));
      page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text().slice(0, 300)); });
      try {
        await page.goto(PAGE_URL, { waitUntil: 'load' });
        await page.waitForSelector('.page-head h1');
        await s.run(page);
        await sleep(page, 120);
        assert.deepEqual(errors, [], 'browser errors: ' + errors.join(' | '));
        console.log(`PASS ${s.id} ${s.name}`);
      } catch (error) {
        failed++;
        console.error(`FAIL ${s.id} ${s.name}\n  ${String(error && error.stack || error).split('\n').join('\n  ')}`);
        if (errors.length) console.error('  browser errors: ' + errors.join(' | '));
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  console.log(`\n${scenarios.length - failed}/${scenarios.length} scenarios passed`);
  if (failed) process.exitCode = 1;
})().catch((error) => { console.error(error); process.exitCode = 1; });
