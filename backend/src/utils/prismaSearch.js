// Provider-aware case-insensitive substring filter for Prisma.
// - PostgreSQL (Neon/Render) is case-sensitive by default and requires `mode: 'insensitive'`.
// - SQL Server is case-insensitive via collation and rejects the `mode` option.
// - In-memory mock DB handles `contains` case-insensitively.

function isPostgresDatabase(url = process.env.DATABASE_URL || '') {
  return /^postgres(ql)?:\/\//i.test(String(url).trim());
}

function containsCI(value, url = process.env.DATABASE_URL || '') {
  return isPostgresDatabase(url)
    ? { contains: value, mode: 'insensitive' }
    : { contains: value };
}

module.exports = {
  containsCI,
  isPostgresDatabase,
};
