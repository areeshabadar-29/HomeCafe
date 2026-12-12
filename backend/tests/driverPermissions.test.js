const request = require('supertest');
const app = require('../src/app');
const {
  SEED_IDS,
  authHeaderForUserId,
  createUserWithToken,
  createDriverWithToken,
  placeTestOrder,
} = require('./helpers/testFixtures');

describe('Role and permission checks on driver endpoints', () => {
  let customerAuth;
  let ownerAuth;
  let adminAuth;
  let pendingDriver;
  let approvedDriver;
  let secondApprovedDriver;

  beforeAll(async () => {
    customerAuth = await authHeaderForUserId(SEED_IDS.customerId);
    ownerAuth = await authHeaderForUserId(SEED_IDS.ownerId);

    const admin = await createUserWithToken({
      name: 'Test Admin',
      email: 'admin-perm-test@homecafe.local',
      role: 'SUPER_ADMIN',
    });
    adminAuth = admin.authHeader;

    pendingDriver = await createDriverWithToken({
      name: 'Pending Driver',
      email: 'pending-driver@homecafe.local',
      plateNumber: 'LEB-2001',
      approvalStatus: 'PENDING',
    });

    approvedDriver = await createDriverWithToken({
      name: 'Approved Driver',
      email: 'approved-driver@homecafe.local',
      plateNumber: 'LEB-2002',
      approvalStatus: 'PENDING',
      approveForCafeId: SEED_IDS.cafeId,
    });

    secondApprovedDriver = await createDriverWithToken({
      name: 'Second Approved Driver',
      email: 'approved-driver-2@homecafe.local',
      plateNumber: 'LEB-2003',
      approvalStatus: 'APPROVED',
    });
  });

  test('rejects unauthenticated requests to /api/drivers/* with 401', async () => {
    const resMe = await request(app).get('/api/drivers/me');
    const resPool = await request(app).get('/api/drivers/pool');
    expect(resMe.status).toBe(401);
    expect(resPool.status).toBe(401);
  });

  test('blocks CUSTOMER, CAFE_OWNER, and SUPER_ADMIN from driver endpoints with 403', async () => {
    for (const authHeader of [customerAuth, ownerAuth, adminAuth]) {
      const meRes = await request(app).get('/api/drivers/me').set('Authorization', authHeader);
      const poolRes = await request(app).get('/api/drivers/pool').set('Authorization', authHeader);
      const delRes = await request(app)
        .get('/api/drivers/deliveries')
        .set('Authorization', authHeader);

      expect(meRes.status).toBe(403);
      expect(poolRes.status).toBe(403);
      expect(delRes.status).toBe(403);
    }
  });

  test('blocks unapproved (PENDING) driver from accepting a READY delivery order', async () => {
    const order = await placeTestOrder(app, customerAuth, { fulfillmentType: 'DELIVERY' });
    await request(app)
      .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
      .set('Authorization', ownerAuth)
      .send({ status: 'READY' });

    const meRes = await request(app)
      .get('/api/drivers/me')
      .set('Authorization', pendingDriver.authHeader);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.driver.canDeliver).toBe(false);

    const acceptRes = await request(app)
      .post(`/api/drivers/orders/${order.id}/accept`)
      .set('Authorization', pendingDriver.authHeader);
    expect(acceptRes.status).toBe(403);
  });

  test('hides customer address and phone in /api/drivers/pool before assignment', async () => {
    const order = await placeTestOrder(app, customerAuth, {
      fulfillmentType: 'DELIVERY',
      deliveryAddress: 'Secret House 99, Private Street',
    });
    await request(app)
      .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
      .set('Authorization', ownerAuth)
      .send({ status: 'READY' });

    const poolRes = await request(app)
      .get('/api/drivers/pool')
      .set('Authorization', approvedDriver.authHeader);
    expect(poolRes.status).toBe(200);

    const match = poolRes.body.data.orders.find((o) => o.id === order.id);
    expect(match).toBeDefined();
    expect(match.deliveryAddress).toBeUndefined();
    expect(match.customer).toBeUndefined();
  });

  test('blocks another approved driver from updating delivery status of an order assigned to someone else', async () => {
    const order = await placeTestOrder(app, customerAuth, { fulfillmentType: 'DELIVERY' });
    await request(app)
      .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
      .set('Authorization', ownerAuth)
      .send({ status: 'READY' });

    const acceptRes = await request(app)
      .post(`/api/drivers/orders/${order.id}/accept`)
      .set('Authorization', approvedDriver.authHeader);
    expect(acceptRes.status).toBe(200);

    // Second approved driver tries to mark first driver's order as PICKED_UP -> 403
    const hijackRes = await request(app)
      .patch(`/api/drivers/orders/${order.id}/status`)
      .set('Authorization', secondApprovedDriver.authHeader)
      .send({ status: 'PICKED_UP' });
    expect(hijackRes.status).toBe(403);
  });
});
