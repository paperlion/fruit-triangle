import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FRUIT_LABEL,
  cellKey,
  clearCells,
  evaluateSelection,
  hasScoringMove,
  planGravity,
  planRefill,
  shuffleFruits,
} from './board.js';
import FruitIcon from './FruitIcon.jsx';
import {
  CLASSIC_LEVELS,
  createClassicSession,
  createEndlessSession,
  nextEndlessStage,
  sessionBoardLabel,
} from './levels.js';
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
  const [feedback, setFeedback] = useState('');
  const [feedbackKind, setFeedbackKind] = useState('info');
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
  }, []);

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
    const gravity = planGravity(baseSession.mask, fruits);
    setPhase('fall');
    setPieces(gravity.moves.map((move, index) => ({
      id: `fall-${index}`,
      fruit: move.fruit,
      x: move.to.x,
      y: move.to.y,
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

    fruits = await shuffleUntilClearable(baseSession.mask, fruits, runId);
    if (runRef.current !== runId) return;

    const score = baseSession.score + gained;
    const won = score >= baseSession.target;
    const nextSession = { ...baseSession, fruits, score, won };
    showBoard(nextSession);
    setSelection([]);
    setTriangle(null);
    setClearedKeys(new Set());
    setBusy(false);
    if (!won) {
      setFeedback(gained > 0 ? `消除完成，+${gained} 分` : '请点选三颗水果');
      setFeedbackKind(gained > 0 ? 'success' : 'info');
    }
  }

  async function openSession(nextSession, message) {
    const runId = runRef.current + 1;
    runRef.current = runId;
    setSelection([]);
    setTriangle(null);
    setBusy(true);
    setClearedKeys(new Set());
    setSettingsOpen(false);
    setScreen('play');
    showBoard(nextSession);
    setFeedback(message);
    setFeedbackKind('info');
    if (!hasScoringMove(nextSession.mask, nextSession.fruits)) {
      const fruits = await shuffleUntilClearable(nextSession.mask, nextSession.fruits, runId);
      if (runRef.current !== runId) return;
      showBoard({ ...nextSession, fruits });
      setFeedback(message);
      setFeedbackKind('info');
    }
    setBusy(false);
  }

  async function shuffleUntilClearable(mask, fruits, runId) {
    let next = fruits;
    let guard = 0;
    while (!hasScoringMove(mask, next) && guard < 24) {
      next = shuffleFruits(mask, next);
      guard += 1;
      setFeedback('当前没有可消除的三角形，正在重新摆放水果');
      setFeedbackKind('info');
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
    setFeedback('');
    setPhase('idle');
    setSaveAvailable(hasSave());
    setScreen('menu');
  }

  function startClassic(levelId) {
    openSession(createClassicSession(levelId), '点选三颗水果，组成等腰直角三角形');
  }

  function startEndless() {
    openSession(createEndlessSession(1, 0), '点选三颗水果，组成等腰直角三角形');
  }

  function continueGame() {
    const save = loadSave();
    if (!save) {
      setSaveAvailable(false);
      return;
    }
    openSession(sessionFromSave(save), '已恢复上次进度');
  }

  function handleExitGame() {
    setScreen('exited');
    window.close();
  }

  function toggleSelect(x, y) {
    if (!session || busy || session.won) return;
    if (!session.mask[y][x] || !session.fruits[y][x]) return;
    const key = cellKey({ x, y });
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
    if (next.length < 3) {
      setFeedback(`已选 ${next.length} / 3`);
      setFeedbackKind('info');
      return;
    }
    resolveSelection(next);
  }

  async function resolveSelection(nextSelection) {
    const result = evaluateSelection(session.mask, session.fruits, nextSelection);
    if (!result.ok) {
      setFeedback(result.reason);
      setFeedbackKind('error');
      setTriangle(null);
      setBusy(true);
      const runId = runRef.current;
      await wait(timerRef, 900);
      if (runRef.current !== runId) return;
      setSelection([]);
      setBusy(false);
      setFeedback('请重新选择三颗水果');
      setFeedbackKind('info');
      return;
    }

    const runId = runRef.current;
    setBusy(true);
    setTriangle(nextSelection);
    setClearedKeys(new Set(result.eliminated.map(cellKey)));
    setPhase('slice');
    const gained = result.score;
    if (gained === 0) {
      setFeedback('三角形成立，但没有可消除的水果');
      setFeedbackKind('info');
    } else {
      setFeedback(`消除 ${result.eliminated.length} 颗，+${gained} 分`);
      setFeedbackKind('success');
    }

    await wait(timerRef, SLICE_MS);
    if (runRef.current !== runId) return;

    const cleared = clearCells(session.fruits, result.eliminated);
    setClearedKeys(new Set());
    setTriangle(null);
    setPieces(piecesFromGrid(cleared));
    setSession((current) => (current ? { ...current, fruits: cleared } : current));
    await settleAndMaybeShuffle({ ...session, fruits: cleared }, gained);
  }

  function handleSaveAndExit() {
    if (session) writeSave(cloneSession(session));
    setSaveAvailable(true);
    goMenu();
  }

  function handleNext() {
    if (!session) return;
    if (session.mode === 'classic') {
      if (session.levelId >= CLASSIC_LEVELS.length) {
        goMenu();
        return;
      }
      startClassic(session.levelId + 1);
      return;
    }
    openSession(nextEndlessStage(session), '新的棋盘已就绪');
  }

  return (
    <div className="game-root">
      <div className="phone-shell">
        {screen === 'menu' && (
          <MenuScreen
            saveAvailable={saveAvailable}
            onContinue={continueGame}
            onStart={() => setScreen('mode')}
            onExit={handleExitGame}
          />
        )}
        {screen === 'mode' && (
          <ModeScreen
            onClassic={() => setScreen('classic')}
            onEndless={startEndless}
            onBack={() => setScreen('menu')}
          />
        )}
        {screen === 'classic' && (
          <ClassicScreen
            onPick={startClassic}
            onBack={() => setScreen('mode')}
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
            feedback={feedback}
            feedbackKind={feedbackKind}
            busy={busy}
            settingsOpen={settingsOpen}
            onToggle={toggleSelect}
            onOpenSettings={() => setSettingsOpen(true)}
            onCloseSettings={() => setSettingsOpen(false)}
            onSaveAndExit={handleSaveAndExit}
            onNext={handleNext}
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

function ModeScreen({ onClassic, onEndless, onBack }) {
  return (
    <section className="panel">
      <h1>开始游戏</h1>
      <p className="subtitle">选择一种模式</p>
      <div className="menu-actions">
        <button type="button" className="btn primary" onClick={onClassic}>
          经典模式
        </button>
        <button type="button" className="btn accent" onClick={onEndless}>
          无尽模式
        </button>
        <button type="button" className="btn ghost" onClick={onBack}>
          返回
        </button>
      </div>
    </section>
  );
}

function ClassicScreen({ onPick, onBack }) {
  return (
    <section className="panel">
      <h1>经典模式</h1>
      <p className="subtitle">选择关卡，棋盘都是 10×10，形状各不相同</p>
      <div className="level-grid">
        {CLASSIC_LEVELS.map((level) => (
          <button
            key={level.id}
            type="button"
            className="level-card"
            onClick={() => onPick(level.id)}
          >
            <strong>第{level.id}关</strong>
            <span>{level.name}</span>
            <em>目标 {level.target} 分</em>
          </button>
        ))}
      </div>
      <button type="button" className="btn ghost" onClick={onBack}>
        返回
      </button>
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
  feedback,
  feedbackKind,
  busy,
  settingsOpen,
  onToggle,
  onOpenSettings,
  onCloseSettings,
  onSaveAndExit,
  onNext,
  onMenu,
}) {
  const rows = session.mask.length;
  const cols = session.mask[0].length;
  const reached = session.score >= session.target;
  const won = (session.won || reached) && phase === 'idle' && !busy;

  return (
    <section className="play-panel">
      <header className="play-top">
        <div className="play-meta">
          <strong>{sessionBoardLabel(session)}</strong>
          <span>
            目标 {session.target} 分 · {session.score >= session.target ? '已达成' : '未达成'}
          </span>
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

      <p className={`feedback ${feedbackKind}`}>{feedback}</p>

      <div
        className={`board-wrap phase-${phase}`}
        style={{ '--cols': cols, '--rows': rows }}
      >
        <div className="board" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {session.mask.map((row, y) =>
            row.map((isCell, x) => {
              const key = cellKey({ x, y });
              const selected = selectedKeys.has(key);
              if (!isCell) {
                return <div key={key} className="cell hole" data-x={x} data-y={y} />;
              }
              return (
                <button
                  key={key}
                  type="button"
                  className={`cell fruit${selected ? ' selected' : ''}`}
                  data-x={x}
                  data-y={y}
                  disabled={busy || won}
                  onClick={() => onToggle(x, y)}
                  aria-label={`${FRUIT_LABEL[session.fruits[y][x]] || '空'} ${x},${y}`}
                />
              );
            })
          )}
        </div>
        <div className="fruit-layer">
          {pieces.map((piece) => {
            const key = cellKey(piece);
            const slicing = phase === 'slice' && clearedKeys.has(key);
            const falling = piece.fromY != null && piece.fromY !== piece.y;
            return (
              <div
                key={piece.id}
                className={`fruit-piece${slicing ? ' slicing' : ''}${falling ? ' moving' : ''}${phase === 'shuffle' ? ' shuffling' : ''}`}
                style={{
                  '--x': piece.x,
                  '--y': piece.y,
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
        {triangle && (
          <svg className="triangle-overlay" viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none">
            <polygon
              points={triangle.map((p) => `${p.x + 0.5},${p.y + 0.5}`).join(' ')}
              className="triangle-fill"
            />
          </svg>
        )}
      </div>

      <p className="hint">已选 {selection.length} / 3 · 格子坐标在三角形内或边上的水果会消除</p>

      {won && (
        <div className="overlay-card">
          <h2>{session.mode === 'endless' ? '本关目标达成' : '关卡胜利'}</h2>
          <p>
            当前得分 {session.score}，目标 {session.target} 分。
          </p>
          <div className="menu-actions">
            <button type="button" className="btn primary" onClick={onNext}>
              {session.mode === 'classic' && session.levelId >= CLASSIC_LEVELS.length
                ? '返回菜单'
                : '下一关'}
            </button>
            <button type="button" className="btn ghost" onClick={onMenu}>
              返回菜单
            </button>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>设置</h2>
            <p>保存当前模式、关卡、得分和棋盘后返回主菜单。</p>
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
