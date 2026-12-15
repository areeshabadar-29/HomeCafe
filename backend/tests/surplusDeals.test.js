const request = require('supertest');
const app = require('../src/app');
const { SEED_IDS, authHeaderForUserId, placeTestOrder } = require('./helpers/testFixtures');

describe('End-of-Day Surplus Saver & Student Budget Meal pricing', () => {
  let ownerAuth;
  let customerAuth;

  beforeAll(async () => {
    ownerAuth = await authHeaderForUserId(SEED_IDS.ownerId);
    customerAuth = await authHeaderForUserId(SEED_IDS.customerId);
  });

  test('blocks customer from activating a surplus deal with 403', async () => {
    const res = await request(app)
      .patch(`/api/cafes/${SEED_IDS.cafeId}/foods/${SEED_IDS.foodId}/surplus`)
      .set('Authorization', customerAuth)
      .send({ discountPercent: 40, durationHours: 3 });

    expect(res.status).toBe(403);
  });

  test('activates 40% surplus deal, surfaces in surplus/budget search, discounts order, and clears cleanly', async () => {
    // 1. Activate 40% surplus deal on Rs 450 Chicken Biryani -> Rs 270
    const activateRes = await request(app)
      .patch(`/api/cafes/${SEED_IDS.cafeId}/foods/${SEED_IDS.foodId}/surplus`)
      .set('Authorization', ownerAuth)
      .send({ discountPercent: 40, durationHours: 3 });

    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.food.isSurplusActive).toBe(true);
    expect(activateRes.body.data.food.surplusDiscountPercent).toBe(40);
    expect(activateRes.body.data.food.originalPrice).toBe(450);
    expect(activateRes.body.data.food.effectivePrice).toBe(270);

    // 2. Appears in ?surplusOnly=true and Student Budget ?maxPrice=300
    const surplusList = await request(app).get('/api/foods?surplusOnly=true&maxPrice=300');
    expect(surplusList.status).toBe(200);
    const match = surplusList.body.data.foods.find((f) => f.id === SEED_IDS.foodId);
    expect(match).toBeTruthy();
    expect(match.effectivePrice).toBe(270);

    // 3. Ordering uses the Rs 270 surplus price
    const order = await placeTestOrder(app, customerAuth, {
      fulfillmentType: 'PICKUP',
      paymentMethod: 'CASH_ON_DELIVERY',
    });
    expect(order.subtotal).toBe(270);
    expect(order.total).toBe(270);

    // 4. Clear surplus deal
    const clearRes = await request(app)
      .patch(`/api/cafes/${SEED_IDS.cafeId}/foods/${SEED_IDS.foodId}/surplus`)
      .set('Authorization', ownerAuth)
      .send({ discountPercent: 0 });

    expect(clearRes.status).toBe(200);
    expect(clearRes.body.data.food.isSurplusActive).toBe(false);
    expect(clearRes.body.data.food.effectivePrice).toBe(450);
  });
});
