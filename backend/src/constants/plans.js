const PLAN_TIERS = Object.freeze({
  FREE: 'FREE',
  BASIC: 'BASIC',
  PRO: 'PRO',
});

const PLAN_CATALOG = Object.freeze({
  [PLAN_TIERS.FREE]: {
    tier: PLAN_TIERS.FREE,
    name: 'Free',
    tagline: 'For home cooks testing the neighborhood',
    monthlyOrderLimit: 30,
    pricePerMonth: 0,
    analyticsEnabled: false,
    promotionsEnabled: false,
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
    analyticsEnabled: false,
    promotionsEnabled: false,
    features: [
      'Unlimited monthly orders',
      'Public /cafe/{slug} storefront',
      'Live Order Rail & stock manager',
    ],
  },
  [PLAN_TIERS.PRO]: {
    tier: PLAN_TIERS.PRO,
    name: 'Pro',
    tagline: 'For established kitchens scaling revenue',
    monthlyOrderLimit: null,
    pricePerMonth: 3500,
    analyticsEnabled: true,
    promotionsEnabled: true,
    features: [
      'Unlimited monthly orders',
      'Detailed sales & dish analytics',
      'Promo codes & storefront deal banners',
    ],
  },
});

const CAFE_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  SUSPENDED: 'SUSPENDED',
});

module.exports = { PLAN_TIERS, PLAN_CATALOG, CAFE_STATUS };
