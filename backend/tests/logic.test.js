// Pure business-rule tests. They need no database: run with `npm test`.
const test = require('node:test');
const assert = require('node:assert/strict');

const { canTokenTransition, canAppointmentTransition } = require('../src/utils/transitions');
const { isValidCoordinate, toGeoPoint } = require('../src/utils/geo');
const { isOpenAt } = require('../src/utils/availability');
const { queueDateFor } = require('../src/utils/queueDate');
const { generateSlots } = require('../src/utils/slots');
const escapeRegex = require('../src/utils/escapeRegex');
const { toProviderDto } = require('../src/utils/dto');

test('TC-19: illegal token transitions are rejected', () => {
  assert.equal(canTokenTransition('Completed', 'Waiting'), false);
  assert.equal(canTokenTransition('Waiting', 'Completed'), false);
  assert.equal(canTokenTransition('Cancelled', 'Called'), false);
  assert.equal(canTokenTransition('Waiting', 'Called'), true);
  assert.equal(canTokenTransition('Called', 'Serving'), true);
  assert.equal(canTokenTransition('Serving', 'Completed'), true);
});

test('appointment transitions follow the allowed map', () => {
  assert.equal(canAppointmentTransition('Booked', 'Confirmed'), true);
  assert.equal(canAppointmentTransition('Completed', 'Booked'), false);
  assert.equal(canAppointmentTransition('Cancelled', 'Confirmed'), false);
});

test('TC-06: coordinates outside valid ranges are rejected', () => {
  assert.equal(isValidCoordinate(77.2, 28.6), true);
  assert.equal(isValidCoordinate(200, 28.6), false);
  assert.equal(isValidCoordinate(77.2, 95), false);
  assert.equal(isValidCoordinate(NaN, 10), false);
  assert.equal(isValidCoordinate('77', '28'), false);
});

test('TC-11: GeoJSON point is stored as [longitude, latitude]', () => {
  assert.deepEqual(toGeoPoint(77.2, 28.6), { type: 'Point', coordinates: [77.2, 28.6] });
});

test('provider without location is not discoverable', () => {
  const dto = toProviderDto({ _id: 'a', organisationName: 'X', category: 'bank', isActive: true });
  assert.equal(dto.location, null);
  assert.equal(dto.isDiscoverable, false);
  const located = toProviderDto({ _id: 'a', organisationName: 'X', category: 'bank', isActive: true, location: { type: 'Point', coordinates: [77.2, 28.6] } });
  assert.equal(located.isDiscoverable, true);
  assert.deepEqual(located.location, { longitude: 77.2, latitude: 28.6 });
});

test('service opening hours and days are enforced in the queue time zone', () => {
  const availability = { days: [1, 2, 3, 4, 5], opensAt: '09:00', closesAt: '17:00' };
  // Monday 2026-10-19 10:00 UTC
  assert.equal(isOpenAt(availability, new Date('2026-10-19T10:00:00Z'), 'UTC'), true);
  assert.equal(isOpenAt(availability, new Date('2026-10-19T20:00:00Z'), 'UTC'), false);
  // Sunday is not an open day
  assert.equal(isOpenAt(availability, new Date('2026-10-18T10:00:00Z'), 'UTC'), false);
  // 10:00 UTC is 15:30 in Kolkata, still open
  assert.equal(isOpenAt(availability, new Date('2026-10-19T10:00:00Z'), 'Asia/Kolkata'), true);
  // 13:00 UTC is 18:30 in Kolkata, closed
  assert.equal(isOpenAt(availability, new Date('2026-10-19T13:00:00Z'), 'Asia/Kolkata'), false);
});

test('queue date follows the configured time zone', () => {
  const d = new Date('2026-10-18T20:00:00Z');
  assert.equal(queueDateFor(d, 'UTC'), '2026-10-18');
  assert.equal(queueDateFor(d, 'Asia/Kolkata'), '2026-10-19');
});

test('slot generation respects slot length and cap', () => {
  const start = new Date('2026-10-20T10:00:00Z');
  const end = new Date('2026-10-20T12:00:00Z');
  const slots = generateSlots(start, end, 30);
  assert.equal(slots.length, 4);
  assert.equal(slots[3].end.toISOString(), '2026-10-20T12:00:00.000Z');
  assert.equal(generateSlots(start, new Date('2026-10-20T10:20:00Z'), 30).length, 0);
  assert.equal(generateSlots(start, new Date('2026-10-22T10:00:00Z'), 5, 48).length, 48);
});

test('search input is escaped before use in a regular expression', () => {
  assert.equal(escapeRegex('a.b*c(d)'), 'a\\.b\\*c\\(d\\)');
  assert.equal(new RegExp(escapeRegex('x+')).test('xx'), false);
});
