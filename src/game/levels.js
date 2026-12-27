import { boardSize, createPlayableBoard, maskFromRows } from './board.js';

export const CLASSIC_LEVELS = [
  {
    id: 1,
    name: '果园入门',
    target: 40,
    layout: [
      '######',
      '######',
      '######',
      '######',
      '######',
      '######',
    ],
  },
  {
    id: 2,
    name: '长条果盘',
    target: 80,
    layout: [
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
      '#######',
    ],
  },
  {
    id: 3,
    name: 'L形果篮',
    target: 70,
    layout: [
      '###.....',
      '###.....',
      '###.....',
      '###.....',
      '###.....',
      '########',
      '########',
      '########',
    ],
  },
  {
    id: 4,
    name: '十字果阵',
    target: 90,
    layout: [
      '..###..',
      '..###..',
      '#######',
      '#######',
      '#######',
      '..###..',
      '..###..',
    ],
  },
  {
    id: 5,
    name: '菱形果盘',
    target: 80,
    layout: [
      '...#...',
      '..###..',
      '.#####.',
      '#######',
      '.#####.',
      '..###..',
      '...#...',
    ],
  },
  {
    id: 6,
    name: '镂空果框',
    target: 100,
    layout: [
      '########',
      '########',
      '##....##',
      '##....##',
      '##....##',
      '########',
      '########',
    ],
  },
  {
    id: 7,
    name: 'T形果架',
    target: 90,
    layout: [
      '########',
      '########',
      '..####..',
      '..####..',
      '..####..',
      '..####..',
      '..####..',
    ],
  },
  {
    id: 8,
    name: '阶梯果田',
    target: 110,
    layout: [
      '###.....',
      '#####...',
      '#######.',
      '########',
      '.#######',
      '...#####',
      '.....###',
    ],
  },
  {
    id: 9,
    name: 'H形果墙',
    target: 110,
    layout: [
      '##....##',
      '##....##',
      '##....##',
      '########',
      '########',
      '##....##',
      '##....##',
      '##....##',
    ],
  },
  {
    id: 10,
    name: '缺口果岛',
    target: 130,
    layout: [
      '..####..',
      '.######.',
      '###..###',
      '##....##',
      '###..###',
      '.######.',
      '..####..',
      '...##...',
    ],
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
  [
    '#######',
    '#######',
    '##...##',
    '##...##',
    '#######',
    '#######',
  ],
  [
    '#.....#',
    '##...##',
    '#######',
    '#######',
    '##...##',
    '#.....#',
  ],
  [
    '########',
    '.######.',
    '..####..',
    '...##...',
    '..####..',
    '.######.',
    '########',
  ],
];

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
    target: level.target,
    mask,
    fruits: createPlayableBoard(mask, rng),
    won: false,
  };
}

function pickLayout(rng) {
  return ENDLESS_LAYOUTS[Math.floor(rng() * ENDLESS_LAYOUTS.length)];
}

export function endlessTarget(stage, mask) {
  const cells = mask.flat().filter(Boolean).length;
  return 40 + stage * 15 + Math.floor(cells / 2);
}

export function createEndlessSession(stage = 1, score = 0, rng = Math.random) {
  const mask = maskFromRows(pickLayout(rng));
  return {
    mode: 'endless',
    levelId: 1,
    endlessStage: stage,
    score,
    target: score + endlessTarget(stage, mask),
    mask,
    fruits: createPlayableBoard(mask, rng),
    won: false,
  };
}

export function nextEndlessStage(session, rng = Math.random) {
  return createEndlessSession(session.endlessStage + 1, session.score, rng);
}

export function sessionBoardLabel(session) {
  if (session.mode === 'endless') return `无尽 第${session.endlessStage}关`;
  const level = getClassicLevel(session.levelId);
  return `第${level.id}关 ${level.name}`;
}

export function describeMask(mask) {
  const { rows, cols } = boardSize(mask);
  return `${rows}×${cols}`;
}
