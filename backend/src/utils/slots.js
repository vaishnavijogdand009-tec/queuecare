// Generates consecutive slot intervals between start and end.
function generateSlots(start, end, slotMinutes, maxSlots = 48) {
  const slots = [];
  const step = slotMinutes * 60 * 1000;
  let cursor = start.getTime();
  while (cursor + step <= end.getTime() && slots.length < maxSlots) {
    slots.push({ start: new Date(cursor), end: new Date(cursor + step) });
    cursor += step;
  }
  return slots;
}

module.exports = { generateSlots };
