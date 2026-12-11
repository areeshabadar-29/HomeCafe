const { z } = require('zod');
const { PAYMENT_METHOD_LIST } = require('../constants/savedDetails');
const { VEHICLE_TYPE_LIST } = require('../constants/driver');

const registerSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
      email: z.string().trim().toLowerCase().email('Invalid email address'),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .max(72, 'Password is too long'),
      phone: z.string().trim().max(20).optional(),
      role: z.enum(['CUSTOMER', 'CAFE_OWNER', 'DRIVER']).optional().default('CUSTOMER'),
      vehicleType: z
        .string()
        .trim()
        .toUpperCase()
        .refine((v) => VEHICLE_TYPE_LIST.includes(v), {
          message: `Vehicle type must be one of: ${VEHICLE_TYPE_LIST.join(', ')}`,
        })
        .optional(),
      plateNumber: z.string().trim().min(2, 'Plate number is required').max(40).optional(),
    })
    .refine((data) => data.role !== 'DRIVER' || Boolean(data.vehicleType), {
      message: 'Vehicle type is required for driver signup',
      path: ['vehicleType'],
    })
    .refine((data) => data.role !== 'DRIVER' || Boolean(data.plateNumber), {
      message: 'Vehicle plate number is required for driver signup',
      path: ['plateNumber'],
    }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
});

const claimSuperAdminSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().toLowerCase().email('Invalid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password is too long'),
  }),
});

const updatePreferencesSchema = z.object({
  body: z.object({
    defaultPaymentMethod: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => PAYMENT_METHOD_LIST.includes(v), {
        message: `Payment method must be one of: ${PAYMENT_METHOD_LIST.join(', ')}`,
      }),
  }),
});

module.exports = {
  registerSchema,
  loginSchema,
  claimSuperAdminSchema,
  updatePreferencesSchema,
};
