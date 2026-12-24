// Integration tests against a REAL MongoDB. They are skipped unless TEST_MONGODB_URI is set.
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/queuecare_test npm test
// The database name must contain "test" because the suite drops it before running.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const uri = process.env.TEST_MONGODB_URI;
const enabled = Boolean(uri && /test/i.test(uri));

if (!enabled) {
  test('integration tests (skipped: set TEST_MONGODB_URI to a database whose name contains "test")', { skip: true }, () => {});
} else {
  process.env.MONGODB_URI = uri;
  process.env.JWT_SECRET = 'integration-test-secret-integration-test-secret';
  process.env.BCRYPT_ROUNDS = '4';
  process.env.ENFORCE_SERVICE_HOURS = 'false';
  process.env.QUEUE_TIMEZONE = 'UTC';
  process.env.NODE_ENV = 'test';
  process.env.MAIL_TRANSPORT = 'memory'; // reset codes land in an in-memory outbox instead of being emailed
  process.env.PUSH_ENABLED = 'false'; // never call the Expo push service from tests

  const mongoose = require('mongoose');
  const app = require('../src/app');
  const Provider = require('../src/models/Provider');
  const Service = require('../src/models/Service');
  const Slot = require('../src/models/Slot');
  const User = require('../src/models/User');
  const mailer = require('../src/services/mailer');
  const { toGeoPoint } = require('../src/utils/geo');

  let server;
  let base;

  const call = async (method, path, body, token) => {
    const res = await fetch(`${base}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    let json = null;
    try { json = await res.json(); } catch { /* empty body */ }
    return { status: res.status, body: json };
  };

  const register = async (name, role) => {
    const email = `${name}${Date.now()}${Math.random().toString(36).slice(2, 6)}@test.dev`;
    const res = await call('POST', '/auth/register', { name, email, password: 'Password123', role });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return { token: res.body.data.token, user: res.body.data.user, email };
  };

  const ctx = {};

  test.before(async () => {
    await mongoose.connect(uri);
    await mongoose.connection.dropDatabase();
    await mongoose.syncIndexes();
    server = http.createServer(app).listen(0);
    base = `http://127.0.0.1:${server.address().port}`;

    // Fixtures: two providers with located, published services (images are fake: Cloudinary is not used here).
    for (const key of ['A', 'B']) {
      const owner = await register(`provider${key}`, 'provider');
      const provider = await Provider.create({
        ownerUserId: owner.user.id,
        organisationName: `Org ${key}`,
        category: 'clinic',
        address: { line1: '1 Test Street', city: 'Testville' },
        location: toGeoPoint(77.209, 28.6139),
      });
      const service = await Service.create({
        providerId: provider._id,
        name: `Service ${key}`,
        estimatedDurationMinutes: 10,
        imageUrl: 'https://example.test/img.jpg',
        imagePublicId: `seed/test-${key}`,
        supportsTokens: true,
        supportsAppointments: true,
        isActive: true,
      });
      ctx[key] = { owner, provider, service };
    }
    ctx.customers = [];
    for (let i = 0; i < 6; i += 1) ctx.customers.push(await register(`customer${i}`, 'customer'));
  });

  test.after(async () => {
    if (server) server.close();
    await mongoose.connection.close();
  });

  test('TC-01/02/03: registration, duplicate email and wrong password', async () => {
    const c = ctx.customers[0];
    assert.equal(c.user.passwordHash, undefined);
    const dup = await call('POST', '/auth/register', { name: 'Dup', email: c.email, password: 'Password123', role: 'customer' });
    assert.equal(dup.status, 409);
    const bad = await call('POST', '/auth/login', { email: c.email, password: 'wrong-password1' });
    assert.equal(bad.status, 401);
    assert.equal(bad.body.data, undefined);
    const adminAttempt = await call('POST', '/auth/register', { name: 'Evil', email: 'evil@test.dev', password: 'Password123', role: 'admin' });
    assert.equal(adminAttempt.status, 400);
  });

  test('TC-04: a customer cannot use provider-only endpoints', async () => {
    const res = await call('POST', `/providers/${ctx.A.provider._id}/queue/call-next`, { serviceId: String(ctx.A.service._id) }, ctx.customers[0].token);
    assert.equal(res.status, 403);
  });

  test('TC-06: invalid coordinates are rejected', async () => {
    const res = await call('PATCH', `/providers/${ctx.A.provider._id}/location`, { longitude: 200, latitude: 10 }, ctx.A.owner.token);
    assert.equal(res.status, 400);
  });

  test('TC-07: a service cannot be published without an image', async () => {
    const created = await call('POST', `/providers/${ctx.A.provider._id}/services`, { name: 'No image yet' }, ctx.A.owner.token);
    assert.equal(created.status, 201);
    assert.equal(created.body.data.isActive, false);
    const publish = await call('PATCH', `/services/${created.body.data.id}`, { isActive: true }, ctx.A.owner.token);
    assert.equal(publish.status, 400);
    assert.equal(publish.body.error.code, 'IMAGE_REQUIRED');
  });

  test('TC-12/27: nearby returns active providers only, and excludes inactive ones', async () => {
    const near = await call('GET', '/providers/nearby?lat=28.6139&lng=77.209&radius=2000');
    assert.equal(near.status, 200);
    assert.ok(near.body.data.length >= 2);
    assert.ok(near.body.data.every((p) => typeof p.distanceMeters === 'number'));
    await call('PATCH', `/providers/${ctx.B.provider._id}`, { isActive: false }, ctx.B.owner.token);
    const after = await call('GET', '/providers/nearby?lat=28.6139&lng=77.209&radius=2000');
    assert.ok(!after.body.data.some((p) => p.id === String(ctx.B.provider._id)));
    const booking = await call('POST', '/tokens', { providerId: String(ctx.B.provider._id), serviceId: String(ctx.B.service._id) }, ctx.customers[0].token);
    assert.equal(booking.status, 404);
    await call('PATCH', `/providers/${ctx.B.provider._id}`, { isActive: true }, ctx.B.owner.token);
  });

  test('TC-16/17: token is server-numbered, and a retried key creates no duplicate', async () => {
    const body = { providerId: String(ctx.A.provider._id), serviceId: String(ctx.A.service._id), idempotencyKey: 'retry-key-12345' };
    const first = await call('POST', '/tokens', body, ctx.customers[0].token);
    assert.equal(first.status, 201);
    assert.equal(first.body.data.status, 'Waiting');
    assert.equal(first.body.data.tokenNumber, 1);
    const retry = await call('POST', '/tokens', body, ctx.customers[0].token);
    assert.equal(retry.status, 200);
    assert.equal(retry.body.data.id, first.body.data.id);
    const duplicate = await call('POST', '/tokens', { ...body, idempotencyKey: 'another-key-12345' }, ctx.customers[0].token);
    assert.equal(duplicate.status, 409);
    ctx.token1 = first.body.data;
  });

  test('TC-17: concurrent bookings by different customers get unique, gapless numbers', async () => {
    const body = { providerId: String(ctx.A.provider._id), serviceId: String(ctx.A.service._id) };
    const results = await Promise.all(ctx.customers.slice(1, 6).map((c) => call('POST', '/tokens', body, c.token)));
    assert.ok(results.every((r) => r.status === 201), JSON.stringify(results.map((r) => r.status)));
    const numbers = results.map((r) => r.body.data.tokenNumber).sort((a, b) => a - b);
    assert.deepEqual(numbers, [2, 3, 4, 5, 6]);
  });

  test('TC-18/19/23: call-next, illegal transitions and cross-provider access', async () => {
    const called = await call('POST', `/providers/${ctx.A.provider._id}/queue/call-next`, { serviceId: String(ctx.A.service._id) }, ctx.A.owner.token);
    assert.equal(called.status, 200);
    assert.equal(called.body.data.tokenNumber, 1);
    assert.equal(called.body.data.status, 'Called');

    const illegal = await call('PATCH', `/tokens/${ctx.token1.id}/status`, { status: 'Completed' }, ctx.A.owner.token);
    assert.equal(illegal.status, 409);
    const backward = await call('PATCH', `/tokens/${ctx.token1.id}/status`, { status: 'Waiting' }, ctx.A.owner.token);
    assert.equal(backward.status, 409);
    const byCustomer = await call('PATCH', `/tokens/${ctx.token1.id}/status`, { status: 'Serving' }, ctx.customers[0].token);
    assert.equal(byCustomer.status, 403);
    const otherProvider = await call('PATCH', `/tokens/${ctx.token1.id}/status`, { status: 'Serving' }, ctx.B.owner.token);
    assert.ok([403, 404].includes(otherProvider.status));
    const foreignQueue = await call('GET', `/providers/${ctx.A.provider._id}/queue?serviceId=${ctx.A.service._id}`, undefined, ctx.B.owner.token);
    assert.equal(foreignQueue.status, 403);
  });

  test('TC-24: a customer cannot read another customer\'s token', async () => {
    const res = await call('GET', `/tokens/${ctx.token1.id}`, undefined, ctx.customers[1].token);
    assert.equal(res.status, 404);
    const own = await call('GET', `/tokens/${ctx.token1.id}`, undefined, ctx.customers[0].token);
    assert.equal(own.status, 200);
  });

  test('TC-20/28: only one of two simultaneous bookings gets the slot; cancellation is owner-only', async () => {
    const start = new Date(Date.now() + 48 * 3600 * 1000);
    const slot = await Slot.create({ serviceId: ctx.A.service._id, providerId: ctx.A.provider._id, start, end: new Date(start.getTime() + 900000) });
    const body = { serviceId: String(ctx.A.service._id), slotId: String(slot._id) };
    const [r1, r2] = await Promise.all([call('POST', '/appointments', body, ctx.customers[0].token), call('POST', '/appointments', body, ctx.customers[1].token)]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409]);
    const winner = r1.status === 201 ? { res: r1, c: ctx.customers[0], other: ctx.customers[1] } : { res: r2, c: ctx.customers[1], other: ctx.customers[0] };
    const id = winner.res.body.data.id;
    const foreign = await call('POST', `/appointments/${id}/cancel`, {}, winner.other.token);
    assert.equal(foreign.status, 404);
    const own = await call('POST', `/appointments/${id}/cancel`, {}, winner.c.token);
    assert.equal(own.status, 200);
    assert.equal((await Slot.findById(slot._id)).status, 'open');
  });

  test('TC-26: malformed JSON and invalid ids give safe errors', async () => {
    const malformed = await call('POST', '/auth/login', '{"email": ');
    assert.equal(malformed.status, 400);
    const badId = await call('GET', '/providers/not-an-id');
    assert.equal(badId.status, 400);
    const text = JSON.stringify(badId.body) + JSON.stringify(malformed.body);
    assert.ok(!/stack|node_modules|at \w+ \(/i.test(text));
  });

  test('TC-30: estimates are null when the service has no duration', async () => {
    const noDuration = await Service.create({ providerId: ctx.A.provider._id, name: 'No duration', imageUrl: 'https://example.test/i.jpg', imagePublicId: 'seed/nd', supportsTokens: true, isActive: true });
    const res = await call('POST', '/tokens', { providerId: String(ctx.A.provider._id), serviceId: String(noDuration._id) }, ctx.customers[2].token);
    assert.equal(res.status, 201);
    assert.equal(res.body.data.estimatedWaitMinutes, null);
  });

  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const codeFor = (email) => {
    const mail = mailer.outbox.filter((m) => m.to === email).pop();
    assert.ok(mail, 'a reset email should have been sent');
    return /\b(\d{6})\b/.exec(mail.text)[1];
  };

  test('Password reset: same answer for unknown emails, code is single-use, old sessions end', async () => {
    const u = await register('resetuser', 'customer');
    const unknown = await call('POST', '/auth/forgot-password', { email: 'nobody-here@test.dev' });
    const known = await call('POST', '/auth/forgot-password', { email: u.email });
    assert.equal(unknown.status, 200);
    assert.equal(known.status, 200);
    assert.deepEqual(unknown.body, known.body, 'responses must not reveal whether the email exists');
    assert.equal(mailer.outbox.some((m) => m.to === 'nobody-here@test.dev'), false);

    const code = codeFor(u.email);
    const stored = await User.findOne({ email: u.email }).select('+passwordResetCodeHash');
    assert.notEqual(stored.passwordResetCodeHash, code, 'the code itself must not be stored');

    const wrongCode = code === '000000' ? '111111' : '000000';
    const wrong = await call('POST', '/auth/reset-password', { email: u.email, code: wrongCode, newPassword: 'NewPassword456' });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.body.error.code, 'INVALID_RESET_CODE');
    const weak = await call('POST', '/auth/reset-password', { email: u.email, code, newPassword: 'short' });
    assert.equal(weak.status, 400, 'new password must meet the same rules as registration');

    await pause(1100); // JWT issue times have one-second resolution
    const ok = await call('POST', '/auth/reset-password', { email: u.email, code, newPassword: 'NewPassword456' });
    assert.equal(ok.status, 200);
    const reuse = await call('POST', '/auth/reset-password', { email: u.email, code, newPassword: 'AnotherPass789' });
    assert.equal(reuse.status, 400, 'a code can be used once');

    assert.equal((await call('POST', '/auth/login', { email: u.email, password: 'Password123' })).status, 401);
    assert.equal((await call('POST', '/auth/login', { email: u.email, password: 'NewPassword456' })).status, 200);
    assert.equal((await call('GET', '/auth/me', undefined, u.token)).status, 401, 'a token from before the reset must stop working');
  });

  test('Password reset: the code stops working after too many wrong guesses', async () => {
    const u = await register('lockuser', 'customer');
    await call('POST', '/auth/forgot-password', { email: u.email });
    const code = codeFor(u.email);
    const wrongCode = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) {
      const r = await call('POST', '/auth/reset-password', { email: u.email, code: wrongCode, newPassword: 'NewPassword456' });
      assert.equal(r.status, 400);
    }
    const late = await call('POST', '/auth/reset-password', { email: u.email, code, newPassword: 'NewPassword456' });
    assert.equal(late.status, 400, 'even the correct code is refused after the attempt limit');
  });

  test('Push tokens: validation, registration, moving between accounts, unregistering', async () => {
    const a = ctx.customers[3];
    const b = ctx.customers[4];
    const token = 'ExponentPushToken[integrationTest_123]';
    assert.equal((await call('POST', '/me/push-token', { token: 'nope', platform: 'ios' }, a.token)).status, 400);
    assert.equal((await call('POST', '/me/push-token', { token, platform: 'windows' }, a.token)).status, 400);
    assert.equal((await call('POST', '/me/push-token', { token, platform: 'ios' })).status, 401);

    assert.equal((await call('POST', '/me/push-token', { token, platform: 'ios' }, a.token)).status, 200);
    assert.equal((await call('POST', '/me/push-token', { token, platform: 'ios' }, a.token)).status, 200);
    assert.equal((await User.findById(a.user.id)).pushTokens.length, 1, 'registering twice must not duplicate');

    // The phone is now used by another account: only that account should receive pushes.
    assert.equal((await call('POST', '/me/push-token', { token, platform: 'ios' }, b.token)).status, 200);
    assert.equal((await User.findById(a.user.id)).pushTokens.length, 0);
    assert.equal((await User.findById(b.user.id)).pushTokens.length, 1);

    assert.equal((await call('POST', '/me/push-token/unregister', { token }, b.token)).status, 200);
    assert.equal((await User.findById(b.user.id)).pushTokens.length, 0);
  });

}
