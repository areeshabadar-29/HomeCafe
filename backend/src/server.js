// Process entry point: creates the HTTP server, attaches Socket.IO, binds
// to a port, and wires up graceful shutdown of Prisma + Socket.IO.

const http = require('http');
const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/db');
const { initSocket } = require('./config/socket');

const server = http.createServer(app);
const io = initSocket(server);

// Log unexpected errors clearly instead of letting transient socket/async errors kill the server silently.
process.on('unhandledRejection', (reason) => {
  console.error('[HomeCafe] Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[HomeCafe] Uncaught exception:', err);
  if (err && err.code === 'EADDRINUSE') {
    process.exit(1);
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[HomeCafe] Port ${env.port} is already in use. Stop the other server and retry.`);
    process.exit(1);
  }
  console.error('[HomeCafe] HTTP server error:', err);
});

if (io?.engine) {
  io.engine.on('connection_error', (err) => {
    console.warn('[HomeCafe] Socket.IO connection error:', err.code, err.message);
  });
}

server.listen(env.port, '0.0.0.0', () => {
  console.log(`HomeCafe API + Socket.IO listening on http://0.0.0.0:${env.port} [${env.nodeEnv}]`);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${signal} received. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    process.exit(0);
  }, 1500);
  forceTimer.unref();

  try {
    io.close();
    server.closeAllConnections?.();
    server.close(async () => {
      try {
        await prisma.$disconnect();
      } catch {
        // ignore disconnect errors during exit
      }
      process.exit(0);
    });
  } catch {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGUSR2', () => shutdown('SIGUSR2'));
