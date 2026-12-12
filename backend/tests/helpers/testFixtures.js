const request = require('supertest');
const prisma = require('../../src/config/db');
const { signAccessToken } = require('../../src/services/token.service');

const SEED_IDS = {
  ownerId: '11111111-1111-4111-8111-111111111101', // Sana Malik (CAFE_OWNER)
  otherOwnerId: '11111111-1111-4111-8111-111111111102', // Bilal Ahmed (CAFE_OWNER)
  customerId: '11111111-1111-4111-8111-111111111104', // Hira Khan (CUSTOMER)
  cafeId: '22222222-2222-4222-8222-222222222201', // Sana's Kitchen
  foodId: '44444444-4444-4444-8444-444444444401', // Chicken Biryani
};

function getTomorrowDateKey() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function authHeaderForUserId(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error(`Seed user not found: ${userId}`);
  return `Bearer ${signAccessToken(user)}`;
}

async function createUserWithToken({ name, email, role = 'CUSTOMER', phone = '0300-1112233' }) {
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: 'test-hash-not-used-for-jwt',
      role,
      phone,
      isActive: true,
    },
  });
  return { user, authHeader: `Bearer ${signAccessToken(user)}` };
}

async function createDriverWithToken({
  name,
  email,
  plateNumber = 'LEB-1001',
  approvalStatus = 'PENDING',
  approveForCafeId = null,
}) {
  const { user, authHeader } = await createUserWithToken({
    name,
    email,
    role: 'DRIVER',
    phone: '0321-5550001',
  });
  const profile = await prisma.driverProfile.create({
    data: {
      userId: user.id,
      vehicleType: 'BIKE',
      plateNumber,
      approvalStatus,
      isOnline: true,
    },
  });
  if (approveForCafeId) {
    await prisma.driverCafeApproval.upsert({
      where: {
        cafeId_driverProfileId: {
          cafeId: approveForCafeId,
          driverProfileId: profile.id,
        },
      },
      create: {
        cafeId: approveForCafeId,
        driverProfileId: profile.id,
        status: 'APPROVED',
      },
      update: { status: 'APPROVED' },
    });
  }
  return { user, profile, authHeader };
}

async function ensureFoodStock(foodId = SEED_IDS.foodId, minStock = 50) {
  await prisma.food.update({
    where: { id: foodId },
    data: { availableQuantity: minStock, isEnabled: true },
  });
}

async function placeTestOrder(
  app,
  customerAuthHeader,
  {
    cafeId = SEED_IDS.cafeId,
    foodId = SEED_IDS.foodId,
    fulfillmentType = 'DELIVERY',
    paymentMethod = 'CASH_ON_DELIVERY',
    deliveryAddress = 'House 12, Gulberg III, Lahore',
  } = {}
) {
  await ensureFoodStock(foodId, 50);
  const res = await request(app)
    .post('/api/orders')
    .set('Authorization', customerAuthHeader)
    .send({
      cafeId,
      items: [{ foodId, quantity: 1 }],
      fulfillmentType,
      paymentMethod,
      deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : undefined,
      scheduledDate: getTomorrowDateKey(),
    });
  if (res.status !== 201) {
    throw new Error(`Failed to place test order (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.data.order;
}

module.exports = {
  SEED_IDS,
  getTomorrowDateKey,
  authHeaderForUserId,
  createUserWithToken,
  createDriverWithToken,
  ensureFoodStock,
  placeTestOrder,
};
