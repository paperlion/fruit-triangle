import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FRUIT_LABEL,
  FRUIT_TYPES,
  applyIceHits,
  applyScoreFreezes,
  cellKey,
  clearCells,
  evaluateSelection,
  findLargestClearTriangle,
  hasScoringMove,
  planGravity,
  planRefill,
  shuffleFruits,
} from './board.js';
import FruitIcon, { IceIcon } from './FruitIcon.jsx';
import { BombIcon, MagnifierIcon, bombUrl } from './ItemIcons.jsx';
import {
  ITEM_CAP,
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
import { createEndlessSession, createTestSession, sessionBoardLabel } from './levels.js';
import { hasSave, loadSave, sessionFromSave, writeSave } from './save.js';

const SLICE_MS = 820;
const FALL_MS = 420;
const DROP_MS = 420;
const SHUFFLE_MS = 560;
const HINT_MS = 3000;
const EXPLODE_MS = 920;
const DRAG_THRESHOLD = 8;

function cloneSession(session) {
  return {
    ...session,
    mask: session.mask.map((row) => row.slice()),
    fruits: session.fruits.map((row) => row.slice()),
    ice: session.ice.map((row) => row.slice()),
    items: normalizeItems(session.items),
  };
}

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

export default function GameApp() {
  const [screen, setScreen] = useState('menu');
  const [saveAvailable, setSaveAvailable] = useState(() => hasSave());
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
  const [testEditing, setTestEditing] = useState(true);
  const [testTool, setTestTool] = useState('ice');
  const [iceRow, setIceRow] = useState(4);
  const timerRef = useRef(null);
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

  function showPopup(text, kind) {
    clearTimeout(popupTimer.current);
    setPopup({ id: Date.now(), text, kind });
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
    setPieces(piecesFromGrid(nextSession.fruits));
    setPhase('idle');
  }

  async function settleAndMaybeShuffle(baseSession, gained) {
    const runId = runRef.current;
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
    if (runRef.current !== runId) return;

    const refill = planRefill(baseSession.mask, gravity.fruits, Math.random, baseSession.ice);
    fruits = refill.fruits;
    setPhase('drop');
    setPieces(piecesFromGrid(fruits).map((piece) => (
      gravity.fruits[piece.y][piece.x]
        ? piece
        : { ...piece, id: `drop-${piece.x},${piece.y}`, fromY: -1.4 }
    )));
    await wait(timerRef, DROP_MS);
    if (runRef.current !== runId) return;

    if (baseSession.mode !== 'test') {
      fruits = await shuffleUntilClearable(baseSession.mask, fruits, baseSession.ice, runId);
      if (runRef.current !== runId) return;
    }

    const previousScore = baseSession.score;
    const score = previousScore + gained;
    const ice = baseSession.mode === 'test'
      ? baseSession.ice
      : applyScoreFreezes(baseSession.ice, previousScore, score);
    const nextSession = { ...baseSession, fruits, score, ice };
    showBoard(nextSession);
    setSelection([]);
    setTriangle(null);
    setHint(false);
    setClearedKeys(new Set());
    setBlast(null);
    clearBombFx();
    unlockBoard(nextSession.items);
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
    clearBombFx();
    setTestEditing(nextSession.mode === 'test');
    setScreen('play');
    const ready = { ...nextSession, items: normalizeItems(nextSession.items) };
    lockBoard();
    showBoard(ready);
    setBombMode(bombModeAfterReset(ready.items));
    if (ready.mode !== 'test' && !hasScoringMove(ready.mask, ready.fruits, ready.ice)) {
      const fruits = await shuffleUntilClearable(
        ready.mask,
        ready.fruits,
        ready.ice,
        runId
      );
      if (runRef.current !== runId) return;
      showBoard({ ...ready, fruits });
    }
    unlockBoard(ready.items);
  }

  async function shuffleUntilClearable(mask, fruits, ice, runId) {
    let next = fruits;
    let guard = 0;
    while (!hasScoringMove(mask, next, ice) && guard < 24) {
      next = shuffleFruits(mask, next, Math.random, ice);
      guard += 1;
      setPhase('shuffle');
      setPieces(piecesFromGrid(next));
      setSession((current) => (current ? { ...current, fruits: next } : current));
      await wait(timerRef, SHUFFLE_MS);
      if (runRef.current !== runId) return next;
    }
    return next;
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
    clearBombFx();
    setBombMode('disabled');
    setPhase('idle');
    setSaveAvailable(hasSave());
    setScreen('menu');
  }

  function startEndless() {
    openSession(createEndlessSession(0));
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
      showPopup(`${ITEM_LABEL[item]}已达上限 x${ITEM_CAP}`, 'fail');
      return;
    }
    const next = { ...current, items: added.items };
    setSession(next);
    if (item === 'bomb') setBombMode((mode) => (mode === 'disabled' ? 'idle' : mode));
  }

  function toggleSelect(x, y) {
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current) return;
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
    let items = normalizeItems(current.items);
    if (current.mode !== 'test') items = rollItemDrop(items).items;
    setSession((live) => (live ? { ...live, ice, items } : live));

    await wait(timerRef, SLICE_MS);
    if (runRef.current !== runId) return;

    const cleared = clearCells(current.fruits, result.eliminated);
    setClearedKeys(new Set());
    setTriangle(null);
    setPieces(piecesFromGrid(cleared));
    setSession((live) => (live ? { ...live, fruits: cleared, ice, items } : live));
    await settleAndMaybeShuffle({ ...current, fruits: cleared, ice, items }, gained);
  }

  function useMagnifier() {
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current) return;
    if (itemCount(current.items, 'magnifier') <= 0) return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    const found = findLargestClearTriangle(current.mask, current.fruits, current.ice);
    if (!found) {
      showPopup('没有可提示的三角形', 'fail');
      return;
    }
    const spent = spendItem(current.items, 'magnifier');
    setSession({ ...current, items: spent.items });
    setSelection([]);
    setTriangle(found);
    setHint(true);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => {
      setHint(false);
      setTriangle(null);
    }, HINT_MS);
    clearBombFx();
    setBombMode(bombModeAfterReset(current.items));
  }

  function onMagnifierClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    useMagnifier();
  }

  function onBombClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current) return;
    if (itemCount(current.items, 'bomb') <= 0) return;
    if (bombModeRef.current === 'dragging' || bombModeRef.current === 'exploding') return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    setSelection([]);
    const nextMode = bombModeRef.current === 'armed' ? 'idle' : 'armed';
    bombModeRef.current = nextMode;
    setBombMode(nextMode);
    if (nextMode !== 'armed') clearBombFx();
  }

  function onBombPointerDown(event) {
    const current = sessionRef.current;
    if (!current || busyRef.current || bombLock.current) return;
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
    lockBoard();
    clearHint();
    clearBombFx();
    setSelection([]);
    setTriangle(null);
    setBombMode('exploding');
    bombModeRef.current = 'exploding';
    setClearedKeys(new Set(blasted.cells.map(cellKey)));
    setBlast({ x, y, keys: new Set(blasted.cells.map(cellKey)) });
    setPhase('explode');
    if (blasted.score > 0) showPopup(`+${blasted.score}`, 'gain');
    setSession({ ...current, items: spent.items });
    await wait(timerRef, EXPLODE_MS);
    if (runRef.current !== runId) return;
    setClearedKeys(new Set());
    setBlast(null);
    setPieces(piecesFromGrid(blasted.fruits));
    setSession((live) => (live ? { ...live, fruits: blasted.fruits, ice: blasted.ice, items: spent.items } : live));
    await settleAndMaybeShuffle({
      ...current,
      fruits: blasted.fruits,
      ice: blasted.ice,
      items: spent.items,
    }, blasted.score);
  }

  function handleSaveAndExit() {
    if (session?.mode === 'endless') writeSave(cloneSession(session));
    setSaveAvailable(hasSave());
    goMenu();
  }

  detonateRef.current = detonateBomb;

  return (
    <div className="game-root">
      <div className="phone-shell">
        {screen === 'menu' && (
          <MenuScreen
            saveAvailable={saveAvailable}
            onContinue={continueGame}
            onStart={startEndless}
            onTest={startTest}
            onExit={handleExitGame}
          />
        )}
        {screen === 'play' && session && (
          <PlayScreen
            session={session}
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
            settingsOpen={settingsOpen}
            testEditing={testEditing}
            testTool={testTool}
            iceRow={iceRow}
            onToggle={toggleSelect}
            onMagnifierClick={onMagnifierClick}
            onBombClick={onBombClick}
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

function MenuScreen({ saveAvailable, onContinue, onStart, onTest, onExit }) {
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

function PlayScreen({
  session,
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
  settingsOpen,
  testEditing,
  testTool,
  iceRow,
  onToggle,
  onMagnifierClick,
  onBombClick,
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
}) {
  const rows = session.mask.length;
  const cols = session.mask[0].length;
  const testing = session.mode === 'test';
  const items = normalizeItems(session.items);
  const bombArmed = bombMode === 'armed';
  const bombDragging = bombMode === 'dragging';
  const exploding = phase === 'explode' || bombMode === 'exploding';

  return (
    <section className={`play-panel${testing ? ' testing' : ''}`}>
      <header className="play-top">
        <div className="play-meta">
          <strong>{sessionBoardLabel(session)}</strong>
          <span>{session.mask.length}×{session.mask[0].length}</span>
        </div>
        <div className="play-top-right">
          <div className="score-chip" aria-live="polite">
            得分 {session.score}
          </div>
          <button type="button" className="btn small" onClick={onOpenSettings}>
            设置
          </button>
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
              const inRange = rangeKeys.has(key) || blast?.keys?.has(key);
              if (!isCell) {
                return <div key={key} className="cell hole" data-x={x} data-y={y} />;
              }
              const bombTargeting = bombArmed || bombDragging;
              const locked = busy || (frozen && !bombTargeting && !(testing && testEditing));
              return (
                <button
                  key={key}
                  type="button"
                  className={`cell fruit${selected ? ' selected' : ''}${frozen ? ' frozen' : ''}${inRange && rangeKeys.has(key) ? ' blast-range' : ''}`}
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
            row.map((damage, x) => {
              if (!damage) return null;
              const blasting = exploding && blast?.keys?.has(`${x},${y}`);
              const offset = blasting ? blastOffset({ x, y }, blast) : { dx: 0, dy: 0 };
              return (
                <div
                  key={`ice-${x},${y}`}
                  className={`ice-piece${blasting ? ' blasting' : ''}`}
                  data-ice={damage}
                  style={{ '--x': x, '--y': y, '--dx': offset.dx, '--dy': offset.dy }}
                >
                  <IceIcon damage={damage} />
                </div>
              );
            })
          )}
        </div>
        {exploding && blast && (
          <div className="blast-layer">
            <div
              className="blast-origin"
              style={{
                '--x': blast.x,
                '--y': blast.y,
              }}
            >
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
          <div key={popup.id} className={`score-popup ${popup.kind}`} role="status">
            {popup.text}
          </div>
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
        <div className="item-slot empty" data-slot="2" aria-label="空道具格 3" />
        <div className="item-slot empty" data-slot="3" aria-label="空道具格 4" />
      </div>

      {dragPos && (
        <img
          className="bomb-follower"
          src={bombUrl}
          alt=""
          draggable="false"
          style={{ left: dragPos.x, top: dragPos.y }}
        />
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
                <button type="button" className="btn primary" onClick={onSaveAndExit}>
                  保存并退出
                </button>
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
