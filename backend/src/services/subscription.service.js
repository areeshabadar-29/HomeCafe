// Subscription plan management and server-side monthly order limit enforcement.

const crypto = require('crypto');
const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { PLAN_TIERS, PLAN_CATALOG } = require('../constants/plans');

function getCurrentMonthBounds() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { start, end };
}

async function getOrCreateSubscription(cafeId) {
  let sub = await prisma.subscription.findUnique({ where: { cafeId } });
  if (!sub) {
    const { start, end } = getCurrentMonthBounds();
    const freePlan = PLAN_CATALOG[PLAN_TIERS.FREE];
    sub = await prisma.subscription.create({
      data: {
        cafeId,
        plan: PLAN_TIERS.FREE,
        monthlyOrderLimit: freePlan.monthlyOrderLimit,
        pricePerMonth: freePlan.pricePerMonth,
        status: 'ACTIVE',
        currentPeriodStart: start,
        currentPeriodEnd: end,
      },
    });
  }
  return sub;
}

async function getMonthlyOrderCount(cafeId) {
  const { start, end } = getCurrentMonthBounds();
  return prisma.order.count({
    where: {
      cafeId,
      createdAt: { gte: start, lt: end },
      status: { notIn: ['CANCELLED', 'REJECTED'] },
    },
  });
}

async function assertOrderQuotaAvailable(cafeId) {
  const sub = await getOrCreateSubscription(cafeId);
  const planInfo = PLAN_CATALOG[sub.plan] || PLAN_CATALOG[PLAN_TIERS.FREE];
  const limit = sub.monthlyOrderLimit ?? planInfo.monthlyOrderLimit;

  if (limit === null || limit === undefined) {
    return { sub, used: null, limit: null };
  }

  const used = await getMonthlyOrderCount(cafeId);
  if (used >= limit) {
    throw ApiError.forbidden(
      `This café has reached its ${limit}-order monthly limit on the ${planInfo.name} plan.`
    );
  }

  return { sub, used, limit };
}

async function assertProPlan(cafeId) {
  const sub = await getOrCreateSubscription(cafeId);
  if (sub.plan !== PLAN_TIERS.PRO) {
    throw ApiError.forbidden('This feature requires the Pro plan. Upgrade your subscription to unlock it.');
  }
  return sub;
}

async function getSubscriptionDetails(cafeId) {
  const sub = await getOrCreateSubscription(cafeId);
  const planInfo = PLAN_CATALOG[sub.plan] || PLAN_CATALOG[PLAN_TIERS.FREE];
  const usedThisMonth = await getMonthlyOrderCount(cafeId);
  const limit = sub.monthlyOrderLimit ?? planInfo.monthlyOrderLimit;

  const payments = await prisma.subscriptionPayment.findMany({
    where: { cafeId },
    orderBy: [{ createdAt: 'desc' }],
  });

  return {
    subscription: {
      id: sub.id,
      cafeId: sub.cafeId,
      plan: sub.plan,
      monthlyOrderLimit: limit,
      pricePerMonth: Number(sub.pricePerMonth),
      status: sub.status,
      currentPeriodStart: sub.currentPeriodStart,
      currentPeriodEnd: sub.currentPeriodEnd,
    },
    planInfo,
    usage: {
      usedThisMonth,
      limit,
      remaining: limit === null ? null : Math.max(0, limit - usedThisMonth),
    },
    payments: payments.map((p) => ({
      id: p.id,
      plan: p.plan,
      amount: Number(p.amount),
      status: p.status,
      paymentMethod: p.paymentMethod,
      referenceCode: p.referenceCode,
      createdAt: p.createdAt,
    })),
    catalog: Object.values(PLAN_CATALOG),
  };
}

async function upgradePlan(cafeId, { plan, paymentMethod = 'MOCK_CARD' }) {
  const targetPlan = PLAN_CATALOG[plan];
  if (!targetPlan) {
    throw ApiError.badRequest('Invalid subscription plan');
  }

  const existing = await getOrCreateSubscription(cafeId);
  const { start, end } = getCurrentMonthBounds();

  await prisma.$transaction(async (tx) => {
    const updatedSub = await tx.subscription.update({
      where: { cafeId },
      data: {
        plan: targetPlan.tier,
        monthlyOrderLimit: targetPlan.monthlyOrderLimit,
        pricePerMonth: targetPlan.pricePerMonth,
        status: 'ACTIVE',
        currentPeriodStart: start,
        currentPeriodEnd: end,
      },
    });

    if (targetPlan.pricePerMonth > 0) {
      await tx.subscriptionPayment.create({
        data: {
          cafeId,
          subscriptionId: updatedSub.id || existing.id,
          plan: targetPlan.tier,
          amount: targetPlan.pricePerMonth,
          status: 'PAID',
          paymentMethod,
          referenceCode: `PAY-${targetPlan.tier}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        },
      });
    }
  });

  return getSubscriptionDetails(cafeId);
}

module.exports = {
  getOrCreateSubscription,
  getMonthlyOrderCount,
  assertOrderQuotaAvailable,
  assertProPlan,
  getSubscriptionDetails,
  upgradePlan,
};
