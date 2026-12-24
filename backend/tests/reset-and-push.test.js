// Unit tests for password-reset and push-notification helpers. No database or network needed.
const test = require('node:test');
const assert = require('node:assert/strict');

const { generateCode, hashCode, verifyCode } = require('../src/utils/resetCode');
const { isTokenStale } = require('../src/utils/authTokens');
const { isValidExpoPushToken, buildMessages, chunk, tokensToRemove } = require('../src/utils/push');

const SECRET = 'unit-test-secret';

test('reset code is always exactly 6 digits', () => {
  for (let i = 0; i < 500; i += 1) assert.match(generateCode(), /^\d{6}$/);
});

test('reset codes are not constant (random source works)', () => {
  const seen = new Set(Array.from({ length: 50 }, generateCode));
  assert.ok(seen.size > 40);
});

test('stored hash is not the code, and is deterministic for the same inputs', () => {
  const h = hashCode('123456', 'a@b.com', SECRET);
  assert.notEqual(h, '123456');
  assert.match(h, /^[a-f0-9]{64}$/);
  assert.equal(h, hashCode('123456', 'a@b.com', SECRET));
  assert.equal(h, hashCode('123456', 'A@B.com', SECRET), 'email is case-insensitive');
});

test('a code is bound to its email and to the server secret', () => {
  const h = hashCode('123456', 'a@b.com', SECRET);
  assert.equal(verifyCode('123456', 'a@b.com', SECRET, h), true);
  assert.equal(verifyCode('123457', 'a@b.com', SECRET, h), false, 'wrong code');
  assert.equal(verifyCode('123456', 'other@b.com', SECRET, h), false, 'replayed against another account');
  assert.equal(verifyCode('123456', 'a@b.com', 'different-secret', h), false, 'different secret');
});

test('verifyCode rejects malformed input instead of throwing', () => {
  const h = hashCode('123456', 'a@b.com', SECRET);
  assert.equal(verifyCode(undefined, 'a@b.com', SECRET, h), false);
  assert.equal(verifyCode('123456', 'a@b.com', SECRET, undefined), false);
  assert.equal(verifyCode('123456', 'a@b.com', SECRET, 'not-hex'), false);
  assert.equal(verifyCode('123456', 'a@b.com', SECRET, 'abcd'), false);
});

test('tokens issued before a password change are stale, later ones are not', () => {
  const changed = new Date('2026-10-19T10:00:00Z');
  const sec = Math.floor(changed.getTime() / 1000);
  assert.equal(isTokenStale(sec - 60, changed), true);
  assert.equal(isTokenStale(sec - 1, changed), true);
  assert.equal(isTokenStale(sec, changed), false);
  assert.equal(isTokenStale(sec + 60, changed), false);
  assert.equal(isTokenStale(sec - 60, undefined), false, 'no password change recorded');
  assert.equal(isTokenStale(undefined, changed), true, 'token without iat is treated as stale');
});

test('Expo push token format validation', () => {
  assert.equal(isValidExpoPushToken('ExponentPushToken[abcDEF123_-xyz]'), true);
  assert.equal(isValidExpoPushToken('ExpoPushToken[abc123]'), true);
  assert.equal(isValidExpoPushToken('not-a-token'), false);
  assert.equal(isValidExpoPushToken('ExponentPushToken[]'), false);
  assert.equal(isValidExpoPushToken('ExponentPushToken[a b]'), false);
  assert.equal(isValidExpoPushToken('ExponentPushToken[' + 'a'.repeat(300) + ']'), false);
  assert.equal(isValidExpoPushToken(undefined), false);
  assert.equal(isValidExpoPushToken({ toString: () => 'ExponentPushToken[x]' }), false);
});

test('push messages: invalid tokens are dropped, text is capped, defaults are set', () => {
  const msgs = buildMessages(['ExponentPushToken[ok1]', 'garbage', 'ExponentPushToken[ok2]'], {
    title: 'T'.repeat(500),
    body: 'B'.repeat(500),
    data: { type: 'token', relatedEntityId: 'abc' },
  });
  assert.equal(msgs.length, 2);
  assert.deepEqual(msgs.map((m) => m.to), ['ExponentPushToken[ok1]', 'ExponentPushToken[ok2]']);
  assert.equal(msgs[0].title.length, 120);
  assert.equal(msgs[0].body.length, 300);
  assert.equal(msgs[0].channelId, 'default');
  assert.deepEqual(msgs[0].data, { type: 'token', relatedEntityId: 'abc' });
  assert.deepEqual(buildMessages([], { title: 'a', body: 'b' }), []);
});

test('push batches never exceed 100 messages', () => {
  const list = Array.from({ length: 250 }, (_, i) => i);
  const parts = chunk(list);
  assert.deepEqual(parts.map((p) => p.length), [100, 100, 50]);
  assert.equal(chunk([]).length, 0);
});

test('only DeviceNotRegistered tickets cause a token to be removed', () => {
  const messages = [{ to: 'ExponentPushToken[a]' }, { to: 'ExponentPushToken[b]' }, { to: 'ExponentPushToken[c]' }, { to: 'ExponentPushToken[d]' }];
  const tickets = [
    { status: 'ok', id: '1' },
    { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
    { status: 'error', message: 'too big', details: { error: 'MessageTooBig' } },
    null,
  ];
  assert.deepEqual(tokensToRemove(messages, tickets), ['ExponentPushToken[b]']);
  assert.deepEqual(tokensToRemove(messages, undefined), []);
  assert.deepEqual(tokensToRemove(messages, { error: 'bad shape' }), []);
});
