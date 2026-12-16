const request = require('supertest');
const app = require('../src/app');
const {
  SEED_IDS,
  authHeaderForUserId,
  createUserWithToken,
  createDriverWithToken,
  placeTestOrder,
} = require('./helpers/testFixtures');

describe('Chat access control', () => {
  let customerAuth;
  let ownerAuth;
  let otherOwnerAuth;
  let outsiderCustomer;
  let assignedDriver;
  let unassignedDriver;

  beforeAll(async () => {
    customerAuth = await authHeaderForUserId(SEED_IDS.customerId);
    ownerAuth = await authHeaderForUserId(SEED_IDS.ownerId);
    otherOwnerAuth = await authHeaderForUserId(SEED_IDS.otherOwnerId);

    outsiderCustomer = await createUserWithToken({
      name: 'Outsider Customer',
      email: 'outsider-chat@homecafe.local',
      role: 'CUSTOMER',
    });

    assignedDriver = await createDriverWithToken({
      name: 'Chat Assigned Driver',
      email: 'chat-driver-a@homecafe.local',
      plateNumber: 'LEB-3001',
      approvalStatus: 'APPROVED',
    });

    unassignedDriver = await createDriverWithToken({
      name: 'Chat Unassigned Driver',
      email: 'chat-driver-b@homecafe.local',
      plateNumber: 'LEB-3002',
      approvalStatus: 'APPROVED',
    });
  });

  test('rejects unauthenticated requests to /api/chat/unread with 401', async () => {
    const res = await request(app).get('/api/chat/unread');
    expect(res.status).toBe(401);
  });

  test('enforces strict participant access on CUSTOMER_OWNER chat', async () => {
    const order = await placeTestOrder(app, customerAuth, { fulfillmentType: 'DELIVERY' });

    // Customer opens CUSTOMER_OWNER conversation and sends a message
    const convRes = await request(app)
      .post(`/api/chat/orders/${order.id}/conversations`)
      .set('Authorization', customerAuth)
      .send({ type: 'CUSTOMER_OWNER' });
    expect(convRes.status).toBe(200);
    const conversationId = convRes.body.data.conversation.id;

    const sendRes = await request(app)
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .set('Authorization', customerAuth)
      .send({ content: 'Please make it medium spice.' });
    expect(sendRes.status).toBe(201);

    // Owner can read and reply
    const ownerRead = await request(app)
      .get(`/api/chat/conversations/${conversationId}/messages`)
      .set('Authorization', ownerAuth);
    expect(ownerRead.status).toBe(200);
    expect(ownerRead.body.data.messages.length).toBe(1);

    const ownerReply = await request(app)
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .set('Authorization', ownerAuth)
      .send({ content: 'Sure, cooking now!' });
    expect(ownerReply.status).toBe(201);

    // Outsider customer, other cafe owner, and unassigned driver are all blocked (403)
    for (const intruderAuth of [
      outsiderCustomer.authHeader,
      otherOwnerAuth,
      unassignedDriver.authHeader,
    ]) {
      const openTry = await request(app)
        .post(`/api/chat/orders/${order.id}/conversations`)
        .set('Authorization', intruderAuth)
        .send({ type: 'CUSTOMER_OWNER' });
      expect(openTry.status).toBe(403);

      const readTry = await request(app)
        .get(`/api/chat/conversations/${conversationId}/messages`)
        .set('Authorization', intruderAuth);
      expect(readTry.status).toBe(403);

      const sendTry = await request(app)
        .post(`/api/chat/conversations/${conversationId}/messages`)
        .set('Authorization', intruderAuth)
        .send({ content: 'Unauthorized message' });
      expect(sendTry.status).toBe(403);
    }
  });

  test('blocks CUSTOMER_DRIVER chat until assigned, then allows only customer & assigned driver', async () => {
    const order = await placeTestOrder(app, customerAuth, { fulfillmentType: 'DELIVERY' });

    // Before assignment -> 400
    const beforeAssign = await request(app)
      .post(`/api/chat/orders/${order.id}/conversations`)
      .set('Authorization', customerAuth)
      .send({ type: 'CUSTOMER_DRIVER' });
    expect(beforeAssign.status).toBe(400);

    // Mark READY and let assignedDriver accept
    await request(app)
      .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
      .set('Authorization', ownerAuth)
      .send({ status: 'READY' });

    const acceptRes = await request(app)
      .post(`/api/drivers/orders/${order.id}/accept`)
      .set('Authorization', assignedDriver.authHeader);
    expect(acceptRes.status).toBe(201);

    // Customer & assigned driver can chat
    const convRes = await request(app)
      .post(`/api/chat/orders/${order.id}/conversations`)
      .set('Authorization', assignedDriver.authHeader)
      .send({ type: 'CUSTOMER_DRIVER' });
    expect(convRes.status).toBe(200);
    const driverConvId = convRes.body.data.conversation.id;

    const driverMsg = await request(app)
      .post(`/api/chat/conversations/${driverConvId}/messages`)
      .set('Authorization', assignedDriver.authHeader)
      .send({ content: 'At your gate!' });
    expect(driverMsg.status).toBe(201);

    const customerRead = await request(app)
      .get(`/api/chat/conversations/${driverConvId}/messages`)
      .set('Authorization', customerAuth);
    expect(customerRead.status).toBe(200);
    expect(customerRead.body.data.messages[0].content).toBe('At your gate!');

    // Cafe owner and unassigned driver are NOT participants of CUSTOMER_DRIVER -> 403
    for (const nonParticipant of [ownerAuth, unassignedDriver.authHeader, outsiderCustomer.authHeader]) {
      const readTry = await request(app)
        .get(`/api/chat/conversations/${driverConvId}/messages`)
        .set('Authorization', nonParticipant);
      expect(readTry.status).toBe(403);
    }
  });
});
