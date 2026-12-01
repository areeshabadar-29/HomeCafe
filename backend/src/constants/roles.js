// Matches the Prisma `Role` enum. Kept as a plain JS object too so
// middleware/services can reference roles without importing the
// generated Prisma client just for an enum.

const ROLES = Object.freeze({
  CUSTOMER: 'CUSTOMER',
  CAFE_OWNER: 'CAFE_OWNER',
  ADMIN: 'ADMIN',
});

module.exports = { ROLES };
