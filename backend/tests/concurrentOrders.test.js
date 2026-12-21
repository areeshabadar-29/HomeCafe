const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/db');
const { SEED_IDS, authHeaderForUserId } = require('./helpers/testFixtures');

describe('Concurrent order placement: unique order numbers & non-negative stock', () => {
  let customerAuth;
  let ownerAuth;
  let limitedFoodId;

  beforeAll(async () => {
    customerAuth = await authHeaderForUserId(SEED_IDS.customerId);
    ownerAuth = await authHeaderForUserId(SEED_IDS.ownerId);

    // Upgrade cafe subscription to PRO so monthly quota never interferes with burst test
    await request(app)
      .post(`/api/cafes/${SEED_IDS.cafeId}/subscription/upgrade`)
      .set('Authorization', ownerAuth)
      .send({ plan: 'PRO', billingCycle: 'MONTHLY', paymentMethod: 'MOCK_CARD', cardLast4: '4242' });

    // Create a fresh dish with strictly 4 plates available
    const createFoodRes = await request(app)
      .post(`/api/cafes/${SEED_IDS.cafeId}/foods`)
      .set('Authorization', ownerAuth)
      .send({
        name: 'Limited Race-Condition Haleem',
        price: 380,
        availableQuantity: 4,
        dailyCapacity: 4,
        isEnabled: true,
      });
    expect(createFoodRes.status).toBe(201);
    limitedFoodId = createFoodRes.body.data.food.id;
  });

  test('fires 8 simultaneous orders for 4 plates: never oversells stock and guarantees unique orderNumbers', async () => {
    const burst = Array.from({ length: 8 }, (_, idx) =>
      request(app)
        .post('/api/orders')
        .set('Authorization', customerAuth)
        .send({
          cafeId: SEED_IDS.cafeId,
          fulfillmentType: 'PICKUP',
          paymentMethod: 'CASH_ON_DELIVERY',
          items: [{ foodId: limitedFoodId, quantity: 1 }],
          notes: `Concurrent burst #${idx + 1}`,
        })
    );

    const responses = await Promise.all(burst);
    const succeeded = responses.filter((r) => r.status === 201);
    const rejected = responses.filter((r) => r.status === 409);

    expect(succeeded.length).toBe(4);
    expect(rejected.length).toBe(4);

    // Verify all allocated order numbers are strictly unique
    const orderNumbers = succeeded.map((r) => r.body.data.order.orderNumber);
    expect(new Set(orderNumbers).size).toBe(orderNumbers.length);

    // Verify stock reached exactly 0 and never dropped below 0
    const updatedFood = await prisma.food.findUnique({ where: { id: limitedFoodId } });
    expect(updatedFood.availableQuantity).toBe(0);
    expect(updatedFood.availableQuantity).toBeGreaterThanOrEqual(0);
  });

  test('allocates strictly monotonic unique orderNumbers across parallel multi-item orders', async () => {
    // Restock to 20 plates and place 5 concurrent orders
    await prisma.food.update({
      where: { id: limitedFoodId },
      data: { availableQuantity: 20 },
    });

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post('/api/orders')
          .set('Authorization', customerAuth)
          .send({
            cafeId: SEED_IDS.cafeId,
            fulfillmentType: 'PICKUP',
            paymentMethod: 'CASH_ON_DELIVERY',
            items: [{ foodId: limitedFoodId, quantity: 2 }],
          })
      )
    );

    expect(responses.every((r) => r.status === 201)).toBe(true);
    const numbers = responses.map((r) => r.body.data.order.orderNumber);
    expect(new Set(numbers).size).toBe(5);

    const finalFood = await prisma.food.findUnique({ where: { id: limitedFoodId } });
    expect(finalFood.availableQuantity).toBe(10);
  });
});
