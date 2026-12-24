// One command to re-run every check that does not need MongoDB, Cloudinary or a device:
//   node tools/run-all.js
const { spawnSync, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const steps = [];
const run = (name, cmd, args, cwd = root) => {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim();
  steps.push({ name, ok: r.status === 0, out });
};

run('Backend static checks', process.execPath, [path.join(__dirname, 'check-backend.js')]);
run('Backend tests: unit + reset-flow (integration tests skip without TEST_MONGODB_URI)', process.execPath, ['--test'], path.join(root, 'backend'));
run('Mobile static checks', process.execPath, [path.join(__dirname, 'check-mobile.js')]);
run('Mobile logic tests (format helpers, push routing)', process.execPath, ['--test', path.join(__dirname, 'test-mobile-logic.js')]);

const tscCandidates = [path.join(root, 'mobile', 'node_modules', '.bin', 'tsc')];
try { tscCandidates.push(path.join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), '..', 'bin', 'tsc')); } catch { /* ignore */ }
tscCandidates.push('tsc');
const tsc = tscCandidates.find((c) => c === 'tsc' || fs.existsSync(c));
run('Mobile strict type-check of own code (third-party types stubbed)', tsc, ['-p', path.join(__dirname, 'typecheck-stubs', 'tsconfig.json')]);

let failed = 0;
for (const s of steps) {
  console.log(`\n${s.ok ? 'PASS' : 'FAIL'}  ${s.name}`);
  const lines = s.out.split('\n').filter((l) => (s.ok ? /^(syntax|wiring|backend checks|mobile|# (tests|pass|fail|skipped))/.test(l) : true));
  lines.slice(0, 40).forEach((l) => console.log('      ' + l));
  if (!s.ok) failed += 1;
}
console.log(`\n${steps.length - failed}/${steps.length} check groups passed`);
console.log('Not covered here: MongoDB behaviour, Cloudinary, Socket.IO, and the app running on a device.');
process.exit(failed ? 1 : 0);
