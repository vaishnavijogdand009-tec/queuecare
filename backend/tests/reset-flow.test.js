// Flow test of the REAL password-reset controller code against an in-memory FAKE user model.
// It proves the controller's logic (generic answers, cooldown, single use, attempt limit, expiry,
// code bound to an email, session invalidation marker). It does NOT prove MongoDB behaviour:
// that is what tests/api.integration.test.js is for.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const path = require('path');

process.env.MONGODB_URI = 'mongodb://fake/test';
process.env.JWT_SECRET = 'flow-test-secret';
process.env.MAIL_TRANSPORT = 'memory';
process.env.BCRYPT_ROUNDS = '4';
process.env.RESET_MAX_ATTEMPTS = '5';
process.env.RESET_CODE_MINUTES = '15';

// ---- minimal in-memory stand-in for the parts of the Mongoose User model the controller uses ----
const users = [];
const clone = (d) => (d ? { ...d } : d);
const matches = (doc, filter) =>
  Object.entries(filter).every(([key, cond]) => {
    const value = doc[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('$gt' in cond && !(value !== undefined && value > cond.$gt)) return false;
      if ('$lt' in cond && !(value !== undefined && value < cond.$lt)) return false;
      return true;
    }
    return String(value) === String(cond);
  });
const apply = (doc, update) => {
  Object.entries(update.$inc || {}).forEach(([k, v]) => { doc[k] = (doc[k] || 0) + v; });
  Object.assign(doc, update.$set || {});
  Object.keys(update.$unset || {}).forEach((k) => { delete doc[k]; });
};
const query = (compute) => {
  let withSecret = false;
  const q = {
    select(fields) { withSecret = String(fields).includes('+passwordResetCodeHash'); return q; },
    then(resolve, reject) {
      return Promise.resolve().then(() => {
        const doc = compute();
        if (doc && !withSecret) delete doc.passwordResetCodeHash; // select: false in the real schema
        return doc;
      }).then(resolve, reject);
    },
  };
  return q;
};
const FakeUser = {
  findOne: (f) => query(() => clone(users.find((u) => matches(u, f)))),
  findOneAndUpdate: (f, update) => query(() => {
    const doc = users.find((u) => matches(u, f));
    if (!doc) return null;
    apply(doc, update);
    return clone(doc);
  }),
  updateOne: async (f, update) => { const doc = users.find((u) => matches(u, f)); if (doc) apply(doc, update); },
};

// ---- load the real controller with stand-ins for packages and models ----
const realLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'dotenv') return { config() {} };
  if (request === 'bcryptjs') return { hashSync: (p) => `hash:${p}`, hash: async (p) => `hash:${p}`, compare: async (p, h) => h === `hash:${p}` };
  if (request === 'jsonwebtoken') return { sign: () => 'jwt', verify: () => ({}) };
  const resolved = request.startsWith('.') ? path.resolve(path.dirname(parent.filename), request) : '';
  if (resolved.endsWith(path.join('models', 'User'))) return FakeUser;
  if (resolved.endsWith(path.join('models', 'Provider'))) return {};
  return realLoad.apply(this, arguments);
};
const ctrl = require('../src/controllers/authController');
const mailer = require('../src/services/mailer');
Module._load = realLoad;

const run = async (handler, body) => {
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  let error = null;
  await handler({ body }, res, (e) => { error = e; });
  await new Promise((r) => setImmediate(r)); // let the un-awaited email send finish
  return { res, error };
};
const addUser = (email) => { users.push({ _id: email, email, passwordHash: 'hash:OldPassword1', passwordResetAttempts: 0 }); return users[users.length - 1]; };
const lastCode = (email) => {
  const mail = mailer.outbox.filter((m) => m.to === email).pop();
  return mail ? /\b(\d{6})\b/.exec(mail.text)[1] : null;
};
const reset = (email, code, newPassword = 'NewPassword9') => run(ctrl.resetPassword, { email, code, newPassword });
const wrongOf = (code) => (code === '000000' ? '111111' : '000000');

test('forgot-password: unknown and known emails get an identical answer; only the known one is emailed', async () => {
  addUser('known@t.dev');
  const unknown = await run(ctrl.forgotPassword, { email: 'ghost@t.dev' });
  const known = await run(ctrl.forgotPassword, { email: 'known@t.dev' });
  assert.deepEqual(unknown.res.body, known.res.body);
  assert.equal(unknown.error, null);
  assert.equal(mailer.outbox.filter((m) => m.to === 'ghost@t.dev').length, 0);
  const code = lastCode('known@t.dev');
  assert.match(code, /^\d{6}$/);
  const stored = users.find((u) => u.email === 'known@t.dev');
  assert.notEqual(stored.passwordResetCodeHash, code, 'the code itself is not stored');
  assert.ok(stored.passwordResetExpiresAt > new Date());
});

test('forgot-password: a second request inside the cooldown does not send another email or replace the code', async () => {
  addUser('cool@t.dev');
  await run(ctrl.forgotPassword, { email: 'cool@t.dev' });
  const first = users.find((u) => u.email === 'cool@t.dev').passwordResetCodeHash;
  await run(ctrl.forgotPassword, { email: 'cool@t.dev' });
  assert.equal(mailer.outbox.filter((m) => m.to === 'cool@t.dev').length, 1);
  assert.equal(users.find((u) => u.email === 'cool@t.dev').passwordResetCodeHash, first);
});

test('reset-password: correct code updates the password, ends old sessions, and cannot be reused', async () => {
  const user = addUser('ok@t.dev');
  await run(ctrl.forgotPassword, { email: 'ok@t.dev' });
  const code = lastCode('ok@t.dev');

  const wrong = await reset('ok@t.dev', wrongOf(code));
  assert.equal(wrong.error.code, 'INVALID_RESET_CODE');
  assert.equal(user.passwordHash, 'hash:OldPassword1', 'a wrong code changes nothing');
  assert.equal(user.passwordResetAttempts, 1, 'the wrong guess was counted');

  const ok = await reset('ok@t.dev', code);
  assert.equal(ok.error, null);
  assert.equal(ok.res.body.data.reset, true);
  assert.equal(user.passwordHash, 'hash:NewPassword9');
  assert.ok(user.passwordChangedAt instanceof Date, 'marker used to reject older tokens');
  assert.equal(user.passwordResetCodeHash, undefined);
  assert.equal(user.passwordResetExpiresAt, undefined);

  const reuse = await reset('ok@t.dev', code, 'Another9Pass');
  assert.equal(reuse.error.code, 'INVALID_RESET_CODE');
  assert.equal(user.passwordHash, 'hash:NewPassword9', 'the reused code changed nothing');
});

test('reset-password: five wrong guesses lock the code, even for the right code afterwards', async () => {
  const user = addUser('lock@t.dev');
  await run(ctrl.forgotPassword, { email: 'lock@t.dev' });
  const code = lastCode('lock@t.dev');
  for (let i = 0; i < 5; i += 1) assert.equal((await reset('lock@t.dev', wrongOf(code))).error.code, 'INVALID_RESET_CODE');
  const late = await reset('lock@t.dev', code);
  assert.equal(late.error.code, 'INVALID_RESET_CODE');
  assert.equal(user.passwordHash, 'hash:OldPassword1');
});

test('reset-password: an expired code is refused', async () => {
  const user = addUser('old@t.dev');
  await run(ctrl.forgotPassword, { email: 'old@t.dev' });
  const code = lastCode('old@t.dev');
  user.passwordResetExpiresAt = new Date(Date.now() - 1000);
  assert.equal((await reset('old@t.dev', code)).error.code, 'INVALID_RESET_CODE');
  assert.equal(user.passwordHash, 'hash:OldPassword1');
});

test('reset-password: a code for one account cannot reset another account', async () => {
  addUser('alice@t.dev');
  const bob = addUser('bob@t.dev');
  await run(ctrl.forgotPassword, { email: 'alice@t.dev' });
  await run(ctrl.forgotPassword, { email: 'bob@t.dev' });
  const aliceCode = lastCode('alice@t.dev');
  if (aliceCode === lastCode('bob@t.dev')) return; // astronomically unlikely 1-in-a-million collision
  assert.equal((await reset('bob@t.dev', aliceCode)).error.code, 'INVALID_RESET_CODE');
  assert.equal(bob.passwordHash, 'hash:OldPassword1');
});

test('reset-password: no reset was requested at all', async () => {
  addUser('never@t.dev');
  assert.equal((await reset('never@t.dev', '123456')).error.code, 'INVALID_RESET_CODE');
  assert.equal((await reset('missing@t.dev', '123456')).error.code, 'INVALID_RESET_CODE');
});
