import {
  EndlessModeConfig,
  dropBandForClear,
  startingItems,
} from './EndlessModeConfig.js';

export const ITEM_SLOT_COUNT = 4;
export const DROPPABLE_ITEMS = ['magnifier', 'bomb', 'pistol', 'medkit'];

export const ITEM_LABEL = {
  magnifier: '放大镜',
  bomb: '炸弹',
  pistol: '手枪',
  medkit: '医疗箱',
};

export const ClearSource = {
  Triangle: 'triangle',
  Bomb: 'bomb',
  Pistol: 'pistol',
};

export const CLEAR_ANIMATION = {
  triangle: 'slice',
  bomb: 'explode',
  pistol: 'shoot',
  medkit: 'refresh',
};

export function emptyItems() {
  return { magnifier: 0, bomb: 0, pistol: 0, medkit: 0 };
}

export function defaultEndlessItems() {
  return startingItems();
}

function cleanCount(value) {
  const count = Number(value);
  if (!Number.isFinite(count) || count <= 0) return 0;
  return Math.floor(count);
}

export function normalizeItems(items) {
  const next = emptyItems();
  if (!items) return next;
  if (Array.isArray(items)) {
    for (const item of items) {
      if (DROPPABLE_ITEMS.includes(item)) next[item] += 1;
      else if (item && typeof item === 'object' && DROPPABLE_ITEMS.includes(item.type)) {
        next[item.type] += cleanCount(item.count ?? 1);
      }
    }
    return next;
  }
  if (typeof items === 'object') {
    for (const type of DROPPABLE_ITEMS) next[type] = cleanCount(items[type]);
  }
  return next;
}

export function itemCount(items, type) {
  return normalizeItems(items)[type] || 0;
}

export function addItem(items, type) {
  const next = normalizeItems(items);
  if (!DROPPABLE_ITEMS.includes(type)) return { items: next, added: false };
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

function pickWeighted(weights, rng) {
  const entries = DROPPABLE_ITEMS.map((type) => [type, weights[type] || 0]);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rng() * (total || 1);
  for (const [type, weight] of entries) {
    roll -= weight;
    if (roll < 0) return type;
  }
  return entries[entries.length - 1][0];
}

/**
 * One mutually exclusive roll after a successful triangle clear.
 * Storage is unlimited, so a rolled item is always kept.
 */
export function rollItemDrop(items, clearedCount, rng = Math.random, pity = 0) {
  const next = normalizeItems(items);
  if (pity >= EndlessModeConfig.pityClears) {
    const dropped = pickWeighted(EndlessModeConfig.pityWeights, rng);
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

export function pistolTargets(mask, fruits, kind) {
  const cells = [];
  if (!kind) return cells;
  for (let y = 0; y < mask.length; y += 1) {
    for (let x = 0; x < mask[y].length; x += 1) {
      if (mask[y][x] && fruits[y][x] === kind) cells.push({ x, y });
    }
  }
  return cells;
}

function destroyCells(fruits, ice, cells) {
  const nextFruits = fruits.map((row) => row.slice());
  const nextIce = ice.map((row) => row.slice());
  const eliminated = [];
  for (const cell of cells) {
    if (!nextFruits[cell.y]?.[cell.x] && !nextIce[cell.y]?.[cell.x]) continue;
    if (nextFruits[cell.y][cell.x]) eliminated.push(cell);
    nextFruits[cell.y][cell.x] = null;
    nextIce[cell.y][cell.x] = 0;
  }
  return { fruits: nextFruits, ice: nextIce, eliminated };
}

/**
 * Bomb ignores ice and destroys both the ice and the fruit in the 3x3.
 * Score is 10 per cleared fruit.
 */
export function applyBomb(mask, fruits, ice, center) {
  const cells = bombCells(mask, center);
  const destroyed = destroyCells(fruits, ice, cells);
  return {
    source: ClearSource.Bomb,
    animation: CLEAR_ANIMATION.bomb,
    fruits: destroyed.fruits,
    ice: destroyed.ice,
    cells,
    eliminated: destroyed.eliminated,
    frozenHits: [],
    score: destroyed.eliminated.length * EndlessModeConfig.baseScore,
  };
}

/**
 * Pistol clears every fruit of the aimed kind, including frozen fruit and its ice.
 * The target list is the set of matching cells at the moment of the shot.
 */
export function applyPistol(mask, fruits, ice, target) {
  const kind = fruits[target.y]?.[target.x];
  if (!kind || !mask[target.y]?.[target.x]) {
    return { ok: false, source: ClearSource.Pistol, eliminated: [], score: 0 };
  }
  const cells = pistolTargets(mask, fruits, kind);
  const destroyed = destroyCells(fruits, ice, cells);
  return {
    ok: true,
    source: ClearSource.Pistol,
    animation: CLEAR_ANIMATION.pistol,
    kind,
    fruits: destroyed.fruits,
    ice: destroyed.ice,
    cells,
    eliminated: destroyed.eliminated,
    frozenHits: [],
    score: destroyed.eliminated.length * EndlessModeConfig.baseScore,
  };
}

export function blastOffset(cell, center) {
  let dx = cell.x - center.x;
  let dy = cell.y - center.y;
  if (dx === 0 && dy === 0) dy = -0.55;
  return { dx, dy };
}

export function animationForSource(source) {
  return CLEAR_ANIMATION[source] || null;
}
