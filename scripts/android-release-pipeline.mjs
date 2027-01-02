import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';

const root = resolve('.');
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || resolve(homedir(), 'android-sdk');
const signingDir = process.env.FRUIT_TRIANGLE_SIGNING_DIR
  || '/cursor/stores/bc-2c8a66b8-2129-44f2-a848-9bf7b65309f3/internal/android-signing';
const reportDir = process.env.FRUIT_TRIANGLE_PIPELINE_OUT
  || resolve('/tmp/fruit-triangle-android-pipeline');

function run(cmd, args, extra = {}) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, { stdio: 'inherit', cwd: extra.cwd || root, env: { ...process.env, ...extra.env } });
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} failed with ${result.status}`);
  }
}

function capture(cmd, args) {
  const result = spawnSync(cmd, args, { encoding: 'utf8', cwd: root });
  return {
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

mkdirSync(reportDir, { recursive: true });
const steps = [];

function record(name, status, detail) {
  steps.push({ name, status, detail });
}

try {
  if (!existsSync(resolve(sdk, 'platform-tools/adb'))) {
    throw new Error(`Android SDK platform-tools missing under ${sdk}`);
  }
  writeFileSync(resolve('android/local.properties'), `sdk.dir=${sdk}\n`);

  run('npm', ['test']);
  record('unit tests', 'passed', 'npm test');
  run('npm', ['run', 'simulate']);
  record('simulate', 'passed', 'npm run simulate');
  run('npm', ['run', 'build']);
  record('web production build', 'passed', 'npm run build');
  run('npm', ['run', 'test:browser']);
  record('browser regression on development server', 'passed', 'npm run test:browser');
  run('node', ['scripts/check-web-assets.mjs']);
  record('asset presence', 'passed', 'required images exist; fonts and audio files recorded separately');

  run('npm', ['run', 'build:release']);
  run('npm', ['run', 'build:test']);
  record('release and test web builds', 'passed', 'dist-release and dist-test');
  run('node', ['scripts/release-web-check.mjs', 'release']);
  run('node', ['scripts/release-web-check.mjs', 'test']);
  record('release/test web checks', 'passed', 'release hides debug and test entry; test build keeps them; save/restore on preview');

  run('python3', ['scripts/generate-android-icons.py']);
  record('icon and splash generation', 'passed', 'from existing apple and juicer art');

  run('node', ['scripts/copy-web-assets.mjs', 'qa', 'dist-test']);
  run('node', ['scripts/copy-web-assets.mjs', 'store', 'dist-release']);

  const keystore = resolve(signingDir, 'fruit-triangle-release.jks');
  const storeProps = resolve(signingDir, 'keystore.properties');
  if (!existsSync(keystore) || !existsSync(storeProps)) {
    throw new Error(`signing files missing in ${signingDir}`);
  }
  copyFileSync(storeProps, resolve('android/keystore.properties'));

  const gradlew = resolve('android/gradlew');
  run(gradlew, ['--no-daemon', 'assembleQaDebug', 'assembleStoreRelease', 'bundleStoreRelease'], {
    cwd: resolve('android'),
    env: { ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk },
  });
  record('android packages', 'passed', 'qa debug APK, store release APK, store release AAB');

  const artifacts = {
    testApk: resolve('android/app/build/outputs/apk/qa/debug/app-qa-debug.apk'),
    releaseApk: resolve('android/app/build/outputs/apk/store/release/app-store-release.apk'),
    releaseAab: resolve('android/app/build/outputs/bundle/storeRelease/app-store-release.aab'),
  };
  for (const [name, path] of Object.entries(artifacts)) {
    if (!existsSync(path)) throw new Error(`missing artifact ${name}: ${path}`);
  }

  const apksigner = resolve(sdk, 'build-tools/35.0.0/apksigner');
  const verify = capture(apksigner, ['verify', '--verbose', artifacts.releaseApk]);
  if (verify.status !== 0) throw new Error(`release APK signature verify failed: ${verify.stderr || verify.stdout}`);
  record('release APK signature', 'passed', verify.stdout.trim() || 'apksigner verify');

  const aapt = resolve(sdk, 'build-tools/35.0.0/aapt');
  const badgingRelease = capture(aapt, ['dump', 'badging', artifacts.releaseApk]);
  const badgingTest = capture(aapt, ['dump', 'badging', artifacts.testApk]);
  const permissionsRelease = [...badgingRelease.stdout.matchAll(/uses-permission: name='([^']+)'/g)].map((row) => row[1]);
  if (permissionsRelease.length) {
    throw new Error(`release APK has unexpected permissions: ${permissionsRelease.join(', ')}`);
  }
  record('permissions', 'passed', 'release APK requests no permissions');

  const adb = resolve(sdk, 'platform-tools/adb');
  const devices = capture(adb, ['devices', '-l']);
  record('adb devices', 'recorded', (devices.stdout + devices.stderr).trim());

  const summary = {
    generatedAt: new Date().toISOString(),
    gitHead: capture('git', ['rev-parse', 'HEAD']).stdout.trim(),
    artifacts: Object.fromEntries(Object.entries(artifacts).map(([name, path]) => [name, { path, sha256: sha256(path) }])),
    permissionsRelease,
    badgingRelease: badgingRelease.stdout,
    badgingTest: badgingTest.stdout,
    adbDevices: devices.stdout,
    steps,
    notRun: [
      'real Xiaomi device install',
      'USB or wireless ADB on a phone',
      'one-hour stability on device',
      'FPS on device',
      'watched animations on device',
      'human visual acceptance',
    ],
  };
  writeFileSync(resolve(reportDir, 'pipeline-summary.json'), JSON.stringify(summary, null, 2));
  console.log(`\npipeline passed; summary written to ${resolve(reportDir, 'pipeline-summary.json')}`);
} catch (error) {
  writeFileSync(resolve(reportDir, 'pipeline-summary.json'), JSON.stringify({ failed: String(error), steps }, null, 2));
  console.error(error);
  process.exit(1);
}
