const { z } = require('zod');
const { PAYMENT_METHOD_LIST } = require('../constants/savedDetails');
const { VEHICLE_TYPE_LIST } = require('../constants/driver');

const EMAIL_ERROR = 'Please enter a valid email address (e.g. name@example.com)';

const strictEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email(EMAIL_ERROR)
  .regex(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i, EMAIL_ERROR);

const registerSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
      email: strictEmailSchema,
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
    email: strictEmailSchema,
    password: z.string().min(1, 'Password is required'),
  }),
});

const forgotPasswordSchema = z.object({
  body: z.object({
    email: strictEmailSchema,
  }),
});

const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().trim().min(16, 'Reset link or code is invalid or incomplete').max(256),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(72, 'Password is too long'),
  }),
});

const claimSuperAdminSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: strictEmailSchema,
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password is too long'),
    setupSecret: z.string().trim().min(1).max(200).optional(),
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
  forgotPasswordSchema,
  resetPasswordSchema,
  claimSuperAdminSchema,
  updatePreferencesSchema,
};
