// Process entry point: binds the Express app to a port and wires up
// graceful shutdown of the Prisma connection pool.

const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/db');

const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`HomeCafe API listening on http://0.0.0.0:${env.port} [${env.nodeEnv}]`);
});

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
