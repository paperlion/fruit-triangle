import { loadSettings } from './settings.js';

let context = null;
let musicTimer = null;
let musicStep = 0;
let settings = loadSettings();

function audioContext() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  return context;
}

export function unlockAudio() {
  const ctx = audioContext();
  if (ctx?.state === 'suspended') ctx.resume();
  return ctx;
}

export function applyAudioSettings(next) {
  settings = next || loadSettings();
  if (settings.musicVolume <= 0) stopMusic();
  else if (musicTimer) startMusic();
}

function tone(freq, duration, volume, type = 'sine') {
  const ctx = unlockAudio();
  if (!ctx || volume <= 0) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = volume;
  osc.connect(gain);
  gain.connect(ctx.destination);
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.start(now);
  osc.stop(now + duration);
}

export function playSound(name) {
  const volume = (settings.soundVolume || 0) * 0.18;
  if (name === 'select') tone(520, 0.08, volume, 'triangle');
  else if (name === 'clear') tone(660, 0.12, volume, 'triangle');
  else if (name === 'fail') tone(180, 0.16, volume, 'sawtooth');
  else if (name === 'bomb') tone(140, 0.22, volume * 1.2, 'square');
  else if (name === 'pistol') tone(880, 0.1, volume, 'square');
  else if (name === 'pour') tone(420, 0.18, volume * 0.8, 'sine');
  else if (name === 'drink') tone(360, 0.2, volume, 'sine');
  else if (name === 'item') tone(740, 0.16, volume, 'triangle');
  else if (name === 'trophy') {
    tone(523, 0.18, volume, 'triangle');
    tone(659, 0.22, volume, 'triangle');
    tone(784, 0.28, volume, 'triangle');
  } else if (name === 'medkit') tone(494, 0.18, volume, 'sine');
}

const MELODY = [392, 440, 494, 440, 392, 330, 349, 392];

function playMusicNote() {
  const volume = (settings.musicVolume || 0) * 0.05;
  if (volume <= 0) return;
  tone(MELODY[musicStep % MELODY.length], 0.28, volume, 'sine');
  musicStep += 1;
}

export function startMusic() {
  if (musicTimer || (settings.musicVolume || 0) <= 0) return;
  unlockAudio();
  playMusicNote();
  musicTimer = setInterval(playMusicNote, 420);
}

export function stopMusic() {
  if (!musicTimer) return;
  clearInterval(musicTimer);
  musicTimer = null;
}
