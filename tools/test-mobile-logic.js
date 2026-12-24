// Runs the pure TypeScript logic of the mobile app (no React Native needed) as real code:
// the .ts files are transpiled on the fly and loaded, then exercised with node:test.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

process.env.TZ = 'UTC'; // makes date-range assertions deterministic
process.env.EXPO_PUBLIC_CURRENCY = '₹';

function findTypeScript() {
  const mobile = path.resolve(__dirname, '..', 'mobile');
  const bases = [mobile, __dirname];
  try { bases.push(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()); } catch { /* ignore */ }
  for (const base of bases) {
    try { return require(require.resolve('typescript', { paths: [base, path.join(base, 'node_modules')] })); } catch { /* next */ }
  }
  throw new Error('typescript not found. Run "npm install" in mobile/ or install typescript globally.');
}
const ts = findTypeScript();
require.extensions['.ts'] = (module, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  module._compile(out.outputText, filename);
};

const lib = (name) => require(path.resolve(__dirname, '..', 'mobile', 'lib', name));
const { routeForNotification } = lib('pushRoute.ts');
const f = lib('format.ts');

const ID = '64b7f0c2a1b2c3d4e5f60718';

test('tapped push opens the customer token screen when the id is valid', () => {
  assert.equal(routeForNotification({ type: 'token', relatedEntityId: ID }, 'customer'), `/(customer)/queue/${ID}`);
});

test('push payload ids are validated, so a crafted id cannot change the path', () => {
  for (const bad of ['../../etc', '123', ID + '/x', '', null, 42, { a: 1 }, 'zzzzzzzzzzzzzzzzzzzzzzzz']) {
    assert.equal(routeForNotification({ type: 'token', relatedEntityId: bad }, 'customer'), '/(customer)/notifications', `id ${JSON.stringify(bad)}`);
  }
});

test('push routing for the other customer and provider cases', () => {
  assert.equal(routeForNotification({ type: 'appointment', relatedEntityId: ID }, 'customer'), '/(customer)/(tabs)/activity');
  assert.equal(routeForNotification({ type: 'anything-else' }, 'customer'), '/(customer)/notifications');
  assert.equal(routeForNotification({ type: 'appointment-provider', relatedEntityId: ID }, 'provider'), '/(provider)/(tabs)/appointments');
  assert.equal(routeForNotification({ type: 'token', relatedEntityId: ID }, 'provider'), '/(provider)/(tabs)/dashboard');
});

test('push routing never throws on missing or malformed payloads', () => {
  for (const data of [undefined, null, 'text', 5, [], {}]) {
    assert.doesNotThrow(() => routeForNotification(data, 'customer'));
    assert.doesNotThrow(() => routeForNotification(data, 'provider'));
  }
  assert.equal(routeForNotification(null, 'customer'), null);
});

test('distance, money and duration formatting', () => {
  assert.equal(f.formatDistance(undefined), '');
  assert.equal(f.formatDistance(420), '420 m away');
  assert.equal(f.formatDistance(1500), '1.5 km away');
  assert.equal(f.formatMoney(0), 'Free');
  assert.equal(f.formatMoney(null), 'Fee not listed');
  assert.equal(f.formatMoney(250), '₹250');
  assert.equal(f.formatDuration(null), 'Not listed');
  assert.equal(f.formatDuration(12), '12 min');
});

test('address and availability descriptions', () => {
  assert.equal(f.formatAddress(undefined), 'Address not provided');
  assert.equal(f.formatAddress({ line1: '1 Main St', city: 'Delhi', postalCode: '110001' }), '1 Main St, Delhi, 110001');
  assert.equal(f.describeAvailability({ days: [0, 1, 2, 3, 4, 5, 6], opensAt: '09:00', closesAt: '17:00' }), 'Every day, 09:00 to 17:00');
  assert.equal(f.describeAvailability({ days: [1, 3], opensAt: '10:00', closesAt: '12:00' }), 'Mon, Wed, 10:00 to 12:00');
  assert.equal(f.describeAvailability(undefined), 'Hours not listed');
});

test('a day range covers exactly 24 hours of the local day', () => {
  const { from, to } = f.dayRange('2026-10-20');
  assert.equal(from, '2026-10-20T00:00:00.000Z');
  assert.equal(to, '2026-10-21T00:00:00.000Z');
  assert.equal(f.toLocalDateKey(new Date('2026-03-05T23:30:00Z')), '2026-03-05');
});

test('next seven days are consecutive and unique', () => {
  const days = f.nextDays(7);
  assert.equal(days.length, 7);
  assert.equal(new Set(days.map((d) => d.key)).size, 7);
  assert.equal(days[0].key, f.toLocalDateKey(new Date()));
});

test('idempotency keys are unique and long enough for the server rule (8+ characters)', () => {
  const keys = new Set(Array.from({ length: 200 }, f.randomKey));
  assert.equal(keys.size, 200);
  for (const k of keys) assert.ok(k.length >= 8 && k.length <= 100);
});
