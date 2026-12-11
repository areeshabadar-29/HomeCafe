// Process entry point: creates the HTTP server, attaches Socket.IO, binds
// to a port, and wires up graceful shutdown of Prisma + Socket.IO.

const http = require('http');
const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/db');
const { initSocket } = require('./config/socket');

const server = http.createServer(app);
const io = initSocket(server);

server.listen(env.port, '0.0.0.0', () => {
  console.log(`HomeCafe API + Socket.IO listening on http://0.0.0.0:${env.port} [${env.nodeEnv}]`);
});

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  io.close();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
