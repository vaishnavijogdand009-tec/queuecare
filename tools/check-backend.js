// Backend static checks that need no database and no npm install:
//  1. every file passes `node --check`
//  2. every module loads (third-party packages are replaced by stubs) and no route/middleware call
//     receives an undefined argument (for example a misspelled controller name)
//  3. every destructured import of a local module is actually exported
const Module = require('module');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const backend = path.resolve(__dirname, '..', 'backend');
process.chdir(backend);
process.env.MONGODB_URI = 'mongodb://x/y';
process.env.JWT_SECRET = 'static-check-secret';

const problems = [];
const walk = (dir, out = []) => {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    fs.statSync(p).isDirectory() ? walk(p, out) : p.endsWith('.js') && out.push(p);
  }
  return out;
};
const all = [...walk('src'), ...walk('tests')];

for (const f of all) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { problems.push(`SYNTAX ${f}: ${String(e.stderr).split('\n')[0]}`); }
}
console.log(`syntax: ${all.length} files checked`);

let current = '';
const stub = (name) =>
  new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => name : k === 'then' ? undefined : k === 'prototype' ? t.prototype : stub(`${name}.${String(k)}`)),
    apply: (t, self, args) => {
      args.forEach((a, i) => { if (a === undefined) problems.push(`undefined argument #${i} in ${name}(...) from ${current}`); });
      return stub(`${name}()`);
    },
    construct: () => stub(`new ${name}`),
  });
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request.startsWith('.') || path.isAbsolute(request) || request.startsWith('node:')) return originalLoad.apply(this, arguments);
  if (request === 'dotenv') return { config() {} };
  return stub(request);
};

const sources = walk('src').filter((f) => !/server\.js$/.test(f) && !f.includes(`${path.sep}scripts${path.sep}`));
let loaded = 0;
for (const f of sources) {
  current = f;
  try { require(path.resolve(f)); loaded += 1; } catch (e) { problems.push(`LOAD FAIL ${f}: ${e.message}`); }
}
console.log(`wiring: ${loaded} modules loaded with stubbed packages`);

for (const f of walk('src')) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/const \{([^}]+)\} = require\('(\.[^']+)'\)/g)) {
    let mod;
    try { mod = require(require.resolve(path.resolve(path.dirname(f), m[2]))); } catch { continue; }
    for (const name of m[1].split(',').map((s) => s.trim().split(':')[0].trim()).filter(Boolean)) {
      if (mod[name] === undefined) problems.push(`${f}: '${name}' is not exported by ${m[2]}`);
    }
  }
}

console.log(`backend checks: ${problems.length} problem(s)`);
problems.forEach((p) => console.log(' -', p));
process.exit(problems.length ? 1 : 0);
