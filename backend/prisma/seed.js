// Idempotent SQL Server / SSMS seed script.
// Run with: node backend/prisma/seed.js (after `npx prisma db push` with DATABASE_URL configured).

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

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
  const nextNum = Math.max(Number(cafeRow?.orderNumberSeq || 100), Number(highest?.orderNumber || 100)) + 1;
  await prisma.cafe.update({
    where: { id: cafeId },
    data: { orderNumberSeq: nextNum },
  });
  return nextNum;
}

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
    const mains = await prisma.category.upsert({
      where: { cafeId_name: { cafeId: cafe1.id, name: 'Mains' } },
      update: {},
      create: { cafeId: cafe1.id, name: 'Mains', sortOrder: 1 },
    });
    const desserts = await prisma.category.upsert({
      where: { cafeId_name: { cafeId: cafe1.id, name: 'Desserts' } },
      update: {},
      create: { cafeId: cafe1.id, name: 'Desserts', sortOrder: 2 },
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

    const hasSeedOrder101 = await prisma.order.findFirst({
      where: { cafeId: cafe1.id, paymentReference: 'COD-DEMO100' },
    });
    if (!hasSeedOrder101) {
      const orderNum = await allocateNextOrderNumber(cafe1.id);
      await prisma.order.create({
        data: {
          orderNumber: orderNum,
          customerId: hira.id,
          cafeId: cafe1.id,
          status: 'COOKING',
          fulfillmentType: 'DELIVERY',
          paymentReference: 'COD-DEMO100',
          deliveryAddress: 'Street 14, Gulberg II, Lahore',
          subtotal: 900,
          discountAmount: 0,
          total: 900,
          items: {
            create: [{ foodId: f1.id, quantity: 2, unitPrice: 450, lineTotal: 900 }],
          },
        },
      });
    }

    const existingReviews = await prisma.review.count({ where: { cafeId: cafe1.id } });
    if (existingReviews === 0) {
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

  // Ensure Warm Crumb Bakery has at least one dish for multi-kitchen delivery pool demos
  let cafe2Food = await prisma.food.findFirst({ where: { cafeId: cafe2.id } });
  if (!cafe2Food) {
    const bakeryCat = await prisma.category.upsert({
      where: { cafeId_name: { cafeId: cafe2.id, name: 'Bakery' } },
      update: {},
      create: { cafeId: cafe2.id, name: 'Bakery', sortOrder: 1 },
    });
    cafe2Food = await prisma.food.create({
      data: {
        cafeId: cafe2.id,
        categoryId: bakeryCat.id,
        name: 'Cardamom Morning Bun',
        description: 'Flaky braided brioche swirled with green cardamom and brown butter.',
        imageUrl: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
        ingredients: 'flour, butter, cardamom, sugar, milk',
        price: 290,
        preparationTimeMinutes: 15,
        availableQuantity: 12,
        isEnabled: true,
      },
    });
  }

  // Seed demo approved driver account (and approve any existing demo driver profile for presentation)
  const demoDriverUser = await prisma.user.upsert({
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

  await prisma.driverProfile.upsert({
    where: { userId: demoDriverUser.id },
    update: { approvalStatus: 'APPROVED', isOnline: true },
    create: {
      userId: demoDriverUser.id,
      vehicleType: 'BIKE',
      plateNumber: 'LEB-4821',
      approvalStatus: 'APPROVED',
      isOnline: true,
      lastLat: 31.5102,
      lastLng: 74.3441,
    },
  });

  // Approve any pending local driver profiles (e.g. student demo driver) and pick primary driver to assign demo jobs
  await prisma.driverProfile.updateMany({
    where: { approvalStatus: 'PENDING' },
    data: { approvalStatus: 'APPROVED', isOnline: true, lastLat: 31.5102, lastLng: 74.3441 },
  });

  const allDrivers = await prisma.driverProfile.findMany({
    orderBy: [{ createdAt: 'asc' }],
    include: { user: true },
  });
  const targetDriverUserId =
    allDrivers.find((d) => d.user?.email !== 'rider@homecafe.local')?.userId || demoDriverUser.id;

  // Ensure Sana's Kitchen has foods referenced for demo delivery orders
  const sanaFoods = await prisma.food.findMany({ where: { cafeId: cafe1.id } });
  const biryani = sanaFoods.find((f) => /biryani/i.test(f.name)) || sanaFoods[0];
  const kheer = sanaFoods.find((f) => /kheer/i.test(f.name)) || sanaFoods[1] || biryani;

  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  // Seed 2 Ready Pool delivery orders (unassigned) if fewer than 2 READY delivery orders exist
  const existingReadyPool = await prisma.order.count({
    where: {
      fulfillmentType: 'DELIVERY',
      status: 'READY',
      deliveryAssignment: null,
    },
  });

  if (existingReadyPool < 2 && biryani && cafe2Food) {
    const hasPool1 = await prisma.order.findFirst({ where: { paymentReference: 'COD-DEMO101' } });
    if (!hasPool1) {
      const pool1Num = await allocateNextOrderNumber(cafe1.id);
      await prisma.order.create({
        data: {
          orderNumber: pool1Num,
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
    }

    const hasPool2 = await prisma.order.findFirst({ where: { paymentReference: 'SBX-JAZZ-DEMO2' } });
    if (!hasPool2) {
      const pool2Num = await allocateNextOrderNumber(cafe2.id);
      await prisma.order.create({
        data: {
          orderNumber: pool2Num,
          customerId: hira.id,
          cafeId: cafe2.id,
          status: 'READY',
          fulfillmentType: 'DELIVERY',
          paymentMethod: 'JAZZCASH',
          paymentStatus: 'AUTHORIZED',
          paymentProvider: 'SANDBOX',
          paymentReference: 'SBX-JAZZ-DEMO2',
          deliveryAddress: 'Flat 4, Model Town Link Road, Lahore',
          deliveryLat: 31.4865,
          deliveryLng: 74.3212,
          deliveryNote: 'Leave with guard if busy',
          deliverySlot: 'ASAP (30–40 min)',
          scheduledDate: todayKey,
          subtotal: 580,
          discountAmount: 0,
          deliveryFee: 120,
          total: 700,
          items: {
            create: [{ foodId: cafe2Food.id, quantity: 2, unitPrice: 290, lineTotal: 580 }],
          },
        },
      });
    }
  }

  // Seed active & completed deliveries for the target driver if they have none yet
  const existingDriverJobs = await prisma.deliveryAssignment.count({
    where: { driverId: targetDriverUserId },
  });

  if (existingDriverJobs === 0 && biryani && kheer && cafe2Food) {
    // 1. ASSIGNED delivery (COD PENDING) with a live customer chat message
    const existingAssigned = await prisma.order.findFirst({
      where: { paymentReference: 'COD-DEMO201' },
    });
    if (!existingAssigned) {
      const assignedNum = await allocateNextOrderNumber(cafe1.id);
      const assignedOrder = await prisma.order.create({
        data: {
          orderNumber: assignedNum,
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
      await prisma.deliveryAssignment.create({
        data: {
          orderId: assignedOrder.id,
          driverId: targetDriverUserId,
          status: 'ASSIGNED',
          deliveryFee: 150,
          feeStatus: 'AGREED',
          assignedAt: new Date(now.getTime() - 1000 * 60 * 8),
        },
      });
      const driverChat = await prisma.conversation.upsert({
        where: { orderId_type: { orderId: assignedOrder.id, type: 'CUSTOMER_DRIVER' } },
        update: {},
        create: { orderId: assignedOrder.id, type: 'CUSTOMER_DRIVER' },
      });
      await prisma.message.create({
        data: {
          conversationId: driverChat.id,
          senderId: hira.id,
          content: 'Salam! Please ring the gate bell when you arrive with the biryani.',
        },
      });
    }

    // 2. PICKED_UP delivery (ready for one-tap "Mark Delivered" + COD auto-capture demo)
    const existingPicked = await prisma.order.findFirst({
      where: { paymentReference: 'COD-DEMO202' },
    });
    if (!existingPicked) {
      const pickedNum = await allocateNextOrderNumber(cafe2.id);
      const pickedUpOrder = await prisma.order.create({
        data: {
          orderNumber: pickedNum,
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
            create: [{ foodId: cafe2Food.id, quantity: 2, unitPrice: 290, lineTotal: 580 }],
          },
        },
      });
      await prisma.deliveryAssignment.create({
        data: {
          orderId: pickedUpOrder.id,
          driverId: targetDriverUserId,
          status: 'PICKED_UP',
          deliveryFee: 120,
          feeStatus: 'AGREED',
          assignedAt: new Date(now.getTime() - 1000 * 60 * 22),
          pickedUpAt: new Date(now.getTime() - 1000 * 60 * 10),
        },
      });
    }

    // 3. DELIVERED completed delivery (COD PAID) for completed history
    const existingDelivered = await prisma.order.findFirst({
      where: { paymentReference: 'COD-DEMO203' },
    });
    if (!existingDelivered) {
      const deliveredNum = await allocateNextOrderNumber(cafe1.id);
      const deliveredOrder = await prisma.order.create({
        data: {
          orderNumber: deliveredNum,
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
      await prisma.deliveryAssignment.create({
        data: {
          orderId: deliveredOrder.id,
          driverId: targetDriverUserId,
          status: 'DELIVERED',
          deliveryFee: 150,
          feeStatus: 'AGREED',
          assignedAt: new Date(now.getTime() - 1000 * 60 * 70),
          pickedUpAt: new Date(now.getTime() - 1000 * 60 * 55),
          deliveredAt: new Date(now.getTime() - 1000 * 60 * 40),
        },
      });
    }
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
