#!/usr/bin/env node
'use strict';

/** Attach to the running PaymentGo.exe WebView2 over CDP and verify the real window loaded the redesign. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

const endpoint = process.env.PG_CDP_URL || 'http://127.0.0.1:9223';
const waitMs = Number(process.env.PG_CDP_WAIT_MS || 90000);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  const deadline = Date.now() + waitMs;
  let browser;
  while (Date.now() < deadline) {
    try { browser = await chromium.connectOverCDP(endpoint); break; } catch { await sleep(1000); }
  }
  if (!browser) throw new Error('could not connect to WebView2 CDP at ' + endpoint);

  let page;
  while (Date.now() < deadline) {
    for (const context of browser.contexts()) {
      for (const candidate of context.pages()) {
        if (candidate.url().startsWith('https://workbench.paymentgo.invalid/')) page = candidate;
      }
    }
    if (page) break;
    await sleep(500);
  }
  assert(page, 'WebView2 page was not exposed on CDP (expected https://workbench.paymentgo.invalid/)');

  const errors = [];
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text().slice(0, 300)); });
  await page.waitForSelector('.page-head h1', { timeout: 30000 });
  assert.equal(await page.locator('.page-head h1').innerText(), '交付概览');
  assert.equal(await page.locator('.req-card').count(), 48);
  assert.equal(await page.locator('meta[name="pg-host"]').getAttribute('content'), 'offline');
  assert.equal(await page.locator('.rail').count(), 1);

  await page.locator('[data-action="nav"][data-page="portals"]').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.page-head h1').innerText(), '快捷入口');
  assert.equal(await page.locator('.portal-market-banner').count(), 1);
  assert.equal(await page.locator('.portal-card').count(), 14);
  await page.locator('.portal-market-banner').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.page-head h1').innerText(), '内部精选插件市场');
  assert.equal(await page.locator('.pm-card').count(), 12);

  await page.locator('[data-action="nav"][data-page="dsh"]').click();
  await page.waitForTimeout(300);
  assert.match(await page.locator('.sa-preset-pill').innerText(), /预设：交付优先 · 例外驱动/);
  assert.equal(await page.locator('[data-action="ontology-chat-open"]').count(), 1);

  if (process.env.PG_EXE_SCREENSHOT) await page.screenshot({ path: process.env.PG_EXE_SCREENSHOT });
  assert.deepEqual(errors, [], 'browser errors: ' + errors.join(' | '));
  console.log('PASS Windows exe · real WebView2 loaded redesign · 48 cards / 14 portals / 12 market plugins');
  process.exit(0);
})().catch((error) => { console.error('FAIL exe-cdp smoke:', error && error.stack || error); process.exit(1); });
