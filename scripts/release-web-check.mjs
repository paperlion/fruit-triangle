import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const MODE = process.argv[2] || 'release';
const PORT = MODE === 'test' ? 4182 : 4181;
const BASE = `http://127.0.0.1:${PORT}`;
const DIST = MODE === 'test' ? 'dist-test' : 'dist-release';

function fail(message) {
  throw new Error(message);
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // preview is still starting
    }
    await delay(200);
  }
  fail(`preview server did not start at ${url}`);
}

function startPreview() {
  return spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--outDir', DIST], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, BROWSER: 'none' },
    detached: true,
  });
}

function stopPreview(child) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try { child.kill('SIGTERM'); } catch { /* already stopped */ }
  }
}

async function run() {
  const preview = startPreview();
  let browser;
  try {
    await waitForServer(BASE);
    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    const context = await browser.newContext({
      viewport: { width: 430, height: 900 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(String(error)));
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '开始新游戏' }).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: '设置' }).click();
    const testEntry = await page.getByRole('button', { name: '测试模式' }).count();
    if (MODE === 'release' && testEntry) fail('release build still shows 测试模式');
    if (MODE === 'test' && !testEntry) fail('test build is missing 测试模式');
    await page.getByRole('button', { name: '返回' }).click();
    await page.getByRole('button', { name: '开始新游戏' }).click();
    await page.locator('.board-wrap').waitFor({ state: 'visible' });
    const debugButton = await page.getByRole('button', { name: '调试' }).count();
    if (MODE === 'release' && debugButton) fail('release build still shows the debug panel entry');
    if (MODE === 'test' && !debugButton) fail('test build is missing 调试');
    if (MODE === 'test') {
      await page.getByRole('button', { name: '调试' }).click();
      await page.locator('.debug-actions').getByRole('button', { name: '发奖杯' }).waitFor({ state: 'visible' });
      await page.getByRole('button', { name: '关闭调试' }).click();
    }
    await page.getByRole('button', { name: '暂停' }).click();
    await page.getByRole('button', { name: '保存并退出' }).click();
    await page.getByRole('button', { name: '继续游戏' }).waitFor({ state: 'visible' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '继续游戏' }).click();
    await page.locator('.board-wrap').waitFor({ state: 'visible' });
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const saved = await page.evaluate(() => localStorage.getItem('fruit-triangle-save-v5'));
    if (!saved) fail(`${MODE} build did not persist the endless save`);
    if (consoleErrors.length) fail(`${MODE} build console errors: ${consoleErrors.join(' | ')}`);
    await context.close();
    console.log(`${MODE} web check passed`);
  } finally {
    if (browser) await browser.close();
    stopPreview(preview);
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
