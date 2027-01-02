import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { isIsoscelesRightTriangle } from '../src/game/triangle.js';

const PORT = 4193;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = process.env.FRUIT_TRIANGLE_LAYOUT_OUT || resolve('/tmp/fruit-triangle-layout-compat');
const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 360, height: 800 },
  { width: 393, height: 873 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
];
const DPRS = [1, 2, 3];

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
    try { child.kill('SIGTERM'); } catch { /* already stopped */ }
  }
}

async function openPlay(page) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '开始新游戏' }).click();
  await page.locator('.board-wrap').waitFor({ state: 'visible' });
  await page.waitForTimeout(150);
}

async function inspect(page) {
  return page.evaluate(() => {
    const box = (sel) => {
      const node = document.querySelector(sel);
      if (!node) return null;
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
    };
    const cells = [...document.querySelectorAll('.cell')].map((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
    });
    const fruits = [...document.querySelectorAll('.fruit-piece')].map((node) => {
      const r = node.getBoundingClientRect();
      return { w: r.width, h: r.height };
    });
    const items = [...document.querySelectorAll('.item-slot')].map((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
    });
    const spout = box('.spout-cup');
    const cup = box('.cup-wrap');
    const mouth = box('.juice-mouth') || spout;
    return {
      inner: { w: window.innerWidth, h: window.innerHeight },
      scroll: {
        x: document.documentElement.scrollWidth,
        y: document.documentElement.scrollHeight,
        bodyX: document.body.scrollWidth,
        bodyY: document.body.scrollHeight,
      },
      board: box('.board-wrap'),
      boardInner: box('.board'),
      fruitLayer: box('.fruit-layer'),
      hud: box('.juice-hud'),
      hudScore: box('.hud-score'),
      hudMoves: box('.hud-moves'),
      itemsBar: box('.item-bar'),
      station: box('.juice-station'),
      child: box('.play-child'),
      juicer: box('.juicer-body'),
      cup,
      spout,
      mouth,
      pause: box('.pause-btn'),
      cells,
      fruits,
      items,
      cellCount: cells.length,
      fruitCount: fruits.length,
    };
  });
}

function overlap(a, b) {
  return a.x < b.right - 0.5 && a.right > b.x + 0.5 && a.y < b.bottom - 0.5 && a.bottom > b.y + 0.5;
}

function assertPlay(metrics, label, viewport) {
  const { board, cells, fruits, items } = metrics;
  if (!board || board.w < 96 || board.h < 96) fail(`${label} board is missing or too small: ${JSON.stringify(board)}`);
  if (Math.abs(board.w - board.h) > 1.5) fail(`${label} board is not square: ${board.w}x${board.h}`);
  if (metrics.cellCount !== 100) fail(`${label} expected 100 cells, got ${metrics.cellCount}`);
  if (metrics.fruitCount !== 100) fail(`${label} expected 100 fruit pieces, got ${metrics.fruitCount}`);
  if (!metrics.boardInner || Math.abs(metrics.boardInner.w - metrics.boardInner.h) > 1.5) {
    fail(`${label} inner board is not square`);
  }
  if (!metrics.fruitLayer || metrics.fruitLayer.w < 96 || metrics.fruitLayer.h < 96) {
    fail(`${label} fruit layer collapsed: ${JSON.stringify(metrics.fruitLayer)}`);
  }
  for (const [index, cell] of cells.entries()) {
    if (cell.w < 6 || cell.h < 6) fail(`${label} cell ${index} is not visible`);
    if (Math.abs(cell.w - cell.h) > 1.5) fail(`${label} cell ${index} is not square: ${cell.w}x${cell.h}`);
  }
  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      if (overlap(cells[i], cells[j])) fail(`${label} cells ${i} and ${j} overlap`);
    }
  }
  if (fruits.some((fruit) => fruit.w < 6 || fruit.h < 6)) fail(`${label} a fruit piece is not visible`);
  if (items.length !== 4) fail(`${label} expected 4 item buttons`);
  for (const item of items) {
    if (item.w < 24 || item.h < 24) fail(`${label} item button is too small`);
    if (item.x < -1 || item.y < -1 || item.right > viewport.width + 1 || item.bottom > viewport.height + 1) {
      fail(`${label} item button is outside the viewport`);
    }
  }
  if (!metrics.cup || !metrics.spout) fail(`${label} glass or spout is missing`);
  const glassCenter = metrics.cup.x + metrics.cup.w / 2;
  const spoutCenter = metrics.spout.x + metrics.spout.w / 2;
  if (Math.abs(glassCenter - spoutCenter) > 3) {
    fail(`${label} glass center ${glassCenter} is not under spout center ${spoutCenter}`);
  }
  if (metrics.cup.y + 4 < metrics.spout.y) {
    fail(`${label} glass is not below the spout`);
  }
  if (metrics.itemsBar && metrics.cup.y + 2 < metrics.itemsBar.bottom) {
    fail(`${label} glass overlaps the item bar`);
  }
  const inside = (box, name) => {
    if (!box) fail(`${label} ${name} is missing`);
    if (box.x < -2 || box.y < -2 || box.right > viewport.width + 2 || box.bottom > viewport.height + 2) {
      fail(`${label} ${name} is outside the viewport: ${JSON.stringify(box)}`);
    }
  };
  inside(metrics.board, 'board');
  inside(metrics.hud, 'hud');
  inside(metrics.hudScore, 'score');
  inside(metrics.hudMoves, 'moves');
  inside(metrics.itemsBar, 'item bar');
  inside(metrics.child, 'child');
  inside(metrics.cup, 'glass');
  inside(metrics.juicer, 'juicer');
  inside(metrics.pause, 'pause');
  if (metrics.scroll.y > viewport.height + 2 || metrics.scroll.x > viewport.width + 2) {
    fail(`${label} page scrolls: ${metrics.scroll.x}x${metrics.scroll.y}`);
  }
}

async function assertClickable(page, locator, label) {
  await locator.waitFor({ state: 'visible' });
  const box = await locator.boundingBox();
  if (!box || box.width < 24 || box.height < 24) fail(`${label} has no clickable box`);
  const disabled = await locator.evaluate((node) => node.disabled);
  if (disabled) return { box, disabled: true };
  const hit = await locator.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return Boolean(target && (node === target || node.contains(target)));
  });
  if (!hit) fail(`${label} is covered`);
  await locator.click({ timeout: 3000 }).catch(() => fail(`${label} click did not land`));
  return { box, disabled: false };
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

async function checkPlayActions(page, label, viewport) {
  await assertClickable(page, page.getByRole('button', { name: /放大镜/ }), `${label} 放大镜`);
  await page.locator('.preview-chip, .triangle-overlay').first().waitFor({ state: 'visible', timeout: 3000 }).catch(() => {
    fail(`${label} magnifier click did not show a preview`);
  });
  await assertClickable(page, page.getByRole('button', { name: /炸弹/ }), `${label} 炸弹`);
  const bombArmed = await page.locator('[data-item="bomb"]').evaluate((node) => node.classList.contains('armed'));
  if (!bombArmed) fail(`${label} bomb click did not arm`);
  await page.locator('[data-item="bomb"]').click();
  await assertClickable(page, page.getByRole('button', { name: /手枪/ }), `${label} 手枪`);
  const pistolArmed = await page.locator('[data-item="pistol"]').evaluate((node) => node.classList.contains('armed'));
  if (!pistolArmed) fail(`${label} pistol click did not arm`);
  await page.locator('[data-item="pistol"]').click();
  const medkit = page.getByRole('button', { name: /医疗箱/ });
  await medkit.waitFor({ state: 'visible' });
  const medkitBox = await medkit.boundingBox();
  if (!medkitBox) fail(`${label} 医疗箱 has no box`);

  const first = await page.locator('.cell.fruit').first();
  const firstBox = await first.boundingBox();
  if (!firstBox) fail(`${label} first fruit cell has no box`);
  await first.click({ timeout: 3000 }).catch(() => fail(`${label} first fruit cell click did not land`));
  const selected = await page.locator('.fruit-piece.selected, .cell.fruit.selected').count();
  if (!selected) fail(`${label} tapping a cell center did not select fruit`);
  await first.click({ timeout: 3000 }).catch(() => fail(`${label} first fruit cell deselect did not land`));

  const triangle = await findLegalTriangle(page);
  if (!triangle) fail(`${label} board has no legal triangle`);
  await page.evaluate(() => {
    window.__pourSample = null;
    const sample = () => {
      const mouth = document.querySelector('.juice-mouth');
      const cup = document.querySelector('.cup-wrap');
      if (!mouth || !cup || window.__pourSample) return;
      const mouthBox = mouth.getBoundingClientRect();
      const cupBox = cup.getBoundingClientRect();
      window.__pourSample = {
        mouthCenter: mouthBox.x + mouthBox.width / 2,
        cupCenter: cupBox.x + cupBox.width / 2,
        mouthBottom: mouthBox.bottom,
        cupTop: cupBox.top,
      };
    };
    const observer = new MutationObserver(sample);
    observer.observe(document.body, { childList: true, subtree: true });
    window.__pourObserver = observer;
    sample();
  });
  for (const cell of triangle) {
    const target = page.locator(`.cell.fruit[data-x="${cell.x}"][data-y="${cell.y}"]`);
    await target.click({ timeout: 3000 }).catch(() => fail(`${label} triangle cell ${cell.x},${cell.y} click did not land`));
  }
  const started = await page.locator('.board-wrap.phase-slice, .board-wrap.phase-gather, .board-wrap.phase-blend, .board-wrap.phase-pour, .juice-mouth').first().waitFor({ state: 'attached', timeout: 2000 }).then(() => true).catch(() => false);
  if (!started) {
    const phase = await page.locator('.board-wrap').getAttribute('class');
    const selectedNow = await page.locator('.fruit-piece.selected').count();
    fail(`${label} mapped triangle click did not start a clear; phase=${phase}; selected=${selectedNow}; triangle=${JSON.stringify(triangle)}`);
  }
  await page.waitForFunction(() => window.__pourSample, null, { timeout: 8000 }).catch(() => {});
  const pour = await page.evaluate(() => {
    window.__pourObserver?.disconnect();
    return window.__pourSample;
  });
  if (!pour) {
    const dump = await page.evaluate(() => ({
      phase: document.querySelector('.board-wrap')?.className,
      station: document.querySelector('.juice-station')?.className,
      mouth: Boolean(document.querySelector('.juice-mouth')),
    }));
    await page.screenshot({ path: resolve(OUT, `${label.replaceAll(' ', '_')}_pour_fail.png`) });
    fail(`${label} pour did not start after a mapped triangle clear; ${JSON.stringify(dump)}`);
  }
  if (Math.abs(pour.mouthCenter - pour.cupCenter) > 8) {
    fail(`${label} spout mouth ${pour.mouthCenter} is not over glass mouth ${pour.cupCenter}`);
  }
  if (pour.mouthBottom > pour.cupTop + 18) {
    fail(`${label} spout mouth is not above the glass`);
  }
  await page.screenshot({ path: resolve(OUT, `${label.replaceAll(' ', '_')}_pour.png`) });

  await page.waitForFunction(() => {
    const board = document.querySelector('.board-wrap');
    return board && board.classList.contains('phase-idle');
  }, null, { timeout: 12000 }).catch(() => fail(`${label} board did not return to idle after pour`));

  const slot = page.locator('[data-item="bomb"]');
  const from = await slot.boundingBox();
  const dragCell = page.locator('.cell.fruit').nth(12);
  const to = await dragCell.boundingBox();
  if (!from || !to) fail(`${label} bomb drag points are missing`);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.locator('.blast-range').first().waitFor({ state: 'visible', timeout: 2000 }).catch(() => {
    fail(`${label} bomb drag did not map onto the board`);
  });
  await page.mouse.up();
  await page.locator('.board-wrap.phase-explode, .fruit-piece.blasting').first().waitFor({ state: 'visible', timeout: 2000 }).catch(() => {
    fail(`${label} bomb animation did not start after drag`);
  });

  const after = await inspect(page);
  if (Math.abs(after.board.w - after.board.h) > 1.5) fail(`${label} board lost its square after play`);
  if (after.scroll.y > viewport.height + 2 || after.scroll.x > viewport.width + 2) {
    fail(`${label} page scrolled after play`);
  }
}

async function runCase(browser, viewport, options) {
  const label = `${viewport.width}x${viewport.height} dpr${options.dpr}${options.fontScale ? ` font${options.fontScale}` : ''}${options.oldCss ? ' oldcss' : ''}${options.zoom ? ` zoom${options.zoom}` : ''}`;
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: options.dpr,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  if (options.fontScale) {
    await page.addInitScript((scale) => {
      const apply = () => { document.documentElement.style.fontSize = `${scale}%`; };
      if (document.documentElement) apply();
      else document.addEventListener('DOMContentLoaded', apply);
    }, options.fontScale);
  }
  if (options.oldCss) {
    await page.addInitScript(() => {
      const apply = () => {
        const style = document.createElement('style');
        style.textContent = ':root{--app-height:100vh !important;} .board-wrap{aspect-ratio:auto !important;}';
        document.documentElement.appendChild(style);
      };
      if (document.documentElement) apply();
      else document.addEventListener('DOMContentLoaded', apply);
    });
  }
  if (options.zoom) {
    await page.addInitScript((zoom) => {
      const apply = () => { document.body.style.zoom = String(zoom); };
      if (document.body) apply();
      else document.addEventListener('DOMContentLoaded', apply);
    }, options.zoom);
  }
  await openPlay(page);
  await page.waitForTimeout(200);
  const metrics = await inspect(page);
  const assertViewport = { width: metrics.inner.w, height: metrics.inner.h };
  assertPlay(metrics, label, assertViewport);
  for (const name of ['放大镜', '炸弹', '手枪', '医疗箱']) {
    const button = page.getByRole('button', { name: new RegExp(name) });
    await button.waitFor({ state: 'visible' });
    const box = await button.boundingBox();
    if (!box) fail(`${label} ${name} has no box`);
  }
  const shot = resolve(OUT, `${label.replaceAll(' ', '_')}.png`);
  await page.screenshot({ path: shot });
  if (options.playChecks) await checkPlayActions(page, label, assertViewport);
  await context.close();
  return { label, board: metrics.board, shot };
}

mkdirSync(OUT, { recursive: true });
const server = startDevServer();
let browser;
const results = [];
try {
  await waitForServer(BASE);
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  for (const viewport of VIEWPORTS) {
    for (const dpr of DPRS) {
      results.push(await runCase(browser, viewport, { dpr, playChecks: dpr === 1 }));
    }
  }
  results.push(await runCase(browser, { width: 393, height: 873 }, { dpr: 2, fontScale: 130 }));
  results.push(await runCase(browser, { width: 360, height: 640 }, { dpr: 3, fontScale: 130 }));
  results.push(await runCase(browser, { width: 393, height: 873 }, { dpr: 2, oldCss: true, playChecks: true }));
  results.push(await runCase(browser, { width: 360, height: 800 }, { dpr: 3, fontScale: 115 }));
  results.push(await runCase(browser, { width: 360, height: 800 }, { dpr: 2, zoom: 0.9 }));
  writeFileSync(resolve(OUT, 'layout-compat.json'), JSON.stringify({ passed: true, results }, null, 2));
  console.log(`layout compatibility passed (${results.length} cases)`);
} catch (error) {
  writeFileSync(resolve(OUT, 'layout-compat.json'), JSON.stringify({ passed: false, error: String(error), results }, null, 2));
  throw error;
} finally {
  if (browser) await browser.close();
  stopDevServer(server);
}
