// A queue belongs to one "service day" in the configured time zone (YYYY-MM-DD).

function queueDateFor(date = new Date(), timeZone = 'UTC') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

module.exports = { queueDateFor };
