import {
  EndlessModeConfig,
  dropBandForClear,
  itemCap,
  startingItems,
} from './EndlessModeConfig.js';
import { applyIceHits } from './board.js';

export const ITEM_SLOT_COUNT = 4;
export const DROPPABLE_ITEMS = ['magnifier', 'bomb', 'shuffle'];

export const ITEM_LABEL = {
  magnifier: '放大镜',
  bomb: '炸弹',
  shuffle: '洗牌',
};

export function emptyItems() {
  return { magnifier: 0, bomb: 0, shuffle: 0 };
}

export function defaultEndlessItems() {
  return startingItems();
}

function clampCount(value, type) {
  const count = Number(value);
  if (!Number.isFinite(count) || count <= 0) return 0;
  return Math.min(itemCap(type), Math.floor(count));
}

export function normalizeItems(items) {
  const next = emptyItems();
  if (!items) return next;
  if (Array.isArray(items)) {
    for (const item of items) {
      if (DROPPABLE_ITEMS.includes(item)) next[item] += 1;
      else if (item && typeof item === 'object' && DROPPABLE_ITEMS.includes(item.type)) {
        next[item.type] += clampCount(item.count ?? 1, item.type);
      }
    }
    for (const type of DROPPABLE_ITEMS) next[type] = clampCount(next[type], type);
    return next;
  }
  if (typeof items === 'object') {
    for (const type of DROPPABLE_ITEMS) next[type] = clampCount(items[type], type);
  }
  return next;
}

export function itemCount(items, type) {
  return normalizeItems(items)[type] || 0;
}

export function canHoldItem(items, type) {
  return DROPPABLE_ITEMS.includes(type) && itemCount(items, type) < itemCap(type);
}

export function addItem(items, type) {
  const next = normalizeItems(items);
  if (!canHoldItem(next, type)) return { items: next, added: false };
  next[type] += 1;
  return { items: next, added: true };
}

export function spendItem(items, type) {
  const next = normalizeItems(items);
  if (!DROPPABLE_ITEMS.includes(type) || next[type] <= 0) {
    return { items: next, spent: false };
  }
  next[type] -= 1;
  return { items: next, spent: true };
}

export function itemsAtCap(items) {
  return DROPPABLE_ITEMS.every((type) => !canHoldItem(items, type));
}

/**
 * One mutually exclusive roll after a successful triangle clear.
 * If the rolled item is at cap, the reward is void and is not converted.
 */
export function rollItemDrop(items, clearedCount, rng = Math.random, pity = 0) {
  const next = normalizeItems(items);
  const available = DROPPABLE_ITEMS.filter((type) => canHoldItem(next, type));
  if (available.length === 0) {
    return { items: next, dropped: null, pity, fromPity: false };
  }
  if (pity >= EndlessModeConfig.pityClears) {
    const dropped = available[Math.floor(rng() * available.length)];
    next[dropped] += 1;
    return { items: next, dropped, pity: 0, fromPity: true };
  }

  const band = dropBandForClear(clearedCount);
  const roll = rng();
  let cursor = 0;
  let picked = null;
  for (const type of DROPPABLE_ITEMS) {
    cursor += band[type] || 0;
    if (roll < cursor) {
      picked = type;
      break;
    }
  }
  if (!picked) {
    return { items: next, dropped: null, pity: pity + 1, fromPity: false };
  }
  if (!canHoldItem(next, picked)) {
    return { items: next, dropped: null, pity: pity + 1, fromPity: false };
  }
  next[picked] += 1;
  return { items: next, dropped: picked, pity: 0, fromPity: false };
}

export function bombCells(mask, center) {
  const cells = [];
  const range = EndlessModeConfig.bombRange;
  for (let y = center.y - range; y <= center.y + range; y += 1) {
    for (let x = center.x - range; x <= center.x + range; x += 1) {
      if (!mask[y]?.[x]) continue;
      cells.push({ x, y });
    }
  }
  return cells;
}

export function isValidBombCell(mask, cell) {
  return Boolean(cell && mask?.[cell.y]?.[cell.x]);
}

/**
 * Bomb clears unfrozen fruit in range and applies one ice hit to iced cells.
 * Ice is not destroyed outright. Score is 10 per cleared fruit.
 */
export function applyBomb(mask, fruits, ice, center) {
  const cells = bombCells(mask, center);
  const nextFruits = fruits.map((row) => row.slice());
  const frozenHits = [];
  const eliminated = [];
  let scored = 0;
  for (const cell of cells) {
    if (ice[cell.y][cell.x]) {
      frozenHits.push(cell);
      continue;
    }
    if (nextFruits[cell.y][cell.x]) {
      nextFruits[cell.y][cell.x] = null;
      eliminated.push(cell);
      scored += 1;
    }
  }
  return {
    fruits: nextFruits,
    ice: applyIceHits(ice, frozenHits),
    cells,
    eliminated,
    frozenHits,
    score: scored * EndlessModeConfig.baseScore,
  };
}

export function blastOffset(cell, center) {
  let dx = cell.x - center.x;
  let dy = cell.y - center.y;
  if (dx === 0 && dy === 0) dy = -0.55;
  return { dx, dy };
}
