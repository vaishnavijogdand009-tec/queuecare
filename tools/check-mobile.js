// Mobile static checks that need no npm install of React Native:
//  1. TypeScript syntax of every .ts/.tsx file
//  2. every relative import resolves, and every imported name is exported by the target file
//  3. every file under mobile/app has a default export (required by Expo Router)
//  4. every navigation path used in code maps to a screen file
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const mobile = path.resolve(__dirname, '..', 'mobile');

function findTypeScript() {
  const candidates = [mobile, __dirname];
  try { candidates.push(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()); } catch { /* ignore */ }
  for (const base of candidates) {
    try { return require(require.resolve('typescript', { paths: [base, path.join(base, 'node_modules')] })); } catch { /* try next */ }
  }
  return null;
}
const ts = findTypeScript();
if (!ts) {
  console.log('typescript not found. Run "npm install" in mobile/ (or install typescript globally) and try again.');
  process.exit(2);
}

const walk = (dir, out = []) => {
  for (const f of fs.readdirSync(dir)) {
    if (f === 'node_modules' || f.startsWith('.')) continue;
    const p = path.join(dir, f);
    fs.statSync(p).isDirectory() ? walk(p, out) : /\.(ts|tsx)$/.test(f) && out.push(p);
  }
  return out;
};
const files = walk(mobile);
const problems = [];
const exportsOf = {};
const parse = (file, src) => ts.createSourceFile(file, src, ts.ScriptTarget.ES2020, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const out = ts.transpileModule(src, { fileName: file, reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } });
  for (const d of out.diagnostics || []) problems.push(`SYNTAX ${path.relative(mobile, file)}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
  const names = new Set();
  parse(file, src).forEachChild((n) => {
    const mods = (n.modifiers || []).map((m) => m.kind);
    if (mods.includes(ts.SyntaxKind.ExportKeyword)) {
      if (ts.isVariableStatement(n)) n.declarationList.declarations.forEach((d) => names.add(d.name.text));
      else if (n.name) names.add(n.name.text);
      if (mods.includes(ts.SyntaxKind.DefaultKeyword)) names.add('default');
    }
    if (ts.isExportAssignment(n)) names.add('default');
  });
  exportsOf[file] = names;
}

const resolveImport = (from, spec) => {
  const base = path.resolve(path.dirname(from), spec);
  return [base + '.ts', base + '.tsx', path.join(base, 'index.ts'), path.join(base, 'index.tsx')].find((c) => fs.existsSync(c)) || null;
};
for (const file of files) {
  parse(file, fs.readFileSync(file, 'utf8')).forEachChild((n) => {
    if (!ts.isImportDeclaration(n) || !n.moduleSpecifier.text.startsWith('.')) return;
    const spec = n.moduleSpecifier.text;
    const target = resolveImport(file, spec);
    const rel = path.relative(mobile, file);
    if (!target) return problems.push(`UNRESOLVED import '${spec}' in ${rel}`);
    const clause = n.importClause;
    if (!clause) return undefined;
    if (clause.name && !exportsOf[target].has('default')) problems.push(`NO DEFAULT export in '${spec}' (imported by ${rel})`);
    (clause.namedBindings?.elements || []).forEach((e) => {
      const name = (e.propertyName || e.name).text;
      if (!exportsOf[target].has(name)) problems.push(`MISSING export '${name}' in '${spec}' (imported by ${rel})`);
    });
    return undefined;
  });
}

const screens = files.filter((f) => f.startsWith(path.join(mobile, 'app') + path.sep) && f.endsWith('.tsx'));
screens.forEach((f) => { if (!exportsOf[f].has('default')) problems.push(`Screen has no default export: ${path.relative(mobile, f)}`); });

const routeTemplates = screens.map((f) => '/' + path.relative(path.join(mobile, 'app'), f).replace(/\\/g, '/').replace(/\.tsx$/, '').replace(/\/index$/, '').replace(/\[[^\]]+\]/g, '*'));
const dynamicFiles = new Set(routeTemplates);
let referenced = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/['"`](\/\((?:customer|provider|auth)\)[^'"`?]*)/g)) {
    referenced += 1;
    const candidate = m[1].replace(/\$\{[^}]+\}/g, '*');
    // A literal segment may be served by a [param] file (for example /service-form/new).
    const ok = [...dynamicFiles].some((t) => {
      const a = t.split('/'); const b = candidate.split('/');
      return a.length === b.length && a.every((seg, i) => seg === '*' || b[i] === '*' || seg === b[i]);
    });
    if (!ok) problems.push(`No screen for route '${candidate}' used in ${path.relative(mobile, f)}`);
  }
}

console.log(`mobile: ${files.length} files, ${screens.length} screens, ${referenced} route references checked`);
console.log(`mobile checks: ${problems.length} problem(s)`);
problems.forEach((p) => console.log(' -', p));
process.exit(problems.length ? 1 : 0);
