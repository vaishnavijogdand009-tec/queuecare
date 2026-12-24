const mongoose = require('mongoose');
const env = require('./env');

async function connectDb() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri);
  // Make sure indexes (including the 2dsphere index) exist before serving traffic.
  await mongoose.syncIndexes();
  console.log('MongoDB connected');
}

module.exports = { connectDb };
