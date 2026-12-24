const http = require('http');
const mongoose = require('mongoose');
const env = require('./config/env');
const { connectDb } = require('./config/db');
const { initSocket } = require('./socket');
const app = require('./app');

async function main() {
  await connectDb();
  const server = http.createServer(app);
  initSocket(server);
  server.listen(env.port, '0.0.0.0', () => {
    console.log(`QueueCare API listening on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
