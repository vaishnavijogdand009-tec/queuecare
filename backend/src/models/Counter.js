const mongoose = require('mongoose');

// One atomic counter document per provider/service/queue date.
const counterSchema = new mongoose.Schema({
  _id: { type: String },
  seq: { type: Number, default: 0 },
});

module.exports = mongoose.model('Counter', counterSchema);
