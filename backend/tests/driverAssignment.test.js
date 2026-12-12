const request = require('supertest');
const app = require('../src/app');
const {
  SEED_IDS,
  authHeaderForUserId,
  createDriverWithToken,
  placeTestOrder,
} = require('./helpers/testFixtures');

describe('One-driver-per-order assignment & driver delivery completion', () => {
  let customerAuth;
  let ownerAuth;
  let driverA;
  let driverB;

  beforeAll(async () => {
    customerAuth = await authHeaderForUserId(SEED_IDS.customerId);
    ownerAuth = await authHeaderForUserId(SEED_IDS.ownerId);

    driverA = await createDriverWithToken({
      name: 'Driver Alpha',
      email: 'assign-driver-a@homecafe.local',
      plateNumber: 'LEB-4001',
      approvalStatus: 'APPROVED',
    });

    driverB = await createDriverWithToken({
      name: 'Driver Beta',
      email: 'assign-driver-b@homecafe.local',
      plateNumber: 'LEB-4002',
      approvalStatus: 'APPROVED',
    });
  });

  async function createReadyDeliveryOrder() {
    const order = await placeTestOrder(app, customerAuth, {
      fulfillmentType: 'DELIVERY',
      paymentMethod: 'CASH_ON_DELIVERY',
    });
    const readyRes = await request(app)
      .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
      .set('Authorization', ownerAuth)
      .send({ status: 'READY' });
    expect(readyRes.status).toBe(200);
    return order;
  }

  test('blocks a second driver from accepting an already-assigned order (sequential)', async () => {
    const order = await createReadyDeliveryOrder();

    const firstAccept = await request(app)
      .post(`/api/drivers/orders/${order.id}/accept`)
      .set('Authorization', driverA.authHeader);
    expect(firstAccept.status).toBe(200);
    expect(firstAccept.body.data.delivery.orderStatus).toBe('ASSIGNED');

    const secondAccept = await request(app)
      .post(`/api/drivers/orders/${order.id}/accept`)
      .set('Authorization', driverB.authHeader);
    expect(secondAccept.status).toBe(409);

    // Order details confirm only Driver A is assigned
    const detailRes = await request(app)
      .get(`/api/orders/${order.id}`)
      .set('Authorization', customerAuth);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.order.delivery.driver.id).toBe(driverA.user.id);
  });

  test('allows strictly one winner when two drivers race to accept concurrently', async () => {
    const order = await createReadyDeliveryOrder();

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/drivers/orders/${order.id}/accept`)
        .set('Authorization', driverA.authHeader),
      request(app)
        .post(`/api/drivers/orders/${order.id}/accept`)
        .set('Authorization', driverB.authHeader),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses[0]).toBe(200);
    expect([400, 409]).toContain(statuses[1]);

    const winnerId = resA.status === 200 ? driverA.user.id : driverB.user.id;
    const detailRes = await request(app)
      .get(`/api/orders/${order.id}`)
      .set('Authorization', ownerAuth);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.order.delivery.driver.id).toBe(winnerId);
  });

  test('prevents owner or another driver from double-assigning an order', async () => {
    const order = await createReadyDeliveryOrder();

    const ownerAssign1 = await request(app)
      .post(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/assign-driver`)
      .set('Authorization', ownerAuth)
      .send({ driverId: driverA.user.id });
    expect(ownerAssign1.status).toBe(200);

    const ownerAssign2 = await request(app)
      .post(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/assign-driver`)
      .set('Authorization', ownerAuth)
      .send({ driverId: driverB.user.id });
    expect([400, 409]).toContain(ownerAssign2.status);

    const driverBTry = await request(app)
      .post(`/api/drivers/orders/${order.id}/accept`)
      .set('Authorization', driverB.authHeader);
    expect(driverBTry.status).toBe(409);
  });

  test('auto-captures COD payment when assigned driver completes PICKED_UP -> DELIVERED', async () => {
    const order = await createReadyDeliveryOrder();

    await request(app)
      .post(`/api/drivers/orders/${order.id}/accept`)
      .set('Authorization', driverA.authHeader);

    // Driver cannot skip PICKED_UP and jump straight to DELIVERED
    const skipRes = await request(app)
      .patch(`/api/drivers/orders/${order.id}/status`)
      .set('Authorization', driverA.authHeader)
      .send({ status: 'DELIVERED' });
    expect(skipRes.status).toBe(400);

    const pickRes = await request(app)
      .patch(`/api/drivers/orders/${order.id}/status`)
      .set('Authorization', driverA.authHeader)
      .send({ status: 'PICKED_UP' });
    expect(pickRes.status).toBe(200);

    const deliverRes = await request(app)
      .patch(`/api/drivers/orders/${order.id}/status`)
      .set('Authorization', driverA.authHeader)
      .send({ status: 'DELIVERED' });
    expect(deliverRes.status).toBe(200);
    expect(deliverRes.body.data.delivery.orderStatus).toBe('DELIVERED');
    expect(deliverRes.body.data.delivery.paymentStatus).toBe('PAID');
  });
});
