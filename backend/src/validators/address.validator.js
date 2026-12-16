const { z } = require('zod');
const { ADDRESS_LABEL_LIST } = require('../constants/savedDetails');

const addressIdParam = z.string().uuid('Invalid address id');

const optionalCoord = (min, max, label) =>
  z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : NaN;
    })
    .refine((v) => v === undefined || v === null || (!Number.isNaN(v) && v >= min && v <= max), {
      message: `${label} must be between ${min} and ${max}`,
    });

const addressFields = {
  label: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => ADDRESS_LABEL_LIST.includes(v), {
      message: `Label must be one of: ${ADDRESS_LABEL_LIST.join(', ')}`,
    }),
  addressText: z
    .string()
    .trim()
    .min(5, 'Address must be at least 5 characters')
    .max(500, 'Address cannot exceed 500 characters'),
  lat: optionalCoord(-90, 90, 'Latitude'),
  lng: optionalCoord(-180, 180, 'Longitude'),
  deliveryNote: z
    .string()
    .trim()
    .max(500, 'Delivery note cannot exceed 500 characters')
    .nullable()
    .optional(),
  isDefault: z.boolean().optional(),
};

const createAddressSchema = z.object({
  body: z.object({
    ...addressFields,
    label: addressFields.label.optional().default('HOME'),
  }),
});

const updateAddressSchema = z.object({
  params: z.object({ addressId: addressIdParam }),
  body: z
    .object({
      label: addressFields.label.optional(),
      addressText: addressFields.addressText.optional(),
      lat: addressFields.lat,
      lng: addressFields.lng,
      deliveryNote: addressFields.deliveryNote,
      isDefault: addressFields.isDefault,
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

const addressIdParamSchema = z.object({
  params: z.object({ addressId: addressIdParam }),
});

module.exports = {
  createAddressSchema,
  updateAddressSchema,
  addressIdParamSchema,
};
