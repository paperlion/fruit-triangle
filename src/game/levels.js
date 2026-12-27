import { BOARD_SIZE, LEVEL_TARGET, createPlayableBoard, maskFromRows } from './board.js';

function assertBoard(layout) {
  if (layout.length !== BOARD_SIZE || layout.some((row) => row.length !== BOARD_SIZE)) {
    throw new Error('Each map must be a 10x10 board');
  }
  return layout;
}

export const CLASSIC_LEVELS = [
  {
    id: 1,
    name: '果园入门',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '.########.',
      '##########',
      '##########',
      '##########',
      '##########',
      '##########',
      '##########',
      '##########',
      '##########',
      '.########.',
    ]),
  },
  {
    id: 2,
    name: '长条果盘',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '##########',
      '##########',
      '##......##',
      '##......##',
      '##########',
      '##########',
      '##......##',
      '##......##',
      '##########',
      '##########',
    ]),
  },
  {
    id: 3,
    name: 'L形果篮',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '####......',
      '####......',
      '####......',
      '####......',
      '####......',
      '####......',
      '####......',
      '##########',
      '##########',
      '##########',
    ]),
  },
  {
    id: 4,
    name: '十字果阵',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '...####...',
      '...####...',
      '...####...',
      '##########',
      '##########',
      '##########',
      '##########',
      '...####...',
      '...####...',
      '...####...',
    ]),
  },
  {
    id: 5,
    name: '菱形果盘',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '....##....',
      '...####...',
      '..######..',
      '.########.',
      '##########',
      '##########',
      '.########.',
      '..######..',
      '...####...',
      '....##....',
    ]),
  },
  {
    id: 6,
    name: '镂空果框',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '##########',
      '##########',
      '###....###',
      '###....###',
      '###....###',
      '###....###',
      '###....###',
      '###....###',
      '##########',
      '##########',
    ]),
  },
  {
    id: 7,
    name: 'T形果架',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '##########',
      '##########',
      '##########',
      '...####...',
      '...####...',
      '...####...',
      '...####...',
      '...####...',
      '...####...',
      '...####...',
    ]),
  },
  {
    id: 8,
    name: '阶梯果田',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '####......',
      '######....',
      '########..',
      '##########',
      '.#########',
      '..########',
      '...#######',
      '....######',
      '.....#####',
      '......####',
    ]),
  },
  {
    id: 9,
    name: 'H形果墙',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '###....###',
      '###....###',
      '###....###',
      '###....###',
      '##########',
      '##########',
      '###....###',
      '###....###',
      '###....###',
      '###....###',
    ]),
  },
  {
    id: 10,
    name: '缺口果岛',
    target: LEVEL_TARGET,
    layout: assertBoard([
      '..######..',
      '.########.',
      '####..####',
      '###....###',
      '###....###',
      '####..####',
      '.########.',
      '..######..',
      '...####...',
      '....##....',
    ]),
  },
];

const ENDLESS_LAYOUTS = [
  CLASSIC_LEVELS[0].layout,
  CLASSIC_LEVELS[2].layout,
  CLASSIC_LEVELS[3].layout,
  CLASSIC_LEVELS[4].layout,
  CLASSIC_LEVELS[5].layout,
  CLASSIC_LEVELS[6].layout,
  CLASSIC_LEVELS[8].layout,
  assertBoard([
    '##########',
    '##########',
    '###....###',
    '###....###',
    '##########',
    '##########',
    '###....###',
    '###....###',
    '##########',
    '##########',
  ]),
  assertBoard([
    '#........#',
    '##......##',
    '###....###',
    '##########',
    '##########',
    '##########',
    '###....###',
    '##......##',
    '#........#',
    '##......##',
  ]),
  assertBoard([
    '##########',
    '.########.',
    '..######..',
    '...####...',
    '....##....',
    '....##....',
    '...####...',
    '..######..',
    '.########.',
    '##########',
  ]),
].map(assertBoard);

export function getClassicLevel(levelId) {
  return CLASSIC_LEVELS.find((level) => level.id === levelId) ?? CLASSIC_LEVELS[0];
}

export function createClassicSession(levelId, rng = Math.random) {
  const level = getClassicLevel(levelId);
  const mask = maskFromRows(level.layout);
  return {
    mode: 'classic',
    levelId: level.id,
    endlessStage: 1,
    score: 0,
    target: LEVEL_TARGET,
    mask,
    fruits: createPlayableBoard(mask, rng),
    won: false,
  };
}

function pickLayout(rng) {
  return ENDLESS_LAYOUTS[Math.floor(rng() * ENDLESS_LAYOUTS.length)];
}

export function endlessTarget() {
  return LEVEL_TARGET;
}

export function createEndlessSession(stage = 1, score = 0, rng = Math.random) {
  const mask = maskFromRows(pickLayout(rng));
  return {
    mode: 'endless',
    levelId: 1,
    endlessStage: stage,
    score: 0,
    target: LEVEL_TARGET,
    mask,
    fruits: createPlayableBoard(mask, rng),
    won: false,
  };
}

export function nextEndlessStage(session, rng = Math.random) {
  return createEndlessSession(session.endlessStage + 1, 0, rng);
}

export function sessionBoardLabel(session) {
  if (session.mode === 'endless') return `无尽 第${session.endlessStage}关`;
  const level = getClassicLevel(session.levelId);
  return `第${level.id}关 ${level.name}`;
}

export function describeMask(mask) {
  return `${mask.length}×${mask[0].length}`;
}

export { ENDLESS_LAYOUTS };
