// Comprehensive, 100% idempotent SQL Server seed script for HomeCafe.
// Populates ALL stakeholders (Super Admin, Pro/Basic/Free/Empty Kitchen Owners,
// Customers, Globally-Approved & Pending Drivers) and ALL platform features
// so nothing needs manual setup during a live exam demo.
//
// Run with: cd backend && node prisma/seed.js

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function allocateNextOrderNumber(cafeId) {
  const highest = await prisma.order.findFirst({
    where: { cafeId },
    orderBy: [{ orderNumber: 'desc' }],
    select: { orderNumber: true },
  });
  const cafeRow = await prisma.cafe.findUnique({
    where: { id: cafeId },
    select: { orderNumberSeq: true },
  });
  const nextNum =
    Math.max(Number(cafeRow?.orderNumberSeq || 100), Number(highest?.orderNumber || 100)) + 1;
  await prisma.cafe.update({
    where: { id: cafeId },
    data: { orderNumberSeq: nextNum },
  });
  return nextNum;
}

async function ensureFood(cafeId, categoryId, data) {
  const existing = await prisma.food.findFirst({
    where: { cafeId, name: data.name },
  });
  if (existing) {
    // Keep active surplus expiry fresh for demo runs if this dish has a surplus deal
    if (data.surplusDiscountPercent && data.surplusExpiresAt) {
      return prisma.food.update({
        where: { id: existing.id },
        data: {
          surplusDiscountPercent: data.surplusDiscountPercent,
          surplusExpiresAt: data.surplusExpiresAt,
          availableQuantity: Math.max(existing.availableQuantity, data.availableQuantity || 6),
        },
      });
    }
    return existing;
  }
  return prisma.food.create({
    data: {
      cafeId,
      categoryId,
      ...data,
    },
  });
}

async function ensureOrderByRef(ref, builder) {
  const existing = await prisma.order.findFirst({
    where: { paymentReference: ref },
  });
  if (existing) return existing;
  return builder();
}

async function main() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const todayKey = getLocalDateKey(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = getLocalDateKey(tomorrow);
  const surplusEndsAt = new Date(now.getTime() + 1000 * 60 * 60 * 6); // 6 hours from now

  const demoPasswordHash = await bcrypt.hash('HomeCafeDemo!2026', 10);

  // =========================================================================
  // 1. STAKEHOLDER USERS (Super Admin, 4 Kitchen Owners, 2 Customers, 2 Drivers)
  // =========================================================================
  const admin = await prisma.user.upsert({
    where: { email: 'admin@homecafe.local' },
    update: {},
    create: {
      name: 'Areesha Admin',
      email: 'admin@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 300 0000001',
      role: 'SUPER_ADMIN',
    },
  });

  const sana = await prisma.user.upsert({
    where: { email: 'sana@homecafe.local' },
    update: {},
    create: {
      name: 'Sana Malik',
      email: 'sana@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 300 4112233',
      role: 'CAFE_OWNER',
    },
  });

  const amna = await prisma.user.upsert({
    where: { email: 'amna@homecafe.local' },
    update: {},
    create: {
      name: 'Amna Tariq',
      email: 'amna@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 333 6118822',
      role: 'CAFE_OWNER',
    },
  });

  const bilal = await prisma.user.upsert({
    where: { email: 'bilal@homecafe.local' },
    update: {},
    create: {
      name: 'Bilal Ahmed',
      email: 'bilal@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 321 5544332',
      role: 'CAFE_OWNER',
    },
  });

  const nadia = await prisma.user.upsert({
    where: { email: 'newchef@homecafe.local' },
    update: {},
    create: {
      name: 'Nadia Chef',
      email: 'newchef@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 304 9922110',
      role: 'CAFE_OWNER',
    },
  });

  const hira = await prisma.user.upsert({
    where: { email: 'hira@homecafe.local' },
    update: {},
    create: {
      name: 'Hira Khan',
      email: 'hira@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 301 7766554',
      role: 'CUSTOMER',
      defaultPaymentMethod: 'CASH_ON_DELIVERY',
    },
  });

  const zainab = await prisma.user.upsert({
    where: { email: 'zainab@homecafe.local' },
    update: {},
    create: {
      name: 'Zainab Student',
      email: 'zainab@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 315 2233445',
      role: 'CUSTOMER',
      defaultPaymentMethod: 'JAZZCASH',
    },
  });

  const rider = await prisma.user.upsert({
    where: { email: 'rider@homecafe.local' },
    update: {},
    create: {
      name: 'Hamza Rider',
      email: 'rider@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 322 8899001',
      role: 'DRIVER',
    },
  });

  const driver2 = await prisma.user.upsert({
    where: { email: 'driver2@homecafe.local' },
    update: {},
    create: {
      name: 'Kamran Express',
      email: 'driver2@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 323 4455667',
      role: 'DRIVER',
    },
  });

  // =========================================================================
  // 2. SAVED CUSTOMER ADDRESSES (with Leaflet GPS coordinates)
  // =========================================================================
  const hiraAddresses = await prisma.address.count({ where: { userId: hira.id } });
  if (hiraAddresses === 0) {
    await prisma.address.createMany({
      data: [
        {
          userId: hira.id,
          label: 'HOME',
          addressText: 'House 24-B, Block K, Gulberg II, Lahore',
          lat: 31.5152,
          lng: 74.3489,
          deliveryNote: 'Green gate next to corner bakery',
          isDefault: true,
        },
        {
          userId: hira.id,
          label: 'WORK',
          addressText: 'Office 402, Tech Park, DHA Phase 5, Lahore',
          lat: 31.4675,
          lng: 74.4071,
          deliveryNote: 'Leave with front reception desk',
          isDefault: false,
        },
      ],
    });
  }

  const zainabAddresses = await prisma.address.count({ where: { userId: zainab.id } });
  if (zainabAddresses === 0) {
    await prisma.address.create({
      data: {
        userId: zainab.id,
        label: 'HOME',
        addressText: 'Room 208, Girls Hostel Block C, Johar Town, Lahore',
        lat: 31.4697,
        lng: 74.2728,
        deliveryNote: 'Call at hostel main gate',
        isDefault: true,
      },
    });
  }

  // =========================================================================
  // 3. HOME KITCHENS (PRO, BASIC, FREE, and Empty Kitchen with 0 Dishes)
  // =========================================================================
  const sanaSceneConfig = JSON.stringify({
    enabled: true,
    theme: 'PARISIAN_AWNING',
    skyMood: 'GOLDEN_HOUR',
    signSubtitle: 'Biryani & Homestyle Karahi',
    decorations: [
      { id: 'dec-1', type: 'HANGING_LANTERN', x: -1.65, y: 2.02, z: 1.52, scale: 1, color: '#FF3B6B' },
      { id: 'dec-2', type: 'HANGING_LANTERN', x: 1.65, y: 2.02, z: 1.52, scale: 1, color: '#06B6D4' },
      { id: 'dec-3', type: 'STREET_LAMP', x: 2.85, y: 0, z: 1.15, scale: 1, color: '#F59E0B' },
      { id: 'dec-4', type: 'CHALKBOARD_MENU', x: -2.15, y: 0, z: 1.45, scale: 1, label: 'FRESH BIRYANI' },
      { id: 'dec-5', type: 'BISTRO_TABLE', x: 1.45, y: 0, z: 1.65, scale: 1, color: '#8B5CF6' },
      { id: 'dec-6', type: 'NEON_OPEN_SIGN', x: 1.55, y: 1.45, z: 0.65, scale: 1, color: '#FF2E63', label: 'HOT & FRESH' },
      { id: 'dec-7', type: 'FAIRY_LIGHTS', x: 0, y: 2.38, z: 1.48, scale: 1, color: '#FDE68A' },
      { id: 'dec-8', type: 'STAR_GARLAND', x: 0, y: 2.55, z: 0.72, scale: 1, color: '#FBBF24' },
    ],
  });

  const amnaSceneConfig = JSON.stringify({
    enabled: true,
    theme: 'COURTYARD_TEA_HOUSE',
    skyMood: 'SUNLIT_MORNING',
    signSubtitle: 'Daily Student Tiffins',
    decorations: [
      { id: 'amna-1', type: 'STREET_LAMP', x: 2.75, y: 0, z: 1.15, scale: 1, color: '#F59E0B' },
      { id: 'amna-2', type: 'CHALKBOARD_MENU', x: -2.15, y: 0, z: 1.45, scale: 1, label: 'TIFFIN Rs 260' },
      { id: 'amna-3', type: 'POTTED_PLANT', x: 2.25, y: 0, z: 1.1, scale: 1, color: '#2F6F4E' },
    ],
  });

  let cafe1 = await prisma.cafe.upsert({
    where: { slug: 'sanas-kitchen' },
    update: {
      cutoffTime: '22:30',
      defaultDeliveryFee: 150,
      dailyOrderLimit: 40,
      defaultPrepTimeMinutes: 25,
      defaultQuantity: 10,
    },
    create: {
      ownerId: sana.id,
      name: "Sana's Kitchen",
      slug: 'sanas-kitchen',
      description:
        'Freshly cooked homestyle chicken biryani, nihari, student daal bowls, and cardamom kheer made in small daily batches.',
      cuisineTags: 'Biryani, Pakistani, Homemade, Desserts',
      awningColor: '#C84B31',
      popupNote: "Only 8 Biryani plates & 35% off Beef Nihari surplus deal left tonight — hurry up!",
      popupNoteUpdatedAt: now,
      sceneConfig: sanaSceneConfig,
      bannerImageUrl: '/assets/images/cafe_kitchen_banner_1796123131707.jpg',
      locationText: 'Gulberg III, Lahore',
      latitude: 31.5102,
      longitude: 74.3441,
      openingTime: '11:00',
      closingTime: '23:00',
      cutoffTime: '22:30',
      defaultDeliveryFee: 150,
      dailyOrderLimit: 40,
      defaultPrepTimeMinutes: 25,
      defaultQuantity: 10,
      supportsDelivery: true,
      supportsPickup: true,
      status: 'APPROVED',
      isActive: true,
    },
  });

  if (!cafe1.sceneConfig) {
    cafe1 = await prisma.cafe.update({
      where: { id: cafe1.id },
      data: { sceneConfig: sanaSceneConfig },
    });
  }

  const cafe2 = await prisma.cafe.upsert({
    where: { slug: 'warm-crumb-bakery' },
    update: {
      cutoffTime: '20:30',
      defaultDeliveryFee: 120,
    },
    create: {
      ownerId: bilal.id,
      name: 'Warm Crumb Bakery',
      slug: 'warm-crumb-bakery',
      description:
        'Small-batch sourdough loaves, braided cardamom morning buns, and fudgy brownies baked every morning.',
      cuisineTags: 'Bakery, Breakfast, Desserts',
      awningColor: '#1B4D3E',
      bannerImageUrl: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
      locationText: 'Model Town, Lahore',
      latitude: 31.4839,
      longitude: 74.3257,
      openingTime: '08:00',
      closingTime: '21:00',
      cutoffTime: '20:30',
      defaultDeliveryFee: 120,
      defaultPrepTimeMinutes: 15,
      defaultQuantity: 12,
      supportsDelivery: true,
      supportsPickup: true,
      status: 'APPROVED',
      isActive: true,
    },
  });

  const cafe3 = await prisma.cafe.upsert({
    where: { slug: 'amnas-tiffin-house' },
    update: {},
    create: {
      ownerId: amna.id,
      name: "Amna's Tiffin House",
      slug: 'amnas-tiffin-house',
      description:
        'Affordable ghar-ka-khana lunch & dinner boxes for university students and commuters in Johar Town.',
      cuisineTags: 'Tiffin, Student Budget, Pakistani, Healthy',
      awningColor: '#B45309',
      popupNote: 'Weekly & Monthly Student Tiffin Passes open — save up to 15% every meal!',
      popupNoteUpdatedAt: now,
      sceneConfig: amnaSceneConfig,
      bannerImageUrl: '/assets/images/cafe_kitchen_banner_1796123131707.jpg',
      locationText: 'Johar Town, Lahore',
      latitude: 31.4697,
      longitude: 74.2728,
      openingTime: '09:00',
      closingTime: '22:00',
      cutoffTime: '21:30',
      defaultDeliveryFee: 100,
      defaultPrepTimeMinutes: 20,
      defaultQuantity: 15,
      supportsDelivery: true,
      supportsPickup: true,
      status: 'APPROVED',
      isActive: true,
    },
  });

  // Empty kitchen (0 dishes) — proves a chef can open a kitchen first and add dishes later
  const cafe4 = await prisma.cafe.upsert({
    where: { slug: 'nadias-new-kitchen' },
    update: {},
    create: {
      ownerId: nadia.id,
      name: "Nadia's New Kitchen",
      slug: 'nadias-new-kitchen',
      description: 'Brand-new neighborhood kitchen launching soon — menu dishes coming shortly!',
      cuisineTags: 'Homemade, Pakistani',
      awningColor: '#6D28D9',
      locationText: 'DHA Phase 5, Lahore',
      latitude: 31.4675,
      longitude: 74.4071,
      openingTime: '12:00',
      closingTime: '21:00',
      cutoffTime: '20:00',
      defaultDeliveryFee: 130,
      supportsDelivery: true,
      supportsPickup: true,
      status: 'APPROVED',
      isActive: true,
    },
  });

  // =========================================================================
  // 4. SAAS SUBSCRIPTIONS (PRO, BASIC, FREE) + BILLING HISTORY + PROMO CODES
  // =========================================================================
  const sub1 = await prisma.subscription.upsert({
    where: { cafeId: cafe1.id },
    update: {},
    create: {
      cafeId: cafe1.id,
      plan: 'PRO',
      monthlyOrderLimit: null,
      pricePerMonth: 3500,
      status: 'ACTIVE',
      currentPeriodStart: monthStart,
      currentPeriodEnd: monthEnd,
    },
  });

  const sub3 = await prisma.subscription.upsert({
    where: { cafeId: cafe3.id },
    update: {},
    create: {
      cafeId: cafe3.id,
      plan: 'BASIC',
      monthlyOrderLimit: null,
      pricePerMonth: 1500,
      status: 'ACTIVE',
      currentPeriodStart: monthStart,
      currentPeriodEnd: monthEnd,
    },
  });

  await prisma.subscription.upsert({
    where: { cafeId: cafe2.id },
    update: {},
    create: {
      cafeId: cafe2.id,
      plan: 'FREE',
      monthlyOrderLimit: 30,
      pricePerMonth: 0,
      status: 'ACTIVE',
      currentPeriodStart: monthStart,
      currentPeriodEnd: monthEnd,
    },
  });

  await prisma.subscription.upsert({
    where: { cafeId: cafe4.id },
    update: {},
    create: {
      cafeId: cafe4.id,
      plan: 'FREE',
      monthlyOrderLimit: 30,
      pricePerMonth: 0,
      status: 'ACTIVE',
      currentPeriodStart: monthStart,
      currentPeriodEnd: monthEnd,
    },
  });

  const hasSubPay1 = await prisma.subscriptionPayment.findFirst({
    where: { referenceCode: 'SUB-PRO-DEMO-01' },
  });
  if (!hasSubPay1) {
    await prisma.subscriptionPayment.create({
      data: {
        cafeId: cafe1.id,
        subscriptionId: sub1.id,
        plan: 'PRO',
        amount: 3500,
        status: 'PAID',
        paymentMethod: 'MOCK_CARD_4242',
        referenceCode: 'SUB-PRO-DEMO-01',
      },
    });
  }

  const hasSubPay3 = await prisma.subscriptionPayment.findFirst({
    where: { referenceCode: 'SUB-BASIC-DEMO-01' },
  });
  if (!hasSubPay3) {
    await prisma.subscriptionPayment.create({
      data: {
        cafeId: cafe3.id,
        subscriptionId: sub3.id,
        plan: 'BASIC',
        amount: 1500,
        status: 'PAID',
        paymentMethod: 'MOCK_CARD_8811',
        referenceCode: 'SUB-BASIC-DEMO-01',
      },
    });
  }

  // Pro Promo Codes for Sana's Kitchen
  await prisma.promotion.upsert({
    where: { cafeId_code: { cafeId: cafe1.id, code: 'HOME15' } },
    update: { isActive: true },
    create: {
      cafeId: cafe1.id,
      code: 'HOME15',
      title: '15% off neighborhood home orders',
      discountPercent: 15,
      isActive: true,
    },
  });

  await prisma.promotion.upsert({
    where: { cafeId_code: { cafeId: cafe1.id, code: 'STUDENT10' } },
    update: { isActive: true },
    create: {
      cafeId: cafe1.id,
      code: 'STUDENT10',
      title: '10% off student lunch orders',
      discountPercent: 10,
      isActive: true,
    },
  });

  // =========================================================================
  // 5. CATEGORIES & DISHES (Budget < Rs 300, Surplus Deals, Customizations)
  // =========================================================================
  const sanaMains = await prisma.category.upsert({
    where: { cafeId_name: { cafeId: cafe1.id, name: 'Mains' } },
    update: {},
    create: { cafeId: cafe1.id, name: 'Mains', sortOrder: 1 },
  });
  const sanaDesserts = await prisma.category.upsert({
    where: { cafeId_name: { cafeId: cafe1.id, name: 'Desserts' } },
    update: {},
    create: { cafeId: cafe1.id, name: 'Desserts', sortOrder: 2 },
  });
  const sanaBudget = await prisma.category.upsert({
    where: { cafeId_name: { cafeId: cafe1.id, name: 'Student Bowls' } },
    update: {},
    create: { cafeId: cafe1.id, name: 'Student Bowls', sortOrder: 3 },
  });

  const biryani = await ensureFood(cafe1.id, sanaMains.id, {
    name: 'Chicken Biryani',
    description: 'Fragrant saffron basmati rice layered with spiced chicken and fresh mint.',
    imageUrl: '/assets/images/dish_chicken_biryani_1796123128799.jpg',
    ingredients: 'chicken, basmati rice, saffron, onions, yogurt, mint',
    price: 450,
    preparationTimeMinutes: 25,
    availableQuantity: 12,
    dailyCapacity: 15,
    customizationConfig: JSON.stringify({
      spiceLevels: ['Mild', 'Medium', 'Karachi Spicy'],
      extras: [
        { id: 'raita', label: 'Mint Raita Cup', priceDelta: 60 },
        { id: 'shami', label: 'Add Shami Kabab', priceDelta: 120 },
      ],
      removals: ['No onions', 'No whole spices'],
    }),
    isEnabled: true,
  });

  const nihari = await ensureFood(cafe1.id, sanaMains.id, {
    name: 'Slow-Cooked Beef Nihari',
    description: 'Overnight simmered beef shank with ginger julienne, lime, and hot naan.',
    imageUrl: '/assets/images/cafe_kitchen_banner_1796123131707.jpg',
    ingredients: 'beef, ginger, coriander, wheat flour, garam masala',
    price: 520,
    preparationTimeMinutes: 20,
    availableQuantity: 6,
    dailyCapacity: 10,
    surplusDiscountPercent: 35,
    surplusExpiresAt: surplusEndsAt,
    isEnabled: true,
  });

  const daalBowl = await ensureFood(cafe1.id, sanaBudget.id, {
    name: 'Daal Chawal Student Bowl',
    description: 'Comforting yellow tadka daal over steamed basmati with homemade achar.',
    imageUrl: '/assets/images/dish_chicken_biryani_1796123128799.jpg',
    ingredients: 'lentils, basmati rice, garlic, cumin, ghee',
    price: 240,
    preparationTimeMinutes: 15,
    availableQuantity: 15,
    dailyCapacity: 20,
    isEnabled: true,
  });

  const kheer = await ensureFood(cafe1.id, sanaDesserts.id, {
    name: 'Pistachio Kheer Cup',
    description: 'Creamy slow-simmered rice pudding topped with pistachios and saffron.',
    imageUrl: '/assets/images/dish_pistachio_kheer_1796123129603.jpg',
    ingredients: 'milk, rice, sugar, cardamom, pistachios, saffron',
    price: 180,
    preparationTimeMinutes: 10,
    availableQuantity: 14,
    dailyCapacity: 16,
    isEnabled: true,
  });

  // Warm Crumb Bakery dishes
  const bakeryCat = await prisma.category.upsert({
    where: { cafeId_name: { cafeId: cafe2.id, name: 'Bakery' } },
    update: {},
    create: { cafeId: cafe2.id, name: 'Bakery', sortOrder: 1 },
  });

  const cardamomBun = await ensureFood(cafe2.id, bakeryCat.id, {
    name: 'Cardamom Morning Bun',
    description: 'Flaky braided brioche swirled with green cardamom and brown butter.',
    imageUrl: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
    ingredients: 'flour, butter, cardamom, sugar, milk',
    price: 290,
    preparationTimeMinutes: 15,
    availableQuantity: 12,
    dailyCapacity: 15,
    isEnabled: true,
  });

  await ensureFood(cafe2.id, bakeryCat.id, {
    name: 'Chocolate Fudge Brownie Box',
    description: 'Warm crinkle-top dark chocolate walnut brownies (2 pieces).',
    imageUrl: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
    ingredients: 'dark chocolate, butter, cocoa, walnuts, eggs',
    price: 260,
    preparationTimeMinutes: 10,
    availableQuantity: 10,
    dailyCapacity: 12,
    isEnabled: true,
  });

  // Amna's Tiffin House dishes (Student budget + active surplus deal)
  const tiffinCat = await prisma.category.upsert({
    where: { cafeId_name: { cafeId: cafe3.id, name: 'Daily Tiffins' } },
    update: {},
    create: { cafeId: cafe3.id, name: 'Daily Tiffins', sortOrder: 1 },
  });

  const rajmaBowl = await ensureFood(cafe3.id, tiffinCat.id, {
    name: 'Homestyle Rajma Chawal Box',
    description: 'Spiced red kidney bean curry served with steamed rice and kachumber salad.',
    imageUrl: '/assets/images/dish_chicken_biryani_1796123128799.jpg',
    ingredients: 'kidney beans, basmati rice, tomato, onion, cumin',
    price: 260,
    preparationTimeMinutes: 15,
    availableQuantity: 18,
    dailyCapacity: 20,
    isEnabled: true,
  });

  const pulaoSurplus = await ensureFood(cafe3.id, tiffinCat.id, {
    name: 'Yakhni Chicken Pulao Plate',
    description: 'Aromatic bone-broth chicken pulao — end-of-day zero-waste surplus special!',
    imageUrl: '/assets/images/dish_chicken_biryani_1796123128799.jpg',
    ingredients: 'chicken stock, basmati rice, fennel, black cardamom',
    price: 420,
    preparationTimeMinutes: 15,
    availableQuantity: 7,
    dailyCapacity: 12,
    surplusDiscountPercent: 30,
    surplusExpiresAt: surplusEndsAt,
    isEnabled: true,
  });

  await ensureFood(cafe3.id, tiffinCat.id, {
    name: 'Aloo Paratha & Doodh Patti Combo',
    description: 'Crispy stuffed potato paratha with mint yogurt and steaming chai.',
    imageUrl: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
    ingredients: 'whole wheat, potato, green chili, tea, milk',
    price: 220,
    preparationTimeMinutes: 12,
    availableQuantity: 14,
    dailyCapacity: 15,
    isEnabled: true,
  });

  // =========================================================================
  // 6. DRIVER PROFILES (Globally Approved + Pending/Cafe-Approved)
  // =========================================================================
  await prisma.driverProfile.upsert({
    where: { userId: rider.id },
    update: { approvalStatus: 'APPROVED', isOnline: true, lastLat: 31.5108, lastLng: 74.3452 },
    create: {
      userId: rider.id,
      vehicleType: 'BIKE',
      plateNumber: 'LEB-4821',
      approvalStatus: 'APPROVED',
      isOnline: true,
      lastLat: 31.5108,
      lastLng: 74.3452,
    },
  });

  const driver2Profile = await prisma.driverProfile.upsert({
    where: { userId: driver2.id },
    update: {},
    create: {
      userId: driver2.id,
      vehicleType: 'SCOOTER',
      plateNumber: 'LEC-9024',
      approvalStatus: 'PENDING',
      isOnline: false,
      lastLat: 31.4839,
      lastLng: 74.3257,
    },
  });

  // Per-cafe approval: Sana approved Kamran for Sana's Kitchen only (while global stays PENDING)
  await prisma.driverCafeApproval.upsert({
    where: { cafeId_driverProfileId: { cafeId: cafe1.id, driverProfileId: driver2Profile.id } },
    update: { status: 'APPROVED' },
    create: {
      cafeId: cafe1.id,
      driverProfileId: driver2Profile.id,
      status: 'APPROVED',
    },
  });

  // =========================================================================
  // 7. ORDERS ACROSS ALL STATUSES & PAYMENT TYPES + DRIVER ASSIGNMENTS + CHAT
  // =========================================================================

  // Order A: PLACED (Waiting for Owner to Accept on Sana's Order Board, JazzCash Sandbox)
  const placedOrder = await ensureOrderByRef('SBX-JAZZ-PLACED01', async () => {
    const num = await allocateNextOrderNumber(cafe1.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: zainab.id,
        cafeId: cafe1.id,
        status: 'PLACED',
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'JAZZCASH',
        paymentStatus: 'AUTHORIZED',
        paymentProvider: 'SANDBOX',
        paymentReference: 'SBX-JAZZ-PLACED01',
        deliveryAddress: 'Room 208, Girls Hostel Block C, Johar Town, Lahore',
        deliveryLat: 31.4697,
        deliveryLng: 74.2728,
        deliverySlot: 'ASAP (30–40 min)',
        scheduledDate: todayKey,
        subtotal: 578,
        discountAmount: 57.8,
        deliveryFee: 150,
        total: 670.2,
        promoCode: 'STUDENT10',
        notes: '[Hostel Group] Extra mint raita please!',
        items: {
          create: [
            { foodId: nihari.id, quantity: 1, unitPrice: 338, lineTotal: 338 },
            { foodId: daalBowl.id, quantity: 1, unitPrice: 240, lineTotal: 240 },
          ],
        },
      },
    });
  });

  // Order B: ACCEPTED (Card Sandbox, Pickup)
  await ensureOrderByRef('SBX-CARD-ACCEPTED01', async () => {
    const num = await allocateNextOrderNumber(cafe1.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: hira.id,
        cafeId: cafe1.id,
        status: 'ACCEPTED',
        fulfillmentType: 'PICKUP',
        paymentMethod: 'CARD',
        paymentStatus: 'AUTHORIZED',
        paymentProvider: 'SANDBOX',
        paymentReference: 'SBX-CARD-ACCEPTED01',
        deliverySlot: '13:00 – 14:00',
        scheduledDate: todayKey,
        subtotal: 630,
        discountAmount: 94.5,
        deliveryFee: 0,
        total: 535.5,
        promoCode: 'HOME15',
        notes: '[Office Lunch] Picking up at 1:15 PM',
        items: {
          create: [
            { foodId: biryani.id, quantity: 1, unitPrice: 450, lineTotal: 450 },
            { foodId: kheer.id, quantity: 1, unitPrice: 180, lineTotal: 180 },
          ],
        },
      },
    });
  });

  // Order C: COOKING (COD, with live CUSTOMER_OWNER chat)
  const cookingOrder = await ensureOrderByRef('COD-DEMO100', async () => {
    const num = await allocateNextOrderNumber(cafe1.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: hira.id,
        cafeId: cafe1.id,
        status: 'COOKING',
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'CASH_ON_DELIVERY',
        paymentStatus: 'PENDING',
        paymentProvider: 'COD',
        paymentReference: 'COD-DEMO100',
        deliveryAddress: 'House 24-B, Block K, Gulberg II, Lahore',
        deliveryLat: 31.5152,
        deliveryLng: 74.3489,
        deliverySlot: 'ASAP (30–40 min)',
        scheduledDate: todayKey,
        subtotal: 900,
        discountAmount: 0,
        deliveryFee: 150,
        total: 1050,
        items: {
          create: [{ foodId: biryani.id, quantity: 2, unitPrice: 450, lineTotal: 900 }],
        },
      },
    });
  });

  const ownerChat = await prisma.conversation.upsert({
    where: { orderId_type: { orderId: cookingOrder.id, type: 'CUSTOMER_OWNER' } },
    update: {},
    create: { orderId: cookingOrder.id, type: 'CUSTOMER_OWNER' },
  });
  const ownerChatCount = await prisma.message.count({ where: { conversationId: ownerChat.id } });
  if (ownerChatCount === 0) {
    await prisma.message.createMany({
      data: [
        {
          conversationId: ownerChat.id,
          senderId: hira.id,
          content: 'Assalam o Alaikum Sana! Could you make one biryani box medium spice?',
        },
        {
          conversationId: ownerChat.id,
          senderId: sana.id,
          content: 'Walaikum Assalam Hira! Done — packing it fresh off the dum right now.',
        },
      ],
    });
  }

  // Order D & E: READY Delivery Pool (Unassigned — visible in /driver pool with customer info hidden!)
  await ensureOrderByRef('COD-DEMO101', async () => {
    const num = await allocateNextOrderNumber(cafe1.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: hira.id,
        cafeId: cafe1.id,
        status: 'READY',
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'CASH_ON_DELIVERY',
        paymentStatus: 'PENDING',
        paymentProvider: 'COD',
        paymentReference: 'COD-DEMO101',
        deliveryAddress: 'House 24-B, Block K, Gulberg II, Lahore',
        deliveryLat: 31.5152,
        deliveryLng: 74.3489,
        deliveryNote: 'Call on arrival at main gate',
        deliverySlot: 'ASAP (30–40 min)',
        scheduledDate: todayKey,
        subtotal: 900,
        discountAmount: 0,
        deliveryFee: 150,
        total: 1050,
        items: {
          create: [{ foodId: biryani.id, quantity: 2, unitPrice: 450, lineTotal: 900 }],
        },
      },
    });
  });

  await ensureOrderByRef('SBX-JAZZ-DEMO2', async () => {
    const num = await allocateNextOrderNumber(cafe2.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: zainab.id,
        cafeId: cafe2.id,
        status: 'READY',
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'JAZZCASH',
        paymentStatus: 'AUTHORIZED',
        paymentProvider: 'SANDBOX',
        paymentReference: 'SBX-JAZZ-DEMO2',
        deliveryAddress: 'Room 208, Girls Hostel Block C, Johar Town, Lahore',
        deliveryLat: 31.4697,
        deliveryLng: 74.2728,
        deliveryNote: 'Leave with hostel gate guard if busy',
        deliverySlot: 'ASAP (30–40 min)',
        scheduledDate: todayKey,
        subtotal: 580,
        discountAmount: 0,
        deliveryFee: 120,
        total: 700,
        items: {
          create: [{ foodId: cardamomBun.id, quantity: 2, unitPrice: 290, lineTotal: 580 }],
        },
      },
    });
  });

  // Order F: ASSIGNED to Hamza Rider (with active CUSTOMER_DRIVER chat + proposed fee demo)
  const assignedOrder = await ensureOrderByRef('COD-DEMO201', async () => {
    const num = await allocateNextOrderNumber(cafe1.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: hira.id,
        cafeId: cafe1.id,
        status: 'ASSIGNED',
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'CASH_ON_DELIVERY',
        paymentStatus: 'PENDING',
        paymentProvider: 'COD',
        paymentReference: 'COD-DEMO201',
        deliveryAddress: 'House 18, Street 7, Gulberg III, Lahore',
        deliveryLat: 31.5088,
        deliveryLng: 74.3492,
        deliveryNote: 'Green gate next to corner bakery',
        deliverySlot: 'ASAP (30–40 min)',
        scheduledDate: todayKey,
        subtotal: 630,
        discountAmount: 0,
        deliveryFee: 150,
        total: 780,
        items: {
          create: [
            { foodId: biryani.id, quantity: 1, unitPrice: 450, lineTotal: 450 },
            { foodId: kheer.id, quantity: 1, unitPrice: 180, lineTotal: 180 },
          ],
        },
      },
    });
  });

  await prisma.deliveryAssignment.upsert({
    where: { orderId: assignedOrder.id },
    update: {},
    create: {
      orderId: assignedOrder.id,
      driverId: rider.id,
      status: 'ASSIGNED',
      deliveryFee: 150,
      proposedFee: 180,
      feeStatus: 'PROPOSED',
      assignedAt: new Date(now.getTime() - 1000 * 60 * 8),
    },
  });

  const driverChat = await prisma.conversation.upsert({
    where: { orderId_type: { orderId: assignedOrder.id, type: 'CUSTOMER_DRIVER' } },
    update: {},
    create: { orderId: assignedOrder.id, type: 'CUSTOMER_DRIVER' },
  });
  const driverChatCount = await prisma.message.count({ where: { conversationId: driverChat.id } });
  if (driverChatCount === 0) {
    await prisma.message.createMany({
      data: [
        {
          conversationId: driverChat.id,
          senderId: hira.id,
          content: 'Salam Hamza! Please ring the gate bell when you reach with the biryani.',
        },
        {
          conversationId: driverChat.id,
          senderId: rider.id,
          content: 'Walaikum Assalam! Picking up from Sana’s Kitchen in 3 minutes.',
        },
      ],
    });
  }

  // Order G: PICKED_UP by Hamza Rider (Live Map tracking + 1-tap Mark Delivered -> COD auto-capture)
  const pickedUpOrder = await ensureOrderByRef('COD-DEMO202', async () => {
    const num = await allocateNextOrderNumber(cafe2.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: hira.id,
        cafeId: cafe2.id,
        status: 'PICKED_UP',
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'CASH_ON_DELIVERY',
        paymentStatus: 'PENDING',
        paymentProvider: 'COD',
        paymentReference: 'COD-DEMO202',
        deliveryAddress: 'House 9, Block C, Model Town, Lahore',
        deliveryLat: 31.4821,
        deliveryLng: 74.3284,
        deliveryNote: 'Please keep buns upright',
        deliverySlot: 'ASAP (30–40 min)',
        scheduledDate: todayKey,
        subtotal: 580,
        discountAmount: 0,
        deliveryFee: 120,
        total: 700,
        items: {
          create: [{ foodId: cardamomBun.id, quantity: 2, unitPrice: 290, lineTotal: 580 }],
        },
      },
    });
  });

  await prisma.deliveryAssignment.upsert({
    where: { orderId: pickedUpOrder.id },
    update: {},
    create: {
      orderId: pickedUpOrder.id,
      driverId: rider.id,
      status: 'PICKED_UP',
      deliveryFee: 120,
      feeStatus: 'AGREED',
      assignedAt: new Date(now.getTime() - 1000 * 60 * 22),
      pickedUpAt: new Date(now.getTime() - 1000 * 60 * 10),
    },
  });

  // Order H: DELIVERED at Sana's Kitchen (COD PAID)
  const deliveredSana = await ensureOrderByRef('COD-DEMO203', async () => {
    const num = await allocateNextOrderNumber(cafe1.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: hira.id,
        cafeId: cafe1.id,
        status: 'DELIVERED',
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'CASH_ON_DELIVERY',
        paymentStatus: 'PAID',
        paymentProvider: 'COD',
        paymentReference: 'COD-DEMO203',
        paidAt: new Date(now.getTime() - 1000 * 60 * 40),
        deliveryAddress: 'Apartment 302, Liberty Heights, Gulberg, Lahore',
        deliveryLat: 31.512,
        deliveryLng: 74.342,
        deliverySlot: '12:00 – 13:00',
        scheduledDate: todayKey,
        subtotal: 450,
        discountAmount: 0,
        deliveryFee: 150,
        total: 600,
        items: {
          create: [{ foodId: biryani.id, quantity: 1, unitPrice: 450, lineTotal: 450 }],
        },
      },
    });
  });

  await prisma.deliveryAssignment.upsert({
    where: { orderId: deliveredSana.id },
    update: {},
    create: {
      orderId: deliveredSana.id,
      driverId: rider.id,
      status: 'DELIVERED',
      deliveryFee: 150,
      feeStatus: 'AGREED',
      assignedAt: new Date(now.getTime() - 1000 * 60 * 70),
      pickedUpAt: new Date(now.getTime() - 1000 * 60 * 55),
      deliveredAt: new Date(now.getTime() - 1000 * 60 * 40),
    },
  });

  // Order I: DELIVERED at Amna's Tiffin House (Easypaisa Sandbox PAID)
  const deliveredAmna = await ensureOrderByRef('SBX-EASY-DEMO301', async () => {
    const num = await allocateNextOrderNumber(cafe3.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: zainab.id,
        cafeId: cafe3.id,
        status: 'DELIVERED',
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'EASYPAISA',
        paymentStatus: 'PAID',
        paymentProvider: 'SANDBOX',
        paymentReference: 'SBX-EASY-DEMO301',
        paidAt: new Date(now.getTime() - 1000 * 60 * 120),
        deliveryAddress: 'Room 208, Girls Hostel Block C, Johar Town, Lahore',
        deliveryLat: 31.4697,
        deliveryLng: 74.2728,
        deliverySlot: '13:00 – 14:00',
        scheduledDate: todayKey,
        subtotal: 554,
        discountAmount: 0,
        deliveryFee: 100,
        total: 654,
        items: {
          create: [
            { foodId: rajmaBowl.id, quantity: 1, unitPrice: 260, lineTotal: 260 },
            { foodId: pulaoSurplus.id, quantity: 1, unitPrice: 294, lineTotal: 294 },
          ],
        },
      },
    });
  });

  // Order J: PLACED at Amna's Tiffin House (for Amna's dashboard demo)
  await ensureOrderByRef('COD-AMNA-PLACED01', async () => {
    const num = await allocateNextOrderNumber(cafe3.id);
    return prisma.order.create({
      data: {
        orderNumber: num,
        customerId: hira.id,
        cafeId: cafe3.id,
        status: 'PLACED',
        fulfillmentType: 'PICKUP',
        paymentMethod: 'CASH_ON_DELIVERY',
        paymentStatus: 'PENDING',
        paymentProvider: 'COD',
        paymentReference: 'COD-AMNA-PLACED01',
        deliverySlot: '14:00 – 15:00',
        scheduledDate: todayKey,
        subtotal: 520,
        discountAmount: 0,
        deliveryFee: 0,
        total: 520,
        items: {
          create: [{ foodId: rajmaBowl.id, quantity: 2, unitPrice: 260, lineTotal: 520 }],
        },
      },
    });
  });

  // =========================================================================
  // 8. REVIEWS (Best Chef of the Month & Hall of Taste Leaderboard)
  // =========================================================================
  const sanaReviews = await prisma.review.count({ where: { cafeId: cafe1.id } });
  if (sanaReviews < 2) {
    if (sanaReviews === 0) {
      await prisma.review.create({
        data: {
          customerId: hira.id,
          cafeId: cafe1.id,
          foodId: biryani.id,
          orderId: deliveredSana.id,
          rating: 5,
          servingRating: 5,
          tags: JSON.stringify(['Generous portions', 'Piping hot', 'Authentic taste']),
          comment: 'Rich homemade saffron aroma, generous portion, and warm neat tiffin serving.',
        },
      });
    }
    await prisma.review.create({
      data: {
        customerId: zainab.id,
        cafeId: cafe1.id,
        foodId: daalBowl.id,
        rating: 5,
        servingRating: 5,
        tags: JSON.stringify(['Great value', 'Homestyle']),
        comment: 'Best affordable student lunch in Gulberg — tastes just like home!',
      },
    });
  }

  const amnaReviews = await prisma.review.count({ where: { cafeId: cafe3.id } });
  if (amnaReviews === 0) {
    await prisma.review.create({
      data: {
        customerId: zainab.id,
        cafeId: cafe3.id,
        foodId: rajmaBowl.id,
        orderId: deliveredAmna.id,
        rating: 5,
        servingRating: 4,
        tags: JSON.stringify(['Great value', 'On time']),
        comment: 'Super reliable hostel tiffin delivery and zero-waste surplus pulao was delicious.',
      },
    });
  }

  const bilalReviews = await prisma.review.count({ where: { cafeId: cafe2.id } });
  if (bilalReviews === 0) {
    await prisma.review.create({
      data: {
        customerId: hira.id,
        cafeId: cafe2.id,
        foodId: cardamomBun.id,
        rating: 4,
        servingRating: 5,
        tags: JSON.stringify(['Freshly baked', 'Neat packaging']),
        comment: 'Soft cardamom buns still warm on arrival!',
      },
    });
  }

  // =========================================================================
  // 9. FOLLOWS, FAVORITES & STUDENT TIFFIN PASSES (Phase 10 Community)
  // =========================================================================
  await prisma.follow.upsert({
    where: { followerId_cafeId: { followerId: hira.id, cafeId: cafe1.id } },
    update: {},
    create: { followerId: hira.id, cafeId: cafe1.id },
  });
  await prisma.follow.upsert({
    where: { followerId_cafeId: { followerId: zainab.id, cafeId: cafe1.id } },
    update: {},
    create: { followerId: zainab.id, cafeId: cafe1.id },
  });
  await prisma.follow.upsert({
    where: { followerId_cafeId: { followerId: zainab.id, cafeId: cafe3.id } },
    update: {},
    create: { followerId: zainab.id, cafeId: cafe3.id },
  });
  await prisma.follow.upsert({
    where: { followerId_cafeId: { followerId: hira.id, cafeId: cafe2.id } },
    update: {},
    create: { followerId: hira.id, cafeId: cafe2.id },
  });

  await prisma.favorite.upsert({
    where: { userId_cafeId: { userId: hira.id, cafeId: cafe1.id } },
    update: {},
    create: { userId: hira.id, cafeId: cafe1.id },
  });
  await prisma.favorite.upsert({
    where: { userId_cafeId: { userId: zainab.id, cafeId: cafe3.id } },
    update: {},
    create: { userId: zainab.id, cafeId: cafe3.id },
  });

  const hiraPassCount = await prisma.tiffinPass.count({ where: { customerId: hira.id } });
  if (hiraPassCount === 0) {
    await prisma.tiffinPass.create({
      data: {
        customerId: hira.id,
        cafeId: cafe1.id,
        planType: 'WEEKLY_5',
        mealSlot: 'LUNCH',
        totalMeals: 5,
        remainingMeals: 4,
        pricePaid: 1620,
        discountPercent: 10,
        skippedDates: JSON.stringify([]),
        status: 'ACTIVE',
        nextDeliveryDate: tomorrowKey,
        notes: 'Medium spice lunch tiffin',
      },
    });
  }

  const zainabPassCount = await prisma.tiffinPass.count({ where: { customerId: zainab.id } });
  if (zainabPassCount === 0) {
    await prisma.tiffinPass.create({
      data: {
        customerId: zainab.id,
        cafeId: cafe3.id,
        planType: 'MONTHLY_20',
        mealSlot: 'DINNER',
        totalMeals: 20,
        remainingMeals: 16,
        pricePaid: 4420,
        discountPercent: 15,
        skippedDates: JSON.stringify([]),
        status: 'ACTIVE',
        nextDeliveryDate: tomorrowKey,
        notes: 'Hostel dinner drop at 8 PM',
      },
    });
  }

  // =========================================================================
  // 10. NOTIFICATIONS & APP FEEDBACK
  // =========================================================================
  const notifCount = await prisma.notification.count();
  if (notifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: sana.id,
          type: 'ORDER_PLACED',
          title: `New Order #${placedOrder.orderNumber}`,
          message: 'Zainab Student placed a JazzCash delivery order (PKR 670.20).',
          isRead: false,
        },
        {
          userId: hira.id,
          type: 'ORDER_ASSIGNED',
          title: `Driver assigned to Order #${assignedOrder.orderNumber}`,
          message: 'Hamza Rider (BIKE · LEB-4821) proposed PKR 180 delivery fee.',
          isRead: false,
        },
        {
          userId: rider.id,
          type: 'DELIVERY_ASSIGNED',
          title: `Active delivery #${assignedOrder.orderNumber}`,
          message: "Pick up Hira's biryani & kheer from Sana's Kitchen.",
          isRead: false,
        },
        {
          userId: admin.id,
          type: 'DRIVER_PENDING',
          title: 'New driver awaiting global approval',
          message: 'Kamran Express (SCOOTER · LEC-9024) is pending platform-wide approval.',
          isRead: false,
        },
      ],
    });
  }

  const existingFeedback = await prisma.appFeedback.count();
  if (existingFeedback < 3) {
    await prisma.appFeedback.createMany({
      data: [
        {
          userId: hira.id,
          userRole: 'CUSTOMER',
          category: 'PRAISE',
          rating: 5,
          message: 'Love seeing the live simmering pot tracker, 3D storefront, and real home cooks!',
          status: 'REVIEWED',
        },
        {
          userId: zainab.id,
          userRole: 'CUSTOMER',
          category: 'PRAISE',
          rating: 5,
          message: 'Student Tiffin Pass + End-of-Day Surplus Deals saved me so much money at hostel!',
          status: 'REVIEWED',
        },
        {
          userId: sana.id,
          userRole: 'CAFE_OWNER',
          category: 'FEATURE_REQUEST',
          rating: 5,
          message: 'Voice Urdu/English menu entry and 9:16 Instagram Story poster maker are super fast.',
          status: 'PLANNED',
        },
      ],
    });
  }

  console.log('Full multi-stakeholder exam demo seed completed cleanly for SQL Server.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
