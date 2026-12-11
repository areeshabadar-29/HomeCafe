const { z } = require('zod');
const { ORDER_STATUS } = require('../constants/orderStatus');
const { PAYMENT_METHOD_LIST } = require('../constants/savedDetails');

const itemCustomizationsSchema = z
  .object({
    spiceLevel: z.string().trim().max(40).optional(),
    extras: z.array(z.string().trim().max(80)).max(12).optional(),
    removals: z.array(z.string().trim().max(80)).max(12).optional(),
  })
  .optional();

const orderItemSchema = z.object({
  foodId: z.string().uuid('Invalid food id'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(100),
  customizations: itemCustomizationsSchema,
});

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Scheduled date must be in YYYY-MM-DD format');

const createOrderSchema = z.object({
  body: z
    .object({
      cafeId: z.string().uuid('Invalid café id'),
      items: z.array(orderItemSchema).min(1, 'Add at least one item to your order').max(50),
      fulfillmentType: z.enum(['DELIVERY', 'PICKUP'], {
        errorMap: () => ({ message: 'Fulfillment type must be DELIVERY or PICKUP' }),
      }),
      paymentMethod: z
        .string()
        .trim()
        .toUpperCase()
        .refine((v) => PAYMENT_METHOD_LIST.includes(v), {
          message: `Payment method must be one of: ${PAYMENT_METHOD_LIST.join(', ')}`,
        })
        .optional(),
      addressId: z.string().uuid('Invalid address id').optional(),
      deliveryAddress: z.string().trim().max(500).optional(),
      deliveryLat: z.coerce.number().finite().min(-90).max(90).optional(),
      deliveryLng: z.coerce.number().finite().min(-180).max(180).optional(),
      deliveryNote: z.string().trim().max(500).optional(),
      deliverySlot: z.string().trim().max(120).optional(),
      scheduledDate: dateString.optional(),
      notes: z.string().trim().max(500).optional(),
      promoCode: z.string().trim().max(40).optional(),
    })
    .refine(
      (data) => data.fulfillmentType !== 'DELIVERY' || !!data.deliveryAddress || !!data.addressId,
      {
        message: 'A delivery address is required for delivery orders',
        path: ['deliveryAddress'],
      }
    ),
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
