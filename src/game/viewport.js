export function readViewportSize(win = window) {
  const visual = win.visualViewport;
  const width = Math.round(visual?.width || win.innerWidth || win.document?.documentElement?.clientWidth || 0);
  const height = Math.round(visual?.height || win.innerHeight || win.document?.documentElement?.clientHeight || 0);
  return {
    width: Math.max(1, width),
    height: Math.max(1, height),
  };
}

export function squareBoardSize({ width, height, reserved }) {
  const availableWidth = Math.max(0, width);
  const availableHeight = Math.max(0, height - reserved);
  return Math.max(0, Math.floor(Math.min(availableWidth, availableHeight)));
}

export function applyViewportMetrics(win = window) {
  const { width, height } = readViewportSize(win);
  const root = win.document.documentElement;
  root.style.setProperty('--app-width', `${width}px`);
  root.style.setProperty('--app-height', `${height}px`);
  return { width, height };
}

export function applyPlayLayout(doc = document) {
  const win = doc.defaultView || window;
  applyViewportMetrics(win);
  const panel = doc.querySelector('.play-panel');
  const hud = doc.querySelector('.juice-hud');
  const items = doc.querySelector('.item-bar');
  const wrap = doc.querySelector('.board-wrap');
  if (!panel || !hud || !items || !wrap) return null;

  const panelBox = panel.getBoundingClientRect();
  const short = panelBox.height <= 740;
  const testing = panel.classList.contains('testing');
  const minJuice = testing ? (short ? 96 : 124) : (short ? 118 : 156);
  const machine = doc.querySelector('.juicer-machine');
  const machineStyle = machine ? win.getComputedStyle(machine) : null;
  const machinePad = machineStyle
    ? (parseFloat(machineStyle.paddingTop) || 0) + (parseFloat(machineStyle.paddingBottom) || 0)
    : 16;
  const machineGap = machineStyle ? (parseFloat(machineStyle.rowGap || machineStyle.gap) || 6) : 6;
  const tools = doc.querySelector('.test-tools');
  const reserved = hud.getBoundingClientRect().height
    + items.getBoundingClientRect().height
    + minJuice
    + (tools ? tools.getBoundingClientRect().height : 0)
    + machinePad
    + machineGap * 3
    + 8;
  const size = Math.max(96, squareBoardSize({
    width: panelBox.width - 4,
    height: panelBox.height,
    reserved,
  }));
  doc.documentElement.style.setProperty('--board-size', `${size}px`);

  const station = doc.querySelector('.juice-station');
  if (station) {
    const leftover = Math.max(0, station.getBoundingClientRect().height);
    const logical = testing ? (short ? 96 : 124) : (short ? 118 : 220);
    const scale = leftover > 0 ? Math.min(1, leftover / logical) : 1;
    doc.documentElement.style.setProperty('--juice-scale', Math.max(0.5, scale).toFixed(4));
  }
  return size;
}

export function installViewportMetrics(win = window) {
  const apply = () => {
    applyViewportMetrics(win);
    applyPlayLayout(win.document);
  };
  apply();
  win.addEventListener('resize', apply);
  win.addEventListener('orientationchange', apply);
  win.visualViewport?.addEventListener('resize', apply);
  win.visualViewport?.addEventListener('scroll', apply);
  return () => {
    win.removeEventListener('resize', apply);
    win.removeEventListener('orientationchange', apply);
    win.visualViewport?.removeEventListener('resize', apply);
    win.visualViewport?.removeEventListener('scroll', apply);
  };
}
