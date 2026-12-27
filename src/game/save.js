const SAVE_KEY = 'fruit-triangle-save-v1';

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.mask || !data.fruits || !data.mode) return null;
    return data;
  } catch {
    return null;
  }
}

export function hasSave() {
  return loadSave() !== null;
}

export function writeSave(session) {
  const payload = {
    mode: session.mode,
    levelId: session.levelId,
    endlessStage: session.endlessStage,
    score: session.score,
    target: session.target,
    mask: session.mask,
    fruits: session.fruits,
    won: Boolean(session.won),
    savedAt: Date.now(),
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  return payload;
}

export function sessionFromSave(save) {
  return {
    mode: save.mode,
    levelId: save.levelId,
    endlessStage: save.endlessStage,
    score: save.score,
    target: save.target,
    mask: save.mask,
    fruits: save.fruits,
    won: Boolean(save.won),
  };
}
