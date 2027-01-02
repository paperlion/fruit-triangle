import { existsSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const required = [
  'src/game/assets/kitchen/kitchen-bg.jpg',
  'src/game/assets/kitchen/juicer.png',
  'src/game/assets/kitchen/juicer-spout.png',
  'src/game/assets/kitchen/glass-cup.png',
  'src/game/assets/kitchen/juice-pour.png',
  'src/game/assets/kitchen/ice-cube.png',
  'src/game/assets/kitchen/fruit-apple.png',
  'src/game/assets/kitchen/fruit-banana.png',
  'src/game/assets/kitchen/fruit-kiwi.png',
  'src/game/assets/kitchen/fruit-blueberry.png',
  'src/game/assets/kitchen/fruit-grape.png',
  'src/game/assets/kitchen/fruit-orange.png',
  'src/game/assets/kitchen/item-magnifier.png',
  'src/game/assets/kitchen/item-bomb.png',
  'src/game/assets/kitchen/item-pistol.png',
  'src/game/assets/kitchen/item-medkit.png',
  'src/game/assets/kitchen/trophy-cabinet.png',
  'src/game/assets/kitchen/trophy-bronze.png',
  'src/game/assets/kitchen/trophy-silver.png',
  'src/game/assets/kitchen/trophy-gold.png',
  'src/game/assets/kitchen/child-stand.png',
  'src/game/assets/kitchen/child-stand-left.png',
  'src/game/assets/kitchen/child-smile.png',
  'src/game/assets/kitchen/child-clap.png',
  'src/game/assets/kitchen/child-surprise.png',
  'src/game/assets/kitchen/child-comfort.png',
  'src/game/assets/kitchen/child-excited.png',
  'src/game/assets/kitchen/child-encourage.png',
  'src/game/assets/kitchen/child-happy.png',
  'src/game/assets/kitchen/child-lean.png',
  'src/game/assets/kitchen/child-lean-blink.png',
  'src/game/assets/kitchen/child-lean-right.png',
  'src/game/assets/kitchen/child-pickup.png',
  'src/game/assets/kitchen/child-drink.png',
  'src/game/assets/kitchen/child-satisfied.png',
  'src/game/assets/kitchen/child-hold-pickup.png',
  'src/game/assets/kitchen/child-hold-drink.png',
  'src/game/assets/kitchen/child-hold-drink-half.png',
  'src/game/assets/kitchen/child-hold-drink-low.png',
  'src/game/assets/kitchen/child-hold-drink-empty.png',
  'src/game/assets/kitchen/child-hold-satisfied.png',
  'src/game/assets/kitchen/child-hold-return.png',
  'src/game/assets/crosshair.png',
  'public/apple.png',
];

const missing = required.filter((path) => !existsSync(path) || statSync(path).size < 32);
if (missing.length) {
  console.error('missing or empty assets:');
  for (const path of missing) console.error(`- ${path}`);
  process.exit(1);
}

const fonts = [];
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, name.name);
    if (name.isDirectory()) walk(path);
    else if (/\.(woff2?|ttf|otf)$/i.test(name.name)) fonts.push(path);
  }
}
walk('src');
walk('public');

const audio = [];
function walkAudio(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, name.name);
    if (name.isDirectory()) walkAudio(path);
    else if (/\.(mp3|ogg|wav|m4a|aac)$/i.test(name.name)) audio.push(path);
  }
}
walkAudio('src');
walkAudio('public');

console.log(JSON.stringify({
  requiredImages: required.length,
  missing: [],
  bundledFonts: fonts,
  bundledAudioFiles: audio,
  note: 'Music and sound effects are generated in audio.js with the Web Audio API. No font files are bundled; CSS uses system font stacks.',
}, null, 2));
