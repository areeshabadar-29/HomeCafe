/**
 * Real SQL Server Prisma integration suite.
 *
 * Runs against the live SQL Server instance configured in backend/.env when
 * USE_REAL_DB_TESTS=true (via `npm run test:real-db`), and skips cleanly in
 * mock-only CI runs so both paths stay deterministic and fast.
 */

const runRealDb = process.env.USE_REAL_DB_TESTS === 'true';
const describeReal = runRealDb ? describe : describe.skip;

describeReal('Real SQL Server Prisma integration (constraints, unique keys & transactions)', () => {
  let prisma;
  const createdUserIds = [];
  const createdOrderIds = [];
  let testCafeId = null;
  let testCustomerId = null;

  beforeAll(async () => {
    jest.setTimeout(30000);
    require('dotenv').config();
    const { PrismaClient } = require('@prisma/client');
    prisma = new PrismaClient();
    await prisma.$connect();

    // Ensure seeded customer & cafe exist (idempotent seed has already populated them)
    const customer = await prisma.user.findUnique({
      where: { email: 'hira@homecafe.local' },
    });
    const cafe = await prisma.cafe.findFirst({ where: { isActive: true } });
    testCustomerId = customer?.id || null;
    testCafeId = cafe?.id || null;
  });

  afterAll(async () => {
    if (!prisma) return;
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  test('executes live SQL Server query via Prisma Client', async () => {
    const result = await prisma.$queryRaw`SELECT 1 AS ok`;
    expect(Number(result[0].ok)).toBe(1);
  });

  test('enforces SQL Server CHECK constraint on users.role', async () => {
    const bogusEmail = `check-role-${Date.now()}@homecafe.local`;
    await expect(
      prisma.user.create({
        data: {
          name: 'Invalid Role User',
          email: bogusEmail,
          passwordHash: 'not-a-real-hash',
          role: 'HACKER_GOD_MODE',
        },
      })
    ).rejects.toThrow();
  });

  test('enforces SQL Server CHECK constraint on orders.status and paymentMethod', async () => {
    if (!testCustomerId || !testCafeId) return;

    await expect(
      prisma.order.create({
        data: {
          orderNumber: 900001 + Math.floor(Math.random() * 50000),
          customerId: testCustomerId,
          cafeId: testCafeId,
          status: 'TELEPORTED',
          fulfillmentType: 'PICKUP',
          paymentMethod: 'CASH_ON_DELIVERY',
          subtotal: 100,
          total: 100,
        },
      })
    ).rejects.toThrow();

    await expect(
      prisma.order.create({
        data: {
          orderNumber: 950001 + Math.floor(Math.random() * 40000),
          customerId: testCustomerId,
          cafeId: testCafeId,
          status: 'PLACED',
          fulfillmentType: 'PICKUP',
          paymentMethod: 'CRYPTO_SCAM',
          subtotal: 100,
          total: 100,
        },
      })
    ).rejects.toThrow();
  });

  test('enforces unique constraint on (cafeId, orderNumber) at the SQL Server layer', async () => {
    if (!testCustomerId || !testCafeId) return;

    const uniqueNum = 800000 + Math.floor(Math.random() * 90000);
    const first = await prisma.order.create({
      data: {
        orderNumber: uniqueNum,
        customerId: testCustomerId,
        cafeId: testCafeId,
        status: 'PLACED',
        fulfillmentType: 'PICKUP',
        paymentMethod: 'CASH_ON_DELIVERY',
        subtotal: 250,
        total: 250,
      },
    });
    createdOrderIds.push(first.id);

    await expect(
      prisma.order.create({
        data: {
          orderNumber: uniqueNum,
          customerId: testCustomerId,
          cafeId: testCafeId,
          status: 'PLACED',
          fulfillmentType: 'PICKUP',
          paymentMethod: 'CASH_ON_DELIVERY',
          subtotal: 250,
          total: 250,
        },
      })
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  test('persists and rolls back Prisma interactive transactions atomically', async () => {
    const rollbackEmail = `rollback-${Date.now()}@homecafe.local`;

    await expect(
      prisma.$transaction(async (tx) => {
        const u = await tx.user.create({
          data: {
            name: 'Rollback Test',
            email: rollbackEmail,
            passwordHash: 'hash',
            role: 'CUSTOMER',
          },
        });
        createdUserIds.push(u.id);
        throw new Error('Force rollback');
      })
    ).rejects.toThrow('Force rollback');

    const shouldNotExist = await prisma.user.findUnique({ where: { email: rollbackEmail } });
    expect(shouldNotExist).toBeNull();
  });
});
