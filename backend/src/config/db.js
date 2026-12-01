// Single shared Prisma Client instance for the whole app.
// Import `prisma` from here everywhere instead of instantiating
// `new PrismaClient()` in multiple files — that would open multiple
// connection pools against SQL Server for no benefit.

const { PrismaClient } = require('@prisma/client');
const env = require('./env');

const prisma = new PrismaClient({
  log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
});

module.exports = prisma;
