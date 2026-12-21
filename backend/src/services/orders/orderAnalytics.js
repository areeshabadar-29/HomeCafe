// Sales & revenue analytics aggregated per café (respecting plan analytics gates).

const prisma = require('../../config/db');
const { PLAN_CATALOG } = require('../../constants/plans');
const { ORDER_STATUS } = require('../../constants/orderStatus');
const subscriptionService = require('../subscription.service');
const { ORDER_INCLUDE, round2 } = require('./orderSerializer');

async function getCafeAnalytics(cafeId) {
  const [orders, subDetails] = await Promise.all([
    prisma.order.findMany({
      where: { cafeId },
      orderBy: [{ createdAt: 'desc' }],
      include: ORDER_INCLUDE,
    }),
    subscriptionService.getSubscriptionDetails(cafeId),
  ]);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const validOrders = orders.filter(
    (o) => o.status !== ORDER_STATUS.CANCELLED && o.status !== ORDER_STATUS.REJECTED
  );
  const todayOrders = validOrders.filter((o) => new Date(o.createdAt) >= todayStart);

  const todaySales = round2(todayOrders.reduce((sum, o) => sum + Number(o.total), 0));
  const totalSales = round2(validOrders.reduce((sum, o) => sum + Number(o.total), 0));

  const statusCounts = {};
  for (const st of Object.values(ORDER_STATUS)) {
    statusCounts[st] = orders.filter((o) => o.status === st).length;
  }

  const planTier = subDetails.subscription.plan;
  const analyticsEnabled = PLAN_CATALOG[planTier]?.analyticsEnabled ?? false;

  if (!analyticsEnabled) {
    return {
      analyticsEnabled: false,
      plan: planTier,
      today: {
        orderCount: todayOrders.length,
        sales: todaySales,
      },
      summary: {
        totalOrders: validOrders.length,
        totalSales,
        statusCounts,
      },
      usage: subDetails.usage,
      bestSellingDish: null,
      topDishes: [],
      dailyRevenue: [],
      weeklyRevenue: [],
    };
  }

  const dishMap = new Map();
  for (const order of validOrders) {
    for (const item of order.items || []) {
      const name = item.food?.name || 'Dish';
      const entry = dishMap.get(item.foodId) || {
        foodId: item.foodId,
        name,
        quantitySold: 0,
        revenue: 0,
      };
      entry.quantitySold += item.quantity;
      entry.revenue = round2(entry.revenue + Number(item.lineTotal));
      dishMap.set(item.foodId, entry);
    }
  }
  const allDishStats = [...dishMap.values()];
  const topDishes = [...allDishStats]
    .sort((a, b) => b.revenue - a.revenue || b.quantitySold - a.quantitySold)
    .slice(0, 6);
  const bestSellingDish =
    [...allDishStats].sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue)[0] ||
    null;

  const dailyRevenue = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
    const dayOrders = validOrders.filter((o) => {
      const d = new Date(o.createdAt);
      return d >= dayStart && d < dayEnd;
    });
    dailyRevenue.push({
      date: dayStart.toISOString().slice(0, 10),
      label: dayStart.toLocaleDateString('en-US', { weekday: 'short' }),
      orders: dayOrders.length,
      sales: round2(dayOrders.reduce((s, o) => s + Number(o.total), 0)),
    });
  }

  const weeklyRevenue = [];
  for (let w = 5; w >= 0; w--) {
    const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - w * 7 + 1);
    const weekStart = new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate() - 7);
    const weekOrders = validOrders.filter((o) => {
      const d = new Date(o.createdAt);
      return d >= weekStart && d < weekEnd;
    });
    weeklyRevenue.push({
      weekStart: weekStart.toISOString().slice(0, 10),
      label: weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      orders: weekOrders.length,
      sales: round2(weekOrders.reduce((s, o) => s + Number(o.total), 0)),
    });
  }

  return {
    analyticsEnabled: true,
    plan: planTier,
    today: {
      orderCount: todayOrders.length,
      sales: todaySales,
    },
    summary: {
      totalOrders: validOrders.length,
      totalSales,
      averageOrderValue: validOrders.length ? round2(totalSales / validOrders.length) : 0,
      statusCounts,
    },
    usage: subDetails.usage,
    bestSellingDish,
    topDishes,
    dailyRevenue,
    weeklyRevenue,
  };
}

module.exports = {
  getCafeAnalytics,
};
