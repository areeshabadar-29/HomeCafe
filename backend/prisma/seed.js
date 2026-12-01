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

  const cafe1 = await prisma.cafe.upsert({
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
