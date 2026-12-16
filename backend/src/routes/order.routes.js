// All order routes require a logged-in user; none are role-gated — placing
// an order is available to CUSTOMER and CAFE_OWNER accounts alike (an
// owner can order from someone else's café).

const express = require('express');
const orderController = require('../controllers/order.controller');
const driverController = require('../controllers/driver.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const { createOrderSchema, orderIdParamSchema } = require('../validators/order.validator');
const { respondProposedFeeSchema } = require('../validators/driver.validator');

const router = express.Router();

router.post('/', authenticate, validate(createOrderSchema), orderController.createOrder);

// Registered before '/:orderId' so the literal path isn't captured as a param.
router.get('/mine', authenticate, orderController.listMyOrders);

router.get('/:orderId', authenticate, validate(orderIdParamSchema), orderController.getOrder);

router.patch(
  '/:orderId/cancel',
  authenticate,
  validate(orderIdParamSchema),
  orderController.cancelOrder
);

router.patch(
  '/:orderId/delivery-fee/respond',
  authenticate,
  validate(respondProposedFeeSchema),
  driverController.respondToProposedFee
);

router.patch(
  '/:orderId/payment/collect',
  authenticate,
  validate(orderIdParamSchema),
  orderController.confirmPaymentCollected
);

module.exports = router;
