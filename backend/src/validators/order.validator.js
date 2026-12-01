const { z } = require('zod');
const { ORDER_STATUS } = require('../constants/orderStatus');

const orderItemSchema = z.object({
  foodId: z.string().uuid('Invalid food id'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(100),
});

const createOrderSchema = z.object({
  body: z
    .object({
      cafeId: z.string().uuid('Invalid café id'),
      items: z.array(orderItemSchema).min(1, 'Add at least one item to your order').max(50),
      fulfillmentType: z.enum(['DELIVERY', 'PICKUP'], {
        errorMap: () => ({ message: 'Fulfillment type must be DELIVERY or PICKUP' }),
      }),
      deliveryAddress: z.string().trim().max(500).optional(),
      notes: z.string().trim().max(500).optional(),
      promoCode: z.string().trim().max(40).optional(),
    })
    .refine((data) => data.fulfillmentType !== 'DELIVERY' || !!data.deliveryAddress, {
      message: 'A delivery address is required for delivery orders',
      path: ['deliveryAddress'],
    }),
});

const orderIdParamSchema = z.object({
  params: z.object({ orderId: z.string().uuid('Invalid order id') }),
});

const cafeOrderStatusSchema = z.object({
  params: z.object({
    cafeId: z.string().uuid('Invalid café id'),
    orderId: z.string().uuid('Invalid order id'),
  }),
  body: z.object({
    status: z.enum([
      ORDER_STATUS.ACCEPTED,
      ORDER_STATUS.COOKING,
      ORDER_STATUS.READY,
      ORDER_STATUS.DELIVERED,
      ORDER_STATUS.REJECTED,
    ]),
  }),
});

const listCafeOrdersSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  query: z
    .object({
      status: z.string().trim().optional(),
    })
    .optional(),
});

module.exports = {
  createOrderSchema,
  orderIdParamSchema,
  cafeOrderStatusSchema,
  listCafeOrdersSchema,
};
