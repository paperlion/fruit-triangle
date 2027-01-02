import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const flavor = process.argv[2];
const source = process.argv[3];
if (!flavor || !source) {
  console.error('usage: node scripts/copy-web-assets.mjs <qa|store> <web-dist-dir>');
  process.exit(1);
}

const dest = resolve('android/app/src', flavor, 'assets/www');
if (!existsSync(source)) {
  console.error(`missing web build: ${source}`);
  process.exit(1);
}
rmSync(resolve('android/app/src', flavor, 'assets'), { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(source, dest, { recursive: true });
console.log(`copied ${source} -> ${dest}`);
