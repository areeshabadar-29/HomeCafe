// Saved customer delivery addresses (strictly scoped to the authenticated user).

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');

function toPublicAddress(address) {
  if (!address) return null;
  return {
    id: address.id,
    label: address.label,
    addressText: address.addressText,
    lat: address.lat ?? null,
    lng: address.lng ?? null,
    deliveryNote: address.deliveryNote || '',
    isDefault: Boolean(address.isDefault),
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
  };
}

async function listMyAddresses(userId) {
  const rows = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
  });
  return rows.map(toPublicAddress);
}

async function getOwnedAddress(userId, addressId) {
  const address = await prisma.address.findUnique({ where: { id: addressId } });
  if (!address) {
    throw ApiError.notFound('Address not found');
  }
  if (address.userId !== userId) {
    throw ApiError.forbidden('You do not have permission to access this address');
  }
  return address;
}

async function createAddress(userId, { label, addressText, lat, lng, deliveryNote, isDefault }) {
  const existingCount = await prisma.address.count({ where: { userId } });
  const shouldBeDefault = Boolean(isDefault) || existingCount === 0;

  const created = await prisma.$transaction(async (tx) => {
    if (shouldBeDefault) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.address.create({
      data: {
        userId,
        label: label || 'HOME',
        addressText,
        lat: lat ?? null,
        lng: lng ?? null,
        deliveryNote: deliveryNote ? deliveryNote.trim() : null,
        isDefault: shouldBeDefault,
      },
    });
  });

  return toPublicAddress(created);
}

async function updateAddress(userId, addressId, data) {
  await getOwnedAddress(userId, addressId);

  const updates = {};
  if (data.label !== undefined) updates.label = data.label;
  if (data.addressText !== undefined) updates.addressText = data.addressText;
  if (data.lat !== undefined) updates.lat = data.lat;
  if (data.lng !== undefined) updates.lng = data.lng;
  if (data.deliveryNote !== undefined) {
    updates.deliveryNote = data.deliveryNote ? data.deliveryNote.trim() : null;
  }
  if (data.isDefault !== undefined) updates.isDefault = Boolean(data.isDefault);

  const updated = await prisma.$transaction(async (tx) => {
    if (updates.isDefault === true) {
      await tx.address.updateMany({
        where: { userId, id: { not: addressId }, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.address.update({
      where: { id: addressId },
      data: updates,
    });
  });

  return toPublicAddress(updated);
}

async function setDefaultAddress(userId, addressId) {
  await getOwnedAddress(userId, addressId);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.address.updateMany({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });

    return tx.address.update({
      where: { id: addressId },
      data: { isDefault: true },
    });
  });

  return toPublicAddress(updated);
}

async function deleteAddress(userId, addressId) {
  const existing = await getOwnedAddress(userId, addressId);

  await prisma.$transaction(async (tx) => {
    await tx.address.delete({ where: { id: addressId } });

    if (existing.isDefault) {
      const nextFallback = await tx.address.findFirst({
        where: { userId },
        orderBy: [{ updatedAt: 'desc' }],
      });
      if (nextFallback) {
        await tx.address.update({
          where: { id: nextFallback.id },
          data: { isDefault: true },
        });
      }
    }
  });
}

module.exports = {
  listMyAddresses,
  getOwnedAddress,
  createAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
  toPublicAddress,
};
