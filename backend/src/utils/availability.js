// Decides whether a service accepts new tokens at a given moment.
// availability = { days: [0..6] (0 = Sunday), opensAt: 'HH:MM', closesAt: 'HH:MM' }

const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function localParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return {
    day: WEEKDAYS[get('weekday')],
    minutes: parseInt(get('hour'), 10) * 60 + parseInt(get('minute'), 10),
  };
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map((n) => parseInt(n, 10));
  return h * 60 + m;
}

function isOpenAt(availability, date = new Date(), timeZone = 'UTC') {
  if (!availability) return true;
  const { day, minutes } = localParts(date, timeZone);
  const days = Array.isArray(availability.days) ? availability.days : [];
  if (days.length > 0 && !days.includes(day)) return false;
  if (!availability.opensAt || !availability.closesAt) return true;
  return minutes >= toMinutes(availability.opensAt) && minutes <= toMinutes(availability.closesAt);
}

module.exports = { isOpenAt, localParts, toMinutes };
