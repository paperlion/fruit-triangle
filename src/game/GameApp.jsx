import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FRUIT_EMOJI,
  cellKey,
  clearCells,
  evaluateSelection,
  settleBoard,
} from './board.js';
import {
  CLASSIC_LEVELS,
  createClassicSession,
  createEndlessSession,
  nextEndlessStage,
  sessionBoardLabel,
} from './levels.js';
import { hasSave, loadSave, sessionFromSave, writeSave } from './save.js';

const SHOW_MS = 700;

function cloneSession(session) {
  return {
    ...session,
    mask: session.mask.map((row) => row.slice()),
    fruits: session.fruits.map((row) => row.slice()),
  };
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
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const selectedKeys = useMemo(
    () => new Set(selection.map(cellKey)),
    [selection]
  );

  function goMenu() {
    clearTimeout(timerRef.current);
    setBusy(false);
    setTriangle(null);
    setSelection([]);
    setSettingsOpen(false);
    setClearedKeys(new Set());
    setFeedback('');
    setSaveAvailable(hasSave());
    setScreen('menu');
  }

  function startClassic(levelId) {
    setSession(createClassicSession(levelId));
    setSelection([]);
    setTriangle(null);
    setBusy(false);
    setClearedKeys(new Set());
    setFeedback('点选三颗水果，组成等腰直角三角形');
    setFeedbackKind('info');
    setScreen('play');
  }

  function startEndless() {
    setSession(createEndlessSession(1, 0));
    setSelection([]);
    setTriangle(null);
    setBusy(false);
    setClearedKeys(new Set());
    setFeedback('点选三颗水果，组成等腰直角三角形');
    setFeedbackKind('info');
    setScreen('play');
  }

  function continueGame() {
    const save = loadSave();
    if (!save) {
      setSaveAvailable(false);
      return;
    }
    setSession(sessionFromSave(save));
    setSelection([]);
    setTriangle(null);
    setBusy(false);
    setClearedKeys(new Set());
    setFeedback('已恢复上次进度');
    setFeedbackKind('info');
    setScreen('play');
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

  function resolveSelection(nextSelection) {
    const result = evaluateSelection(session.mask, session.fruits, nextSelection);
    if (!result.ok) {
      setFeedback(result.reason);
      setFeedbackKind('error');
      setTriangle(null);
      setBusy(true);
      timerRef.current = setTimeout(() => {
        setSelection([]);
        setBusy(false);
        setFeedback('请重新选择三颗水果');
        setFeedbackKind('info');
      }, 900);
      return;
    }

    setBusy(true);
    setTriangle(nextSelection);
    setClearedKeys(new Set(result.eliminated.map(cellKey)));
    const gained = result.score;
    if (gained === 0) {
      setFeedback('三角形成立，但没有可消除的水果');
      setFeedbackKind('info');
    } else {
      setFeedback(`消除 ${result.eliminated.length} 颗，+${gained} 分`);
      setFeedbackKind('success');
    }

    timerRef.current = setTimeout(() => {
      setSession((current) => {
        if (!current) return current;
        const cleared = clearCells(current.fruits, result.eliminated);
        const settled = settleBoard(current.mask, cleared);
        const score = current.score + gained;
        const won = score >= current.target;
        return { ...current, fruits: settled, score, won };
      });
      setSelection([]);
      setTriangle(null);
      setClearedKeys(new Set());
      setBusy(false);
    }, SHOW_MS);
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
    setSession(nextEndlessStage(session));
    setSelection([]);
    setTriangle(null);
    setBusy(false);
    setClearedKeys(new Set());
    setFeedback('新的棋盘已就绪');
    setFeedbackKind('info');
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
        🍎 🍊 🍋 🍇 🍑 🥝
      </div>
      <h1>水果三角乐</h1>
      <p className="subtitle">点选三颗水果，连成等腰直角三角形，消除三角形内、边上和顶点的果实</p>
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
      <p className="subtitle">选择关卡，棋盘形状各不相同</p>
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
  const won = session.won || reached;

  return (
    <section className="play-panel">
      <header className="play-top">
        <div className="play-meta">
          <strong>{sessionBoardLabel(session)}</strong>
          <span>
            目标 {session.target} 分 · {won ? '已达成' : '未达成'}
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
        className="board-wrap"
        style={{ '--cols': cols, '--rows': rows }}
      >
        <div className="board" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {session.mask.map((row, y) =>
            row.map((isCell, x) => {
              if (!isCell) {
                return <div key={`${x}-${y}`} className="cell hole" />;
              }
              const fruit = session.fruits[y][x];
              const key = cellKey({ x, y });
              const selected = selectedKeys.has(key);
              const clearing = clearedKeys.has(key);
              return (
                <button
                  key={`${x}-${y}`}
                  type="button"
                  className={`cell fruit${selected ? ' selected' : ''}${clearing ? ' clearing' : ''}`}
                  data-x={x}
                  data-y={y}
                  disabled={busy || won}
                  onClick={() => onToggle(x, y)}
                  aria-label={`${FRUIT_EMOJI[fruit] || '空'} ${x},${y}`}
                >
                  {fruit ? FRUIT_EMOJI[fruit] : ''}
                </button>
              );
            })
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
      </div>

      <p className="hint">已选 {selection.length} / 3 · 消除三角形内部、三条边上和三个顶点的水果</p>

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
