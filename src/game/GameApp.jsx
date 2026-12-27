import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FRUIT_LABEL,
  FRUIT_TYPES,
  applyIceHits,
  cellKey,
  clearCells,
  evaluateSelection,
  planGravity,
  planRefill,
} from './board.js';
import FruitIcon, { IceIcon } from './FruitIcon.jsx';
import { BombIcon, MagnifierIcon, ShuffleIcon, bombUrl, shuffleUrl, magnifierUrl } from './ItemIcons.jsx';
import {
  ITEM_LABEL,
  addItem,
  applyBomb,
  blastOffset,
  bombCells,
  isValidBombCell,
  itemCount,
  normalizeItems,
  rollItemDrop,
  spendItem,
} from './items.js';
import { EndlessModeConfig, itemCap, nextLevelClears } from './EndlessModeConfig.js';
import {
  applyDifficulty,
  applyShuffleItem,
  cloneSession,
  createEndlessSession,
  endGame,
  resolveNoMoves,
  settleMoves,
  spendMagnifier,
} from './endless.js';
import { findBestTriangle, hasValidTriangle, searchStats } from './triangleSearch.js';
import { createTestSession, sessionBoardLabel } from './levels.js';
import {
  clearSave,
  hasSave,
  loadRecords,
  loadSave,
  sessionFromSave,
  writeRecords,
  writeSave,
} from './save.js';
import { refundForClear } from './EndlessModeConfig.js';

const SLICE_MS = 820;
const FALL_MS = 420;
const DROP_MS = 420;
const SHUFFLE_MS = 560;
const HINT_MS = 3000;
const EXPLODE_MS = 920;
const DRAG_THRESHOLD = 8;
const LEVEL_MS = 1200;
const FLY_MS = 700;
const IS_DEV = Boolean(import.meta.env?.DEV);

function wait(timerRef, ms) {
  return new Promise((resolve) => {
    timerRef.current = setTimeout(resolve, ms);
  });
}

function piecesFromGrid(fruits) {
  const pieces = [];
  for (let y = 0; y < fruits.length; y += 1) {
    for (let x = 0; x < fruits[y].length; x += 1) {
      const fruit = fruits[y][x];
      if (fruit) pieces.push({ id: `${x},${y}`, fruit, x, y });
    }
  }
  return pieces;
}

function cellFromPoint(clientX, clientY) {
  const node = document.elementFromPoint(clientX, clientY);
  const cell = node?.closest?.('[data-x][data-y]');
  if (!cell) return null;
  return { x: Number(cell.dataset.x), y: Number(cell.dataset.y) };
}

function bombModeAfterReset(items) {
  return itemCount(items, 'bomb') > 0 ? 'idle' : 'disabled';
}

function fruitCounts(fruits) {
  const counts = {};
  for (const row of fruits) {
    for (const fruit of row) {
      if (!fruit) continue;
      counts[fruit] = (counts[fruit] || 0) + 1;
    }
  }
  return counts;
}

export default function GameApp() {
  const [screen, setScreen] = useState('menu');
  const [saveAvailable, setSaveAvailable] = useState(() => hasSave());
  const [records, setRecords] = useState(() => loadRecords());
  const [session, setSession] = useState(null);
  const [selection, setSelection] = useState([]);
  const [popup, setPopup] = useState(null);
  const popupTimer = useRef(null);
  const [triangle, setTriangle] = useState(null);
  const [hint, setHint] = useState(false);
  const hintTimer = useRef(null);
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [clearedKeys, setClearedKeys] = useState(() => new Set());
  const [pieces, setPieces] = useState([]);
  const [phase, setPhase] = useState('idle');
  const [bombMode, setBombMode] = useState('disabled');
  const [dragPos, setDragPos] = useState(null);
  const [blastHover, setBlastHover] = useState(null);
  const [blast, setBlast] = useState(null);
  const [moveFloat, setMoveFloat] = useState(null);
  const [dropFly, setDropFly] = useState(null);
  const [banner, setBanner] = useState(null);
  const [debugOpen, setDebugOpen] = useState(false);
  const [testEditing, setTestEditing] = useState(true);
  const [testTool, setTestTool] = useState('ice');
  const [iceRow, setIceRow] = useState(4);
  const timerRef = useRef(null);
  const overlaySeq = useRef(0);
  const runRef = useRef(0);
  const sessionRef = useRef(null);
  const busyRef = useRef(false);
  const bombLock = useRef(false);
  const bombModeRef = useRef('disabled');
  const bombDrag = useRef(null);
  const skipItemClick = useRef(false);
  const detonateRef = useRef(null);
  sessionRef.current = session;
  busyRef.current = busy;
  bombModeRef.current = bombMode;

  useEffect(() => () => {
    runRef.current += 1;
    clearTimeout(timerRef.current);
    clearTimeout(popupTimer.current);
    clearTimeout(hintTimer.current);
  }, []);

  useEffect(() => {
    function onMove(event) {
      const drag = bombDrag.current;
      if (!drag) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > DRAG_THRESHOLD) {
        drag.moved = true;
        setBombMode('dragging');
        bombModeRef.current = 'dragging';
        setSelection([]);
      }
      if (!drag.moved) return;
      setDragPos({ x: event.clientX, y: event.clientY });
      const cell = cellFromPoint(event.clientX, event.clientY);
      const current = sessionRef.current;
      if (current && isValidBombCell(current.mask, cell)) setBlastHover(cell);
      else setBlastHover(null);
    }

    function onUp(event) {
      const drag = bombDrag.current;
      if (!drag) return;
      bombDrag.current = null;
      if (!drag.moved) {
        setDragPos(null);
        setBlastHover(null);
        return;
      }
      skipItemClick.current = true;
      const cell = cellFromPoint(event.clientX, event.clientY);
      const current = sessionRef.current;
      clearBombFx();
      if (current && isValidBombCell(current.mask, cell)) {
        detonateRef.current?.(cell.x, cell.y);
        return;
      }
      setBombMode(bombModeAfterReset(current?.items));
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  function nextOverlayId() {
    overlaySeq.current += 1;
    return overlaySeq.current;
  }

  function showPopup(text, kind) {
    clearTimeout(popupTimer.current);
    setPopup({ id: nextOverlayId(), text, kind });
    popupTimer.current = setTimeout(() => setPopup(null), 900);
  }

  function clearHint() {
    clearTimeout(hintTimer.current);
    setHint(false);
  }

  function clearBombFx() {
    bombDrag.current = null;
    setDragPos(null);
    setBlastHover(null);
  }

  function lockBoard() {
    busyRef.current = true;
    bombLock.current = true;
    setBusy(true);
  }

  function unlockBoard(items) {
    busyRef.current = false;
    bombLock.current = false;
    setBusy(false);
    const nextMode = bombModeAfterReset(items ?? sessionRef.current?.items);
    bombModeRef.current = nextMode;
    setBombMode(nextMode);
  }

  const selectedKeys = useMemo(
    () => new Set(selection.map(cellKey)),
    [selection]
  );

  const rangeKeys = useMemo(() => {
    if (!session || !blastHover) return new Set();
    return new Set(bombCells(session.mask, blastHover).map(cellKey));
  }, [session, blastHover]);

  function showBoard(nextSession) {
    setSession(nextSession);
    sessionRef.current = nextSession;
    setPieces(piecesFromGrid(nextSession.fruits));
    setPhase('idle');
  }

  function finishIfOver(nextSession) {
    if (!nextSession?.gameOver) return false;
    writeRecords(nextSession);
    clearSave();
    setRecords(loadRecords());
    showBoard(nextSession);
    setScreen('over');
    return true;
  }

  async function animateSettle(baseSession, runId) {
    let fruits = baseSession.fruits;
    const gravity = planGravity(baseSession.mask, fruits, baseSession.ice);
    setPhase('fall');
    setPieces(gravity.moves.map((move, index) => ({
      id: `fall-${index}`,
      fruit: move.fruit,
      x: move.to.x,
      y: move.to.y,
      fromX: move.from.x,
      fromY: move.from.y,
    })));
    await wait(timerRef, FALL_MS);
    if (runRef.current !== runId) return null;

    const refill = planRefill(
      baseSession.mask,
      gravity.fruits,
      Math.random,
      baseSession.ice,
      baseSession.kinds
    );
    fruits = refill.fruits;
    setPhase('drop');
    setPieces(piecesFromGrid(fruits).map((piece) => (
      gravity.fruits[piece.y][piece.x]
        ? piece
        : { ...piece, id: `drop-${piece.x},${piece.y}`, fromY: -1.4 }
    )));
    await wait(timerRef, DROP_MS);
    if (runRef.current !== runId) return null;
    return { ...baseSession, fruits };
  }

  async function afterEndlessSettle(baseSession, runId, { triangleClear }) {
    let next = baseSession;
    if (triangleClear) {
      const difficulty = applyDifficulty(next, Math.random);
      next = difficulty.session;
      if (difficulty.leveledUp || difficulty.unlockedKind || difficulty.iceAdded) {
        setBanner({
          id: nextOverlayId(),
          text: difficulty.leveledUp
            ? `Level Up  Lv${next.level}`
            : difficulty.unlockedKind
              ? `新水果 ${FRUIT_LABEL[difficulty.unlockedKind]}`
              : '冰块增加',
        });
        showBoard(next);
        await wait(timerRef, LEVEL_MS);
        if (runRef.current !== runId) return null;
        setBanner(null);
      }
    }
    const resolved = resolveNoMoves(next, Math.random);
    next = resolved.session;
    if (next.noMoves) {
      setBanner({ id: nextOverlayId(), text: 'No Available Moves' });
    } else if (!resolved.session.gameOver) {
      setBanner(null);
    }
    if (resolved.autoShuffled) {
      setPhase('shuffle');
      setPieces(piecesFromGrid(next.fruits));
      showBoard(next);
      await wait(timerRef, SHUFFLE_MS);
      if (runRef.current !== runId) return null;
    }
    if (finishIfOver(next)) return next;
    showBoard(next);
    setSelection([]);
    setTriangle(null);
    setHint(false);
    setClearedKeys(new Set());
    setBlast(null);
    setDropFly(null);
    setMoveFloat(null);
    clearBombFx();
    unlockBoard(next.items);
    return next;
  }

  async function settleAndMaybeShuffle(baseSession, gained, options = {}) {
    const runId = runRef.current;
    const settled = await animateSettle(baseSession, runId);
    if (!settled) return;
    const scored = { ...settled, score: settled.score + (options.alreadyScored ? 0 : gained) };
    if (scored.mode === 'test') {
      showBoard(scored);
      setSelection([]);
      setTriangle(null);
      setHint(false);
      setClearedKeys(new Set());
      setBlast(null);
      clearBombFx();
      unlockBoard(scored.items);
      return;
    }
    await afterEndlessSettle(scored, runId, options);
  }

  async function openSession(nextSession) {
    const runId = runRef.current + 1;
    runRef.current = runId;
    setSelection([]);
    setTriangle(null);
    setHint(false);
    setClearedKeys(new Set());
    setSettingsOpen(false);
    setPopup(null);
    setBlast(null);
    setBanner(null);
    setDropFly(null);
    setMoveFloat(null);
    clearBombFx();
    setTestEditing(nextSession.mode === 'test');
    setScreen('play');
    const ready = { ...cloneSession(nextSession), items: normalizeItems(nextSession.items) };
    lockBoard();
    showBoard(ready);
    setBombMode(bombModeAfterReset(ready.items));
    if (ready.mode !== 'test' && !hasValidTriangle(ready.mask, ready.fruits, ready.ice)) {
      const resolved = resolveNoMoves(ready, Math.random);
      if (runRef.current !== runId) return;
      if (finishIfOver(resolved.session)) return;
      showBoard(resolved.session);
      if (resolved.session.noMoves) setBanner({ id: nextOverlayId(), text: 'No Available Moves' });
    }
    unlockBoard(sessionRef.current?.items || ready.items);
  }

  function goMenu() {
    runRef.current += 1;
    clearTimeout(timerRef.current);
    clearTimeout(hintTimer.current);
    busyRef.current = false;
    bombLock.current = false;
    setBusy(false);
    setTriangle(null);
    setHint(false);
    setSelection([]);
    setSettingsOpen(false);
    setClearedKeys(new Set());
    setPopup(null);
    setBlast(null);
    setBanner(null);
    clearBombFx();
    setBombMode('disabled');
    setPhase('idle');
    setSaveAvailable(hasSave());
    setRecords(loadRecords());
    setScreen('menu');
  }

  function startEndless() {
    openSession(createEndlessSession());
  }

  function startTest() {
    openSession(createTestSession());
  }

  function continueGame() {
    const save = loadSave();
    if (!save) {
      setSaveAvailable(false);
      return;
    }
    openSession(sessionFromSave(save));
  }

  function handleExitGame() {
    setScreen('exited');
    window.close();
  }

  function paintTestCell(x, y) {
    const current = sessionRef.current;
    if (!current || current.mode !== 'test' || busyRef.current) return;
    const fruits = current.fruits.map((row) => row.slice());
    const ice = current.ice.map((row) => row.slice());
    if (testTool === 'ice') ice[y][x] = 1;
    else if (testTool === 'thaw') ice[y][x] = 0;
    else {
      fruits[y][x] = testTool;
      ice[y][x] = 0;
    }
    const next = { ...current, fruits, ice };
    setSession(next);
    setPieces(piecesFromGrid(fruits));
  }

  function freezeIceRow() {
    const current = sessionRef.current;
    if (!current || current.mode !== 'test' || busyRef.current) return;
    const ice = current.ice.map((row) => row.slice());
    for (let x = 0; x < ice[iceRow].length; x += 1) ice[iceRow][x] = 1;
    setSession({ ...current, ice });
  }

  function giveItem(item) {
    const current = sessionRef.current;
    if (!current || busyRef.current) return;
    const added = addItem(current.items, item);
    if (!added.added) {
      showPopup(`${ITEM_LABEL[item]}已达上限 x${itemCap(item)}`, 'fail');
      return;
    }
    const next = { ...current, items: added.items };
    setSession(next);
    if (item === 'bomb') setBombMode((mode) => (mode === 'disabled' ? 'idle' : mode));
  }

  function toggleSelect(x, y) {
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current || current.gameOver) return;
    if (current.mode === 'test' && testEditing) {
      paintTestCell(x, y);
      return;
    }
    if (bombModeRef.current === 'armed') {
      detonateBomb(x, y);
      return;
    }
    if (!current.mask[y][x] || !current.fruits[y][x] || current.ice[y][x]) return;
    const exists = selection.some((cell) => cell.x === x && cell.y === y);
    let next;
    if (exists) {
      next = selection.filter((cell) => !(cell.x === x && cell.y === y));
    } else if (selection.length >= 3) {
      return;
    } else {
      next = [...selection, { x, y }];
    }
    setSelection(next);
    if (next.length < 3) return;
    resolveSelection(next);
  }

  async function resolveSelection(nextSelection) {
    const current = sessionRef.current;
    const result = evaluateSelection(current.mask, current.fruits, nextSelection, current.ice);
    if (!result.ok) {
      showPopup('失败', 'fail');
      setTriangle(null);
      setHint(false);
      lockBoard();
      const runId = runRef.current;
      await wait(timerRef, 900);
      if (runRef.current !== runId) return;
      setSelection([]);
      unlockBoard(current.items);
      return;
    }

    const runId = runRef.current;
    lockBoard();
    clearHint();
    clearBombFx();
    setBombMode(bombModeAfterReset(current.items));
    setTriangle(nextSelection);
    setClearedKeys(new Set(result.eliminated.map(cellKey)));
    setPhase('slice');
    const gained = result.score;
    if (gained > 0) showPopup(`+${gained}`, 'gain');

    const ice = applyIceHits(current.ice, result.frozenHits);
    const protectedIce = result.frozenHits.filter((cell) => ice[cell.y][cell.x] === 0);
    let items = normalizeItems(current.items);
    let stats = current.stats;
    let pity = stats?.pity || 0;
    let drop = { dropped: null, items, pity };
    let moves = current.moves;
    let refund = 0;
    if (current.mode !== 'test') {
      refund = refundForClear(result.eliminated.length);
      moves = settleMoves(current.moves, refund);
      drop = rollItemDrop(items, result.eliminated.length, Math.random, pity);
      items = drop.items;
      stats = {
        ...stats,
        triangleClears: stats.triangleClears + 1,
        fruitCleared: stats.fruitCleared + result.eliminated.length,
        triangleFruitCleared: (stats.triangleFruitCleared || 0) + result.eliminated.length,
        triangleScore: (stats.triangleScore || 0) + gained,
        largestClear: Math.max(stats.largestClear, result.eliminated.length),
        highestSingleScore: Math.max(stats.highestSingleScore, gained),
        movesSpent: stats.movesSpent + 1,
        movesRefunded: stats.movesRefunded + refund,
        pity: drop.pity,
        drops: stats.drops + (drop.dropped ? 1 : 0),
        itemsGained: drop.dropped
          ? { ...stats.itemsGained, [drop.dropped]: stats.itemsGained[drop.dropped] + 1 }
          : stats.itemsGained,
      };
      if (refund > 0) setMoveFloat({ id: nextOverlayId(), text: `+${refund} Moves` });
      if (drop.dropped) setDropFly({ id: nextOverlayId(), item: drop.dropped });
    }

    setSession((live) => (live ? {
      ...live,
      ice,
      items,
      moves,
      stats,
      triangleClears: current.mode === 'test' ? live.triangleClears : (live.triangleClears + 1),
      protectedIce,
      score: live.score + gained,
    } : live));

    await wait(timerRef, SLICE_MS);
    if (runRef.current !== runId) return;
    if (drop.dropped) await wait(timerRef, FLY_MS);

    const cleared = clearCells(current.fruits, result.eliminated);
    setClearedKeys(new Set());
    setTriangle(null);
    setPieces(piecesFromGrid(cleared));
    const scoredSession = {
      ...current,
      fruits: cleared,
      ice,
      items,
      moves,
      stats,
      triangleClears: current.mode === 'test' ? current.triangleClears : current.triangleClears + 1,
      protectedIce,
      score: current.score + gained,
    };
    setSession(scoredSession);
    await settleAndMaybeShuffle(scoredSession, 0, { alreadyScored: true, triangleClear: current.mode !== 'test' });
  }

  function useMagnifier() {
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current || current.gameOver) return;
    if (itemCount(current.items, 'magnifier') <= 0) return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    const found = findBestTriangle(current.mask, current.fruits, current.ice);
    if (!found) {
      showPopup('没有可提示的三角形', 'fail');
      return;
    }
    const next = current.mode === 'test' ? { ...current, items: spendItem(current.items, 'magnifier').items } : spendMagnifier(current);
    setSession(next);
    setSelection([]);
    setTriangle(found.vertices);
    setHint(true);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => {
      setHint(false);
      setTriangle(null);
    }, HINT_MS);
    clearBombFx();
    setBombMode(bombModeAfterReset(next.items));
  }

  async function useShuffle() {
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current || current.gameOver) return;
    if (itemCount(current.items, 'shuffle') <= 0) return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    if (current.mode !== 'test' && current.moves < 1) {
      showPopup('步数不足', 'fail');
      return;
    }
    lockBoard();
    clearHint();
    setTriangle(null);
    const runId = runRef.current;
    const outcome = current.mode === 'test'
      ? applyShuffleItem({ ...current, moves: Math.max(1, current.moves) }, Math.random)
      : applyShuffleItem(current, Math.random);
    if (!outcome.ok) {
      showPopup(outcome.reason === 'impossible' ? '无法洗出可消除棋盘' : '洗牌失败', 'fail');
      unlockBoard(current.items);
      return;
    }
    let next = outcome.session;
    if (current.mode === 'test') {
      next = { ...next, moves: current.moves, gameOver: false };
    }
    setPhase('shuffle');
    setPieces(piecesFromGrid(next.fruits));
    showBoard(next);
    await wait(timerRef, SHUFFLE_MS);
    if (runRef.current !== runId) return;
    if (current.mode !== 'test') {
      const resolved = resolveNoMoves(next, Math.random);
      next = resolved.session;
      if (finishIfOver(next)) return;
    }
    showBoard(next);
    setBanner(next.noMoves ? { id: nextOverlayId(), text: 'No Available Moves' } : null);
    unlockBoard(next.items);
  }

  function onMagnifierClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    useMagnifier();
  }

  function onShuffleClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    useShuffle();
  }

  function onBombClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current || current.gameOver) return;
    if (itemCount(current.items, 'bomb') <= 0) return;
    if (bombModeRef.current === 'dragging' || bombModeRef.current === 'exploding') return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    setSelection([]);
    clearHint();
    setTriangle(null);
    const nextMode = bombModeRef.current === 'armed' ? 'idle' : 'armed';
    bombModeRef.current = nextMode;
    setBombMode(nextMode);
    if (nextMode !== 'armed') clearBombFx();
  }

  function onBombPointerDown(event) {
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current || current.gameOver) return;
    if (itemCount(current.items, 'bomb') <= 0) return;
    if (bombModeRef.current === 'exploding') return;
    bombDrag.current = {
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  async function detonateBomb(x, y) {
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current) return;
    if (itemCount(current.items, 'bomb') <= 0) return;
    if (!isValidBombCell(current.mask, { x, y })) return;
    const runId = runRef.current;
    const blasted = applyBomb(current.mask, current.fruits, current.ice, { x, y });
    const spent = spendItem(current.items, 'bomb');
    const protectedIce = blasted.frozenHits.filter((cell) => blasted.ice[cell.y][cell.x] === 0);
    lockBoard();
    clearHint();
    clearBombFx();
    setSelection([]);
    setTriangle(null);
    setBombMode('exploding');
    bombModeRef.current = 'exploding';
    setClearedKeys(new Set(blasted.eliminated.map(cellKey)));
    setBlast({ x, y, keys: new Set(blasted.eliminated.map(cellKey)) });
    setPhase('explode');
    if (blasted.score > 0) showPopup(`+${blasted.score}`, 'gain');
    const stats = current.stats
      ? {
        ...current.stats,
        fruitCleared: current.stats.fruitCleared + blasted.eliminated.length,
        largestClear: Math.max(current.stats.largestClear, blasted.eliminated.length),
        highestSingleScore: Math.max(current.stats.highestSingleScore, blasted.score),
        itemsUsed: { ...current.stats.itemsUsed, bomb: current.stats.itemsUsed.bomb + 1 },
      }
      : current.stats;
    setSession({
      ...current,
      items: spent.items,
      ice: blasted.ice,
      stats,
      score: current.score + blasted.score,
      protectedIce,
    });
    await wait(timerRef, EXPLODE_MS);
    if (runRef.current !== runId) return;
    setClearedKeys(new Set());
    setBlast(null);
    setPieces(piecesFromGrid(blasted.fruits));
    const next = {
      ...current,
      fruits: blasted.fruits,
      ice: blasted.ice,
      items: spent.items,
      stats,
      score: current.score + blasted.score,
      protectedIce,
    };
    setSession(next);
    await settleAndMaybeShuffle(next, 0, { alreadyScored: true, triangleClear: false });
  }

  function handleSaveAndExit() {
    if (session?.mode === 'endless' && !session.gameOver) writeSave(cloneSession(session));
    setSaveAvailable(hasSave());
    goMenu();
  }

  detonateRef.current = detonateBomb;

  const debugStats = session && IS_DEV ? {
    ...searchStats(session.mask, session.fruits, session.ice),
    iceCount: session.ice.flat().filter(Boolean).length,
    fruit: fruitCounts(session.fruits),
    drops: session.stats?.drops || 0,
    pity: session.stats?.pity || 0,
    movesSpent: session.stats?.movesSpent || 0,
    movesRefunded: session.stats?.movesRefunded || 0,
    avgClear: session.stats?.triangleClears
      ? ((session.stats.triangleFruitCleared || 0) / session.stats.triangleClears).toFixed(2)
      : '0',
    avgScore: session.stats?.triangleClears
      ? ((session.stats.triangleScore || 0) / session.stats.triangleClears).toFixed(1)
      : '0',
  } : null;

  return (
    <div className="game-root">
      <div className="phone-shell">
        {screen === 'menu' && (
          <MenuScreen
            saveAvailable={saveAvailable}
            records={records}
            onContinue={continueGame}
            onStart={startEndless}
            onTest={startTest}
            onExit={handleExitGame}
          />
        )}
        {screen === 'play' && session && (
          <PlayScreen
            session={session}
            records={records}
            pieces={pieces}
            phase={phase}
            selection={selection}
            selectedKeys={selectedKeys}
            clearedKeys={clearedKeys}
            triangle={triangle}
            hint={hint}
            popup={popup}
            busy={busy}
            bombMode={bombMode}
            dragPos={dragPos}
            rangeKeys={rangeKeys}
            blast={blast}
            moveFloat={moveFloat}
            dropFly={dropFly}
            banner={banner}
            debugOpen={debugOpen}
            debugStats={debugStats}
            settingsOpen={settingsOpen}
            testEditing={testEditing}
            testTool={testTool}
            iceRow={iceRow}
            onToggle={toggleSelect}
            onMagnifierClick={onMagnifierClick}
            onBombClick={onBombClick}
            onShuffleClick={onShuffleClick}
            onBombPointerDown={onBombPointerDown}
            onOpenSettings={() => setSettingsOpen(true)}
            onCloseSettings={() => setSettingsOpen(false)}
            onSaveAndExit={handleSaveAndExit}
            onBackMenu={goMenu}
            onTestTool={setTestTool}
            onIceRow={setIceRow}
            onFreezeRow={freezeIceRow}
            onGiveItem={giveItem}
            onToggleEdit={() => setTestEditing((value) => !value)}
            onToggleDebug={() => setDebugOpen((value) => !value)}
          />
        )}
        {screen === 'over' && session && (
          <GameOverScreen
            session={session}
            records={records}
            onRestart={startEndless}
            onMenu={goMenu}
          />
        )}
        {screen === 'exited' && (
          <section className="panel center-panel">
            <h1>已退出游戏</h1>
            <p>可以关闭此页面，或返回主菜单。</p>
            <button type="button" className="btn primary" onClick={() => setScreen('menu')}>
              返回主菜单
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

function MenuScreen({ saveAvailable, records, onContinue, onStart, onTest, onExit }) {
  return (
    <section className="panel menu-panel">
      <div className="hero-fruits" aria-hidden="true">
        <FruitIcon type="apple" />
        <FruitIcon type="banana" />
        <FruitIcon type="kiwi" />
        <FruitIcon type="blueberry" />
        <FruitIcon type="grape" />
      </div>
      <h1>水果三角乐</h1>
      <p className="subtitle">点选三颗水果，连成等腰直角三角形，消除格子坐标在三角形内或边上的果实</p>
      <p className="subtitle">最高分 {records.bestScore}</p>
      <div className="menu-actions">
        {saveAvailable && (
          <button type="button" className="btn primary" onClick={onContinue}>
            继续游戏
          </button>
        )}
        <button type="button" className="btn primary" onClick={onStart}>
          开始游戏
        </button>
        <button type="button" className="btn accent" onClick={onTest}>
          测试模式
        </button>
        <button type="button" className="btn ghost" onClick={onExit}>
          退出游戏
        </button>
      </div>
    </section>
  );
}

function endReasonLabel(reason) {
  if (reason === 'moves') return '步数用尽';
  if (reason === 'no-moves-for-shuffle') return '步数不足以自动洗牌';
  if (reason === 'no-valid-board') return '无法得到可消除棋盘';
  return reason || '';
}

function GameOverScreen({ session, records, onRestart, onMenu }) {
  const stats = session.stats || {};
  const duration = Math.max(0, Math.round(((stats.endedAt || Date.now()) - (stats.startedAt || Date.now())) / 1000));
  return (
    <section className="panel center-panel">
      <h1>游戏结束</h1>
      <p>最终得分 {session.score}</p>
      <p>最高分 {Math.max(records.bestScore, session.score)}</p>
      <p>最高等级 {session.level}</p>
      <p>三角消除 {stats.triangleClears || 0}</p>
      <p>消除水果 {stats.fruitCleared || 0}</p>
      <p>最大消除 {stats.largestClear || 0}</p>
      <p>单次最高分 {stats.highestSingleScore || 0}</p>
      <p>道具使用 镜{stats.itemsUsed?.magnifier || 0} 弹{stats.itemsUsed?.bomb || 0} 洗{stats.itemsUsed?.shuffle || 0}</p>
      <p>用时 {duration} 秒</p>
      <p className="subtitle">{endReasonLabel(session.endReason)}</p>
      <div className="menu-actions">
        <button type="button" className="btn primary" onClick={onRestart}>再来一局</button>
        <button type="button" className="btn ghost" onClick={onMenu}>返回主菜单</button>
      </div>
    </section>
  );
}

function PlayScreen({
  session,
  records,
  pieces,
  phase,
  selectedKeys,
  clearedKeys,
  triangle,
  hint,
  popup,
  busy,
  bombMode,
  dragPos,
  rangeKeys,
  blast,
  moveFloat,
  dropFly,
  banner,
  debugOpen,
  debugStats,
  settingsOpen,
  testEditing,
  testTool,
  iceRow,
  onToggle,
  onMagnifierClick,
  onBombClick,
  onShuffleClick,
  onBombPointerDown,
  onOpenSettings,
  onCloseSettings,
  onSaveAndExit,
  onBackMenu,
  onTestTool,
  onIceRow,
  onFreezeRow,
  onGiveItem,
  onToggleEdit,
  onToggleDebug,
}) {
  const rows = session.mask.length;
  const cols = session.mask[0].length;
  const testing = session.mode === 'test';
  const items = normalizeItems(session.items);
  const bombArmed = bombMode === 'armed';
  const bombDragging = bombMode === 'dragging';
  const exploding = phase === 'explode' || bombMode === 'exploding';
  const nextAt = nextLevelClears(session.triangleClears || 0);
  const lowMoves = !testing && session.moves <= EndlessModeConfig.lowMovesWarning;
  const dropIcon = dropFly?.item === 'bomb' ? bombUrl : dropFly?.item === 'shuffle' ? shuffleUrl : magnifierUrl;

  return (
    <section className={`play-panel${testing ? ' testing' : ''}`}>
      <header className="play-top">
        <div className="play-meta">
          <strong>{sessionBoardLabel(session)}</strong>
          <span>{session.mask.length}×{session.mask[0].length}</span>
          {!testing && (
            <div className="hud-row">
              <span>等级 {session.level}</span>
              <span className={lowMoves ? 'moves-low' : ''}>步数 {session.moves}</span>
              <span>下一级 {nextAt == null ? '—' : Math.max(0, nextAt - (session.triangleClears || 0))}</span>
            </div>
          )}
        </div>
        <div className="play-top-right">
          <div className="score-chip" aria-live="polite">得分 {session.score}</div>
          <div className="best-chip">最高 {Math.max(records.bestScore, session.score)}</div>
          <button type="button" className="btn small" onClick={onOpenSettings}>设置</button>
          {IS_DEV && (
            <button type="button" className="btn small" onClick={onToggleDebug}>调试</button>
          )}
        </div>
      </header>

      <div
        className={`board-wrap phase-${phase}${bombArmed ? ' bomb-armed' : ''}${bombDragging ? ' bomb-dragging' : ''}`}
        style={{ '--cols': cols, '--rows': rows }}
      >
        <div className="board" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {session.mask.map((row, y) =>
            row.map((isCell, x) => {
              const key = cellKey({ x, y });
              const selected = selectedKeys.has(key);
              const frozen = session.ice[y][x] > 0;
              if (!isCell) {
                return <div key={key} className="cell hole" data-x={x} data-y={y} />;
              }
              const bombTargeting = bombArmed || bombDragging;
              const locked = busy || (frozen && !bombTargeting && !(testing && testEditing));
              return (
                <button
                  key={key}
                  type="button"
                  className={`cell fruit${selected ? ' selected' : ''}${frozen ? ' frozen' : ''}${rangeKeys.has(key) ? ' blast-range' : ''}`}
                  data-x={x}
                  data-y={y}
                  data-ice={session.ice[y][x]}
                  disabled={locked}
                  onClick={() => onToggle(x, y)}
                  aria-label={`${FRUIT_LABEL[session.fruits[y][x]] || '空'} ${x},${y}${frozen ? ' 冰冻' : ''}`}
                />
              );
            })
          )}
        </div>
        <div className="fruit-layer">
          {pieces.map((piece) => {
            const key = cellKey(piece);
            const slicing = phase === 'slice' && clearedKeys.has(key);
            const blasting = exploding && blast?.keys?.has(key);
            const offset = blasting ? blastOffset(piece, blast) : { dx: 0, dy: 0 };
            const falling = (piece.fromY != null && piece.fromY !== piece.y)
              || (piece.fromX != null && piece.fromX !== piece.x);
            return (
              <div
                key={piece.id}
                className={`fruit-piece${slicing ? ' slicing' : ''}${blasting ? ' blasting' : ''}${falling ? ' moving' : ''}${phase === 'shuffle' ? ' shuffling' : ''}`}
                style={{
                  '--x': piece.x,
                  '--y': piece.y,
                  '--from-x': piece.fromX ?? piece.x,
                  '--from-y': piece.fromY ?? piece.y,
                  '--dx': offset.dx,
                  '--dy': offset.dy,
                }}
              >
                {slicing ? (
                  <>
                    <span className="slice-half left"><FruitIcon type={piece.fruit} /></span>
                    <span className="slice-half right"><FruitIcon type={piece.fruit} /></span>
                    <span className="slice-cut" />
                  </>
                ) : blasting ? (
                  <>
                    <span className="blast-chunk a"><FruitIcon type={piece.fruit} /></span>
                    <span className="blast-chunk b"><FruitIcon type={piece.fruit} /></span>
                    <span className="blast-fruit"><FruitIcon type={piece.fruit} /></span>
                  </>
                ) : (
                  <FruitIcon type={piece.fruit} />
                )}
              </div>
            );
          })}
        </div>
        <div className="ice-layer">
          {session.ice.map((row, y) =>
            row.map((damage, x) => (
              damage ? (
                <div
                  key={`ice-${x},${y}`}
                  className="ice-piece"
                  data-ice={damage}
                  style={{ '--x': x, '--y': y }}
                >
                  <IceIcon damage={damage} />
                </div>
              ) : null
            ))
          )}
        </div>
        {exploding && blast && (
          <div className="blast-layer">
            <div className="blast-origin" style={{ '--x': blast.x, '--y': blast.y }}>
              <span className="blast-flash" />
              <span className="blast-shock" />
              <span className="blast-smoke s1" />
              <span className="blast-smoke s2" />
              <span className="blast-smoke s3" />
              <span className="blast-spark k1" />
              <span className="blast-spark k2" />
              <span className="blast-spark k3" />
              <span className="blast-spark k4" />
              <span className="blast-spark k5" />
              <span className="blast-spark k6" />
              <span className="blast-debris d1" />
              <span className="blast-debris d2" />
              <span className="blast-debris d3" />
              <span className="blast-debris d4" />
              <span className="blast-debris d5" />
            </div>
          </div>
        )}
        {triangle && (
          <svg className="triangle-overlay" viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none">
            <polygon
              points={triangle.map((p) => `${p.x + 0.5},${p.y + 0.5}`).join(' ')}
              className={hint ? 'triangle-fill hint' : 'triangle-fill'}
            />
            {hint && triangle.map((point) => (
              <circle
                key={`${point.x},${point.y}`}
                className="hint-vertex"
                cx={point.x + 0.5}
                cy={point.y + 0.5}
                r="0.42"
              />
            ))}
          </svg>
        )}
        {popup && (
          <div key={popup.id} className={`score-popup ${popup.kind}`} role="status">{popup.text}</div>
        )}
        {moveFloat && (
          <div key={moveFloat.id} className="move-float">{moveFloat.text}</div>
        )}
        {banner && (
          <div key={banner.id} className="board-banner">{banner.text}</div>
        )}
      </div>

      <div className="item-bar" aria-label="道具栏">
        <button
          type="button"
          className={`item-slot filled${items.magnifier <= 0 ? ' depleted' : ''}`}
          data-slot="0"
          data-item="magnifier"
          data-count={items.magnifier}
          disabled={busy || items.magnifier <= 0}
          aria-label={`${ITEM_LABEL.magnifier} x${items.magnifier}`}
          onClick={onMagnifierClick}
        >
          <MagnifierIcon />
          <span className="item-count">x{items.magnifier}</span>
        </button>
        <button
          type="button"
          className={`item-slot filled bomb-slot${items.bomb <= 0 ? ' depleted' : ''}${bombArmed ? ' armed' : ''}${bombDragging ? ' dragging' : ''}`}
          data-slot="1"
          data-item="bomb"
          data-count={items.bomb}
          data-bomb-mode={bombMode}
          disabled={busy || items.bomb <= 0}
          aria-label={`${ITEM_LABEL.bomb} x${items.bomb}`}
          onClick={onBombClick}
          onPointerDown={onBombPointerDown}
        >
          <BombIcon armed={bombArmed} />
          <span className="item-count">x{items.bomb}</span>
        </button>
        <button
          type="button"
          className={`item-slot filled${items.shuffle <= 0 ? ' depleted' : ''}`}
          data-slot="2"
          data-item="shuffle"
          data-count={items.shuffle}
          disabled={busy || items.shuffle <= 0}
          aria-label={`${ITEM_LABEL.shuffle} x${items.shuffle}`}
          onClick={onShuffleClick}
        >
          <ShuffleIcon />
          <span className="item-count">x{items.shuffle}</span>
        </button>
        <div className="item-slot empty" data-slot="3" aria-label="空道具格 4" />
      </div>

      {dragPos && (
        <img className="bomb-follower" src={bombUrl} alt="" draggable="false" style={{ left: dragPos.x, top: dragPos.y }} />
      )}
      {dropFly && (
        <img className="drop-fly" src={dropIcon} alt="" />
      )}

      {debugOpen && debugStats && (
        <div className="debug-panel">
          <strong>调试</strong>
          <span>合法三角 {debugStats.legalCount}</span>
          <span>最大覆盖 {debugStats.largestCover}</span>
          <span>当前最高分 {debugStats.bestScore}</span>
          <span>冰块 {debugStats.iceCount}</span>
          <span>掉落 {debugStats.drops}</span>
          <span>保底 {debugStats.pity}</span>
          <span>消耗步数 {debugStats.movesSpent}</span>
          <span>返还步数 {debugStats.movesRefunded}</span>
          <span>平均消除 {debugStats.avgClear}</span>
          <span>平均得分 {debugStats.avgScore}</span>
          <span>水果 {Object.entries(debugStats.fruit).map(([kind, count]) => `${FRUIT_LABEL[kind] || kind}:${count}`).join(' ')}</span>
        </div>
      )}

      {testing && (
        <div className="test-tools">
          <div className="test-row">
            <button type="button" className={`tool-btn${testEditing ? ' on' : ''}`} onClick={onToggleEdit}>
              {testEditing ? '编辑中' : '试玩中'}
            </button>
            <button type="button" className="tool-btn" onClick={onFreezeRow}>冰冻整行</button>
            <label className="tool-row">
              行
              <select value={iceRow} onChange={(event) => onIceRow(Number(event.target.value))}>
                {Array.from({ length: rows }, (_, row) => (
                  <option key={row} value={row}>{row}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="test-row">
            {FRUIT_TYPES.map((fruit) => (
              <button
                key={fruit}
                type="button"
                className={`tool-btn${testTool === fruit ? ' on' : ''}`}
                onClick={() => onTestTool(fruit)}
              >
                {FRUIT_LABEL[fruit]}
              </button>
            ))}
            <button type="button" className={`tool-btn${testTool === 'ice' ? ' on' : ''}`} onClick={() => onTestTool('ice')}>冰</button>
            <button type="button" className={`tool-btn${testTool === 'thaw' ? ' on' : ''}`} onClick={() => onTestTool('thaw')}>解冻</button>
          </div>
          <div className="test-row">
            <button type="button" className="tool-btn" onClick={() => onGiveItem('magnifier')}>放入放大镜</button>
            <button type="button" className="tool-btn" onClick={() => onGiveItem('bomb')}>放入炸弹</button>
            <button type="button" className="tool-btn" onClick={() => onGiveItem('shuffle')}>放入洗牌</button>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>设置</h2>
            <p>{testing ? '测试棋盘不会写入无尽模式的存档。' : '保存当前得分和棋盘后返回主菜单。'}</p>
            <div className="menu-actions">
              {!testing && (
                <button type="button" className="btn primary" onClick={onSaveAndExit}>保存并退出</button>
              )}
              <button type="button" className="btn ghost" onClick={testing ? onBackMenu : onCloseSettings}>
                {testing ? '返回主菜单' : '继续游戏'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
