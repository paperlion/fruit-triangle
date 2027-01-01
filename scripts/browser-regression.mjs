import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { isIsoscelesRightTriangle } from '../src/game/triangle.js';

const PORT = 4177;
const BASE = `http://127.0.0.1:${PORT}`;
const VIEWPORTS = [
  { width: 430, height: 900 },
  { width: 430, height: 700 },
  { width: 390, height: 700 },
];

const DEBUG_BUTTONS = ['果汁差1', '喝一杯', '步数设为1', '加医疗箱', '加炸弹', '加手枪', '加10万分', '发奖杯'];
const TEST_BUTTONS = [
  '编辑中',
  '冰冻整行',
  '红苹果',
  '黄香蕉',
  '绿猕猴桃',
  '蓝莓',
  '紫葡萄',
  '橙子',
  '冰',
  '解冻',
  '放入放大镜',
  '放入炸弹',
  '放入手枪',
  '放入医疗箱',
];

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
      // Vite is still starting.
    }
    await delay(200);
  }
  fail(`dev server did not start at ${url}`);
}

function startDevServer() {
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, BROWSER: 'none' },
    detached: true,
  });
  child.stdout.on('data', () => {});
  child.stderr.on('data', () => {});
  return child;
}

function stopDevServer(child) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      // The server already exited.
    }
  }
}

async function assertVisibleAndClickable(page, locator, label) {
  await locator.waitFor({ state: 'visible', timeout: 5000 }).catch(() => fail(`${label} is missing or not visible`));
  const box = await locator.boundingBox();
  if (!box || box.width < 8 || box.height < 8) fail(`${label} has no clickable box`);
  const viewport = page.viewportSize();
  if (box.y < 0 || box.x < 0 || box.y + box.height > viewport.height + 1 || box.x + box.width > viewport.width + 1) {
    fail(`${label} is outside the viewport`);
  }
  const hit = await page.evaluate(({ x, y }) => {
    const node = document.elementFromPoint(x, y);
    return node ? { tag: node.tagName, text: (node.textContent || '').trim(), className: node.className } : null;
  }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  if (!hit) fail(`${label} is covered or not hittable`);
  const handle = await locator.elementHandle();
  const ownsHit = await page.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const node = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return Boolean(node && (el === node || el.contains(node)));
  }, handle);
  if (!ownsHit) fail(`${label} is covered by ${hit.tag} ${hit.text || hit.className}`);
}

async function boardSize(page) {
  return page.locator('.board-wrap').evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height) };
  });
}

async function waitForIdleBoard(page, timeoutMs = 12000) {
  await page.waitForFunction(() => {
    const board = document.querySelector('.board-wrap');
    const busyCell = document.querySelector('.cell.fruit[disabled]');
    return board && board.classList.contains('phase-idle') && !busyCell;
  }, null, { timeout: timeoutMs });
}

async function findLegalTriangle(page) {
  const cells = await page.$$eval('.cell.fruit', (nodes) => nodes.map((node) => ({
    x: Number(node.dataset.x),
    y: Number(node.dataset.y),
    fruit: node.dataset.fruit,
    ice: Number(node.dataset.ice || 0),
    disabled: node.disabled,
  })));
  const open = cells.filter((cell) => !cell.ice && !cell.disabled);
  for (let i = 0; i < open.length; i += 1) {
    for (let j = i + 1; j < open.length; j += 1) {
      if (open[i].fruit !== open[j].fruit) continue;
      for (let k = j + 1; k < open.length; k += 1) {
        if (open[i].fruit !== open[k].fruit) continue;
        if (isIsoscelesRightTriangle(open[i], open[j], open[k])) {
          return [open[i], open[j], open[k]];
        }
      }
    }
  }
  return null;
}

async function clickCell(page, cell) {
  await page.locator(`.cell.fruit[data-x="${cell.x}"][data-y="${cell.y}"]`).click();
}

async function openEndless(page) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '开始新游戏' }).click();
  await page.locator('.board-wrap').waitFor({ state: 'visible' });
  if (await page.locator('.tutorial-card').count()) fail('first-run tutorial card is still present');
  if (await page.getByText('大字体').count()) fail('removed large-text setting is still present');
}

async function checkDebugButtons(page, viewportLabel) {
  await assertVisibleAndClickable(page, page.getByRole('button', { name: '调试' }), `${viewportLabel} 调试`);
  await page.getByRole('button', { name: '调试' }).click();
  await page.locator('.debug-panel').waitFor({ state: 'visible' });
  for (const name of DEBUG_BUTTONS) {
    await assertVisibleAndClickable(page, page.locator('.debug-actions').getByRole('button', { name }), `${viewportLabel} debug ${name}`);
  }
  await assertVisibleAndClickable(page, page.getByRole('button', { name: '关闭调试' }), `${viewportLabel} 关闭调试`);
}

async function checkClearWithoutPreviewWait(page, viewportLabel) {
  const before = await boardSize(page);
  const triangle = await findLegalTriangle(page);
  if (!triangle) fail(`${viewportLabel} board has no legal triangle`);
  await clickCell(page, triangle[0]);
  await clickCell(page, triangle[1]);
  const started = Date.now();
  await clickCell(page, triangle[2]);
  await page.waitForFunction(() => {
    const board = document.querySelector('.board-wrap');
    return board && (board.classList.contains('phase-slice') || document.querySelector('.fruit-piece.slicing'));
  }, null, { timeout: 300 }).catch(() => fail(`${viewportLabel} clear did not start immediately; a forced preview wait may still be present`));
  if (Date.now() - started > 400) fail(`${viewportLabel} clear waited too long before the slice animation`);
  await waitForIdleBoard(page);
  const after = await boardSize(page);
  if (before.width !== after.width || before.height !== after.height) {
    fail(`${viewportLabel} board jumped from ${before.width}x${before.height} to ${after.width}x${after.height}`);
  }
}

async function dragItem(page, slotSelector, target, viewportLabel, kind) {
  const slot = page.locator(slotSelector);
  await assertVisibleAndClickable(page, slot, `${viewportLabel} ${kind} slot`);
  const from = await slot.boundingBox();
  const cell = page.locator(`.cell.fruit[data-x="${target.x}"][data-y="${target.y}"]`);
  const to = await cell.boundingBox();
  if (!from || !to) fail(`${viewportLabel} ${kind} drag points are missing`);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  const rangeClass = kind === 'bomb' ? '.blast-range' : '.pistol-range';
  await page.locator(rangeClass).first().waitFor({ state: 'visible', timeout: 2000 }).catch(() => {
    fail(`${viewportLabel} ${kind} drag did not show its range`);
  });
  await page.mouse.up();
  const animClass = kind === 'bomb' ? '.board-wrap.phase-explode' : '.board-wrap.phase-shoot';
  await page.locator(animClass).waitFor({ state: 'visible', timeout: 2000 }).catch(() => {
    fail(`${viewportLabel} ${kind} animation did not start`);
  });
  await waitForIdleBoard(page);
}

async function checkTestToolbar(page, viewportLabel) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '设置' }).click();
  await page.getByRole('button', { name: '测试模式' }).click();
  await page.locator('.test-tools').waitFor({ state: 'visible' });
  if (await page.locator('.tutorial-card').count()) fail(`${viewportLabel} tutorial covers the test toolbar`);
  for (const name of TEST_BUTTONS) {
    const button = page.locator('.test-tools').getByRole('button', { name, exact: true });
    await assertVisibleAndClickable(page, button, `${viewportLabel} test ${name}`);
  }
  await page.locator('.test-tools').getByRole('button', { name: '红苹果', exact: true }).click();
  const appleOn = await page.locator('.test-tools').getByRole('button', { name: '红苹果', exact: true }).evaluate((node) => node.classList.contains('on'));
  if (!appleOn) fail(`${viewportLabel} test fruit button did not respond to click`);
  await page.locator('.test-tools').getByRole('button', { name: '放入炸弹' }).click();
  const bombCount = await page.locator('[data-item="bomb"]').getAttribute('data-count');
  if (Number(bombCount) < 1) fail(`${viewportLabel} test toolbar 放入炸弹 did not add a bomb`);
}

async function checkTrophyButton(page, viewportLabel) {
  await page.getByRole('button', { name: '调试' }).click();
  await page.locator('.debug-actions').getByRole('button', { name: '发奖杯' }).click();
  await page.locator('.trophy-cheer').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {
    fail(`${viewportLabel} trophy test button did not award a trophy`);
  });
  await page.locator('.trophy-cheer').waitFor({ state: 'hidden', timeout: 4000 }).catch(() => {});
}

async function runViewport(browser, viewport) {
  const viewportLabel = `${viewport.width}x${viewport.height}`;
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await openEndless(page);
  await assertVisibleAndClickable(page, page.getByRole('button', { name: '暂停' }), `${viewportLabel} 暂停`);
  const childHeight = await page.locator('.play-child').evaluate((node) => node.getBoundingClientRect().height);
  const maxChild = viewport.height <= 740 ? 108 : 228;
  if (childHeight > maxChild + 1) fail(`${viewportLabel} child height ${childHeight} exceeds original scale ${maxChild}`);
  await checkDebugButtons(page, viewportLabel);
  await page.locator('.debug-actions').getByRole('button', { name: '加炸弹' }).click();
  await page.locator('.debug-actions').getByRole('button', { name: '加手枪' }).click();
  await page.getByRole('button', { name: '关闭调试' }).click();
  await checkClearWithoutPreviewWait(page, viewportLabel);
  const bombTarget = await page.locator('.cell.fruit').nth(12).evaluate((node) => ({
    x: Number(node.dataset.x),
    y: Number(node.dataset.y),
  }));
  await dragItem(page, '[data-item="bomb"]', bombTarget, viewportLabel, 'bomb');
  const pistolTarget = await page.locator('.cell.fruit').nth(24).evaluate((node) => ({
    x: Number(node.dataset.x),
    y: Number(node.dataset.y),
  }));
  await dragItem(page, '[data-item="pistol"]', pistolTarget, viewportLabel, 'pistol');
  await checkTrophyButton(page, viewportLabel);
  await checkTestToolbar(page, viewportLabel);
  await context.close();
  console.log(`browser regression passed at ${viewportLabel}`);
}

const server = startDevServer();
let browser;
try {
  await waitForServer(BASE);
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  for (const viewport of VIEWPORTS) {
    await runViewport(browser, viewport);
  }
  console.log('browser regression passed');
} finally {
  if (browser) await browser.close();
  stopDevServer(server);
}
