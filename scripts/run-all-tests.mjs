import { spawnSync } from 'node:child_process';

const steps = [
  ['npm', ['test']],
  ['npm', ['run', 'simulate']],
  ['npm', ['run', 'build']],
  ['npm', ['run', 'test:browser']],
  ['npm', ['run', 'test:layout']],
  ['npm', ['run', 'export_game_context']],
];

for (const [cmd, args] of steps) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status || 1);
}

console.log('\nrun_all_tests passed');
