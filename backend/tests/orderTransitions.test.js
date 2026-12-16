const request = require('supertest');
const app = require('../src/app');
const {
  ORDER_STATUS,
  isTransitionAllowed,
  isCustomerTransitionAllowed,
  isDriverTransitionAllowed,
} = require('../src/constants/orderStatus');
const {
  SEED_IDS,
  authHeaderForUserId,
  placeTestOrder,
} = require('./helpers/testFixtures');

describe('Order status transition rules & payment lifecycle', () => {
  let customerAuth;
  let ownerAuth;

  beforeAll(async () => {
    customerAuth = await authHeaderForUserId(SEED_IDS.customerId);
    ownerAuth = await authHeaderForUserId(SEED_IDS.ownerId);
  });

  describe('State-machine transition matrix', () => {
    test('allows valid forward transitions and blocks skipping or reversing states', () => {
      expect(isTransitionAllowed(ORDER_STATUS.PLACED, ORDER_STATUS.ACCEPTED)).toBe(true);
      expect(isTransitionAllowed(ORDER_STATUS.PLACED, ORDER_STATUS.COOKING)).toBe(true);
      expect(isTransitionAllowed(ORDER_STATUS.COOKING, ORDER_STATUS.READY)).toBe(true);
      expect(isTransitionAllowed(ORDER_STATUS.READY, ORDER_STATUS.ASSIGNED)).toBe(true);
      expect(isTransitionAllowed(ORDER_STATUS.READY, ORDER_STATUS.DELIVERED)).toBe(true);
      expect(isTransitionAllowed(ORDER_STATUS.ASSIGNED, ORDER_STATUS.PICKED_UP)).toBe(true);
      expect(isTransitionAllowed(ORDER_STATUS.PICKED_UP, ORDER_STATUS.DELIVERED)).toBe(true);

      // Illegal skips / terminal state mutations
      expect(isTransitionAllowed(ORDER_STATUS.PLACED, ORDER_STATUS.DELIVERED)).toBe(false);
      expect(isTransitionAllowed(ORDER_STATUS.COOKING, ORDER_STATUS.CANCELLED)).toBe(false);
      expect(isTransitionAllowed(ORDER_STATUS.COOKING, ORDER_STATUS.DELIVERED)).toBe(false);
      expect(isTransitionAllowed(ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED)).toBe(false);
      expect(isTransitionAllowed(ORDER_STATUS.REJECTED, ORDER_STATUS.ACCEPTED)).toBe(false);
    });

    test('restricts customer cancellations to PLACED and ACCEPTED only', () => {
      expect(isCustomerTransitionAllowed(ORDER_STATUS.PLACED, ORDER_STATUS.CANCELLED)).toBe(true);
      expect(isCustomerTransitionAllowed(ORDER_STATUS.ACCEPTED, ORDER_STATUS.CANCELLED)).toBe(true);
      expect(isCustomerTransitionAllowed(ORDER_STATUS.COOKING, ORDER_STATUS.CANCELLED)).toBe(false);
      expect(isCustomerTransitionAllowed(ORDER_STATUS.READY, ORDER_STATUS.CANCELLED)).toBe(false);
      expect(isCustomerTransitionAllowed(ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED)).toBe(false);
    });

    test('restricts driver transitions strictly to ASSIGNED -> PICKED_UP -> DELIVERED', () => {
      expect(isDriverTransitionAllowed(ORDER_STATUS.ASSIGNED, ORDER_STATUS.PICKED_UP)).toBe(true);
      expect(isDriverTransitionAllowed(ORDER_STATUS.PICKED_UP, ORDER_STATUS.DELIVERED)).toBe(true);
      expect(isDriverTransitionAllowed(ORDER_STATUS.ASSIGNED, ORDER_STATUS.DELIVERED)).toBe(false);
      expect(isDriverTransitionAllowed(ORDER_STATUS.READY, ORDER_STATUS.PICKED_UP)).toBe(false);
    });
  });

  describe('HTTP API order lifecycle & COD/Sandbox payments', () => {
    test('rejects illegal owner transition PLACED -> DELIVERED with 400', async () => {
      const order = await placeTestOrder(app, customerAuth, {
        fulfillmentType: 'PICKUP',
        paymentMethod: 'CASH_ON_DELIVERY',
      });
      expect(order.status).toBe('PLACED');
      expect(order.paymentProvider).toBe('COD');
      expect(order.paymentStatus).toBe('PENDING');

      const res = await request(app)
        .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
        .set('Authorization', ownerAuth)
        .send({ status: 'DELIVERED' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('completes full pickup lifecycle and auto-captures COD payment on DELIVERED', async () => {
      const order = await placeTestOrder(app, customerAuth, {
        fulfillmentType: 'PICKUP',
        paymentMethod: 'CASH_ON_DELIVERY',
      });

      const step1 = await request(app)
        .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
        .set('Authorization', ownerAuth)
        .send({ status: 'COOKING' });
      expect(step1.status).toBe(200);
      expect(step1.body.data.order.status).toBe('COOKING');

      // Customer cannot cancel once kitchen started cooking
      const lateCancel = await request(app)
        .patch(`/api/orders/${order.id}/cancel`)
        .set('Authorization', customerAuth);
      expect(lateCancel.status).toBe(400);

      const step2 = await request(app)
        .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
        .set('Authorization', ownerAuth)
        .send({ status: 'READY' });
      expect(step2.status).toBe(200);

      const step3 = await request(app)
        .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
        .set('Authorization', ownerAuth)
        .send({ status: 'DELIVERED' });
      expect(step3.status).toBe(200);
      expect(step3.body.data.order.status).toBe('DELIVERED');
      expect(step3.body.data.order.paymentStatus).toBe('PAID');
      expect(step3.body.data.order.paidAt).toBeTruthy();

      // Terminal DELIVERED order cannot be rejected afterwards
      const postDeliver = await request(app)
        .patch(`/api/cafes/${SEED_IDS.cafeId}/orders/${order.id}/status`)
        .set('Authorization', ownerAuth)
        .send({ status: 'REJECTED' });
      expect(postDeliver.status).toBe(400);
    });

    test('authorizes sandbox payment on non-COD order and refunds when customer cancels', async () => {
      const order = await placeTestOrder(app, customerAuth, {
        fulfillmentType: 'PICKUP',
        paymentMethod: 'JAZZCASH',
      });
      expect(order.paymentProvider).toBe('SANDBOX');
      expect(order.paymentStatus).toBe('AUTHORIZED');
      expect(order.paymentReference).toMatch(/^SBX-/);

      const cancelRes = await request(app)
        .patch(`/api/orders/${order.id}/cancel`)
        .set('Authorization', customerAuth);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.order.status).toBe('CANCELLED');
      expect(cancelRes.body.data.order.paymentStatus).toBe('REFUNDED');
    });

    test('allows owner to mark COD payment collected and blocks customer with 403', async () => {
      const order = await placeTestOrder(app, customerAuth, {
        fulfillmentType: 'PICKUP',
        paymentMethod: 'CASH_ON_DELIVERY',
      });

      const customerAttempt = await request(app)
        .patch(`/api/orders/${order.id}/payment/collect`)
        .set('Authorization', customerAuth);
      expect(customerAttempt.status).toBe(403);

      const ownerCollect = await request(app)
        .patch(`/api/orders/${order.id}/payment/collect`)
        .set('Authorization', ownerAuth);
      expect(ownerCollect.status).toBe(200);
      expect(ownerCollect.body.data.order.paymentStatus).toBe('PAID');
    });
  });
});
