// Idempotently applies PostgreSQL CHECK constraints matching our SQL Server
// migration so Neon PostgreSQL enforces domain enums at the database layer too.
// Executed automatically during `npm run prisma:deploy:postgres`.

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const CONSTRAINTS = [
  {
    table: 'users',
    name: 'CK_users_role',
    expr: `"role" IN ('CUSTOMER', 'CAFE_OWNER', 'DRIVER', 'SUPER_ADMIN')`,
  },
  {
    table: 'users',
    name: 'CK_users_defaultPaymentMethod',
    expr: `"defaultPaymentMethod" IN ('CASH_ON_DELIVERY', 'JAZZCASH', 'EASYPAISA', 'CARD')`,
  },
  {
    table: 'orders',
    name: 'CK_orders_status',
    expr: `"status" IN ('PLACED', 'ACCEPTED', 'COOKING', 'READY', 'ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED', 'REJECTED')`,
  },
  {
    table: 'orders',
    name: 'CK_orders_paymentMethod',
    expr: `"paymentMethod" IN ('CASH_ON_DELIVERY', 'JAZZCASH', 'EASYPAISA', 'CARD')`,
  },
  {
    table: 'orders',
    name: 'CK_orders_paymentStatus',
    expr: `"paymentStatus" IN ('PENDING', 'AUTHORIZED', 'PAID', 'REFUNDED', 'FAILED')`,
  },
  {
    table: 'orders',
    name: 'CK_orders_fulfillmentType',
    expr: `"fulfillmentType" IN ('DELIVERY', 'PICKUP')`,
  },
  {
    table: 'cafes',
    name: 'CK_cafes_status',
    expr: `"status" IN ('PENDING', 'APPROVED', 'SUSPENDED')`,
  },
  {
    table: 'driver_profiles',
    name: 'CK_driver_profiles_approvalStatus',
    expr: `"approvalStatus" IN ('PENDING', 'APPROVED', 'REJECTED')`,
  },
];

async function main() {
  const url = process.env.DATABASE_URL || '';
  if (!/^postgres(ql)?:\/\//i.test(url)) {
    console.log('Skipping PostgreSQL CHECK constraints (DATABASE_URL is not PostgreSQL).');
    return;
  }

  for (const c of CONSTRAINTS) {
    const sql = `
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = '${c.name}'
        ) THEN
          ALTER TABLE "${c.table}" ADD CONSTRAINT "${c.name}" CHECK (${c.expr});
        END IF;
      END $$;
    `;
    await prisma.$executeRawUnsafe(sql);
  }

  console.log(`Verified ${CONSTRAINTS.length} PostgreSQL CHECK constraints.`);
}

main()
  .catch((err) => {
    console.error('Failed to apply PostgreSQL CHECK constraints:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
