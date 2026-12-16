const { z } = require('zod');
const {
  VEHICLE_TYPE_LIST,
  DRIVER_APPROVAL_STATUS_LIST,
} = require('../constants/driver');

const uuidField = (label) => z.string().uuid(`Invalid ${label}`);

const moneyField = z.coerce
  .number()
  .finite()
  .min(0, 'Delivery fee cannot be negative')
  .max(50000, 'Delivery fee is too high')
  .transform((v) => Math.round(v * 100) / 100);

const updateDriverOnlineSchema = z.object({
  body: z.object({
    isOnline: z.boolean(),
  }),
});

const updateDriverLocationSchema = z.object({
  body: z.object({
    lat: z.coerce.number().finite().min(-90).max(90),
    lng: z.coerce.number().finite().min(-180).max(180),
  }),
});

const updateDriverProfileSchema = z.object({
  body: z
    .object({
      vehicleType: z
        .string()
        .trim()
        .toUpperCase()
        .refine((v) => VEHICLE_TYPE_LIST.includes(v), {
          message: `Vehicle type must be one of: ${VEHICLE_TYPE_LIST.join(', ')}`,
        })
        .optional(),
      plateNumber: z.string().trim().min(2).max(40).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

const acceptOrderSchema = z.object({
  params: z.object({ orderId: uuidField('order id') }),
  body: z
    .object({
      proposedFee: moneyField.optional(),
    })
    .optional()
    .default({}),
});

const proposeFeeSchema = z.object({
  params: z.object({ orderId: uuidField('order id') }),
  body: z.object({
    proposedFee: moneyField,
  }),
});

const updateDeliveryStatusSchema = z.object({
  params: z.object({ orderId: uuidField('order id') }),
  body: z.object({
    status: z.enum(['PICKED_UP', 'DELIVERED']),
  }),
});

const ownerAssignDriverSchema = z.object({
  params: z.object({
    cafeId: uuidField('café id'),
    orderId: uuidField('order id'),
  }),
  body: z.object({
    driverId: uuidField('driver id'),
    deliveryFee: moneyField.optional(),
  }),
});

const ownerDriverApprovalSchema = z.object({
  params: z.object({
    cafeId: uuidField('café id'),
    driverProfileId: uuidField('driver profile id'),
  }),
  body: z.object({
    status: z.enum(['APPROVED', 'REJECTED']),
  }),
});

const adminDriverApprovalSchema = z.object({
  params: z.object({
    driverProfileId: uuidField('driver profile id'),
  }),
  body: z.object({
    approvalStatus: z.enum(DRIVER_APPROVAL_STATUS_LIST),
  }),
});

const respondProposedFeeSchema = z.object({
  params: z.object({
    orderId: uuidField('order id'),
  }),
  body: z.object({
    decision: z.enum(['ACCEPT', 'REJECT']),
  }),
});

module.exports = {
  updateDriverOnlineSchema,
  updateDriverLocationSchema,
  updateDriverProfileSchema,
  acceptOrderSchema,
  proposeFeeSchema,
  updateDeliveryStatusSchema,
  ownerAssignDriverSchema,
  ownerDriverApprovalSchema,
  adminDriverApprovalSchema,
  respondProposedFeeSchema,
};
