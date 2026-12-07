// Subscription plan management and server-side monthly order limit enforcement.

const crypto = require('crypto');
const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { PLAN_TIERS, BILLING_CYCLES, PLAN_CATALOG } = require('../constants/plans');

function getCurrentMonthBounds() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { start, end };
}

function inferBillingCycle(sub) {
  if (!sub?.currentPeriodStart || !sub?.currentPeriodEnd) return BILLING_CYCLES.MONTHLY;
  const diffMs = new Date(sub.currentPeriodEnd).getTime() - new Date(sub.currentPeriodStart).getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays > 60 ? BILLING_CYCLES.YEARLY : BILLING_CYCLES.MONTHLY;
}

function buildUsageStats(usedThisMonth, limit) {
  const hasCap = limit !== null && limit !== undefined && limit > 0;
  const percentUsed = hasCap ? Math.min(100, Math.round((usedThisMonth / limit) * 100)) : 0;
  const remaining = hasCap ? Math.max(0, limit - usedThisMonth) : null;
  const limitReached = hasCap ? usedThisMonth >= limit : false;
  const warningThresholdReached = hasCap ? !limitReached && percentUsed >= 80 : false;

  return {
    usedThisMonth,
    limit: limit ?? null,
    remaining,
    percentUsed,
    warningThresholdReached,
    limitReached,
  };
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

async function isCafeOrderQuotaReached(cafeId) {
  const sub = await getOrCreateSubscription(cafeId);
  const planInfo = PLAN_CATALOG[sub.plan] || PLAN_CATALOG[PLAN_TIERS.FREE];
  const limit = sub.monthlyOrderLimit ?? planInfo.monthlyOrderLimit;
  if (limit === null || limit === undefined) return false;
  const used = await getMonthlyOrderCount(cafeId);
  return used >= limit;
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
      `This café has reached its ${limit}-order monthly limit on the ${planInfo.name} plan. Ask the owner to upgrade to continue accepting orders.`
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
  const billingCycle = sub.plan === PLAN_TIERS.FREE ? BILLING_CYCLES.MONTHLY : inferBillingCycle(sub);

  const payments = await prisma.subscriptionPayment.findMany({
    where: { cafeId },
    orderBy: [{ createdAt: 'desc' }],
  });

  return {
    subscription: {
      id: sub.id,
      cafeId: sub.cafeId,
      plan: sub.plan,
      billingCycle,
      monthlyOrderLimit: limit,
      pricePerMonth: Number(sub.pricePerMonth),
      status: sub.status,
      currentPeriodStart: sub.currentPeriodStart,
      currentPeriodEnd: sub.currentPeriodEnd,
    },
    planInfo,
    usage: buildUsageStats(usedThisMonth, limit),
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

async function upgradePlan(
  cafeId,
  { plan, billingCycle = BILLING_CYCLES.MONTHLY, paymentMethod = 'MOCK_CARD', cardLast4 }
) {
  const targetPlan = PLAN_CATALOG[plan];
  if (!targetPlan) {
    throw ApiError.badRequest('Invalid subscription plan');
  }

  const normalizedCycle =
    targetPlan.tier === PLAN_TIERS.FREE || billingCycle !== BILLING_CYCLES.YEARLY
      ? BILLING_CYCLES.MONTHLY
      : BILLING_CYCLES.YEARLY;

  const existing = await getOrCreateSubscription(cafeId);
  const now = new Date();
  const { start: monthStart, end: monthEnd } = getCurrentMonthBounds();
  const periodStart = targetPlan.tier === PLAN_TIERS.FREE ? monthStart : now;
  const periodEnd =
    targetPlan.tier === PLAN_TIERS.FREE
      ? monthEnd
      : new Date(
          now.getFullYear() + (normalizedCycle === BILLING_CYCLES.YEARLY ? 1 : 0),
          now.getMonth() + (normalizedCycle === BILLING_CYCLES.YEARLY ? 0 : 1),
          now.getDate()
        );

  const effectiveMonthlyPrice =
    normalizedCycle === BILLING_CYCLES.YEARLY
      ? targetPlan.yearlyMonthlyEquivalent
      : targetPlan.pricePerMonth;
  const chargeAmount =
    normalizedCycle === BILLING_CYCLES.YEARLY
      ? targetPlan.pricePerYear
      : targetPlan.pricePerMonth;

  const methodLabel =
    cardLast4 && !String(paymentMethod).endsWith(cardLast4)
      ? `${paymentMethod}_${cardLast4}`
      : paymentMethod;

  await prisma.$transaction(async (tx) => {
    const updatedSub = await tx.subscription.update({
      where: { cafeId },
      data: {
        plan: targetPlan.tier,
        monthlyOrderLimit: targetPlan.monthlyOrderLimit,
        pricePerMonth: effectiveMonthlyPrice,
        status: 'ACTIVE',
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      },
    });

    if (chargeAmount > 0) {
      await tx.subscriptionPayment.create({
        data: {
          cafeId,
          subscriptionId: updatedSub.id || existing.id,
          plan: targetPlan.tier,
          amount: chargeAmount,
          status: 'PAID',
          paymentMethod: methodLabel,
          referenceCode: `PAY-${targetPlan.tier}-${normalizedCycle === BILLING_CYCLES.YEARLY ? 'YR' : 'MO'}-${crypto
            .randomBytes(3)
            .toString('hex')
            .toUpperCase()}`,
        },
      });
    }
  });

  return getSubscriptionDetails(cafeId);
}

module.exports = {
  getOrCreateSubscription,
  getMonthlyOrderCount,
  isCafeOrderQuotaReached,
  assertOrderQuotaAvailable,
  assertProPlan,
  getSubscriptionDetails,
  upgradePlan,
};
