import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FRUIT_LABEL,
  applyIceHits,
  applyScoreFreezes,
  cellKey,
  clearCells,
  evaluateSelection,
  hasScoringMove,
  planGravity,
  planRefill,
  shuffleFruits,
} from './board.js';
import FruitIcon, { IceIcon } from './FruitIcon.jsx';
import { createEndlessSession, sessionBoardLabel } from './levels.js';
import { hasSave, loadSave, sessionFromSave, writeSave } from './save.js';

const SLICE_MS = 820;
const FALL_MS = 420;
const DROP_MS = 420;
const SHUFFLE_MS = 560;

function cloneSession(session) {
  return {
    ...session,
    mask: session.mask.map((row) => row.slice()),
    fruits: session.fruits.map((row) => row.slice()),
    ice: session.ice.map((row) => row.slice()),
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

export default function GameApp() {
  const [screen, setScreen] = useState('menu');
  const [saveAvailable, setSaveAvailable] = useState(() => hasSave());
  const [session, setSession] = useState(null);
  const [selection, setSelection] = useState([]);
  const [popup, setPopup] = useState(null);
  const popupTimer = useRef(null);
  const [triangle, setTriangle] = useState(null);
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [clearedKeys, setClearedKeys] = useState(() => new Set());
  const [pieces, setPieces] = useState([]);
  const [phase, setPhase] = useState('idle');
  const timerRef = useRef(null);
  const runRef = useRef(0);

  useEffect(() => () => {
    runRef.current += 1;
    clearTimeout(timerRef.current);
    clearTimeout(popupTimer.current);
  }, []);

  function showPopup(text, kind) {
    clearTimeout(popupTimer.current);
    setPopup({ id: Date.now(), text, kind });
    popupTimer.current = setTimeout(() => setPopup(null), 900);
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

    const refill = planRefill(baseSession.mask, gravity.fruits);
    fruits = refill.fruits;
    setPhase('drop');
    setPieces([
      ...piecesFromGrid(gravity.fruits),
      ...refill.spawns.map((spawn, index) => ({
        id: `drop-${index}`,
        fruit: spawn.fruit,
        x: spawn.x,
        y: spawn.y,
        fromY: -1.4,
      })),
    ]);
    await wait(timerRef, DROP_MS);
    if (runRef.current !== runId) return;

    fruits = await shuffleUntilClearable(baseSession.mask, fruits, baseSession.ice, runId);
    if (runRef.current !== runId) return;

    const previousScore = baseSession.score;
    const score = previousScore + gained;
    const ice = applyScoreFreezes(baseSession.ice, previousScore, score);
    const nextSession = { ...baseSession, fruits, score, ice };
    showBoard(nextSession);
    setSelection([]);
    setTriangle(null);
    setClearedKeys(new Set());
    setBusy(false);
  }

  async function openSession(nextSession) {
    const runId = runRef.current + 1;
    runRef.current = runId;
    setSelection([]);
    setTriangle(null);
    setBusy(true);
    setClearedKeys(new Set());
    setSettingsOpen(false);
    setPopup(null);
    setScreen('play');
    showBoard(nextSession);
    if (!hasScoringMove(nextSession.mask, nextSession.fruits, nextSession.ice)) {
      const fruits = await shuffleUntilClearable(
        nextSession.mask,
        nextSession.fruits,
        nextSession.ice,
        runId
      );
      if (runRef.current !== runId) return;
      showBoard({ ...nextSession, fruits });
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
    setBusy(false);
    setTriangle(null);
    setSelection([]);
    setSettingsOpen(false);
    setClearedKeys(new Set());
    setPopup(null);
    setPhase('idle');
    setSaveAvailable(hasSave());
    setScreen('menu');
  }

  function startEndless() {
    openSession(createEndlessSession(0));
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

  function toggleSelect(x, y) {
    if (!session || busy) return;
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
    setTriangle(nextSelection);
    setClearedKeys(new Set(result.eliminated.map(cellKey)));
    setPhase('slice');
    const gained = result.score;
    if (gained > 0) showPopup(`+${gained}`, 'gain');
    const ice = applyIceHits(session.ice, result.frozenHits);
    setSession((current) => (current ? { ...current, ice } : current));

    await wait(timerRef, SLICE_MS);
    if (runRef.current !== runId) return;

    const cleared = clearCells(session.fruits, result.eliminated);
    setClearedKeys(new Set());
    setTriangle(null);
    setPieces(piecesFromGrid(cleared));
    setSession((current) => (current ? { ...current, fruits: cleared, ice } : current));
    await settleAndMaybeShuffle({ ...session, fruits: cleared, ice }, gained);
  }

  function handleSaveAndExit() {
    if (session) writeSave(cloneSession(session));
    setSaveAvailable(true);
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
            popup={popup}
            busy={busy}
            settingsOpen={settingsOpen}
            onToggle={toggleSelect}
            onOpenSettings={() => setSettingsOpen(true)}
            onCloseSettings={() => setSettingsOpen(false)}
            onSaveAndExit={handleSaveAndExit}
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

function MenuScreen({ saveAvailable, onContinue, onStart, onExit }) {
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
  selection,
  selectedKeys,
  clearedKeys,
  triangle,
  popup,
  busy,
  settingsOpen,
  onToggle,
  onOpenSettings,
  onCloseSettings,
  onSaveAndExit,
}) {
  const rows = session.mask.length;
  const cols = session.mask[0].length;

  return (
    <section className="play-panel">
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
        className={`board-wrap phase-${phase}`}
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
              return (
                <button
                  key={key}
                  type="button"
                  className={`cell fruit${selected ? ' selected' : ''}${frozen ? ' frozen' : ''}`}
                  data-x={x}
                  data-y={y}
                  data-ice={session.ice[y][x]}
                  disabled={busy || frozen}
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
              className="triangle-fill"
            />
          </svg>
        )}
        {popup && (
          <div key={popup.id} className={`score-popup ${popup.kind}`} role="status">
            {popup.text}
          </div>
        )}
      </div>

      {settingsOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>设置</h2>
            <p>保存当前得分和棋盘后返回主菜单。</p>
            <div className="menu-actions">
              <button type="button" className="btn primary" onClick={onSaveAndExit}>
                保存并退出
              </button>
              <button type="button" className="btn ghost" onClick={onCloseSettings}>
                继续游戏
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
