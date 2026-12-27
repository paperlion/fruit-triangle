export const ITEM_SLOT_COUNT = 4;
export const ITEM_DROP_CHANCE = 0.12;
export const ITEM_CAP = 3;
export const DROPPABLE_ITEMS = ['magnifier', 'bomb'];

export const ITEM_LABEL = {
  magnifier: '放大镜',
  bomb: '炸弹',
};

export function emptyItems() {
  return { magnifier: 0, bomb: 0 };
}

function clampCount(value) {
  const count = Number(value);
  if (!Number.isFinite(count) || count <= 0) return 0;
  return Math.min(ITEM_CAP, Math.floor(count));
}

export function normalizeItems(items) {
  const next = emptyItems();
  if (!items) return next;
  if (Array.isArray(items)) {
    for (const item of items) {
      if (item === 'magnifier' || item === 'bomb') next[item] += 1;
      else if (item && typeof item === 'object') {
        if (item.type === 'magnifier' || item.type === 'bomb') {
          next[item.type] += clampCount(item.count ?? 1);
        }
      }
    }
    next.magnifier = clampCount(next.magnifier);
    next.bomb = clampCount(next.bomb);
    return next;
  }
  if (typeof items === 'object') {
    next.magnifier = clampCount(items.magnifier);
    next.bomb = clampCount(items.bomb);
  }
  return next;
}

export function itemCount(items, type) {
  return normalizeItems(items)[type] || 0;
}

export function canHoldItem(items, type) {
  return DROPPABLE_ITEMS.includes(type) && itemCount(items, type) < ITEM_CAP;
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

/**
 * After a successful clear, drop one item with a 12% chance.
 * Magnifier and bomb are equally likely. A drop is kept only when that item
 * is still under the count cap. Slots 3 and 4 stay empty.
 */
export function rollItemDrop(items, rng = Math.random) {
  const next = normalizeItems(items);
  if (rng() >= ITEM_DROP_CHANCE) return { items: next, dropped: null };
  const dropped = rng() < 0.5 ? 'magnifier' : 'bomb';
  if (!canHoldItem(next, dropped)) return { items: next, dropped: null };
  next[dropped] += 1;
  return { items: next, dropped };
}

export function bombCells(mask, center) {
  const cells = [];
  for (let y = center.y - 1; y <= center.y + 1; y += 1) {
    for (let x = center.x - 1; x <= center.x + 1; x += 1) {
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
 * Bomb clears have no triangle side length, so each destroyed unfrozen fruit scores 10.
 * Iced fruit and the ice on that cell are destroyed and do not add score.
 */
export function applyBomb(mask, fruits, ice, center) {
  const cells = bombCells(mask, center);
  const nextFruits = fruits.map((row) => row.slice());
  const nextIce = ice.map((row) => row.slice());
  let scored = 0;
  for (const cell of cells) {
    if (nextFruits[cell.y][cell.x] && !nextIce[cell.y][cell.x]) scored += 1;
    nextFruits[cell.y][cell.x] = null;
    nextIce[cell.y][cell.x] = 0;
  }
  return {
    fruits: nextFruits,
    ice: nextIce,
    cells,
    score: scored * 10,
  };
}

export function blastOffset(cell, center) {
  let dx = cell.x - center.x;
  let dy = cell.y - center.y;
  if (dx === 0 && dy === 0) dy = -0.55;
  return { dx, dy };
}
