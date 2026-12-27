export const ITEM_SLOT_COUNT = 4;
export const ITEM_DROP_CHANCE = 0.12;
export const DROPPABLE_ITEMS = ['magnifier', 'bomb'];

export const ITEM_LABEL = {
  magnifier: '放大镜',
  bomb: '炸弹',
};

export function emptyItems() {
  return [null, null, null, null];
}

export function normalizeItems(items) {
  const next = emptyItems();
  if (!Array.isArray(items)) return next;
  for (let i = 0; i < 2; i += 1) {
    if (items[i] === 'magnifier' || items[i] === 'bomb') next[i] = items[i];
  }
  return next;
}

export function firstOpenDropSlot(items) {
  const slots = normalizeItems(items);
  return slots.findIndex((item, index) => index < 2 && !item);
}

/**
 * After a successful clear, drop one item with a 12% chance when slot 1 or 2 is empty.
 * Slots 3 and 4 stay empty. A full pair of usable slots drops nothing.
 */
export function rollItemDrop(items, rng = Math.random) {
  const slots = normalizeItems(items);
  const index = firstOpenDropSlot(slots);
  if (index < 0) return { items: slots, dropped: null, index: -1 };
  if (rng() >= ITEM_DROP_CHANCE) return { items: slots, dropped: null, index: -1 };
  const dropped = rng() < 0.5 ? 'magnifier' : 'bomb';
  slots[index] = dropped;
  return { items: slots, dropped, index };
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
