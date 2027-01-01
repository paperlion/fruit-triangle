const TUTORIAL_KEY = 'fruit-triangle-tutorial-v1';

export const TUTORIAL_STEPS = [
  {
    id: 'select',
    title: '选出三角形',
    text: '点三颗同一种、没有冰冻的水果，让它们组成等腰直角三角形。',
  },
  {
    id: 'preview',
    title: '先看预览',
    text: '选满三颗后，会先显示这次会消除多少颗、得多少分。预览和真正消除用同一套计算。',
  },
  {
    id: 'items',
    title: '道具不花步数',
    text: '放大镜标出最高分三角形。炸弹和手枪可以先瞄准看范围，使用后步数不变。',
  },
];

function storageOf(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function loadTutorialDone(storage) {
  const store = storageOf(storage);
  if (!store) return false;
  return store.getItem(TUTORIAL_KEY) === 'done';
}

export function saveTutorialDone(done, storage) {
  const store = storageOf(storage);
  if (store) store.setItem(TUTORIAL_KEY, done ? 'done' : 'open');
  return Boolean(done);
}

export function tutorialStep(index) {
  if (index < 0) return TUTORIAL_STEPS[0];
  if (index >= TUTORIAL_STEPS.length) return null;
  return TUTORIAL_STEPS[index];
}

export function nextTutorialIndex(index) {
  const next = Math.max(0, Math.floor(Number(index) || 0)) + 1;
  return next >= TUTORIAL_STEPS.length ? TUTORIAL_STEPS.length : next;
}
