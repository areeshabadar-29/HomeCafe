const PLAN_TIERS = Object.freeze({
  FREE: 'FREE',
  BASIC: 'BASIC',
  PRO: 'PRO',
});

const BILLING_CYCLES = Object.freeze({
  MONTHLY: 'MONTHLY',
  YEARLY: 'YEARLY',
});

const YEARLY_DISCOUNT_PERCENT = 20;

const PLAN_CATALOG = Object.freeze({
  [PLAN_TIERS.FREE]: {
    tier: PLAN_TIERS.FREE,
    name: 'Free',
    tagline: 'For home cooks testing the neighborhood',
    monthlyOrderLimit: 30,
    pricePerMonth: 0,
    yearlyMonthlyEquivalent: 0,
    pricePerYear: 0,
    yearlySavings: 0,
    analyticsEnabled: false,
    promotionsEnabled: false,
    studio3dEnabled: false,
    maxDecorations: 0,
    proStickersEnabled: false,
    features: [
      'Up to 30 orders per month',
      'Public /cafe/{slug} storefront',
      'Live Order Rail & stock manager',
    ],
  },
  [PLAN_TIERS.BASIC]: {
    tier: PLAN_TIERS.BASIC,
    name: 'Basic',
    tagline: 'For growing kitchens serving daily regulars',
    monthlyOrderLimit: null,
    pricePerMonth: 1500,
    yearlyMonthlyEquivalent: 1200,
    pricePerYear: 14400,
    yearlySavings: 3600,
    analyticsEnabled: false,
    promotionsEnabled: false,
    studio3dEnabled: true,
    maxDecorations: 6,
    proStickersEnabled: false,
    features: [
      'Unlimited monthly orders',
      '3D Animated Café storefront wallpaper',
      'Vintage street lamps, lanterns, fairy lights, chalkboard & up to 6 props',
      'Live Order Rail & stock manager',
    ],
  },
  [PLAN_TIERS.PRO]: {
    tier: PLAN_TIERS.PRO,
    name: 'Pro',
    tagline: 'For established kitchens scaling revenue',
    monthlyOrderLimit: null,
    pricePerMonth: 3500,
    yearlyMonthlyEquivalent: 2800,
    pricePerYear: 33600,
    yearlySavings: 8400,
    analyticsEnabled: true,
    promotionsEnabled: true,
    studio3dEnabled: true,
    maxDecorations: 16,
    proStickersEnabled: true,
    features: [
      'Unlimited monthly orders',
      'Full 3D Café Studio, neon signs & animated stickers (16 props)',
      'Detailed daily & weekly sales + dish analytics',
      'Promo codes & storefront deal banners',
    ],
  },
});

const CAFE_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  SUSPENDED: 'SUSPENDED',
});

module.exports = {
  PLAN_TIERS,
  BILLING_CYCLES,
  YEARLY_DISCOUNT_PERCENT,
  PLAN_CATALOG,
  CAFE_STATUS,
};
