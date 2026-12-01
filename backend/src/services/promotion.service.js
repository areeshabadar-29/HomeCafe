// Pro-plan promotions management (tenant-isolated to cafeId).

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { assertProPlan } = require('./subscription.service');

async function listPromotions(cafeId) {
  return prisma.promotion.findMany({
    where: { cafeId },
    orderBy: [{ createdAt: 'desc' }],
  });
}

async function createPromotion(cafeId, { code, title, discountPercent }) {
  await assertProPlan(cafeId);
  const normalizedCode = String(code).trim().toUpperCase();

  const existing = await prisma.promotion.findUnique({
    where: { cafeId_code: { cafeId, code: normalizedCode } },
  });
  if (existing) {
    throw ApiError.conflict(`Promo code "${normalizedCode}" already exists for your café`);
  }

  return prisma.promotion.create({
    data: {
      cafeId,
      code: normalizedCode,
      title,
      discountPercent,
      isActive: true,
    },
  });
}

async function togglePromotion(cafeId, promotionId, isActive) {
  await assertProPlan(cafeId);
  const promo = await prisma.promotion.findUnique({ where: { id: promotionId } });
  if (!promo || promo.cafeId !== cafeId) {
    throw ApiError.notFound('Promotion not found');
  }
  return prisma.promotion.update({
    where: { id: promotionId },
    data: { isActive },
  });
}

async function deletePromotion(cafeId, promotionId) {
  await assertProPlan(cafeId);
  const promo = await prisma.promotion.findUnique({ where: { id: promotionId } });
  if (!promo || promo.cafeId !== cafeId) {
    throw ApiError.notFound('Promotion not found');
  }
  await prisma.promotion.delete({ where: { id: promotionId } });
}

module.exports = {
  listPromotions,
  createPromotion,
  togglePromotion,
  deletePromotion,
};
