// Pure state-machine helpers. Kept free of database imports so they are easy to unit test.

const TOKEN_TRANSITIONS = {
  Waiting: ['Called', 'Cancelled', 'No-show'],
  Called: ['Serving', 'Cancelled', 'No-show'],
  Serving: ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
  'No-show': [],
};

const APPOINTMENT_TRANSITIONS = {
  Booked: ['Confirmed', 'Completed', 'Cancelled', 'No-show'],
  Confirmed: ['Completed', 'Cancelled', 'No-show'],
  Completed: [],
  Cancelled: [],
  'No-show': [],
};

const canTransition = (map, from, to) => Array.isArray(map[from]) && map[from].includes(to);

module.exports = {
  TOKEN_TRANSITIONS,
  APPOINTMENT_TRANSITIONS,
  canTokenTransition: (from, to) => canTransition(TOKEN_TRANSITIONS, from, to),
  canAppointmentTransition: (from, to) => canTransition(APPOINTMENT_TRANSITIONS, from, to),
};
