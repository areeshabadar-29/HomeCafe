// Idempotent SQL Server / SSMS seed script.
// Run with: node backend/prisma/seed.js (after `npx prisma db push` with DATABASE_URL configured).

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const demoPasswordHash = await bcrypt.hash('HomeCafeDemo!2026', 10);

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

  const hira = await prisma.user.upsert({
    where: { email: 'hira@homecafe.local' },
    update: {},
    create: {
      name: 'Hira Khan',
      email: 'hira@homecafe.local',
      passwordHash: demoPasswordHash,
      phone: '+92 301 7766554',
      role: 'CUSTOMER',
    },
  });

  const sanaDefaultSceneConfig = JSON.stringify({
    enabled: true,
    theme: 'PARISIAN_AWNING',
    skyMood: 'GOLDEN_HOUR',
    signSubtitle: 'Biryani & Homestyle Karahi',
    decorations: [
      { id: 'dec-1', type: 'HANGING_LANTERN', x: -1.65, y: 2.02, z: 1.52, scale: 1, color: '#FF3B6B' },
      { id: 'dec-2', type: 'HANGING_LANTERN', x: 1.65, y: 2.02, z: 1.52, scale: 1, color: '#06B6D4' },
      { id: 'dec-3', type: 'HANGING_FLOWER_BASKET', x: -2.45, y: 2.15, z: 0.78, scale: 1, color: '#EC4899' },
      { id: 'dec-4', type: 'CHALKBOARD_MENU', x: -2.15, y: 0, z: 1.45, scale: 1, label: 'FRESH BIRYANI' },
      { id: 'dec-5', type: 'BISTRO_TABLE', x: 1.45, y: 0, z: 1.65, scale: 1, color: '#8B5CF6' },
      { id: 'dec-6', type: 'NEON_OPEN_SIGN', x: 1.55, y: 1.45, z: 0.65, scale: 1, color: '#FF2E63', label: 'HOT & FRESH' },
      { id: 'dec-7', type: 'FAIRY_LIGHTS', x: 0, y: 2.38, z: 1.48, scale: 1 },
    ],
  });

  let cafe1 = await prisma.cafe.upsert({
    where: { slug: 'sanas-kitchen' },
    update: {},
    create: {
      ownerId: sana.id,
      name: "Sana's Kitchen",
      slug: 'sanas-kitchen',
      description:
        'Freshly cooked homestyle chicken biryani, paneer curries, and cardamom kheer made in small daily batches.',
      cuisineTags: 'Biryani, Pakistani, Desserts',
      awningColor: '#C84B31',
      popupNote: "Only 8 Biryani plates left for today's lunch batch — hurry up!",
      popupNoteUpdatedAt: now,
      sceneConfig: sanaDefaultSceneConfig,
      bannerImageUrl: '/assets/images/cafe_kitchen_banner_1796123131707.jpg',
      locationText: 'Gulberg III, Lahore',
      latitude: 31.5102,
      longitude: 74.3441,
      openingTime: '11:00',
      closingTime: '23:00',
      supportsDelivery: true,
      supportsPickup: true,
      status: 'APPROVED',
      isActive: true,
    },
  });

  if (!cafe1.sceneConfig) {
    cafe1 = await prisma.cafe.update({
      where: { id: cafe1.id },
      data: { sceneConfig: sanaDefaultSceneConfig },
    });
  }

  const cafe2 = await prisma.cafe.upsert({
    where: { slug: 'warm-crumb-bakery' },
    update: {},
    create: {
      ownerId: bilal.id,
      name: 'Warm Crumb Bakery',
      slug: 'warm-crumb-bakery',
      description:
        'Small-batch sourdough loaves, braided cardamom morning buns, and savory tarts baked every morning.',
      cuisineTags: 'Bakery, Breakfast, Desserts',
      awningColor: '#1B4D3E',
      bannerImageUrl: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
      locationText: 'Model Town, Lahore',
      latitude: 31.4839,
      longitude: 74.3257,
      openingTime: '08:00',
      closingTime: '21:00',
      supportsDelivery: true,
      supportsPickup: true,
      status: 'APPROVED',
      isActive: true,
    },
  });

  await prisma.subscription.upsert({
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

  const existingFoods = await prisma.food.count({ where: { cafeId: cafe1.id } });
  if (existingFoods === 0) {
    const mains = await prisma.category.create({
      data: { cafeId: cafe1.id, name: 'Mains', sortOrder: 1 },
    });
    const desserts = await prisma.category.create({
      data: { cafeId: cafe1.id, name: 'Desserts', sortOrder: 2 },
    });
    const f1 = await prisma.food.create({
      data: {
        cafeId: cafe1.id,
        categoryId: mains.id,
        name: 'Chicken Biryani',
        description: 'Fragrant saffron basmati rice layered with spiced chicken and fresh mint.',
        imageUrl: '/assets/images/dish_chicken_biryani_1796123128799.jpg',
        ingredients: 'chicken, basmati rice, saffron, onions, yogurt, mint',
        price: 450,
        preparationTimeMinutes: 25,
        availableQuantity: 8,
        isEnabled: true,
      },
    });
    await prisma.food.create({
      data: {
        cafeId: cafe1.id,
        categoryId: desserts.id,
        name: 'Pistachio Kheer Cup',
        description: 'Creamy slow-simmered rice pudding topped with pistachios and saffron.',
        imageUrl: '/assets/images/dish_pistachio_kheer_1796123129603.jpg',
        ingredients: 'milk, rice, sugar, cardamom, pistachios, saffron',
        price: 180,
        preparationTimeMinutes: 10,
        availableQuantity: 12,
        isEnabled: true,
      },
    });

    await prisma.order.create({
      data: {
        orderNumber: 101,
        customerId: hira.id,
        cafeId: cafe1.id,
        status: 'COOKING',
        fulfillmentType: 'DELIVERY',
        deliveryAddress: 'Street 14, Gulberg II, Lahore',
        subtotal: 900,
        discountAmount: 0,
        total: 900,
        items: {
          create: [{ foodId: f1.id, quantity: 2, unitPrice: 450, lineTotal: 900 }],
        },
      },
    });

    await prisma.review.create({
      data: {
        customerId: hira.id,
        cafeId: cafe1.id,
        foodId: f1.id,
        rating: 5,
        servingRating: 5,
        comment:
          'Rich homemade saffron aroma, generous portion, and warm neat tiffin serving.',
      },
    });
  }

  const existingFeedback = await prisma.appFeedback.count();
  if (existingFeedback === 0) {
    await prisma.appFeedback.createMany({
      data: [
        {
          userId: hira.id,
          userRole: 'CUSTOMER',
          category: 'PRAISE',
          rating: 5,
          message: 'Love seeing the live simmering pot tracker and neighborhood home cooks!',
          status: 'REVIEWED',
        },
        {
          userId: sana.id,
          userRole: 'CAFE_OWNER',
          category: 'FEATURE_REQUEST',
          rating: 5,
          message: 'Please add a one-click button to swap daily specials like Biryani and Chowmein.',
          status: 'PLANNED',
        },
      ],
    });
  }

  console.log('Seed completed for SQL Server database.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
