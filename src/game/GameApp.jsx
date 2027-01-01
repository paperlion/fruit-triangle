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
import {
  BombIcon,
  MagnifierIcon,
  MedkitIcon,
  PistolIcon,
  bombUrl,
  crosshairUrl,
  magnifierUrl,
  medkitUrl,
  pistolUrl,
} from './ItemIcons.jsx';
import {
  ITEM_LABEL,
  addItem,
  applyBomb,
  applyPistol,
  blastOffset,
  bombCells,
  isValidBombCell,
  itemCount,
  normalizeItems,
  pistolTargets,
  rollItemDrop,
  spendItem,
} from './items.js';
import { EndlessModeConfig } from './EndlessModeConfig.js';
import {
  applyDifficulty,
  applyMedkit,
  cloneSession,
  createEndlessSession,
  autoReleaseMedkit,
  resolveNoMoves,
  settleMoves,
  spendMagnifier,
} from './endless.js';
import { hasValidTriangle, searchStats } from './triangleSearch.js';
import { createTestSession } from './levels.js';
import {
  awardSessionTrophies,
  clearSave,
  hasSave,
  loadRecords,
  loadSave,
  patchSaveAwards,
  sessionFromSave,
  writeRecords,
  writeSave,
} from './save.js';
import { refundForClear } from './EndlessModeConfig.js';
import { CHILD_ART, juicerUrl, spoutUrl, cupUrl, juicePourUrl, cabinetUrl, kitchenBg, TROPHY_ART } from './kitchenAssets.js';
import {
  addClearedJuice,
  claimJuiceReward,
  formatGrouped,
  juiceCapacity,
  juiceFillRatio,
  normalizeJuice,
  normalizePendingRewards,
} from './juice.js';
import { TROPHY_TIERS } from './trophies.js';
import {
  candidateThirdCells,
  previewBomb,
  previewLabel,
  previewMagnifier,
  previewPistol,
  previewTriangle,
} from './preview.js';
import { clearFeedbackTier, shouldShowClearBanner } from './feedback.js';
import {
  loadSettings,
  saveSettings,
  scaledMs,
  settingsClassName,
} from './settings.js';
import { applyAudioSettings, playSound, startMusic, unlockAudio } from './audio.js';
import { loadTutorialDone, nextTutorialIndex, saveTutorialDone, tutorialStep } from './tutorial.js';
import { idleEmotion, nextEmotion } from './emotion.js';

const SLICE_MS = 640;
const GATHER_MS = 240;
const BLEND_MS = 280;
const POUR_MS = 420;
const PREVIEW_MS = 520;
const DRINK_NOTICE_MS = 280;
const DRINK_LEAN_MS = 260;
const DRINK_GRIP_MS = 320;
const DRINK_PICKUP_MS = 460;
const DRINK_SIP_MS = 980;
const DRINK_SATISFIED_MS = 560;
const DRINK_RETURN_MS = 460;
const FALL_MS = 420;
const DROP_MS = 420;
const SHUFFLE_MS = 560;
const HINT_MS = 3000;
const EXPLODE_MS = 920;
const DRAG_THRESHOLD = 8;
const LEVEL_MS = 1200;
const FLY_MS = 700;
const IS_DEV = Boolean(import.meta.env?.DEV);

let motionSettings = loadSettings();

function wait(timerRef, ms) {
  return new Promise((resolve) => {
    timerRef.current = setTimeout(resolve, scaledMs(ms, motionSettings));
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

  function dropIconFor(item) {
  if (item === 'bomb') return bombUrl;
  if (item === 'pistol') return pistolUrl;
  if (item === 'medkit') return medkitUrl;
  return magnifierUrl;
}

function itemFlyPath(item) {
  const slot = document.querySelector(`[data-item="${item}"]`)?.getBoundingClientRect();
  const cup = document.querySelector('.cup-wrap')?.getBoundingClientRect();
  return {
    fromX: cup ? cup.left + cup.width / 2 : window.innerWidth / 2,
    fromY: cup ? cup.top + cup.height * 0.28 : window.innerHeight * 0.72,
    toX: slot ? slot.left + slot.width / 2 : window.innerWidth / 2,
    toY: slot ? slot.top + slot.height / 2 : window.innerHeight * 0.62,
  };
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
  const [bombMode, setBombMode] = useState('idle');
  const [pistolMode, setPistolMode] = useState('idle');
  const [dragPos, setDragPos] = useState(null);
  const [dragKind, setDragKind] = useState(null);
  const [blastHover, setBlastHover] = useState(null);
  const [pistolHover, setPistolHover] = useState(null);
  const [blast, setBlast] = useState(null);
  const [shot, setShot] = useState(null);
  const [moveFloat, setMoveFloat] = useState(null);
  const [dropFly, setDropFly] = useState(null);
  const [heldReward, setHeldReward] = useState(null);
  const [banner, setBanner] = useState(null);
  const [healFx, setHealFx] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [testEditing, setTestEditing] = useState(true);
  const [testTool, setTestTool] = useState('ice');
  const [iceRow, setIceRow] = useState(4);
  const [juiceFill, setJuiceFill] = useState(0);
  const [juicePhase, setJuicePhase] = useState('idle');
  const [cupReplacing, setCupReplacing] = useState(false);
  const [mascotMood, setMascotMood] = useState('idle');
  const [mascotBlink, setMascotBlink] = useState(false);
  const [trophyCheer, setTrophyCheer] = useState(null);
  const [homeSettingsOpen, setHomeSettingsOpen] = useState(false);
  const [newGameConfirm, setNewGameConfirm] = useState(0);
  const [drinkPhase, setDrinkPhase] = useState('idle');
  const [settings, setSettings] = useState(() => loadSettings());
  const [preview, setPreview] = useState(null);
  const [clearBanner, setClearBanner] = useState(null);
  const [tutorialIndex, setTutorialIndex] = useState(() => (loadTutorialDone() ? -1 : 0));
  const tutorialIndexRef = useRef(loadTutorialDone() ? -1 : 0);
  const emotionRef = useRef(idleEmotion());
  const juiceFillRef = useRef(0);
  const moodTimer = useRef(null);
  const timerRef = useRef(null);
  const drinkTimer = useRef(null);
  const drinkRun = useRef(0);
  const drinkBusy = useRef(false);
  const juiceAnimRef = useRef({ filledCup: false });
  const overlaySeq = useRef(0);
  const runRef = useRef(0);
  const sessionRef = useRef(null);
  const busyRef = useRef(false);
  const actionLock = useRef(false);
  const bombModeRef = useRef('idle');
  const pistolModeRef = useRef('idle');
  const itemDrag = useRef(null);
  const skipItemClick = useRef(false);
  const detonateRef = useRef(null);
  const shootRef = useRef(null);
  const debugHoldSave = useRef(false);
  sessionRef.current = session;
  tutorialIndexRef.current = tutorialIndex;
  motionSettings = settings;
  busyRef.current = busy;
  bombModeRef.current = bombMode;
  pistolModeRef.current = pistolMode;

  useEffect(() => () => {
    runRef.current += 1;
    clearTimeout(timerRef.current);
    clearTimeout(popupTimer.current);
    clearTimeout(hintTimer.current);
    clearTimeout(moodTimer.current);
    clearTimeout(drinkTimer.current);
  }, []);

  useEffect(() => {
    applyAudioSettings(settings);
  }, [settings]);

  useEffect(() => {
    const blink = setInterval(() => {
      setMascotBlink(true);
      setTimeout(() => setMascotBlink(false), 180);
    }, 3200);
    return () => clearInterval(blink);
  }, []);

  function updateSettings(patch) {
    const next = saveSettings({ ...settings, ...patch });
    setSettings(next);
    applyAudioSettings(next);
  }

  function finishTutorial() {
    saveTutorialDone(true);
    setTutorialIndex(-1);
  }

  function advanceTutorial() {
    const next = nextTutorialIndex(tutorialIndexRef.current);
    if (next >= 3) finishTutorial();
    else setTutorialIndex(next);
  }

  function noteTutorial(stepId) {
    const current = tutorialIndexRef.current;
    if (current < 0) return;
    const step = tutorialStep(current);
    if (!step || step.id !== stepId) return;
    advanceTutorial();
  }

  useEffect(() => {
    if (screen !== 'play' || !session || session.mode === 'test') return;
    if (session.moves <= EndlessModeConfig.lowMovesWarning && mascotMood === 'idle') {
      applyEmotion('low-moves', 2400);
    }
  }, [screen, session, mascotMood]);

  useEffect(() => {
    function onMove(event) {
      const drag = itemDrag.current;
      const current = sessionRef.current;
      if (pistolModeRef.current === 'armed' && !drag) {
        const cell = cellFromPoint(event.clientX, event.clientY);
        if (current && cell && current.fruits[cell.y]?.[cell.x]) setPistolHover(cell);
        else setPistolHover(null);
      }
      if (!drag) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > DRAG_THRESHOLD) {
        drag.moved = true;
        setSelection([]);
        setDragKind(drag.type);
        if (drag.type === 'bomb') {
          setBombMode('dragging');
          bombModeRef.current = 'dragging';
        } else {
          setPistolMode('dragging');
          pistolModeRef.current = 'dragging';
        }
      }
      if (!drag.moved) return;
      setDragPos({ x: event.clientX, y: event.clientY });
      const cell = cellFromPoint(event.clientX, event.clientY);
      if (drag.type === 'bomb') {
        if (current && isValidBombCell(current.mask, cell)) setBlastHover(cell);
        else setBlastHover(null);
      } else if (current && cell && current.fruits[cell.y]?.[cell.x]) {
        setPistolHover(cell);
      } else {
        setPistolHover(null);
      }
    }

    function onUp(event) {
      const drag = itemDrag.current;
      if (!drag) return;
      itemDrag.current = null;
      if (!drag.moved) {
        setDragPos(null);
        setBlastHover(null);
        return;
      }
      skipItemClick.current = true;
      const cell = cellFromPoint(event.clientX, event.clientY);
      const current = sessionRef.current;
      clearAimFx();
      if (drag.type === 'bomb' && current && isValidBombCell(current.mask, cell)) {
        detonateRef.current?.(cell.x, cell.y);
        return;
      }
      if (drag.type === 'pistol' && current && cell && current.fruits[cell.y]?.[cell.x]) {
        shootRef.current?.(cell.x, cell.y);
        return;
      }
      setBombMode('idle');
      bombModeRef.current = 'idle';
      setPistolMode('idle');
      pistolModeRef.current = 'idle';
    }

    function onKey(event) {
      if (event.key !== 'Escape') return;
      cancelArmedItems();
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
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

  function clearAimFx() {
    itemDrag.current = null;
    setDragPos(null);
    setDragKind(null);
    setBlastHover(null);
    setPistolHover(null);
  }

  function cancelArmedItems() {
    clearAimFx();
    setBombMode('idle');
    bombModeRef.current = 'idle';
    setPistolMode('idle');
    pistolModeRef.current = 'idle';
    setSelection([]);
    setTriangle(null);
    clearHint();
  }

  function lockBoard() {
    busyRef.current = true;
    actionLock.current = true;
    setBusy(true);
  }

  function unlockBoard() {
    busyRef.current = false;
    actionLock.current = false;
    setBusy(false);
    setBombMode('idle');
    bombModeRef.current = 'idle';
    setPistolMode('idle');
    pistolModeRef.current = 'idle';
  }

  const selectedKeys = useMemo(
    () => new Set(selection.map(cellKey)),
    [selection]
  );

  const rangeKeys = useMemo(() => {
    if (!session || !blastHover) return new Set();
    return new Set(bombCells(session.mask, blastHover).map(cellKey));
  }, [session, blastHover]);

  const pistolKeys = useMemo(() => {
    if (!session || !pistolHover) return new Set();
    const kind = session.fruits[pistolHover.y]?.[pistolHover.x];
    return new Set(pistolTargets(session.mask, session.fruits, kind).map(cellKey));
  }, [session, pistolHover]);

  const candidateKeys = useMemo(() => {
    if (!session || selection.length !== 2) return new Set();
    return new Set(candidateThirdCells(session.mask, session.fruits, session.ice, selection).map(cellKey));
  }, [session, selection]);

  const previewKeys = useMemo(() => {
    if (!preview?.ok) return new Set();
    return new Set((preview.eliminated || []).map(cellKey));
  }, [preview]);

  const aimPreview = useMemo(() => {
    if (!session) return null;
    if (blastHover) return previewBomb(session.mask, session.fruits, session.ice, blastHover);
    if (pistolHover) return previewPistol(session.mask, session.fruits, session.ice, pistolHover);
    return preview?.ok ? preview : null;
  }, [session, blastHover, pistolHover, preview]);

  function showBoard(nextSession) {
    setSession(nextSession);
    sessionRef.current = nextSession;
    setPieces(piecesFromGrid(nextSession.fruits));
    setPhase('idle');
  }

  function applyEmotion(event, ms = 1400) {
    const next = nextEmotion(emotionRef.current, event);
    emotionRef.current = next;
    setMascotMood(next.mood);
    clearTimeout(moodTimer.current);
    if (next.rank < 80 && next.mood !== 'idle') {
      moodTimer.current = setTimeout(() => {
        emotionRef.current = idleEmotion();
        setMascotMood('idle');
      }, ms);
    }
  }

  function reactMascot(mood, ms = 1400) {
    const event = mood === 'clap' ? 'trophy'
      : mood === 'excited' ? 'item'
      : mood === 'surprise' ? 'large-clear'
      : mood === 'encourage' ? 'low-moves'
      : mood === 'comfort' ? 'fail'
      : mood === 'happy' ? 'drink-notice'
      : 'clear';
    applyEmotion(event, ms);
  }

  function rememberScore(nextSession) {
    if (!nextSession || nextSession.mode === 'test' || debugHoldSave.current) return nextSession;
    const result = awardSessionTrophies(nextSession);
    const marked = { ...nextSession, awardedTrophies: result.awardedTrophies };
    setRecords(result.records);
    patchSaveAwards(result.awardedTrophies);
    if (result.gained.length) {
      setTrophyCheer({ id: nextOverlayId(), tiers: result.gained });
      reactMascot('clap', 1800);
      playSound('trophy');
      setTimeout(() => setTrophyCheer(null), 1800);
    }
    return marked;
  }

  function waitDrink(ms) {
    return new Promise((resolve) => {
      let left = ms;
      let last = Date.now();
      const tick = () => {
        const now = Date.now();
        if (!window.__fruitDrinkHold) left -= (now - last) / Math.max(0.35, scaledMs(1000, motionSettings) / 1000);
        last = now;
        if (left <= 0) resolve();
        else drinkTimer.current = setTimeout(tick, 32);
      };
      drinkTimer.current = setTimeout(tick, 32);
    });
  }

  function syncJuice(nextSession) {
    const juice = normalizeJuice(nextSession?.juice);
    juiceFillRef.current = juice;
    setJuiceFill(juice);
    return nextSession;
  }

  async function runDrinkCycle(runId) {
    if (drinkBusy.current) return;
    drinkBusy.current = true;
    const drinkId = drinkRun.current + 1;
    drinkRun.current = drinkId;
    try {
      while (drinkRun.current === drinkId && runRef.current === runId) {
        const current = sessionRef.current;
        if (!current || current.mode === 'test' || normalizePendingRewards(current.pendingJuiceRewards) <= 0) break;
        setDrinkPhase('notice');
        setCupReplacing(false);
        applyEmotion('drink-notice', 1600);
        setJuiceFill(juiceCapacity());
        juiceFillRef.current = juiceCapacity();
        playSound('drink');
        await waitDrink(DRINK_NOTICE_MS);
        if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        setDrinkPhase('lean');
        applyEmotion('drink-lean');
        await waitDrink(DRINK_LEAN_MS);
        if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        setDrinkPhase('grip');
        applyEmotion('drink-grip');
        await waitDrink(DRINK_GRIP_MS);
        if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        setDrinkPhase('pickup');
        applyEmotion('drink-pickup');
        await waitDrink(DRINK_PICKUP_MS);
        if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        setDrinkPhase('drink');
        applyEmotion('drink-sip');
        const sipSteps = 8;
        for (let step = 1; step <= sipSteps; step += 1) {
          const remain = Math.round(juiceCapacity() * (1 - step / (sipSteps - 1)));
          setJuiceFill(Math.max(0, remain));
          juiceFillRef.current = Math.max(0, remain);
          await waitDrink(Math.round(DRINK_SIP_MS / sipSteps));
          if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        }
        setJuiceFill(0);
        juiceFillRef.current = 0;
        if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        setDrinkPhase('satisfied');
        applyEmotion('drink-satisfied');
        const claimed = claimJuiceReward(sessionRef.current, Math.random);
        if (claimed.claimed) {
          const scored = rememberScore(claimed.session);
          sessionRef.current = scored;
          setSession(scored);
          showPopup(`+${EndlessModeConfig.juiceDrinkScore}`, 'gain');
          if (claimed.item) {
            setHeldReward(claimed.item);
            reactMascot('excited', 900);
          }
        }
        await waitDrink(DRINK_SATISFIED_MS);
        if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        setDrinkPhase('return');
        applyEmotion('drink-return');
        await waitDrink(DRINK_RETURN_MS);
        if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        setDrinkPhase('idle');
        emotionRef.current = idleEmotion();
        setMascotMood('idle');
        setCupReplacing(false);
        syncJuice(sessionRef.current);
        if (claimed.claimed && claimed.item) {
          setDropFly({ id: nextOverlayId(), item: claimed.item, ...itemFlyPath(claimed.item) });
          await waitDrink(FLY_MS);
          if (drinkRun.current !== drinkId || runRef.current !== runId) return;
        }
        setDropFly(null);
        setHeldReward(null);
      }
    } finally {
      if (drinkRun.current === drinkId) {
        drinkBusy.current = false;
        setDrinkPhase('idle');
        emotionRef.current = idleEmotion();
        setMascotMood('idle');
        setHeldReward(null);
        setCupReplacing(false);
        syncJuice(sessionRef.current);
        if (
          runRef.current === runId
          && sessionRef.current?.mode !== 'test'
          && normalizePendingRewards(sessionRef.current?.pendingJuiceRewards) > 0
        ) {
          runDrinkCycle(runId);
        }
      }
    }
  }

  function rememberClearedJuice(session, clearedCount) {
    const beforePending = normalizePendingRewards(session?.pendingJuiceRewards);
    const juiced = addClearedJuice(session, clearedCount);
    juiceAnimRef.current = {
      filledCup: normalizePendingRewards(juiced.pendingJuiceRewards) > beforePending,
    };
    sessionRef.current = juiced;
    setSession(juiced);
    return juiced;
  }

  async function playJuice(clearedCount, runId) {
    if (clearedCount <= 0) return;
    setPhase('gather');
    setJuicePhase('gather');
    await wait(timerRef, GATHER_MS);
    if (runRef.current !== runId) return;
    setPhase('blend');
    setJuicePhase('blend');
    await wait(timerRef, BLEND_MS);
    if (runRef.current !== runId) return;
    const juiced = sessionRef.current;
    const filledCup = Boolean(juiceAnimRef.current?.filledCup);
    juiceAnimRef.current = { filledCup: false };
    setPhase('pour');
    setJuicePhase('pour');
    playSound('pour');
    juiceFillRef.current = filledCup ? juiceCapacity() : juiced.juice;
    setJuiceFill(juiceFillRef.current);
    await wait(timerRef, POUR_MS);
    if (runRef.current !== runId) return;
    if (!filledCup) syncJuice(juiced);
    setJuicePhase('idle');
    if (juiced.mode !== 'test' && normalizePendingRewards(juiced.pendingJuiceRewards) > 0) {
      runDrinkCycle(runId);
    } else if (filledCup) {
      syncJuice(juiced);
    }
  }

  function finishIfOver(nextSession) {
    if (!nextSession?.gameOver) return false;
    const marked = rememberScore(nextSession);
    if (!debugHoldSave.current) writeRecords(marked);
    if (!debugHoldSave.current) clearSave();
    setRecords(loadRecords());
    showBoard(marked);
    setMascotMood('comfort');
    setScreen('over');
    return true;
  }

  async function animateSettle(baseSession, runId) {
    const gravity = planGravity(baseSession.mask, baseSession.fruits, baseSession.ice);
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
    setPhase('drop');
    setPieces(piecesFromGrid(refill.fruits).map((piece) => (
      gravity.fruits[piece.y][piece.x]
        ? piece
        : { ...piece, id: `drop-${piece.x},${piece.y}`, fromY: -1.4 }
    )));
    await wait(timerRef, DROP_MS);
    if (runRef.current !== runId) return null;
    return { ...baseSession, fruits: refill.fruits };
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
    const beforeResolve = next;
    const resolved = resolveNoMoves(next, Math.random);
    next = resolved.session;
    if (resolved.medkitReleased) {
      await playMedkitRelease(beforeResolve, next, runId);
      if (runRef.current !== runId) return null;
    }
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
    setShot(null);
    setDropFly(null);
    setMoveFloat(null);
    setHealFx(false);
    clearAimFx();
    unlockBoard();
    return next;
  }

  async function settleAndMaybeShuffle(baseSession, options = {}) {
    const runId = runRef.current;
    const settled = await animateSettle(baseSession, runId);
    if (!settled) return;
    if (settled.mode === 'test') {
      showBoard(settled);
      setSelection([]);
      setTriangle(null);
      setHint(false);
      setClearedKeys(new Set());
      setBlast(null);
      setShot(null);
      clearAimFx();
      unlockBoard();
      return;
    }
    await afterEndlessSettle(settled, runId, options);
  }

  async function openSession(nextSession) {
    const runId = runRef.current + 1;
    runRef.current = runId;
    cancelArmedItems();
    setClearedKeys(new Set());
    setSettingsOpen(false);
    setPopup(null);
    setBlast(null);
    setShot(null);
    setBanner(null);
    setDropFly(null);
    setHeldReward(null);
    setMoveFloat(null);
    setHealFx(false);
    setTestEditing(nextSession.mode === 'test');
    const startJuice = normalizeJuice(nextSession.juice);
    setJuiceFill(startJuice);
    juiceFillRef.current = startJuice;
    setJuicePhase('idle');
    setCupReplacing(false);
    setDrinkPhase('idle');
    debugHoldSave.current = false;
    drinkBusy.current = false;
    drinkRun.current += 1;
    clearTimeout(drinkTimer.current);
    setTrophyCheer(null);
    setMascotMood('idle');
    setHomeSettingsOpen(false);
    setScreen('play');
    let ready = { ...cloneSession(nextSession), items: normalizeItems(nextSession.items) };
    if (ready.mode !== 'test') ready = rememberScore(ready);
    lockBoard();
    showBoard(ready);
    if (ready.mode !== 'test' && ready.moves <= 0) {
      const beforeRelease = ready;
      const released = autoReleaseMedkit(ready, Math.random);
      if (released.released) {
        await playMedkitRelease(beforeRelease, released.session, runId);
        if (runRef.current !== runId) return;
        ready = released.session;
      }
    }
    if (ready.mode !== 'test' && (ready.moves <= 0 || !hasValidTriangle(ready.mask, ready.fruits, ready.ice))) {
      const beforeResolve = ready;
      const resolved = resolveNoMoves(ready, Math.random);
      if (runRef.current !== runId) return;
      if (resolved.medkitReleased) {
        await playMedkitRelease(beforeResolve, resolved.session, runId);
        if (runRef.current !== runId) return;
      }
      if (finishIfOver(resolved.session)) return;
      showBoard(resolved.session);
      ready = resolved.session;
      if (resolved.session.noMoves) setBanner({ id: nextOverlayId(), text: 'No Available Moves' });
    }
    unlockBoard();
    if (ready.mode !== 'test' && normalizePendingRewards(ready.pendingJuiceRewards) > 0) {
      runDrinkCycle(runId);
    }
  }

  function goMenu() {
    runRef.current += 1;
    drinkRun.current += 1;
    drinkBusy.current = false;
    clearTimeout(drinkTimer.current);
    clearTimeout(timerRef.current);
    clearTimeout(hintTimer.current);
    busyRef.current = false;
    actionLock.current = false;
    setBusy(false);
    cancelArmedItems();
    setSettingsOpen(false);
    setClearedKeys(new Set());
    setPopup(null);
    setBlast(null);
    setShot(null);
    setBanner(null);
    setHealFx(false);
    setPhase('idle');
    setSaveAvailable(hasSave());
    setRecords(loadRecords());
    setJuicePhase('idle');
    setMascotMood('idle');
    setTrophyCheer(null);
    setHomeSettingsOpen(false);
    setNewGameConfirm(0);
    setDrinkPhase('idle');
    setScreen('menu');
  }

  function startEndless() {
    openSession(createEndlessSession());
  }

  function requestStart() {
    if (hasSave()) {
      setNewGameConfirm(1);
      return;
    }
    startEndless();
  }

  function cancelNewGame() {
    setNewGameConfirm(0);
  }

  function confirmNewGame() {
    if (newGameConfirm < 2) {
      setNewGameConfirm(2);
      return;
    }
    clearSave();
    setSaveAvailable(false);
    setNewGameConfirm(0);
    startEndless();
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
    openSession(sessionFromSave(save, { releaseMedkit: false }));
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
    setSession({ ...current, items: added.items });
    reactMascot('excited');
  }

  function toggleSelect(x, y) {
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current || current.gameOver) return;
    if (current.mode === 'test' && testEditing) {
      paintTestCell(x, y);
      return;
    }
    if (current.movesExhausted) return;
    if (bombModeRef.current === 'armed') {
      detonateBomb(x, y);
      return;
    }
    if (pistolModeRef.current === 'armed') {
      shootPistol(x, y);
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
    playSound('select');
    if (next.length < 3) {
      setPreview(null);
      setTriangle(next.length === 2 ? next : null);
      return;
    }
    resolveSelection(next);
  }

  async function resolveSelection(nextSelection) {
    const current = sessionRef.current;
    const result = evaluateSelection(current.mask, current.fruits, nextSelection, current.ice);
    if (!result.ok) {
      showPopup('失败', 'fail');
      playSound('fail');
      setTriangle(null);
      setPreview(null);
      setHint(false);
      lockBoard();
      const runId = runRef.current;
      await wait(timerRef, 900);
      if (runRef.current !== runId) return;
      setSelection([]);
      unlockBoard();
      return;
    }

    const runId = runRef.current;
    lockBoard();
    clearHint();
    cancelArmedItems();
    const shown = previewTriangle(current.mask, current.fruits, current.ice, nextSelection);
    setPreview(shown);
    setTriangle(nextSelection);
    noteTutorial('select');
    noteTutorial('preview');
    setClearedKeys(new Set(result.eliminated.map(cellKey)));
    await wait(timerRef, PREVIEW_MS);
    if (runRef.current !== runId) return;
    setPhase('slice');
    playSound('clear');
    const gained = result.score;
    if (gained > 0) showPopup(`+${gained}`, 'gain');
    if (shouldShowClearBanner(result.eliminated.length)) {
      setClearBanner({ id: nextOverlayId(), text: clearFeedbackTier(result.eliminated.length).label });
    }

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
          ? { ...stats.itemsGained, [drop.dropped]: (stats.itemsGained[drop.dropped] || 0) + 1 }
          : stats.itemsGained,
      };
      if (refund > 0) setMoveFloat({ id: nextOverlayId(), text: `+${refund} Moves` });
      if (drop.dropped) {
        setDropFly({ id: nextOverlayId(), item: drop.dropped, ...itemFlyPath(drop.dropped) });
        playSound('item');
        reactMascot('excited');
      }
    }

    const scoredNow = rememberScore({
      ...current,
      ice,
      items,
      moves,
      stats,
      triangleClears: current.mode === 'test' ? current.triangleClears : current.triangleClears + 1,
      protectedIce,
      score: current.score + gained,
    });
    rememberClearedJuice(scoredNow, result.eliminated.length);
    if (result.eliminated.length >= 12) {
      reactMascot('surprise', 700);
      moodTimer.current = setTimeout(() => reactMascot('clap', 1100), 700);
    } else {
      reactMascot('smile');
    }

    await wait(timerRef, SLICE_MS);
    if (runRef.current !== runId) return;
    if (drop.dropped) await wait(timerRef, FLY_MS);
    await playJuice(result.eliminated.length, runId);
    if (runRef.current !== runId) return;

    const cleared = clearCells(current.fruits, result.eliminated);
    setClearedKeys(new Set());
    setTriangle(null);
    setPieces(piecesFromGrid(cleared));
    const scoredSession = {
      ...sessionRef.current,
      fruits: cleared,
    };
    sessionRef.current = scoredSession;
    setSession(scoredSession);
    setPreview(null);
    setClearBanner(null);
    await settleAndMaybeShuffle(scoredSession, { triangleClear: current.mode !== 'test' });
  }

  function useMagnifier() {
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current || current.gameOver) return;
    if (itemCount(current.items, 'magnifier') <= 0) return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    cancelArmedItems();
    const found = previewMagnifier(current.mask, current.fruits, current.ice);
    if (!found.ok) {
      showPopup('没有可提示的三角形', 'fail');
      return;
    }
    const next = current.mode === 'test' ? { ...current, items: spendItem(current.items, 'magnifier').items } : spendMagnifier(current);
    setSession(next);
    setSelection([]);
    setTriangle(found.vertices);
    setPreview(found);
    noteTutorial('items');
    setHint(true);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => {
      setHint(false);
      setTriangle(null);
      setPreview(null);
    }, HINT_MS);
  }

  async function playMedkitRelease(before, after, runId) {
    lockBoard();
    setPhase('heal');
    setHealFx(true);
    playSound('medkit');
    setMoveFloat({ id: nextOverlayId(), text: `+${EndlessModeConfig.medkitMoveGain}步`, nearMoves: true });
    showBoard({ ...after, fruits: before.fruits, moves: before.moves, items: before.items });
    await wait(timerRef, Math.round(EndlessModeConfig.medkitAnimationMs / 2));
    if (runRef.current !== runId) return;
    setPhase('refresh');
    setPieces(piecesFromGrid(after.fruits));
    showBoard({ ...after, fruits: before.fruits });
    setPhase('refresh');
    setPieces(piecesFromGrid(after.fruits));
    await wait(timerRef, Math.round(EndlessModeConfig.medkitAnimationMs / 2));
    if (runRef.current !== runId) return;
    setHealFx(false);
    setMoveFloat(null);
    showBoard(after);
  }

  async function useMedkit() {
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current || current.gameOver) return;
    if (itemCount(current.items, 'medkit') <= 0) return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    cancelArmedItems();
    lockBoard();
    const runId = runRef.current;
    setPhase('heal');
    setHealFx(true);
    const outcome = applyMedkit(current, Math.random);
    if (!outcome.ok) {
      showPopup('医疗箱无法刷新棋盘', 'fail');
      setHealFx(false);
      setPhase('idle');
      unlockBoard();
      return;
    }
    if (current.mode !== 'test') {
      setMoveFloat({ id: nextOverlayId(), text: `+${outcome.gain}步`, nearMoves: true });
    }
    await wait(timerRef, Math.round(EndlessModeConfig.medkitAnimationMs / 2));
    if (runRef.current !== runId) return;
    setPhase('refresh');
    setPieces(piecesFromGrid(outcome.session.fruits));
    showBoard({ ...outcome.session, fruits: current.fruits });
    setPhase('refresh');
    setPieces(piecesFromGrid(outcome.session.fruits));
    await wait(timerRef, Math.round(EndlessModeConfig.medkitAnimationMs / 2));
    if (runRef.current !== runId) return;
    setHealFx(false);
    setMoveFloat(null);
    if (finishIfOver(outcome.session)) return;
    showBoard(outcome.session);
    setBanner(outcome.session.noMoves ? { id: nextOverlayId(), text: 'No Available Moves' } : null);
    unlockBoard();
  }

  function onMagnifierClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    useMagnifier();
  }

  function onMedkitClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    useMedkit();
  }

  function onBombClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current || current.gameOver || current.movesExhausted) return;
    if (itemCount(current.items, 'bomb') <= 0) return;
    if (bombModeRef.current === 'dragging' || bombModeRef.current === 'exploding') return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    setSelection([]);
    clearHint();
    setTriangle(null);
    setPistolMode('idle');
    pistolModeRef.current = 'idle';
    setPistolHover(null);
    const nextMode = bombModeRef.current === 'armed' ? 'idle' : 'armed';
    bombModeRef.current = nextMode;
    setBombMode(nextMode);
    if (nextMode !== 'armed') clearAimFx();
  }

  function onPistolClick() {
    if (skipItemClick.current) {
      skipItemClick.current = false;
      return;
    }
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current || current.gameOver || current.movesExhausted) return;
    if (itemCount(current.items, 'pistol') <= 0) return;
    if (pistolModeRef.current === 'dragging' || pistolModeRef.current === 'shooting') return;
    if (current.mode === 'test' && testEditing) setTestEditing(false);
    setSelection([]);
    clearHint();
    setTriangle(null);
    setBombMode('idle');
    bombModeRef.current = 'idle';
    clearAimFx();
    const nextMode = pistolModeRef.current === 'armed' ? 'idle' : 'armed';
    pistolModeRef.current = nextMode;
    setPistolMode(nextMode);
  }

  function onBombPointerDown(event) {
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current || current.gameOver || current.movesExhausted) return;
    if (itemCount(current.items, 'bomb') <= 0) return;
    if (bombModeRef.current === 'exploding') return;
    setPistolMode('idle');
    pistolModeRef.current = 'idle';
    itemDrag.current = { type: 'bomb', x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onPistolPointerDown(event) {
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current || current.gameOver || current.movesExhausted) return;
    if (itemCount(current.items, 'pistol') <= 0) return;
    if (pistolModeRef.current === 'shooting') return;
    setBombMode('idle');
    bombModeRef.current = 'idle';
    itemDrag.current = { type: 'pistol', x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  async function detonateBomb(x, y) {
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current) return;
    if (itemCount(current.items, 'bomb') <= 0) return;
    if (!isValidBombCell(current.mask, { x, y })) return;
    const runId = runRef.current;
    const blasted = applyBomb(current.mask, current.fruits, current.ice, { x, y });
    const spent = spendItem(current.items, 'bomb');
    if (!spent.spent) return;
    noteTutorial('items');
    const moves = current.moves;
    lockBoard();
    clearHint();
    clearAimFx();
    setSelection([]);
    setTriangle(null);
    setPistolMode('idle');
    pistolModeRef.current = 'idle';
    setBombMode('exploding');
    bombModeRef.current = 'exploding';
    setClearedKeys(new Set(blasted.eliminated.map(cellKey)));
    setBlast({ x, y, keys: new Set(blasted.cells.map(cellKey)) });
    setPhase('explode');
    playSound('bomb');
    if (blasted.score > 0) showPopup(`+${blasted.score}`, 'gain');
    const stats = current.stats
      ? {
        ...current.stats,
        fruitCleared: current.stats.fruitCleared + blasted.eliminated.length,
        largestClear: Math.max(current.stats.largestClear, blasted.eliminated.length),
        highestSingleScore: Math.max(current.stats.highestSingleScore, blasted.score),
        itemsUsed: { ...current.stats.itemsUsed, bomb: (current.stats.itemsUsed.bomb || 0) + 1 },
        movesSpent: current.stats.movesSpent,
      }
      : current.stats;
    const scoredBomb = rememberScore({
      ...current,
      items: spent.items,
      moves,
      stats,
      score: current.score + blasted.score,
    });
    rememberClearedJuice(scoredBomb, blasted.eliminated.length);
    await wait(timerRef, EXPLODE_MS);
    if (runRef.current !== runId) return;
    await playJuice(blasted.eliminated.length, runId);
    if (runRef.current !== runId) return;
    setClearedKeys(new Set());
    setBlast(null);
    setPieces(piecesFromGrid(blasted.fruits));
    const next = {
      ...sessionRef.current,
      fruits: blasted.fruits,
      ice: blasted.ice,
      protectedIce: [],
    };
    sessionRef.current = next;
    setSession(next);
    await settleAndMaybeShuffle(next, { triangleClear: false });
  }

  async function shootPistol(x, y) {
    const current = sessionRef.current;
    if (!current || busyRef.current || actionLock.current) return;
    if (itemCount(current.items, 'pistol') <= 0) return;
    const shotResult = applyPistol(current.mask, current.fruits, current.ice, { x, y });
    if (!shotResult.ok || shotResult.eliminated.length === 0) return;
    const spent = spendItem(current.items, 'pistol');
    if (!spent.spent) return;
    noteTutorial('items');
    const locked = shotResult.cells.map((cell) => ({ ...cell }));
    const moves = current.moves;
    const runId = runRef.current;
    lockBoard();
    clearHint();
    clearAimFx();
    setSelection([]);
    setTriangle(null);
    setBombMode('idle');
    bombModeRef.current = 'idle';
    setPistolMode('shooting');
    pistolModeRef.current = 'shooting';
    setClearedKeys(new Set(locked.map(cellKey)));
    setShot({ x, y, keys: new Set(locked.map(cellKey)) });
    setPhase('shoot');
    playSound('pistol');
    if (shotResult.score > 0) showPopup(`+${shotResult.score}`, 'gain');
    const stats = current.stats
      ? {
        ...current.stats,
        fruitCleared: current.stats.fruitCleared + shotResult.eliminated.length,
        largestClear: Math.max(current.stats.largestClear, shotResult.eliminated.length),
        highestSingleScore: Math.max(current.stats.highestSingleScore, shotResult.score),
        itemsUsed: { ...current.stats.itemsUsed, pistol: (current.stats.itemsUsed.pistol || 0) + 1 },
        movesSpent: current.stats.movesSpent,
      }
      : current.stats;
    const scoredShot = rememberScore({
      ...current,
      items: spent.items,
      moves,
      stats,
      score: current.score + shotResult.score,
    });
    rememberClearedJuice(scoredShot, shotResult.eliminated.length);
    await wait(timerRef, EndlessModeConfig.pistolAnimationMs);
    if (runRef.current !== runId) return;
    await playJuice(shotResult.eliminated.length, runId);
    if (runRef.current !== runId) return;
    setClearedKeys(new Set());
    setShot(null);
    setPieces(piecesFromGrid(shotResult.fruits));
    const next = {
      ...sessionRef.current,
      fruits: shotResult.fruits,
      ice: shotResult.ice,
      protectedIce: [],
    };
    sessionRef.current = next;
    setSession(next);
    await settleAndMaybeShuffle(next, { triangleClear: false });
  }

  function handleSaveAndExit() {
    const current = sessionRef.current;
    if (!debugHoldSave.current && current?.mode === 'endless' && !current.gameOver) {
      writeSave(cloneSession(current));
    }
    setSaveAvailable(hasSave());
    goMenu();
  }

  function applyDebug(action) {
    const current = sessionRef.current;
    if (!IS_DEV || !current || busyRef.current || actionLock.current) return;
    debugHoldSave.current = true;
    let next = current;
    if (action === 'juice') next = { ...current, juice: Math.max(0, EndlessModeConfig.juiceCapacity - 1), pendingJuiceRewards: 0 };
    if (action === 'drink') next = { ...current, juice: 0, pendingJuiceRewards: Math.max(1, current.pendingJuiceRewards || 0) };
    if (action === 'moves') next = { ...current, moves: 1 };
    if (action === 'medkit') next = { ...current, items: addItem(current.items, 'medkit').items };
    if (action === 'bomb') next = { ...current, items: addItem(current.items, 'bomb').items };
    if (action === 'pistol') next = { ...current, items: addItem(current.items, 'pistol').items };
    if (action === 'score') next = { ...current, score: (Number(current.score) || 0) + 100000 };
    sessionRef.current = next;
    setSession(next);
    setPieces(piecesFromGrid(next.fruits));
    syncJuice(next);
    if (action === 'drink' && next.mode !== 'test') {
      setDebugOpen(false);
      runDrinkCycle(runRef.current);
    }
  }

  detonateRef.current = detonateBomb;
  shootRef.current = shootPistol;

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
    juice: session.juice || 0,
    pending: session.pendingJuiceRewards || 0,
    moves: session.moves,
    score: session.score,
    held: debugHoldSave.current,
  } : null;

  return (
    <div
      className={`game-root ${settingsClassName(settings)}`.trim()}
      style={{ '--kitchen-bg': `url(${kitchenBg})` }}
      onPointerDown={() => {
        unlockAudio();
        startMusic();
      }}
    >
      <div className="phone-shell">
        {screen === 'menu' && (
          <MenuScreen
            saveAvailable={saveAvailable}
            mascotBlink={mascotBlink}
            settingsOpen={homeSettingsOpen}
            newGameConfirm={newGameConfirm}
            onContinue={continueGame}
            onStart={requestStart}
            onCancelNewGame={cancelNewGame}
            onConfirmNewGame={confirmNewGame}
            onTrophy={() => setScreen('trophy')}
            onOpenSettings={() => setHomeSettingsOpen(true)}
            onCloseSettings={() => setHomeSettingsOpen(false)}
            onTest={startTest}
            onExit={handleExitGame}
            settings={settings}
            onChangeSettings={updateSettings}
            onReplayTutorial={() => {
              saveTutorialDone(false);
              setTutorialIndex(0);
              setHomeSettingsOpen(false);
            }}
          />
        )}
        {screen === 'trophy' && (
          <TrophyRoomScreen
            records={records}
            mascotMood={mascotMood}
            mascotBlink={mascotBlink}
            onBack={() => setScreen('menu')}
          />
        )}
        {screen === 'play' && session && (
          <PlayScreen
            session={session}
            pieces={pieces}
            phase={phase}
            selectedKeys={selectedKeys}
            clearedKeys={clearedKeys}
            triangle={triangle}
            hint={hint}
            candidateKeys={candidateKeys}
            previewKeys={previewKeys}
            preview={preview}
            aimPreview={aimPreview}
            clearBanner={clearBanner}
            tutorialIndex={tutorialIndex}
            onAdvanceTutorial={advanceTutorial}
            onSkipTutorial={finishTutorial}
            popup={popup}
            busy={busy}
            bombMode={bombMode}
            pistolMode={pistolMode}
            dragPos={dragPos}
            dragKind={dragKind}
            rangeKeys={rangeKeys}
            pistolKeys={pistolKeys}
            blast={blast}
            shot={shot}
            moveFloat={moveFloat}
            dropFly={dropFly}
            heldReward={heldReward}
            banner={banner}
            healFx={healFx}
            debugOpen={debugOpen}
            debugStats={debugStats}
            settingsOpen={settingsOpen}
            testEditing={testEditing}
            testTool={testTool}
            iceRow={iceRow}
            juiceFill={juiceFill}
            juicePhase={juicePhase}
            cupReplacing={cupReplacing}
            drinkPhase={drinkPhase}
            mascotMood={mascotMood}
            mascotBlink={mascotBlink}
            trophyCheer={trophyCheer}
            onToggle={toggleSelect}
            onHoverCell={(cell) => {
              if (pistolModeRef.current === 'armed' || pistolModeRef.current === 'dragging') setPistolHover(cell);
            }}
            onMagnifierClick={onMagnifierClick}
            onBombClick={onBombClick}
            onPistolClick={onPistolClick}
            onMedkitClick={onMedkitClick}
            onBombPointerDown={onBombPointerDown}
            onPistolPointerDown={onPistolPointerDown}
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
            onDebugAction={applyDebug}
            debugTools={IS_DEV}
            settings={settings}
            onChangeSettings={updateSettings}
            onReplayTutorial={() => {
              saveTutorialDone(false);
              setTutorialIndex(0);
              setSettingsOpen(false);
            }}
          />
        )}
        {screen === 'over' && session && (
          <GameOverScreen
            session={session}
            onRestart={startEndless}
            onMenu={goMenu}
          />
        )}
        {screen === 'exited' && (
          <section className="kitchen-screen center-panel">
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

function drinkHoldSrc(drinkPhase, juiceFill) {
  if (drinkPhase === 'pickup') return CHILD_ART.holdPickup;
  if (drinkPhase === 'drink') {
    const ratio = juiceFillRatio(juiceFill);
    if (ratio > 0.62) return CHILD_ART.holdDrink;
    if (ratio > 0.32) return CHILD_ART.holdDrinkHalf;
    if (ratio > 0.08) return CHILD_ART.holdDrinkLow;
    return CHILD_ART.holdDrinkEmpty;
  }
  if (drinkPhase === 'satisfied') return CHILD_ART.holdSatisfied;
  if (drinkPhase === 'return') return CHILD_ART.holdReturn;
  return null;
}

function mascotSrc(mood, blink, pose, drinkPhase, juiceFill = 0) {
  if (drinkPhase === 'notice') return CHILD_ART.happy;
  if (drinkPhase === 'lean') return CHILD_ART.leanRight;
  if (drinkPhase === 'grip') return CHILD_ART.pickup;
  const hold = drinkHoldSrc(drinkPhase, juiceFill);
  if (hold) return hold;
  if (pose === 'lean') return CHILD_ART.leanRight;
  if (pose === 'standLeft') return blink ? CHILD_ART.standLeft : CHILD_ART.standLeft;
  if (mood === 'smile') return CHILD_ART.smile;
  if (mood === 'surprise') return CHILD_ART.surprise;
  if (mood === 'clap') return CHILD_ART.clap;
  if (mood === 'happy') return CHILD_ART.happy;
  if (mood === 'excited') return CHILD_ART.excited;
  if (mood === 'encourage') return CHILD_ART.encourage;
  if (mood === 'comfort') return CHILD_ART.comfort;
  return blink ? CHILD_ART.smile : CHILD_ART.stand;
}

function Mascot({ mood = 'idle', blink = false, pose = 'stand', drinkPhase = 'idle', juiceFill = 0, className = '' }) {
  return (
    <img
      className={`mascot ${className}`.trim()}
      src={mascotSrc(mood, blink, pose, drinkPhase, juiceFill)}
      alt=""
      draggable="false"
    />
  );
}

function SettingsFields({ settings, onChangeSettings, onReplayTutorial, showTutorial }) {
  return (
    <div className="settings-fields">
      <label className="setting-row">
        音乐
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={settings.musicVolume}
          onChange={(event) => onChangeSettings({ musicVolume: Number(event.target.value) })}
        />
      </label>
      <label className="setting-row">
        音效
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={settings.soundVolume}
          onChange={(event) => onChangeSettings({ soundVolume: Number(event.target.value) })}
        />
      </label>
      <label className="setting-check">
        <input
          type="checkbox"
          checked={settings.largeText}
          onChange={(event) => onChangeSettings({ largeText: event.target.checked })}
        />
        大字体
      </label>
      <label className="setting-check">
        <input
          type="checkbox"
          checked={settings.highContrast}
          onChange={(event) => onChangeSettings({ highContrast: event.target.checked })}
        />
        高对比
      </label>
      <label className="setting-check">
        <input
          type="checkbox"
          checked={settings.reducedMotion}
          onChange={(event) => onChangeSettings({ reducedMotion: event.target.checked })}
        />
        减少动画
      </label>
      <label className="setting-row">
        动画速度
        <select
          value={settings.animationSpeed}
          onChange={(event) => onChangeSettings({ animationSpeed: event.target.value })}
        >
          <option value="slow">慢</option>
          <option value="standard">标准</option>
          <option value="fast">快</option>
        </select>
      </label>
      {showTutorial && (
        <button type="button" className="btn ghost" onClick={onReplayTutorial}>再看教程</button>
      )}
    </div>
  );
}

function MenuScreen({
  saveAvailable,
  mascotBlink,
  settingsOpen,
  newGameConfirm,
  onContinue,
  onStart,
  onCancelNewGame,
  onConfirmNewGame,
  onTrophy,
  onOpenSettings,
  onCloseSettings,
  onTest,
  onExit,
  settings,
  onChangeSettings,
  onReplayTutorial,
}) {
  return (
    <section className="kitchen-screen home-screen">
      <h1>水果三角乐</h1>
      <div className="home-stage">
        <img className="home-juicer" src={juicerUrl} alt="" draggable="false" />
        <Mascot pose="standLeft" blink={mascotBlink} className="home-child" />
      </div>
      <div className="menu-actions">
        {saveAvailable && (
          <button type="button" className="btn primary start-btn" onClick={onContinue}>
            继续游戏
          </button>
        )}
        <button
          type="button"
          className={saveAvailable ? 'btn quiet new-game-btn' : 'btn primary start-btn'}
          onClick={onStart}
        >
          开始新游戏
        </button>
        <button type="button" className="btn ghost" onClick={onTrophy}>
          荣誉陈列室
        </button>
        <button type="button" className="btn ghost" onClick={onOpenSettings}>
          设置
        </button>
      </div>
      {newGameConfirm > 0 && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-game-confirm">
          <div className="modal-card" data-confirm-step={newGameConfirm}>
            <p id="new-game-confirm">
              {newGameConfirm === 1
                ? '开始新游戏将结束您当前的游戏，是否继续？'
                : '再次确认：开始新游戏会清除当前进度。确定继续吗？'}
            </p>
            <div className="menu-actions">
              <button type="button" className="btn primary" autoFocus onClick={onCancelNewGame}>取消</button>
              <button type="button" className="btn quiet" onClick={onConfirmNewGame}>继续</button>
            </div>
          </div>
        </div>
      )}
      {settingsOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>设置</h2>
            <SettingsFields
              settings={settings}
              onChangeSettings={onChangeSettings}
              onReplayTutorial={onReplayTutorial}
              showTutorial
            />
            <div className="menu-actions">
              <button type="button" className="btn accent" onClick={onTest}>测试模式</button>
              <button type="button" className="btn ghost" onClick={onExit}>退出游戏</button>
              <button type="button" className="btn primary" onClick={onCloseSettings}>返回</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function TrophyRoomScreen({ records, mascotMood, mascotBlink, onBack }) {
  const trophies = records.trophies || { bronze: 0, silver: 0, gold: 0 };
  return (
    <section className="kitchen-screen trophy-screen">
      <header className="trophy-top">
        <button type="button" className="btn small" onClick={onBack}>返回</button>
        <h1>荣誉陈列室</h1>
      </header>
      <p className="best-score-line">最高分 {formatGrouped(records.bestScore)}</p>
      <div className="trophy-stage">
        <div className="cabinet-wrap">
          <img className="cabinet-art" src={cabinetUrl} alt="" draggable="false" />
          <div className="trophy-shelves">
            {TROPHY_TIERS.map((tier) => {
              const count = trophies[tier.id] || 0;
              return (
                <div key={tier.id} className={`trophy-slot${count > 0 ? ' earned' : ' locked'}`}>
                  <img className={`trophy-metal trophy-${tier.id}`} src={TROPHY_ART[tier.id]} alt="" draggable="false" />
                  <strong>{tier.label}</strong>
                  <span className="trophy-count">x{formatGrouped(count)}</span>
                  {count <= 0 && <em>{tier.unlock}</em>}
                </div>
              );
            })}
          </div>
        </div>
        <Mascot mood={mascotMood === 'clap' ? 'clap' : 'idle'} blink={mascotBlink} pose={mascotMood === 'clap' ? 'stand' : 'standLeft'} className="trophy-child" />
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

function GameOverScreen({ session, onRestart, onMenu }) {
  return (
    <section className="kitchen-screen center-panel over-screen">
      <Mascot mood="comfort" className="over-child" />
      <div className="over-card">
        <h1>游戏结束</h1>
        <p className="over-score">最终得分 {formatGrouped(session.score)}</p>
        <p className="subtitle">{endReasonLabel(session.endReason)}</p>
      </div>
      <div className="menu-actions">
        <button type="button" className="btn primary" onClick={onRestart}>再来一局</button>
        <button type="button" className="btn ghost" onClick={onMenu}>返回主菜单</button>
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
  candidateKeys,
  previewKeys,
  preview,
  aimPreview,
  clearBanner,
  tutorialIndex,
  onAdvanceTutorial,
  onSkipTutorial,
  popup,
  busy,
  bombMode,
  pistolMode,
  dragPos,
  dragKind,
  rangeKeys,
  pistolKeys,
  blast,
  shot,
  moveFloat,
  dropFly,
  heldReward,
  banner,
  healFx,
  debugOpen,
  debugStats,
  settingsOpen,
  testEditing,
  testTool,
  iceRow,
  juiceFill,
  juicePhase,
  cupReplacing,
  drinkPhase,
  mascotMood,
  mascotBlink,
  trophyCheer,
  onToggle,
  onHoverCell,
  onMagnifierClick,
  onBombClick,
  onPistolClick,
  onMedkitClick,
  onBombPointerDown,
  onPistolPointerDown,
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
  onDebugAction,
  debugTools,
  settings,
  onChangeSettings,
  onReplayTutorial,
}) {
  const rows = session.mask.length;
  const cols = session.mask[0].length;
  const testing = session.mode === 'test';
  const items = normalizeItems(session.items);
  const shownItems = heldReward
    ? { ...items, [heldReward]: Math.max(0, (items[heldReward] || 0) - 1) }
    : items;
  const bombArmed = bombMode === 'armed';
  const bombDragging = bombMode === 'dragging';
  const pistolArmed = pistolMode === 'armed';
  const pistolDragging = pistolMode === 'dragging';
  const exploding = phase === 'explode' || bombMode === 'exploding';
  const shooting = phase === 'shoot' || pistolMode === 'shooting';
  const lowMoves = !testing && session.moves <= EndlessModeConfig.lowMovesWarning;
  const gathering = phase === 'gather' || phase === 'blend' || phase === 'pour';

  return (
    <section className={`play-panel kitchen-play${testing ? ' testing' : ''}`} data-drink-phase={drinkPhase}>
      <div className="juicer-machine">
      <header className="juice-hud">
        <div className="hud-tools">
          <button type="button" className="btn small pause-btn" onClick={onOpenSettings}>暂停</button>
          {debugTools && (
            <button type="button" className="btn small debug-btn" onClick={onToggleDebug}>调试</button>
          )}
        </div>
        <div className="hud-score" aria-live="polite">
          <span>得分</span>
          <strong>{formatGrouped(session.score)}</strong>
        </div>
        <div className={`hud-moves${lowMoves ? ' moves-low' : ''}`}>
          <span>剩余步数</span>
          <strong>{testing ? '—' : formatGrouped(session.moves)}</strong>
          {moveFloat?.nearMoves && (
            <span key={moveFloat.id} className="move-float near-moves">{moveFloat.text}</span>
          )}
        </div>
      </header>

      <div
        className={`board-wrap hopper phase-${phase}${bombArmed ? ' bomb-armed' : ''}${bombDragging ? ' bomb-dragging' : ''}${pistolArmed || pistolDragging ? ' pistol-armed' : ''}${juicePhase === 'blend' ? ' blending' : ''}`}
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
              const aiming = bombArmed || bombDragging || pistolArmed || pistolDragging;
              const locked = busy || session.movesExhausted || (frozen && !aiming && !(testing && testEditing));
              return (
                <button
                  key={key}
                  type="button"
                  className={`cell fruit fruit-${session.fruits[y][x]}${selected ? ' selected' : ''}${frozen ? ' frozen' : ''}${rangeKeys.has(key) ? ' blast-range' : ''}${pistolKeys.has(key) ? ' pistol-range' : ''}${candidateKeys?.has(key) ? ' candidate' : ''}${previewKeys?.has(key) ? ' preview-clear' : ''}`}
                  data-x={x}
                  data-y={y}
                  data-fruit={session.fruits[y][x]}
                  data-ice={session.ice[y][x]}
                  disabled={locked}
                  onClick={() => onToggle(x, y)}
                  onPointerEnter={() => onHoverCell({ x, y })}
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
            const hitting = shooting && shot?.keys?.has(key);
            const refreshing = phase === 'refresh';
            const pulled = gathering && clearedKeys.has(key);
            const selected = selectedKeys.has(key);
            const offset = blasting ? blastOffset(piece, blast) : { dx: 0, dy: 0 };
            const falling = (piece.fromY != null && piece.fromY !== piece.y)
              || (piece.fromX != null && piece.fromX !== piece.x);
            return (
              <div
                key={piece.id}
                className={`fruit-piece fruit-${piece.fruit}${selected ? ' selected' : ''}${rangeKeys.has(key) ? ' blast-range' : ''}${pistolKeys.has(key) ? ' pistol-range' : ''}${candidateKeys?.has(key) ? ' candidate' : ''}${previewKeys?.has(key) ? ' preview-clear' : ''}${slicing ? ' slicing' : ''}${blasting ? ' blasting' : ''}${hitting ? ' shot' : ''}${refreshing ? ' refreshing' : ''}${falling ? ' moving' : ''}${phase === 'shuffle' ? ' shuffling' : ''}${pulled ? ' gathering' : ''}`}
                data-fruit={piece.fruit}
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
                ) : hitting ? (
                  <>
                    <span className="shot-fruit"><FruitIcon type={piece.fruit} /></span>
                    <span className="shot-shard a" />
                    <span className="shot-shard b" />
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
              const key = cellKey({ x, y });
              const breaking = (exploding && blast?.keys?.has(key)) || (shooting && shot?.keys?.has(key));
              return damage ? (
                <div
                  key={`ice-${x},${y}`}
                  className={`ice-piece${breaking ? ' shattering' : ''}`}
                  data-ice={damage}
                  style={{ '--x': x, '--y': y }}
                >
                  <IceIcon damage={damage} />
                </div>
              ) : null;
            })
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
        {shooting && shot && (
          <div className="shot-layer">
            <div className="shot-origin" style={{ '--x': shot.x, '--y': shot.y }}>
              <span className="muzzle-flash" />
              <span className="shot-recoil" />
              <span className="bullet-tracer" />
              <span className="hit-impact" />
            </div>
          </div>
        )}
        {healFx && <div className="heal-layer" aria-hidden="true" />}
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
        {moveFloat && !moveFloat.nearMoves && (
          <div key={moveFloat.id} className="move-float">{moveFloat.text}</div>
        )}
      </div>

      <div className="play-status" aria-live="polite">
        {clearBanner && (
          <div key={clearBanner.id} className="clear-banner">{clearBanner.text}</div>
        )}
        {!clearBanner && aimPreview?.ok && (
          <div className="preview-chip">{previewLabel(aimPreview)}</div>
        )}
        {popup && (
          <div key={popup.id} className={`score-popup ${popup.kind}`} role="status">{popup.text}</div>
        )}
        {banner && (
          <div key={banner.id} className="board-banner">{banner.text}</div>
        )}
      </div>

      <div className="item-bar juicer-buttons" aria-label="道具栏">
        <button
          type="button"
          className={`item-slot filled${shownItems.magnifier <= 0 ? ' depleted' : ''}`}
          data-slot="0"
          data-item="magnifier"
          data-count={shownItems.magnifier}
          disabled={busy || items.magnifier <= 0}
          aria-label={`${ITEM_LABEL.magnifier} x${shownItems.magnifier}`}
          onClick={onMagnifierClick}
        >
          <MagnifierIcon />
          <span className="item-name">{ITEM_LABEL.magnifier}</span>
          <span className="item-count">x{shownItems.magnifier}</span>
        </button>
        <button
          type="button"
          className={`item-slot filled bomb-slot${shownItems.bomb <= 0 ? ' depleted' : ''}${bombArmed ? ' armed' : ''}${bombDragging ? ' dragging' : ''}`}
          data-slot="1"
          data-item="bomb"
          data-count={shownItems.bomb}
          data-bomb-mode={bombMode}
          disabled={busy || items.bomb <= 0 || session.movesExhausted}
          aria-label={`${ITEM_LABEL.bomb} x${shownItems.bomb}`}
          onClick={onBombClick}
          onPointerDown={onBombPointerDown}
        >
          <BombIcon armed={bombArmed} />
          <span className="item-name">{ITEM_LABEL.bomb}</span>
          <span className="item-count">x{shownItems.bomb}</span>
        </button>
        <button
          type="button"
          className={`item-slot filled pistol-slot${shownItems.pistol <= 0 ? ' depleted' : ''}${pistolArmed ? ' armed' : ''}${pistolDragging ? ' dragging' : ''}`}
          data-slot="2"
          data-item="pistol"
          data-count={shownItems.pistol}
          data-pistol-mode={pistolMode}
          disabled={busy || items.pistol <= 0 || session.movesExhausted}
          aria-label={`${ITEM_LABEL.pistol} x${shownItems.pistol}`}
          onClick={onPistolClick}
          onPointerDown={onPistolPointerDown}
        >
          <PistolIcon />
          <span className="item-name">{ITEM_LABEL.pistol}</span>
          <span className="item-count">x{shownItems.pistol}</span>
        </button>
        <button
          type="button"
          className={`item-slot filled${shownItems.medkit <= 0 ? ' depleted' : ''}`}
          data-slot="3"
          data-item="medkit"
          data-count={shownItems.medkit}
          disabled={busy || items.medkit <= 0}
          aria-label={`${ITEM_LABEL.medkit} x${shownItems.medkit}`}
          onClick={onMedkitClick}
        >
          <MedkitIcon />
          <span className="item-name">{ITEM_LABEL.medkit}</span>
          <span className="item-count">x{shownItems.medkit}</span>
        </button>
      </div>

      <div className={`juice-station${juicePhase === 'blend' ? ' running' : ''}${cupReplacing ? ' replacing' : ''}${drinkPhase !== 'idle' ? ` drinking drink-${drinkPhase}` : ''}${drinkHoldSrc(drinkPhase, juiceFill) ? ' holding-glass' : ''}`}>
        <Mascot mood={mascotMood} blink={mascotBlink} pose="lean" drinkPhase={drinkPhase} juiceFill={juiceFill} className="play-child" />
        <img className="juicer-body" src={juicerUrl} alt="" draggable="false" />
        <div className="spout-cup">
          <img className="spout-art" src={spoutUrl} alt="" draggable="false" />
          {juicePhase === 'pour' && (
            <>
              <span className="juice-mouth" />
              <span className="juice-stream-flow" />
              <img className="juice-stream" src={juicePourUrl} alt="" draggable="false" />
            </>
          )}
          <div className="cup-wrap" data-juice={juiceFill} data-juice-capacity={juiceCapacity()}>
            <div className="juice-well">
              <div className="juice-fill" style={{ height: `${juiceFillRatio(juiceFill) * 100}%` }}>
                <span className="juice-surface" />
              </div>
            </div>
            <img className="cup-art" src={cupUrl} alt="" draggable="false" />
          </div>
        </div>
      </div>
      </div>

      {dragPos && dragKind === 'bomb' && (
        <img className="item-follower" src={bombUrl} alt="" draggable="false" style={{ left: dragPos.x, top: dragPos.y }} />
      )}
      {dragPos && dragKind === 'pistol' && (
        <img className="item-follower" src={pistolUrl} alt="" draggable="false" style={{ left: dragPos.x, top: dragPos.y }} />
      )}
      {(pistolArmed || pistolDragging) && dragPos && (
        <img className="crosshair-follower" src={crosshairUrl} alt="" draggable="false" style={{ left: dragPos.x, top: dragPos.y }} />
      )}
      {dropFly && (
        <img
          className="drop-fly"
          src={dropIconFor(dropFly.item)}
          alt=""
          style={{
            '--from-x': `${dropFly.fromX ?? window.innerWidth / 2}px`,
            '--from-y': `${dropFly.fromY ?? window.innerHeight * 0.7}px`,
            '--to-x': `${dropFly.toX ?? window.innerWidth / 2}px`,
            '--to-y': `${dropFly.toY ?? window.innerHeight * 0.62}px`,
          }}
        />
      )}
      {trophyCheer && (
        <div key={trophyCheer.id} className="trophy-cheer" role="status">
          {trophyCheer.tiers.map((tier) => (
            <img key={tier.id} className={`trophy-metal trophy-${tier.id}`} src={TROPHY_ART[tier.id]} alt="" />
          ))}
          <strong>获得{trophyCheer.tiers.map((tier) => tier.label).join('、')}</strong>
        </div>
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
          <span>果汁 {debugStats.juice} / {juiceCapacity()}，待喝 {debugStats.pending}</span>
          <span>步数 {debugStats.moves}，得分 {debugStats.score}</span>
          {debugStats.held && <span>调试改动不会写入玩家存档。</span>}
          {debugTools && (
            <div className="debug-actions">
              <button type="button" className="tool-btn" onClick={() => onDebugAction('juice')}>果汁差1</button>
              <button type="button" className="tool-btn" onClick={() => onDebugAction('drink')}>喝一杯</button>
              <button type="button" className="tool-btn" onClick={() => onDebugAction('moves')}>步数设为1</button>
              <button type="button" className="tool-btn" onClick={() => onDebugAction('medkit')}>加医疗箱</button>
              <button type="button" className="tool-btn" onClick={() => onDebugAction('bomb')}>加炸弹</button>
              <button type="button" className="tool-btn" onClick={() => onDebugAction('pistol')}>加手枪</button>
              <button type="button" className="tool-btn" onClick={() => onDebugAction('score')}>加10万分</button>
            </div>
          )}
          {IS_DEV && (
            <button type="button" className="btn small" onClick={onToggleDebug}>关闭调试</button>
          )}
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
            <button type="button" className="tool-btn" onClick={() => onGiveItem('pistol')}>放入手枪</button>
            <button type="button" className="tool-btn" onClick={() => onGiveItem('medkit')}>放入医疗箱</button>
          </div>
        </div>
      )}


      {settingsOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h2>暂停</h2>
            <p>{testing ? '测试棋盘不会写入无尽模式的存档。' : debugStats?.held ? '调试改动不会写入玩家存档。' : '保存当前得分和棋盘后返回主菜单。'}</p>
            <SettingsFields
              settings={settings}
              onChangeSettings={onChangeSettings}
              onReplayTutorial={onReplayTutorial}
              showTutorial={!testing}
            />
            <div className="menu-actions">
              {!testing && (
                <button type="button" className="btn primary" onClick={onSaveAndExit}>{debugStats?.held ? '返回主菜单' : '保存并退出'}</button>
              )}
              <button type="button" className="btn ghost" onClick={testing ? onBackMenu : onCloseSettings}>
                {testing ? '返回主菜单' : '继续游戏'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tutorialIndex >= 0 && tutorialStep(tutorialIndex) && !testing && (
        <div className="tutorial-card" role="dialog" aria-labelledby="tutorial-title">
          <strong id="tutorial-title">{tutorialStep(tutorialIndex).title}</strong>
          <p>{tutorialStep(tutorialIndex).text}</p>
          <div className="menu-actions">
            <button type="button" className="btn primary" onClick={onAdvanceTutorial}>
              {nextTutorialIndex(tutorialIndex) >= 3 ? '开始玩' : '下一步'}
            </button>
            <button type="button" className="btn ghost" onClick={onSkipTutorial}>跳过教程</button>
          </div>
        </div>
      )}
    </section>
  );
}
