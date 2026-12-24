const ROLES = ['customer', 'provider'];

const CATEGORIES = ['hospital', 'clinic', 'bank', 'college', 'government', 'salon', 'repair', 'other'];

const TOKEN_STATUS = ['Waiting', 'Called', 'Serving', 'Completed', 'Cancelled', 'No-show'];
const ACTIVE_TOKEN_STATUS = ['Waiting', 'Called', 'Serving'];

const APPOINTMENT_STATUS = ['Booked', 'Confirmed', 'Cancelled', 'Completed', 'No-show'];
const ACTIVE_APPOINTMENT_STATUS = ['Booked', 'Confirmed'];

const ALLOWED_IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp'];

module.exports = {
  ROLES,
  CATEGORIES,
  TOKEN_STATUS,
  ACTIVE_TOKEN_STATUS,
  APPOINTMENT_STATUS,
  ACTIVE_APPOINTMENT_STATUS,
  ALLOWED_IMAGE_FORMATS,
};
