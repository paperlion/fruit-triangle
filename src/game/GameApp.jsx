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
import {
  ITEM_LABEL,
  applyBomb,
  emptyItems,
  normalizeItems,
  rollItemDrop,
} from './items.js';
import { createEndlessSession, createTestSession, sessionBoardLabel } from './levels.js';
import { hasSave, loadSave, sessionFromSave, writeSave } from './save.js';

const SLICE_MS = 820;
const FALL_MS = 420;
const DROP_MS = 420;
const SHUFFLE_MS = 560;
const HINT_MS = 3000;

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
  const [bombSlot, setBombSlot] = useState(null);
  const [testEditing, setTestEditing] = useState(true);
  const [testTool, setTestTool] = useState('ice');
  const [iceRow, setIceRow] = useState(4);
  const timerRef = useRef(null);
  const runRef = useRef(0);
  const sessionRef = useRef(null);
  const bombDrag = useRef(null);
  const skipItemClick = useRef(false);
  sessionRef.current = session;

  useEffect(() => () => {
    runRef.current += 1;
    clearTimeout(timerRef.current);
    clearTimeout(popupTimer.current);
    clearTimeout(hintTimer.current);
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

  const selectedKeys = useMemo(
    () => new Set(selection.map(cellKey)),
    [selection]
  );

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
    setBombSlot(null);
    setBusy(false);
  }

  async function openSession(nextSession) {
    const runId = runRef.current + 1;
    runRef.current = runId;
    setSelection([]);
    setTriangle(null);
    setHint(false);
    setBusy(true);
    setClearedKeys(new Set());
    setSettingsOpen(false);
    setPopup(null);
    setBombSlot(null);
    setTestEditing(nextSession.mode === 'test');
    setScreen('play');
    const ready = { ...nextSession, items: normalizeItems(nextSession.items) };
    showBoard(ready);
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
    setBusy(false);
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
    setBusy(false);
    setTriangle(null);
    setHint(false);
    setSelection([]);
    setSettingsOpen(false);
    setClearedKeys(new Set());
    setPopup(null);
    setBombSlot(null);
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
    if (!current || current.mode !== 'test' || busy) return;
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
    if (!current || current.mode !== 'test' || busy) return;
    const ice = current.ice.map((row) => row.slice());
    for (let x = 0; x < ice[iceRow].length; x += 1) ice[iceRow][x] = 1;
    setSession({ ...current, ice });
  }

  function giveItem(item) {
    const current = sessionRef.current;
    if (!current || busy) return;
    const items = normalizeItems(current.items);
    const index = items.findIndex((slot, slotIndex) => slotIndex < 2 && !slot);
    if (index < 0) {
      showPopup('道具栏已满', 'fail');
      return;
    }
    items[index] = item;
    setSession({ ...current, items });
  }

  function toggleSelect(x, y) {
    if (!session || busy) return;
    if (session.mode === 'test' && testEditing) {
      paintTestCell(x, y);
      return;
    }
    if (bombSlot != null) {
      detonateBomb(bombSlot, x, y);
      return;
    }
    if (!session.mask[y][x] || !session.fruits[y][x] || session.ice[y][x]) return;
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
    const result = evaluateSelection(session.mask, session.fruits, nextSelection, session.ice);
    if (!result.ok) {
      showPopup('失败', 'fail');
      setTriangle(null);
      setHint(false);
      setBusy(true);
      const runId = runRef.current;
      await wait(timerRef, 900);
      if (runRef.current !== runId) return;
      setSelection([]);
      setBusy(false);
      return;
    }

    const runId = runRef.current;
    setBusy(true);
    clearHint();
    setTriangle(nextSelection);
    setClearedKeys(new Set(result.eliminated.map(cellKey)));
    setPhase('slice');
    const gained = result.score;
    if (gained > 0) showPopup(`+${gained}`, 'gain');
    const ice = applyIceHits(session.ice, result.frozenHits);
    let items = normalizeItems(session.items);
    if (session.mode !== 'test') items = rollItemDrop(items).items;
    setSession((current) => (current ? { ...current, ice, items } : current));

    await wait(timerRef, SLICE_MS);
    if (runRef.current !== runId) return;

    const cleared = clearCells(session.fruits, result.eliminated);
    setClearedKeys(new Set());
    setTriangle(null);
    setPieces(piecesFromGrid(cleared));
    setSession((current) => (current ? { ...current, fruits: cleared, ice, items } : current));
    await settleAndMaybeShuffle({ ...session, fruits: cleared, ice, items }, gained);
  }

  function useMagnifier(slot) {
    const current = sessionRef.current;
    if (!current || busy || current.items?.[slot] !== 'magnifier') return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    const found = findLargestClearTriangle(current.mask, current.fruits, current.ice);
    if (!found) {
      showPopup('没有可提示的三角形', 'fail');
      return;
    }
    const items = normalizeItems(current.items);
    items[slot] = null;
    setSession({ ...current, items });
    setSelection([]);
    setTriangle(found);
    setHint(true);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => {
      setHint(false);
      setTriangle(null);
    }, HINT_MS);
    setBombSlot(null);
  }

  function onItemClick(slot) {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    const current = sessionRef.current;
    if (!current || busy) return;
    const item = current.items?.[slot];
    if (item === 'magnifier') {
      useMagnifier(slot);
      return;
    }
    if (item === 'bomb') {
      if (current.mode === 'test' && testEditing) setTestEditing(false);
      setBombSlot((selected) => (selected === slot ? null : slot));
      setSelection([]);
    }
  }

  function onBombPointerDown(slot, event) {
    if (sessionRef.current?.items?.[slot] !== 'bomb' || busy) return;
    bombDrag.current = { slot, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onBombPointerMove(event) {
    const drag = bombDrag.current;
    if (!drag) return;
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8) drag.moved = true;
  }

  function onBombPointerUp(event) {
    const drag = bombDrag.current;
    bombDrag.current = null;
    if (!drag?.moved) return;
    skipItemClick.current = true;
    const cell = cellFromPoint(event.clientX, event.clientY);
    if (!cell) return;
    detonateBomb(drag.slot, cell.x, cell.y);
  }

  async function detonateBomb(slot, x, y) {
    const current = sessionRef.current;
    if (!current || busy || current.items?.[slot] !== 'bomb') return;
    if (!current.mask[y]?.[x]) return;
    const runId = runRef.current;
    const blasted = applyBomb(current.mask, current.fruits, current.ice, { x, y });
    const items = normalizeItems(current.items);
    items[slot] = null;
    setBombSlot(null);
    setBusy(true);
    clearHint();
    setSelection([]);
    setTriangle(null);
    setClearedKeys(new Set(blasted.cells.map(cellKey)));
    setPhase('slice');
    if (blasted.score > 0) showPopup(`+${blasted.score}`, 'gain');
    setSession({ ...current, items });
    await wait(timerRef, SLICE_MS);
    if (runRef.current !== runId) return;
    setClearedKeys(new Set());
    setPieces(piecesFromGrid(blasted.fruits));
    setSession((live) => (live ? { ...live, fruits: blasted.fruits, ice: blasted.ice, items } : live));
    await settleAndMaybeShuffle({
      ...current,
      fruits: blasted.fruits,
      ice: blasted.ice,
      items,
    }, blasted.score);
  }

  function handleSaveAndExit() {
    if (session?.mode === 'endless') writeSave(cloneSession(session));
    setSaveAvailable(hasSave());
    goMenu();
  }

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
            bombSlot={bombSlot}
            settingsOpen={settingsOpen}
            testEditing={testEditing}
            testTool={testTool}
            iceRow={iceRow}
            onToggle={toggleSelect}
            onItemClick={onItemClick}
            onBombPointerDown={onBombPointerDown}
            onBombPointerMove={onBombPointerMove}
            onBombPointerUp={onBombPointerUp}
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
  bombSlot,
  settingsOpen,
  testEditing,
  testTool,
  iceRow,
  onToggle,
  onItemClick,
  onBombPointerDown,
  onBombPointerMove,
  onBombPointerUp,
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
  const bombArmed = bombSlot != null;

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
        className={`board-wrap phase-${phase}${bombArmed ? ' bomb-armed' : ''}`}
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
              const locked = busy || (frozen && !bombArmed && !(testing && testEditing));
              return (
                <button
                  key={key}
                  type="button"
                  className={`cell fruit${selected ? ' selected' : ''}${frozen ? ' frozen' : ''}`}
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
            const falling = (piece.fromY != null && piece.fromY !== piece.y)
              || (piece.fromX != null && piece.fromX !== piece.x);
            return (
              <div
                key={piece.id}
                className={`fruit-piece${slicing ? ' slicing' : ''}${falling ? ' moving' : ''}${phase === 'shuffle' ? ' shuffling' : ''}`}
                style={{
                  '--x': piece.x,
                  '--y': piece.y,
                  '--from-x': piece.fromX ?? piece.x,
                  '--from-y': piece.fromY ?? piece.y,
                }}
              >
                {slicing ? (
                  <>
                    <span className="slice-half left"><FruitIcon type={piece.fruit} /></span>
                    <span className="slice-half right"><FruitIcon type={piece.fruit} /></span>
                    <span className="slice-cut" />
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
        {items.map((item, slot) => (
          <button
            key={slot}
            type="button"
            className={`item-slot${item ? ' filled' : ''}${bombSlot === slot ? ' armed' : ''}`}
            data-slot={slot}
            data-item={item || ''}
            disabled={busy || !item}
            aria-label={item ? `${ITEM_LABEL[item]} ${slot + 1}` : `空道具格 ${slot + 1}`}
            onClick={() => onItemClick(slot)}
            onPointerDown={(event) => onBombPointerDown(slot, event)}
            onPointerMove={onBombPointerMove}
            onPointerUp={onBombPointerUp}
          >
            {item === 'magnifier' && <span className="item-glyph">镜</span>}
            {item === 'bomb' && <span className="item-glyph">弹</span>}
            <span className="item-name">{item ? ITEM_LABEL[item] : ''}</span>
          </button>
        ))}
      </div>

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
