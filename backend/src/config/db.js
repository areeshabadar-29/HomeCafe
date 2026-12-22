// Single shared Prisma Client instance for the whole app.
// Uses real SQL Server via Prisma when DATABASE_URL is configured;
// otherwise falls back to an in-memory store for preview/local testing.

const crypto = require('crypto');
const env = require('./env');

function createMockPrisma() {
  console.warn('[HomeCafe] DATABASE_URL not set — using in-memory SaaS store');

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const store = {
    users: [
      {
        id: '11111111-1111-4111-8111-111111111101',
        name: 'Sana Malik',
        email: 'sana@homecafe.local',
        passwordHash: '',
        phone: '+92 300 4112233',
        avatarUrl: null,
        role: 'CAFE_OWNER',
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        refreshTokenHash: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111102',
        name: 'Bilal Ahmed',
        email: 'bilal@homecafe.local',
        passwordHash: '',
        phone: '+92 321 5544332',
        avatarUrl: null,
        role: 'CAFE_OWNER',
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        refreshTokenHash: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111103',
        name: 'Amna Tariq',
        email: 'amna@homecafe.local',
        passwordHash: '',
        phone: '+92 333 9988776',
        avatarUrl: null,
        role: 'CAFE_OWNER',
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        refreshTokenHash: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '11111111-1111-4111-8111-111111111104',
        name: 'Hira Khan',
        email: 'hira@homecafe.local',
        passwordHash: '',
        phone: '+92 301 7766554',
        avatarUrl: null,
        role: 'CUSTOMER',
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        refreshTokenHash: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    cafes: [
      {
        id: '22222222-2222-4222-8222-222222222201',
        ownerId: '11111111-1111-4111-8111-111111111101',
        name: "Sana's Kitchen",
        slug: 'sanas-kitchen',
        description:
          'Freshly cooked homestyle chicken biryani, paneer curries, and cardamom kheer made in small daily batches.',
        cuisineTags: 'Biryani, Pakistani, Desserts',
        awningColor: '#C84B31',
        popupNote: "Only 8 Biryani plates left for today's lunch batch — hurry up!",
        popupNoteUpdatedAt: now,
        sceneConfig: JSON.stringify({
          enabled: true,
          theme: 'PARISIAN_AWNING',
          skyMood: 'GOLDEN_HOUR',
          signSubtitle: 'Biryani & Homestyle Karahi',
          decorations: [
            { id: 'dec-1', type: 'HANGING_LANTERN', x: -1.65, y: 2.02, z: 1.52, scale: 1, color: '#F59E0B' },
            { id: 'dec-2', type: 'HANGING_LANTERN', x: 1.65, y: 2.02, z: 1.52, scale: 1, color: '#F59E0B' },
            { id: 'dec-3', type: 'HANGING_FLOWER_BASKET', x: -2.45, y: 2.15, z: 0.78, scale: 1 },
            { id: 'dec-4', type: 'CHALKBOARD_MENU', x: -2.15, y: 0, z: 1.45, scale: 1, label: 'FRESH BIRYANI' },
            { id: 'dec-5', type: 'BISTRO_TABLE', x: 1.45, y: 0, z: 1.65, scale: 1 },
            { id: 'dec-6', type: 'NEON_OPEN_SIGN', x: 1.55, y: 1.45, z: 0.65, scale: 1, label: 'HOT & FRESH' },
            { id: 'dec-7', type: 'FAIRY_LIGHTS', x: 0, y: 2.38, z: 1.48, scale: 1 },
          ],
        }),
        profileImageUrl: null,
        bannerImageUrl: '/assets/images/cafe_kitchen_banner_1796123131707.jpg',
        locationText: 'Gulberg III, Lahore',
        latitude: 31.5102,
        longitude: 74.3441,
        openingTime: '11:00',
        closingTime: '23:00',
        cutoffTime: '22:30',
        supportsDelivery: true,
        supportsPickup: true,
        autoAcceptOrders: false,
        dailyOrderLimit: null,
        orderNumberSeq: 105,
        status: 'APPROVED',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222202',
        ownerId: '11111111-1111-4222-8222-222222222202',
        name: 'Warm Crumb Bakery',
        slug: 'warm-crumb-bakery',
        description:
          'Small-batch sourdough loaves, braided cardamom morning buns, and savory tarts baked every morning.',
        cuisineTags: 'Bakery, Breakfast, Desserts',
        awningColor: '#1B4D3E',
        popupNote: null,
        popupNoteUpdatedAt: null,
        sceneConfig: null,
        profileImageUrl: null,
        bannerImageUrl: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
        locationText: 'Model Town, Lahore',
        latitude: 31.4839,
        longitude: 74.3257,
        openingTime: '08:00',
        closingTime: '21:00',
        cutoffTime: '20:30',
        supportsDelivery: true,
        supportsPickup: true,
        autoAcceptOrders: false,
        dailyOrderLimit: null,
        orderNumberSeq: 105,
        status: 'APPROVED',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222203',
        ownerId: '11111111-1111-4111-8111-111111111103',
        name: "Amna's Spice Tiffin",
        slug: 'amnas-spice-tiffin',
        description:
          'Traditional tiffin lunches, daal chawal, and weekend haleem cooked from heirloom family recipes.',
        cuisineTags: 'Pakistani, Curry, Tiffin',
        awningColor: '#E5A93C',
        popupNote: null,
        popupNoteUpdatedAt: null,
        sceneConfig: null,
        profileImageUrl: null,
        bannerImageUrl: '/assets/images/dish_paneer_tikka_1796123128829.jpg',
        locationText: 'DHA Phase 5, Lahore',
        latitude: 31.4697,
        longitude: 74.4071,
        openingTime: '12:00',
        closingTime: '22:00',
        cutoffTime: '21:00',
        supportsDelivery: false,
        supportsPickup: true,
        autoAcceptOrders: false,
        dailyOrderLimit: null,
        orderNumberSeq: 100,
        status: 'PENDING',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    categories: [
      { id: '33333333-3333-4333-8333-333333333301', cafeId: '22222222-2222-4222-8222-222222222201', name: 'Mains', sortOrder: 1, createdAt: now },
      { id: '33333333-3333-4333-8333-333333333302', cafeId: '22222222-2222-4222-8222-222222222201', name: 'Desserts', sortOrder: 2, createdAt: now },
      { id: '33333333-3333-4333-8333-333333333303', cafeId: '22222222-2222-4222-8222-222222222202', name: 'Bakery', sortOrder: 1, createdAt: now },
      { id: '33333333-3333-4333-8333-333333333304', cafeId: '22222222-2222-4222-8222-222222222203', name: 'Tiffin Specials', sortOrder: 1, createdAt: now },
    ],
    foods: [
      {
        id: '44444444-4444-4444-8444-444444444401',
        cafeId: '22222222-2222-4222-8222-222222222201',
        categoryId: '33333333-3333-4333-8333-333333333301',
        name: 'Chicken Biryani',
        description: 'Fragrant saffron basmati rice layered with spiced chicken, caramelized onions, and fresh mint.',
        imageUrl: '/assets/images/dish_chicken_biryani_1796123128799.jpg',
        ingredients: 'chicken, basmati rice, saffron, onions, yogurt, mint',
        price: 450,
        preparationTimeMinutes: 25,
        availableQuantity: 8,
        dailyCapacity: 15,
        customizationConfig: JSON.stringify({
          spiceLevels: ['Mild', 'Medium', 'Spicy'],
          extras: [
            { id: 'extra-raita', label: 'Mint Raita', priceDelta: 60 },
            { id: 'extra-shami', label: 'Shami Kabab', priceDelta: 120 },
          ],
          removals: ['No fried onions', 'No cilantro'],
        }),
        isEnabled: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-8444-444444444402',
        cafeId: '22222222-2222-4222-8222-222222222201',
        categoryId: '33333333-3333-4333-8333-333333333301',
        name: 'Paneer Tikka Masala',
        description: 'Char-grilled cottage cheese simmered in a rich tomato and cashew gravy served with garlic naan.',
        imageUrl: '/assets/images/dish_paneer_tikka_1796123128829.jpg',
        ingredients: 'paneer, tomatoes, cream, cashews, garam masala, naan',
        price: 520,
        preparationTimeMinutes: 25,
        availableQuantity: 6,
        dailyCapacity: 12,
        customizationConfig: JSON.stringify({
          spiceLevels: ['Mild', 'Medium', 'Spicy'],
          extras: [
            { id: 'extra-naan', label: 'Extra Garlic Naan', priceDelta: 80 },
            { id: 'extra-paneer', label: 'Extra Paneer', priceDelta: 140 },
          ],
          removals: ['No cream drizzle', 'No cashews'],
        }),
        isEnabled: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-8444-444444444403',
        cafeId: '22222222-2222-4222-8222-222222222201',
        categoryId: '33333333-3333-4333-8333-333333333302',
        name: 'Pistachio Kheer Cup',
        description: 'Creamy slow-simmered rice pudding topped with roasted green pistachios, rose petals, and saffron.',
        imageUrl: '/assets/images/dish_pistachio_kheer_1796123129603.jpg',
        ingredients: 'milk, rice, sugar, cardamom, pistachios, saffron',
        price: 180,
        preparationTimeMinutes: 10,
        availableQuantity: 12,
        dailyCapacity: 16,
        customizationConfig: JSON.stringify({
          spiceLevels: [],
          extras: [
            { id: 'extra-nuts', label: 'Extra Roasted Pistachios', priceDelta: 50 },
          ],
          removals: ['No rose petals', 'Low sugar'],
        }),
        isEnabled: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-8444-444444444404',
        cafeId: '22222222-2222-4222-8222-222222222202',
        categoryId: '33333333-3333-4333-8333-333333333303',
        name: 'Cardamom Morning Bun',
        description: 'Flaky braided brioche swirled with freshly ground green cardamom, brown butter, and pearl sugar.',
        imageUrl: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
        ingredients: 'flour, butter, cardamom, sugar, milk',
        price: 290,
        preparationTimeMinutes: 15,
        availableQuantity: 10,
        dailyCapacity: 16,
        customizationConfig: JSON.stringify({
          spiceLevels: [],
          extras: [
            { id: 'extra-butter', label: 'Whipped Honey Butter', priceDelta: 45 },
          ],
          removals: ['No pearl sugar'],
        }),
        isEnabled: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '44444444-4444-4444-8444-444444444405',
        cafeId: '22222222-2222-4222-8222-222222222203',
        categoryId: '33333333-3333-4333-8333-333333333304',
        name: 'Home-style Daal Chawal',
        description: 'Comforting yellow lentils tempered with garlic cumin tadka over steamed basmati rice.',
        imageUrl: '/assets/images/cafe_kitchen_banner_1796123131707.jpg',
        ingredients: 'lentils, basmati rice, garlic, cumin, ghee',
        price: 280,
        preparationTimeMinutes: 20,
        availableQuantity: 10,
        dailyCapacity: 12,
        customizationConfig: JSON.stringify({
          spiceLevels: ['Mild', 'Medium', 'Spicy'],
          extras: [
            { id: 'extra-achar', label: 'Homemade Mango Achar', priceDelta: 40 },
          ],
          removals: ['No ghee tadka'],
        }),
        isEnabled: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    orders: [
      {
        id: '55555555-5555-4555-8555-555555555501',
        orderNumber: 101,
        customerId: '11111111-1111-4111-8111-111111111104',
        cafeId: '22222222-2222-4222-8222-222222222201',
        status: 'DELIVERED',
        fulfillmentType: 'PICKUP',
        deliveryAddress: null,
        deliverySlot: '13:00 – 13:30',
        scheduledDate: now.toISOString().slice(0, 10),
        subtotal: 900,
        discountAmount: 0,
        total: 900,
        promoCode: null,
        notes: 'Extra raita please',
        createdAt: new Date(now.getTime() - 1000 * 60 * 120),
        updatedAt: new Date(now.getTime() - 1000 * 60 * 60),
      },
      {
        id: '55555555-5555-4555-8555-555555555502',
        orderNumber: 102,
        customerId: '11111111-1111-4111-8111-111111111104',
        cafeId: '22222222-2222-4222-8222-222222222201',
        status: 'COOKING',
        fulfillmentType: 'DELIVERY',
        deliveryAddress: 'Street 14, Gulberg II, Lahore',
        deliverySlot: 'ASAP (30–40 min)',
        scheduledDate: now.toISOString().slice(0, 10),
        subtotal: 630,
        discountAmount: 0,
        total: 630,
        promoCode: null,
        notes: 'Mild spice',
        createdAt: new Date(now.getTime() - 1000 * 60 * 25),
        updatedAt: new Date(now.getTime() - 1000 * 60 * 10),
      },
    ],
    orderItems: [
      {
        id: '66666666-6666-4666-8666-666666666601',
        orderId: '55555555-5555-4555-8555-555555555501',
        foodId: '44444444-4444-4444-8444-444444444401',
        quantity: 2,
        unitPrice: 450,
        lineTotal: 900,
        customizations: JSON.stringify({ spiceLevel: 'Medium', extras: [], removals: [] }),
      },
      {
        id: '66666666-6666-4666-8666-666666666602',
        orderId: '55555555-5555-4555-8555-555555555502',
        foodId: '44444444-4444-4444-8444-444444444401',
        quantity: 1,
        unitPrice: 450,
        lineTotal: 450,
        customizations: JSON.stringify({ spiceLevel: 'Mild', extras: [], removals: [] }),
      },
      {
        id: '66666666-6666-4666-8666-666666666603',
        orderId: '55555555-5555-4555-8555-555555555502',
        foodId: '44444444-4444-4444-8444-444444444403',
        quantity: 1,
        unitPrice: 180,
        lineTotal: 180,
        customizations: null,
      },
    ],
    subscriptions: [
      {
        id: '77777777-7777-4777-8777-777777777701',
        cafeId: '22222222-2222-4222-8222-222222222201',
        plan: 'PRO',
        monthlyOrderLimit: null,
        pricePerMonth: 3500,
        status: 'ACTIVE',
        currentPeriodStart: monthStart,
        currentPeriodEnd: monthEnd,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '77777777-7777-4777-8777-777777777702',
        cafeId: '22222222-2222-4222-8222-222222222202',
        plan: 'FREE',
        monthlyOrderLimit: 30,
        pricePerMonth: 0,
        status: 'ACTIVE',
        currentPeriodStart: monthStart,
        currentPeriodEnd: monthEnd,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: '77777777-7777-4777-8777-777777777703',
        cafeId: '22222222-2222-4222-8222-222222222203',
        plan: 'BASIC',
        monthlyOrderLimit: null,
        pricePerMonth: 1500,
        status: 'ACTIVE',
        currentPeriodStart: monthStart,
        currentPeriodEnd: monthEnd,
        createdAt: now,
        updatedAt: now,
      },
    ],
    subscriptionPayments: [
      {
        id: '88888888-8888-4888-8888-888888888801',
        cafeId: '22222222-2222-4222-8222-222222222201',
        subscriptionId: '77777777-7777-4777-8777-777777777701',
        plan: 'PRO',
        amount: 3500,
        status: 'PAID',
        paymentMethod: 'MOCK_CARD',
        referenceCode: 'PAY-PRO-1001',
        createdAt: now,
      },
    ],
    promotions: [
      {
        id: '99999999-9999-4999-8999-999999999901',
        cafeId: '22222222-2222-4222-8222-222222222201',
        code: 'HOME15',
        title: '15% off homestyle lunch orders',
        discountPercent: 15,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    reviews: [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
        customerId: '11111111-1111-4111-8111-111111111104',
        cafeId: '22222222-2222-4222-8222-222222222201',
        foodId: '44444444-4444-4444-8444-444444444401',
        orderId: '55555555-5555-4555-8555-555555555501',
        rating: 5,
        servingRating: 5,
        tags: JSON.stringify(['Tasty', 'Good portion']),
        comment:
          'Authentic saffron biryani, generous portion, and neat spill-proof tiffin serving.',
        createdAt: new Date(now.getTime() - 1000 * 60 * 90),
        updatedAt: new Date(now.getTime() - 1000 * 60 * 90),
      },
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02',
        customerId: '11111111-1111-4111-8111-111111111104',
        cafeId: '22222222-2222-4222-8222-222222222201',
        foodId: '44444444-4444-4444-8444-444444444403',
        orderId: null,
        rating: 5,
        servingRating: 5,
        tags: JSON.stringify(['Tasty']),
        comment: 'Pistachio kheer arrived chilled and creamy with lots of roasted nuts.',
        createdAt: new Date(now.getTime() - 1000 * 60 * 45),
        updatedAt: new Date(now.getTime() - 1000 * 60 * 45),
      },
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03',
        customerId: '11111111-1111-4111-8111-111111111104',
        cafeId: '22222222-2222-4222-8222-222222222202',
        foodId: '44444444-4444-4444-8444-444444444404',
        orderId: null,
        rating: 4,
        servingRating: 4,
        tags: JSON.stringify(['On time']),
        comment: 'Warm cardamom bun was flaky and aromatic, pickup was quick and polite.',
        createdAt: new Date(now.getTime() - 1000 * 60 * 30),
        updatedAt: new Date(now.getTime() - 1000 * 60 * 30),
      },
    ],
    appFeedback: [
      {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01',
        userId: '11111111-1111-4111-8111-111111111104',
        userRole: 'CUSTOMER',
        category: 'PRAISE',
        rating: 5,
        message: 'Love seeing the live simmering pot tracker and neighborhood home cooks!',
        status: 'REVIEWED',
        createdAt: new Date(now.getTime() - 1000 * 60 * 180),
      },
      {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02',
        userId: '11111111-1111-4111-8111-111111111101',
        userRole: 'CAFE_OWNER',
        category: 'FEATURE_REQUEST',
        rating: 5,
        message:
          'Would love a fast way to rotate dishes daily (e.g. Biryani today, Chowmein or Chicken Karahi tomorrow).',
        status: 'PLANNED',
        createdAt: new Date(now.getTime() - 1000 * 60 * 120),
      },
    ],
    driverProfiles: [],
    driverCafeApprovals: [],
    deliveryAssignments: [],
    conversations: [],
    messages: [],
    notifications: [],
    addresses: [],
    favorites: [],
    follows: [],
    tiffinPasses: [],
  };

  function pick(obj, select) {
    if (!obj || !select) return obj;
    const result = {};
    for (const key of Object.keys(select)) {
      if (select[key]) result[key] = obj[key];
    }
    return result;
  }

  function matchCondition(value, cond) {
    if (cond === null || typeof cond !== 'object' || cond instanceof Date) {
      return value === cond;
    }
    if ('in' in cond && Array.isArray(cond.in)) {
      return cond.in.includes(value);
    }
    if ('notIn' in cond && Array.isArray(cond.notIn)) {
      return !cond.notIn.includes(value);
    }
    if ('not' in cond) {
      return value !== cond.not;
    }
    if ('contains' in cond) {
      return typeof value === 'string' && value.toLowerCase().includes(String(cond.contains).toLowerCase());
    }
    if ('gt' in cond) {
      if (cond.gt instanceof Date) return Boolean(value) && new Date(value) > cond.gt;
      if (!(Number(value) > Number(cond.gt))) return false;
    }
    if ('gte' in cond) {
      if (cond.gte instanceof Date) return new Date(value) >= cond.gte;
      if (!(Number(value) >= Number(cond.gte))) return false;
    }
    if ('lt' in cond) {
      if (cond.lt instanceof Date) return new Date(value) < cond.lt;
      if (!(Number(value) < Number(cond.lt))) return false;
    }
    if ('lte' in cond) {
      if (cond.lte instanceof Date) return new Date(value) <= cond.lte;
      if (!(Number(value) <= Number(cond.lte))) return false;
    }
    return true;
  }

  function matchWhere(item, where, modelName) {
    if (!where) return true;
    for (const [key, cond] of Object.entries(where)) {
      if (cond === undefined) continue;
      if (key === 'OR') {
        if (!cond.some((sub) => matchWhere(item, sub, modelName))) return false;
        continue;
      }
      if (key === 'AND') {
        const list = Array.isArray(cond) ? cond : [cond];
        if (!list.every((sub) => matchWhere(item, sub, modelName))) return false;
        continue;
      }
      if (key === 'NOT') {
        if (matchWhere(item, cond, modelName)) return false;
        continue;
      }
      if (key === 'cafeId_code' && modelName === 'promotion') {
        if (item.cafeId !== cond.cafeId || item.code !== cond.code) return false;
        continue;
      }
      if (key === 'cafeId_driverProfileId' && modelName === 'driverCafeApproval') {
        if (item.cafeId !== cond.cafeId || item.driverProfileId !== cond.driverProfileId) return false;
        continue;
      }
      if (key === 'orderId_type' && modelName === 'conversation') {
        if (item.orderId !== cond.orderId || item.type !== cond.type) return false;
        continue;
      }
      if (key === 'userId_cafeId' && modelName === 'favorite') {
        if (item.userId !== cond.userId || item.cafeId !== cond.cafeId) return false;
        continue;
      }
      if (key === 'followerId_cafeId' && modelName === 'follow') {
        if (item.followerId !== cond.followerId || item.cafeId !== cond.cafeId) return false;
        continue;
      }
      if (modelName === 'order' && key === 'deliveryAssignment' && cond === null) {
        const assigned = store.deliveryAssignments.some((a) => a.orderId === item.id);
        if (assigned) return false;
        continue;
      }
      if (modelName === 'conversation' && key === 'order' && cond) {
        const ord = store.orders.find((o) => o.id === item.orderId);
        if (!ord || !matchWhere(ord, cond, 'order')) return false;
        continue;
      }
      if (modelName === 'message' && key === 'conversation' && cond) {
        const conv = store.conversations.find((c) => c.id === item.conversationId);
        if (!conv || !matchWhere(conv, cond, 'conversation')) return false;
        continue;
      }
      if (modelName === 'cafe' && key === 'owner' && cond) {
        const owner = store.users.find((u) => u.id === item.ownerId);
        if (!owner || !matchWhere(owner, cond, 'user')) return false;
        continue;
      }
      if (modelName === 'cafe' && key === 'foods' && cond?.some) {
        const cafeFoods = store.foods.filter((f) => f.cafeId === item.id);
        if (!cafeFoods.some((f) => matchWhere(f, cond.some, 'food'))) return false;
        continue;
      }
      if (modelName === 'food' && key === 'category' && cond) {
        const cat = store.categories.find((c) => c.id === item.categoryId);
        if (!cat || !matchWhere(cat, cond, 'category')) return false;
        continue;
      }
      if (modelName === 'food' && key === 'cafe' && cond) {
        const cafe = store.cafes.find((c) => c.id === item.cafeId);
        if (!cafe || !matchWhere(cafe, cond, 'cafe')) return false;
        continue;
      }
      if (!matchCondition(item[key], cond)) return false;
    }
    return true;
  }

  function sortItems(items, orderBy) {
    if (!orderBy) return items;
    const clauses = Array.isArray(orderBy) ? orderBy : [orderBy];
    return [...items].sort((a, b) => {
      for (const clause of clauses) {
        for (const [field, dir] of Object.entries(clause)) {
          const av = a[field];
          const bv = b[field];
          if (av === bv) continue;
          const cmp = av < bv ? -1 : 1;
          return dir === 'desc' ? -cmp : cmp;
        }
      }
      return 0;
    });
  }

  function hydrateCafe(cafe, include) {
    if (!cafe) return null;
    if (!include) return { ...cafe };
    const out = { ...cafe };
    if (include.owner) {
      const owner = store.users.find((u) => u.id === cafe.ownerId) || null;
      out.owner = owner && include.owner.select ? pick(owner, include.owner.select) : owner ? { ...owner } : null;
    }
    if (include.subscription) {
      const sub = store.subscriptions.find((s) => s.cafeId === cafe.id) || null;
      out.subscription = sub ? { ...sub } : null;
    }
    if (include.promotions) {
      let promos = store.promotions.filter(
        (p) => p.cafeId === cafe.id && matchWhere(p, include.promotions.where, 'promotion')
      );
      if (include.promotions.orderBy) promos = sortItems(promos, include.promotions.orderBy);
      out.promotions = promos.map((p) => ({ ...p }));
    }
    if (include.categories) {
      let cats = store.categories.filter((c) => c.cafeId === cafe.id);
      if (include.categories.orderBy) cats = sortItems(cats, include.categories.orderBy);
      out.categories = cats.map((c) => ({ ...c }));
    }
    if (include.foods) {
      let foods = store.foods.filter(
        (f) => f.cafeId === cafe.id && matchWhere(f, include.foods.where, 'food')
      );
      if (include.foods.orderBy) foods = sortItems(foods, include.foods.orderBy);
      out.foods = foods.map((f) => hydrateFood(f, include.foods.include));
    }
    if (include._count?.select) {
      out._count = {};
      if (include._count.select.foods) {
        out._count.foods = store.foods.filter((f) => f.cafeId === cafe.id && f.isEnabled).length;
      }
      if (include._count.select.reviews) {
        out._count.reviews = store.reviews.filter((r) => r.cafeId === cafe.id).length;
      }
      if (include._count.select.orders) {
        out._count.orders = store.orders.filter((o) => o.cafeId === cafe.id).length;
      }
    }
    return out;
  }

  function hydrateFood(food, include) {
    if (!food) return null;
    if (!include) return { ...food };
    const out = { ...food };
    if (include.category) {
      const cat = store.categories.find((c) => c.id === food.categoryId) || null;
      out.category = cat && include.category.select ? pick(cat, include.category.select) : cat;
    }
    if (include.cafe) {
      const cafe = store.cafes.find((c) => c.id === food.cafeId) || null;
      out.cafe = cafe && include.cafe.select ? pick(cafe, include.cafe.select) : cafe;
    }
    return out;
  }

  function hydrateCategory(category, include) {
    if (!category) return null;
    if (!include) return { ...category };
    const out = { ...category };
    if (include._count?.select?.foods) {
      out._count = {
        foods: store.foods.filter((f) => f.categoryId === category.id).length,
      };
    }
    return out;
  }

  function hydrateReview(review, include) {
    if (!review) return null;
    if (!include) return { ...review };
    const out = { ...review };
    if (include.customer) {
      const customer = store.users.find((u) => u.id === review.customerId) || null;
      out.customer =
        customer && include.customer.select ? pick(customer, include.customer.select) : customer;
    }
    if (include.food) {
      const food = store.foods.find((f) => f.id === review.foodId) || null;
      out.food = food && include.food.select ? pick(food, include.food.select) : food;
    }
    if (include.cafe) {
      const cafe = store.cafes.find((c) => c.id === review.cafeId) || null;
      out.cafe = cafe && include.cafe.select ? pick(cafe, include.cafe.select) : cafe;
    }
    return out;
  }

  function hydrateAppFeedback(entry, include) {
    if (!entry) return null;
    if (!include) return { ...entry };
    const out = { ...entry };
    if (include.user) {
      const user = store.users.find((u) => u.id === entry.userId) || null;
      out.user = user && include.user.select ? pick(user, include.user.select) : user;
    }
    return out;
  }

  function hydrateDriverProfile(profile, include) {
    if (!profile) return null;
    if (!include) return { ...profile };
    const out = { ...profile };
    if (include.user) {
      const user = store.users.find((u) => u.id === profile.userId) || null;
      out.user = user && include.user.select ? pick(user, include.user.select) : user ? { ...user } : null;
    }
    if (include.cafeApprovals) {
      const list = store.driverCafeApprovals.filter((a) => a.driverProfileId === profile.id);
      out.cafeApprovals = list.map((a) => {
        const aOut = { ...a };
        if (include.cafeApprovals.include?.cafe) {
          const cafe = store.cafes.find((c) => c.id === a.cafeId) || null;
          aOut.cafe =
            cafe && include.cafeApprovals.include.cafe.select
              ? pick(cafe, include.cafeApprovals.include.cafe.select)
              : cafe;
        }
        return aOut;
      });
    }
    return out;
  }

  function hydrateDeliveryAssignment(assignment, include) {
    if (!assignment) return null;
    if (!include) return { ...assignment };
    const out = { ...assignment };
    if (include.order) {
      const order = store.orders.find((o) => o.id === assignment.orderId) || null;
      out.order = order ? hydrateOrder(order, include.order.include) : null;
    }
    if (include.driver) {
      const driver = store.users.find((u) => u.id === assignment.driverId) || null;
      if (driver) {
        const dOut = include.driver.select ? pick(driver, include.driver.select) : { ...driver };
        if (include.driver.select?.driverProfile || include.driver.include?.driverProfile) {
          const dp = store.driverProfiles.find((p) => p.userId === driver.id) || null;
          const dpSel = include.driver.select?.driverProfile?.select;
          dOut.driverProfile = dp && dpSel ? pick(dp, dpSel) : dp ? { ...dp } : null;
        }
        out.driver = dOut;
      } else {
        out.driver = null;
      }
    }
    return out;
  }

  function hydrateConversation(conv, include) {
    if (!conv) return null;
    if (!include) return { ...conv };
    const out = { ...conv };
    if (include.order) {
      const order = store.orders.find((o) => o.id === conv.orderId) || null;
      out.order = order ? hydrateOrder(order, include.order.include) : null;
    }
    if (include.messages) {
      let msgs = store.messages.filter((m) => m.conversationId === conv.id);
      if (include.messages.orderBy) msgs = sortItems(msgs, include.messages.orderBy);
      if (include.messages.take !== undefined) msgs = msgs.slice(0, include.messages.take);
      out.messages = msgs.map((m) => hydrateMessage(m, include.messages.include));
    }
    return out;
  }

  function hydrateMessage(msg, include) {
    if (!msg) return null;
    if (!include) return { ...msg };
    const out = { ...msg };
    if (include.sender) {
      const sender = store.users.find((u) => u.id === msg.senderId) || null;
      out.sender =
        sender && include.sender.select ? pick(sender, include.sender.select) : sender ? { ...sender } : null;
    }
    return out;
  }

  function hydrateOrder(order, include) {
    if (!order) return null;
    if (!include) return { ...order };
    const out = { ...order };
    if (include.cafe) {
      const cafe = store.cafes.find((c) => c.id === order.cafeId) || null;
      if (cafe) {
        const cafeOut = include.cafe.select ? pick(cafe, include.cafe.select) : { ...cafe };
        if (include.cafe.select?.owner || include.cafe.include?.owner) {
          const owner = store.users.find((u) => u.id === cafe.ownerId) || null;
          const ownerSel = include.cafe.select?.owner?.select || include.cafe.include?.owner?.select;
          cafeOut.owner = owner && ownerSel ? pick(owner, ownerSel) : owner ? { ...owner } : null;
        }
        out.cafe = cafeOut;
      } else {
        out.cafe = null;
      }
    }
    if (include.customer) {
      const customer = store.users.find((u) => u.id === order.customerId) || null;
      out.customer =
        customer && include.customer.select ? pick(customer, include.customer.select) : customer;
    }
    if (include.items) {
      const items = store.orderItems.filter((oi) => oi.orderId === order.id);
      out.items = items.map((oi) => {
        const itemOut = { ...oi };
        if (include.items.include?.food) {
          const food = store.foods.find((f) => f.id === oi.foodId) || null;
          itemOut.food =
            food && include.items.include.food.select
              ? pick(food, include.items.include.food.select)
              : food;
        }
        return itemOut;
      });
    }
    if (include.reviews) {
      let revs = store.reviews.filter((r) => r.orderId === order.id);
      if (include.reviews.orderBy) revs = sortItems(revs, include.reviews.orderBy);
      out.reviews = revs.map((r) => ({ ...r }));
    }
    if (include.deliveryAssignment) {
      const da = store.deliveryAssignments.find((a) => a.orderId === order.id) || null;
      out.deliveryAssignment = da
        ? hydrateDeliveryAssignment(da, include.deliveryAssignment.include)
        : null;
    }
    return out;
  }

  const client = {
    user: {
      findUnique: async ({ where }) => {
        const found = store.users.find((u) => matchWhere(u, where, 'user'));
        return found ? { ...found } : null;
      },
      findFirst: async ({ where }) => {
        const found = store.users.find((u) => matchWhere(u, where, 'user'));
        return found ? { ...found } : null;
      },
      count: async ({ where } = {}) =>
        store.users.filter((u) => matchWhere(u, where, 'user')).length,
      create: async ({ data }) => {
        const ts = new Date();
        const user = {
          id: crypto.randomUUID(),
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          phone: data.phone ?? null,
          avatarUrl: data.avatarUrl ?? null,
          role: data.role || 'CUSTOMER',
          defaultPaymentMethod: data.defaultPaymentMethod || 'CASH_ON_DELIVERY',
          passwordResetTokenHash: data.passwordResetTokenHash ?? null,
          passwordResetExpiresAt: data.passwordResetExpiresAt ?? null,
          refreshTokenHash: data.refreshTokenHash ?? null,
          isActive: data.isActive ?? true,
          createdAt: ts,
          updatedAt: ts,
        };
        store.users.push(user);
        return { ...user };
      },
      update: async ({ where, data }) => {
        const idx = store.users.findIndex((u) => matchWhere(u, where, 'user'));
        if (idx === -1) throw new Error('User not found');
        store.users[idx] = { ...store.users[idx], ...data, updatedAt: new Date() };
        return { ...store.users[idx] };
      },
    },

    cafe: {
      findUnique: async ({ where, include }) => {
        const found = store.cafes.find((c) => matchWhere(c, where, 'cafe'));
        return hydrateCafe(found, include);
      },
      findFirst: async ({ where, include }) => {
        const found = store.cafes.find((c) => matchWhere(c, where, 'cafe'));
        return hydrateCafe(found, include);
      },
      findMany: async ({ where, skip = 0, take, orderBy, include } = {}) => {
        let list = store.cafes.filter((c) => matchWhere(c, where, 'cafe'));
        list = sortItems(list, orderBy);
        if (skip) list = list.slice(skip);
        if (take !== undefined) list = list.slice(0, take);
        return list.map((c) => hydrateCafe(c, include));
      },
      count: async ({ where } = {}) =>
        store.cafes.filter((c) => matchWhere(c, where, 'cafe')).length,
      create: async ({ data, include }) => {
        const ts = new Date();
        const cafe = {
          id: crypto.randomUUID(),
          ownerId: data.ownerId,
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          cuisineTags: data.cuisineTags ?? null,
          awningColor: data.awningColor || '#C84B31',
          popupNote: data.popupNote ?? null,
          popupNoteUpdatedAt: data.popupNoteUpdatedAt ?? null,
          profileImageUrl: data.profileImageUrl ?? null,
          bannerImageUrl: data.bannerImageUrl ?? null,
          locationText: data.locationText ?? null,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          openingTime: data.openingTime ?? null,
          closingTime: data.closingTime ?? null,
          cutoffTime: data.cutoffTime ?? null,
          supportsDelivery: data.supportsDelivery ?? false,
          supportsPickup: data.supportsPickup ?? true,
          autoAcceptOrders: data.autoAcceptOrders ?? false,
          dailyOrderLimit: data.dailyOrderLimit ?? null,
          orderNumberSeq: data.orderNumberSeq ?? 100,
          status: data.status || 'APPROVED',
          isActive: data.isActive ?? true,
          createdAt: ts,
          updatedAt: ts,
        };
        store.cafes.push(cafe);
        return hydrateCafe(cafe, include);
      },
      update: async ({ where, data, include }) => {
        const idx = store.cafes.findIndex((c) => matchWhere(c, where, 'cafe'));
        if (idx === -1) throw new Error('Cafe not found');
        const current = store.cafes[idx];
        const next = { ...current, updatedAt: new Date() };
        for (const [k, v] of Object.entries(data)) {
          if (k === 'orderNumberSeq' && v && typeof v === 'object') {
            const base = Number(current.orderNumberSeq ?? 100);
            if ('increment' in v) next.orderNumberSeq = base + Number(v.increment);
            else if ('set' in v) next.orderNumberSeq = Number(v.set);
          } else {
            next[k] = v;
          }
        }
        store.cafes[idx] = next;
        return hydrateCafe(store.cafes[idx], include);
      },
    },

    category: {
      findUnique: async ({ where }) => {
        const found = store.categories.find((c) => matchWhere(c, where, 'category'));
        return found ? { ...found } : null;
      },
      findFirst: async ({ where }) => {
        const found = store.categories.find((c) => matchWhere(c, where, 'category'));
        return found ? { ...found } : null;
      },
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.categories.filter((c) => matchWhere(c, where, 'category'));
        list = sortItems(list, orderBy);
        return list.map((c) => hydrateCategory(c, include));
      },
      create: async ({ data }) => {
        const cat = {
          id: crypto.randomUUID(),
          cafeId: data.cafeId,
          name: data.name,
          sortOrder: data.sortOrder ?? 0,
          createdAt: new Date(),
        };
        store.categories.push(cat);
        return { ...cat };
      },
      update: async ({ where, data }) => {
        const idx = store.categories.findIndex((c) => matchWhere(c, where, 'category'));
        if (idx === -1) throw new Error('Category not found');
        store.categories[idx] = { ...store.categories[idx], ...data };
        return { ...store.categories[idx] };
      },
      delete: async ({ where }) => {
        const idx = store.categories.findIndex((c) => matchWhere(c, where, 'category'));
        if (idx === -1) throw new Error('Category not found');
        const [removed] = store.categories.splice(idx, 1);
        return removed;
      },
    },

    food: {
      findUnique: async ({ where, include }) => {
        const found = store.foods.find((f) => matchWhere(f, where, 'food'));
        return hydrateFood(found, include);
      },
      findMany: async ({ where, skip = 0, take, orderBy, include } = {}) => {
        let list = store.foods.filter((f) => matchWhere(f, where, 'food'));
        list = sortItems(list, orderBy);
        if (skip) list = list.slice(skip);
        if (take !== undefined) list = list.slice(0, take);
        return list.map((f) => hydrateFood(f, include));
      },
      count: async ({ where } = {}) =>
        store.foods.filter((f) => matchWhere(f, where, 'food')).length,
      create: async ({ data, include }) => {
        const ts = new Date();
        const food = {
          id: crypto.randomUUID(),
          cafeId: data.cafeId,
          categoryId: data.categoryId ?? null,
          name: data.name,
          description: data.description ?? null,
          imageUrl: data.imageUrl ?? null,
          ingredients: data.ingredients ?? null,
          price: Number(data.price),
          preparationTimeMinutes: data.preparationTimeMinutes ?? null,
          availableQuantity: data.availableQuantity ?? 0,
          dailyCapacity: data.dailyCapacity ?? data.availableQuantity ?? 0,
          surplusDiscountPercent: data.surplusDiscountPercent ?? null,
          surplusExpiresAt: data.surplusExpiresAt ?? null,
          customizationConfig: data.customizationConfig ?? null,
          isEnabled: data.isEnabled ?? true,
          createdAt: ts,
          updatedAt: ts,
        };
        store.foods.push(food);
        return hydrateFood(food, include);
      },
      update: async ({ where, data, include }) => {
        const idx = store.foods.findIndex((f) => matchWhere(f, where, 'food'));
        if (idx === -1) throw new Error('Food not found');
        const current = store.foods[idx];
        const next = { ...current, updatedAt: new Date() };
        for (const [k, v] of Object.entries(data)) {
          if (k === 'availableQuantity' && v && typeof v === 'object') {
            if ('increment' in v) next.availableQuantity += v.increment;
            else if ('decrement' in v) next.availableQuantity -= v.decrement;
          } else {
            next[k] = v;
          }
        }
        store.foods[idx] = next;
        return hydrateFood(next, include);
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (let i = 0; i < store.foods.length; i++) {
          if (matchWhere(store.foods[i], where, 'food')) {
            count++;
            for (const [k, v] of Object.entries(data)) {
              if (k === 'availableQuantity' && v && typeof v === 'object') {
                if ('decrement' in v) store.foods[i].availableQuantity -= v.decrement;
                else if ('increment' in v) store.foods[i].availableQuantity += v.increment;
              } else {
                store.foods[i][k] = v;
              }
            }
            store.foods[i].updatedAt = new Date();
          }
        }
        return { count };
      },
      delete: async ({ where }) => {
        const idx = store.foods.findIndex((f) => matchWhere(f, where, 'food'));
        if (idx === -1) throw new Error('Food not found');
        const [removed] = store.foods.splice(idx, 1);
        return removed;
      },
    },

    order: {
      findUnique: async ({ where, include }) => {
        const found = store.orders.find((o) => matchWhere(o, where, 'order'));
        return hydrateOrder(found, include);
      },
      findFirst: async ({ where, include } = {}) => {
        const found = store.orders.find((o) => matchWhere(o, where, 'order'));
        return hydrateOrder(found, include);
      },
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.orders.filter((o) => matchWhere(o, where, 'order'));
        list = sortItems(list, orderBy);
        return list.map((o) => hydrateOrder(o, include));
      },
      count: async ({ where } = {}) =>
        store.orders.filter((o) => matchWhere(o, where, 'order')).length,
      create: async ({ data, include }) => {
        const ts = new Date();
        const orderId = crypto.randomUUID();
        const maxNum = store.orders.reduce((max, o) => Math.max(max, o.orderNumber || 100), 100);
        const resolvedOrderNumber = data.orderNumber ?? maxNum + 1;
        const duplicate = store.orders.some(
          (o) => o.cafeId === data.cafeId && o.orderNumber === resolvedOrderNumber
        );
        if (duplicate) {
          const err = new Error('Unique constraint failed on (cafeId, orderNumber)');
          err.code = 'P2002';
          throw err;
        }
        const order = {
          id: orderId,
          orderNumber: resolvedOrderNumber,
          customerId: data.customerId,
          cafeId: data.cafeId,
          status: data.status || 'PLACED',
          fulfillmentType: data.fulfillmentType || 'PICKUP',
          paymentMethod: data.paymentMethod || 'CASH_ON_DELIVERY',
          paymentStatus: data.paymentStatus || 'PENDING',
          paymentProvider: data.paymentProvider || 'COD',
          paymentReference: data.paymentReference ?? null,
          paidAt: data.paidAt ?? null,
          deliveryAddress: data.deliveryAddress ?? null,
          deliveryLat: data.deliveryLat ?? null,
          deliveryLng: data.deliveryLng ?? null,
          deliveryNote: data.deliveryNote ?? null,
          deliverySlot: data.deliverySlot ?? null,
          scheduledDate: data.scheduledDate ?? null,
          subtotal: Number(data.subtotal),
          discountAmount: Number(data.discountAmount ?? 0),
          deliveryFee: Number(data.deliveryFee ?? 0),
          total: Number(data.total),
          promoCode: data.promoCode ?? null,
          notes: data.notes ?? null,
          createdAt: ts,
          updatedAt: ts,
        };
        store.orders.push(order);
        if (data.items?.create) {
          for (const item of data.items.create) {
            store.orderItems.push({
              id: crypto.randomUUID(),
              orderId,
              foodId: item.foodId,
              quantity: item.quantity,
              unitPrice: Number(item.unitPrice),
              lineTotal: Number(item.lineTotal),
              customizations: item.customizations ?? null,
            });
          }
        }
        return hydrateOrder(order, include);
      },
      update: async ({ where, data, include }) => {
        const idx = store.orders.findIndex((o) => matchWhere(o, where, 'order'));
        if (idx === -1) throw new Error('Order not found');
        store.orders[idx] = { ...store.orders[idx], ...data, updatedAt: new Date() };
        return hydrateOrder(store.orders[idx], include);
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (let i = 0; i < store.orders.length; i++) {
          if (matchWhere(store.orders[i], where, 'order')) {
            store.orders[i] = { ...store.orders[i], ...data, updatedAt: new Date() };
            count++;
          }
        }
        return { count };
      },
    },

    orderItem: {
      count: async ({ where } = {}) =>
        store.orderItems.filter((oi) => matchWhere(oi, where, 'orderItem')).length,
    },

    subscription: {
      findUnique: async ({ where }) => {
        const found = store.subscriptions.find((s) => matchWhere(s, where, 'subscription'));
        return found ? { ...found } : null;
      },
      findMany: async ({ where } = {}) =>
        store.subscriptions.filter((s) => matchWhere(s, where, 'subscription')).map((s) => ({ ...s })),
      create: async ({ data }) => {
        const ts = new Date();
        const sub = {
          id: crypto.randomUUID(),
          cafeId: data.cafeId,
          plan: data.plan || 'FREE',
          monthlyOrderLimit: data.monthlyOrderLimit === undefined ? 30 : data.monthlyOrderLimit,
          pricePerMonth: Number(data.pricePerMonth ?? 0),
          status: data.status || 'ACTIVE',
          currentPeriodStart: data.currentPeriodStart || ts,
          currentPeriodEnd:
            data.currentPeriodEnd || new Date(ts.getFullYear(), ts.getMonth() + 1, 1),
          createdAt: ts,
          updatedAt: ts,
        };
        store.subscriptions.push(sub);
        return { ...sub };
      },
      update: async ({ where, data }) => {
        const idx = store.subscriptions.findIndex((s) => matchWhere(s, where, 'subscription'));
        if (idx === -1) throw new Error('Subscription not found');
        store.subscriptions[idx] = {
          ...store.subscriptions[idx],
          ...data,
          updatedAt: new Date(),
        };
        return { ...store.subscriptions[idx] };
      },
      upsert: async ({ where, create, update }) => {
        const idx = store.subscriptions.findIndex((s) => matchWhere(s, where, 'subscription'));
        if (idx === -1) {
          return client.subscription.create({ data: create });
        }
        return client.subscription.update({ where, data: update });
      },
    },

    subscriptionPayment: {
      findMany: async ({ where, orderBy } = {}) => {
        let list = store.subscriptionPayments.filter((p) =>
          matchWhere(p, where, 'subscriptionPayment')
        );
        list = sortItems(list, orderBy);
        return list.map((p) => ({ ...p }));
      },
      create: async ({ data }) => {
        const payment = {
          id: crypto.randomUUID(),
          cafeId: data.cafeId,
          subscriptionId: data.subscriptionId,
          plan: data.plan,
          amount: Number(data.amount),
          status: data.status || 'PAID',
          paymentMethod: data.paymentMethod || 'MOCK_CARD',
          referenceCode: data.referenceCode,
          createdAt: new Date(),
        };
        store.subscriptionPayments.push(payment);
        return { ...payment };
      },
    },

    promotion: {
      findMany: async ({ where, orderBy } = {}) => {
        let list = store.promotions.filter((p) => matchWhere(p, where, 'promotion'));
        list = sortItems(list, orderBy);
        return list.map((p) => ({ ...p }));
      },
      findUnique: async ({ where }) => {
        const found = store.promotions.find((p) => matchWhere(p, where, 'promotion'));
        return found ? { ...found } : null;
      },
      findFirst: async ({ where }) => {
        const found = store.promotions.find((p) => matchWhere(p, where, 'promotion'));
        return found ? { ...found } : null;
      },
      create: async ({ data }) => {
        const ts = new Date();
        const promo = {
          id: crypto.randomUUID(),
          cafeId: data.cafeId,
          code: String(data.code).toUpperCase(),
          title: data.title,
          discountPercent: Number(data.discountPercent),
          isActive: data.isActive ?? true,
          createdAt: ts,
          updatedAt: ts,
        };
        store.promotions.push(promo);
        return { ...promo };
      },
      update: async ({ where, data }) => {
        const idx = store.promotions.findIndex((p) => matchWhere(p, where, 'promotion'));
        if (idx === -1) throw new Error('Promotion not found');
        store.promotions[idx] = { ...store.promotions[idx], ...data, updatedAt: new Date() };
        return { ...store.promotions[idx] };
      },
      delete: async ({ where }) => {
        const idx = store.promotions.findIndex((p) => matchWhere(p, where, 'promotion'));
        if (idx === -1) throw new Error('Promotion not found');
        const [removed] = store.promotions.splice(idx, 1);
        return removed;
      },
    },

    review: {
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.reviews.filter((r) => matchWhere(r, where, 'review'));
        list = sortItems(list, orderBy);
        return list.map((r) => hydrateReview(r, include));
      },
      findFirst: async ({ where, include } = {}) => {
        const found = store.reviews.find((r) => matchWhere(r, where, 'review'));
        return hydrateReview(found, include);
      },
      findUnique: async ({ where, include }) => {
        const found = store.reviews.find((r) => matchWhere(r, where, 'review'));
        return hydrateReview(found, include);
      },
      count: async ({ where } = {}) =>
        store.reviews.filter((r) => matchWhere(r, where, 'review')).length,
      create: async ({ data, include }) => {
        const ts = new Date();
        const rev = {
          id: crypto.randomUUID(),
          customerId: data.customerId,
          cafeId: data.cafeId,
          foodId: data.foodId ?? null,
          orderId: data.orderId ?? null,
          rating: Number(data.rating),
          servingRating: data.servingRating != null ? Number(data.servingRating) : null,
          tags: data.tags ?? null,
          comment: data.comment ?? null,
          createdAt: ts,
          updatedAt: ts,
        };
        store.reviews.push(rev);
        return hydrateReview(rev, include);
      },
      update: async ({ where, data, include }) => {
        const idx = store.reviews.findIndex((r) => matchWhere(r, where, 'review'));
        if (idx === -1) throw new Error('Review not found');
        store.reviews[idx] = { ...store.reviews[idx], ...data, updatedAt: new Date() };
        return hydrateReview(store.reviews[idx], include);
      },
      delete: async ({ where }) => {
        const idx = store.reviews.findIndex((r) => matchWhere(r, where, 'review'));
        if (idx === -1) throw new Error('Review not found');
        const [removed] = store.reviews.splice(idx, 1);
        return removed;
      },
    },

    appFeedback: {
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.appFeedback.filter((f) => matchWhere(f, where, 'appFeedback'));
        list = sortItems(list, orderBy);
        return list.map((f) => hydrateAppFeedback(f, include));
      },
      findUnique: async ({ where, include }) => {
        const found = store.appFeedback.find((f) => matchWhere(f, where, 'appFeedback'));
        return hydrateAppFeedback(found, include);
      },
      count: async ({ where } = {}) =>
        store.appFeedback.filter((f) => matchWhere(f, where, 'appFeedback')).length,
      create: async ({ data, include }) => {
        const entry = {
          id: crypto.randomUUID(),
          userId: data.userId,
          userRole: data.userRole || 'CUSTOMER',
          category: data.category || 'SUGGESTION',
          rating: Number(data.rating ?? 5),
          message: data.message,
          status: data.status || 'NEW',
          createdAt: new Date(),
        };
        store.appFeedback.push(entry);
        return hydrateAppFeedback(entry, include);
      },
      update: async ({ where, data, include }) => {
        const idx = store.appFeedback.findIndex((f) => matchWhere(f, where, 'appFeedback'));
        if (idx === -1) throw new Error('AppFeedback not found');
        store.appFeedback[idx] = { ...store.appFeedback[idx], ...data };
        return hydrateAppFeedback(store.appFeedback[idx], include);
      },
    },

    driverProfile: {
      findUnique: async ({ where, include }) => {
        const found = store.driverProfiles.find((p) => matchWhere(p, where, 'driverProfile'));
        return hydrateDriverProfile(found, include);
      },
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.driverProfiles.filter((p) => matchWhere(p, where, 'driverProfile'));
        list = sortItems(list, orderBy);
        return list.map((p) => hydrateDriverProfile(p, include));
      },
      create: async ({ data, include }) => {
        const ts = new Date();
        const profile = {
          id: crypto.randomUUID(),
          userId: data.userId,
          vehicleType: data.vehicleType || 'BIKE',
          plateNumber: data.plateNumber || 'TEST-001',
          approvalStatus: data.approvalStatus || 'PENDING',
          isOnline: Boolean(data.isOnline),
          lastLat: data.lastLat ?? null,
          lastLng: data.lastLng ?? null,
          createdAt: ts,
          updatedAt: ts,
        };
        store.driverProfiles.push(profile);
        return hydrateDriverProfile(profile, include);
      },
      update: async ({ where, data, include }) => {
        const idx = store.driverProfiles.findIndex((p) => matchWhere(p, where, 'driverProfile'));
        if (idx === -1) throw new Error('DriverProfile not found');
        store.driverProfiles[idx] = { ...store.driverProfiles[idx], ...data, updatedAt: new Date() };
        return hydrateDriverProfile(store.driverProfiles[idx], include);
      },
    },

    driverCafeApproval: {
      findUnique: async ({ where }) => {
        const found = store.driverCafeApprovals.find((a) =>
          matchWhere(a, where, 'driverCafeApproval')
        );
        return found ? { ...found } : null;
      },
      upsert: async ({ where, create, update }) => {
        const idx = store.driverCafeApprovals.findIndex((a) =>
          matchWhere(a, where, 'driverCafeApproval')
        );
        if (idx !== -1) {
          store.driverCafeApprovals[idx] = {
            ...store.driverCafeApprovals[idx],
            ...update,
            updatedAt: new Date(),
          };
          return { ...store.driverCafeApprovals[idx] };
        }
        const ts = new Date();
        const entry = {
          id: crypto.randomUUID(),
          cafeId: create.cafeId,
          driverProfileId: create.driverProfileId,
          status: create.status || 'APPROVED',
          createdAt: ts,
          updatedAt: ts,
        };
        store.driverCafeApprovals.push(entry);
        return { ...entry };
      },
    },

    deliveryAssignment: {
      findUnique: async ({ where, include }) => {
        const found = store.deliveryAssignments.find((a) =>
          matchWhere(a, where, 'deliveryAssignment')
        );
        return hydrateDeliveryAssignment(found, include);
      },
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.deliveryAssignments.filter((a) =>
          matchWhere(a, where, 'deliveryAssignment')
        );
        list = sortItems(list, orderBy);
        return list.map((a) => hydrateDeliveryAssignment(a, include));
      },
      create: async ({ data, include }) => {
        if (store.deliveryAssignments.some((a) => a.orderId === data.orderId)) {
          const err = new Error('Unique constraint failed on DeliveryAssignment.orderId');
          err.code = 'P2002';
          throw err;
        }
        const entry = {
          id: crypto.randomUUID(),
          orderId: data.orderId,
          driverId: data.driverId,
          status: data.status || 'ASSIGNED',
          deliveryFee: Number(data.deliveryFee ?? 0),
          proposedFee: data.proposedFee != null ? Number(data.proposedFee) : null,
          feeStatus: data.feeStatus || 'AGREED',
          assignedAt: new Date(),
          pickedUpAt: data.pickedUpAt ?? null,
          deliveredAt: data.deliveredAt ?? null,
        };
        store.deliveryAssignments.push(entry);
        return hydrateDeliveryAssignment(entry, include);
      },
      update: async ({ where, data, include }) => {
        const idx = store.deliveryAssignments.findIndex((a) =>
          matchWhere(a, where, 'deliveryAssignment')
        );
        if (idx === -1) throw new Error('DeliveryAssignment not found');
        store.deliveryAssignments[idx] = { ...store.deliveryAssignments[idx], ...data };
        return hydrateDeliveryAssignment(store.deliveryAssignments[idx], include);
      },
    },

    conversation: {
      findUnique: async ({ where, include }) => {
        const found = store.conversations.find((c) => matchWhere(c, where, 'conversation'));
        return hydrateConversation(found, include);
      },
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.conversations.filter((c) => matchWhere(c, where, 'conversation'));
        list = sortItems(list, orderBy);
        return list.map((c) => hydrateConversation(c, include));
      },
      upsert: async ({ where, create, update, include }) => {
        const idx = store.conversations.findIndex((c) => matchWhere(c, where, 'conversation'));
        if (idx !== -1) {
          store.conversations[idx] = { ...store.conversations[idx], ...update };
          return hydrateConversation(store.conversations[idx], include);
        }
        const entry = {
          id: crypto.randomUUID(),
          orderId: create.orderId,
          type: create.type,
          createdAt: new Date(),
        };
        store.conversations.push(entry);
        return hydrateConversation(entry, include);
      },
    },

    message: {
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.messages.filter((m) => matchWhere(m, where, 'message'));
        list = sortItems(list, orderBy);
        return list.map((m) => hydrateMessage(m, include));
      },
      count: async ({ where } = {}) =>
        store.messages.filter((m) => matchWhere(m, where, 'message')).length,
      create: async ({ data, include }) => {
        const entry = {
          id: crypto.randomUUID(),
          conversationId: data.conversationId,
          senderId: data.senderId,
          content: data.content,
          createdAt: new Date(),
          readAt: data.readAt ?? null,
        };
        store.messages.push(entry);
        return hydrateMessage(entry, include);
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (let i = 0; i < store.messages.length; i++) {
          if (matchWhere(store.messages[i], where, 'message')) {
            store.messages[i] = { ...store.messages[i], ...data };
            count++;
          }
        }
        return { count };
      },
    },

    notification: {
      findMany: async ({ where, orderBy, take } = {}) => {
        let list = store.notifications.filter((n) => matchWhere(n, where, 'notification'));
        list = sortItems(list, orderBy);
        if (take !== undefined) list = list.slice(0, take);
        return list.map((n) => ({ ...n }));
      },
      count: async ({ where } = {}) =>
        store.notifications.filter((n) => matchWhere(n, where, 'notification')).length,
      create: async ({ data }) => {
        const entry = {
          id: crypto.randomUUID(),
          userId: data.userId,
          type: data.type || 'SYSTEM',
          title: data.title,
          message: data.message,
          isRead: Boolean(data.isRead),
          createdAt: new Date(),
        };
        store.notifications.push(entry);
        return { ...entry };
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (let i = 0; i < store.notifications.length; i++) {
          if (matchWhere(store.notifications[i], where, 'notification')) {
            store.notifications[i] = { ...store.notifications[i], ...data };
            count++;
          }
        }
        return { count };
      },
    },

    address: {
      findUnique: async ({ where }) => {
        const found = store.addresses.find((a) => matchWhere(a, where, 'address'));
        return found ? { ...found } : null;
      },
      findFirst: async ({ where, orderBy } = {}) => {
        let list = store.addresses.filter((a) => matchWhere(a, where, 'address'));
        list = sortItems(list, orderBy);
        return list[0] ? { ...list[0] } : null;
      },
      findMany: async ({ where, orderBy } = {}) => {
        let list = store.addresses.filter((a) => matchWhere(a, where, 'address'));
        list = sortItems(list, orderBy);
        return list.map((a) => ({ ...a }));
      },
      count: async ({ where } = {}) => {
        return store.addresses.filter((a) => matchWhere(a, where, 'address')).length;
      },
      create: async ({ data }) => {
        const ts = new Date();
        const entry = {
          id: crypto.randomUUID(),
          userId: data.userId,
          label: data.label || 'HOME',
          addressText: data.addressText,
          lat: data.lat ?? null,
          lng: data.lng ?? null,
          deliveryNote: data.deliveryNote ?? null,
          isDefault: Boolean(data.isDefault),
          createdAt: ts,
          updatedAt: ts,
        };
        store.addresses.push(entry);
        return { ...entry };
      },
      update: async ({ where, data }) => {
        const idx = store.addresses.findIndex((a) => matchWhere(a, where, 'address'));
        if (idx === -1) {
          const e = new Error('Address not found');
          e.code = 'P2025';
          throw e;
        }
        store.addresses[idx] = {
          ...store.addresses[idx],
          ...data,
          updatedAt: new Date(),
        };
        return { ...store.addresses[idx] };
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        const ts = new Date();
        for (let i = 0; i < store.addresses.length; i += 1) {
          if (matchWhere(store.addresses[i], where, 'address')) {
            store.addresses[i] = { ...store.addresses[i], ...data, updatedAt: ts };
            count += 1;
          }
        }
        return { count };
      },
      delete: async ({ where }) => {
        const idx = store.addresses.findIndex((a) => matchWhere(a, where, 'address'));
        if (idx === -1) {
          const e = new Error('Address not found');
          e.code = 'P2025';
          throw e;
        }
        const [removed] = store.addresses.splice(idx, 1);
        return { ...removed };
      },
    },

    favorite: {
      findUnique: async ({ where }) => {
        const found = store.favorites.find((f) => matchWhere(f, where, 'favorite'));
        return found ? { ...found } : null;
      },
      findMany: async ({ where, include } = {}) => {
        const list = store.favorites.filter((f) => matchWhere(f, where, 'favorite'));
        return list.map((f) => {
          const out = { ...f };
          if (include?.cafe) {
            const cafe = store.cafes.find((c) => c.id === f.cafeId) || null;
            out.cafe = cafe && include.cafe.select ? pick(cafe, include.cafe.select) : cafe;
          }
          return out;
        });
      },
      count: async ({ where } = {}) =>
        store.favorites.filter((f) => matchWhere(f, where, 'favorite')).length,
      create: async ({ data }) => {
        const entry = {
          id: crypto.randomUUID(),
          userId: data.userId,
          cafeId: data.cafeId,
          createdAt: new Date(),
        };
        store.favorites.push(entry);
        return { ...entry };
      },
      delete: async ({ where }) => {
        const idx = store.favorites.findIndex((f) => matchWhere(f, where, 'favorite'));
        if (idx === -1) throw new Error('Favorite not found');
        const [removed] = store.favorites.splice(idx, 1);
        return removed;
      },
    },

    follow: {
      findUnique: async ({ where }) => {
        const found = store.follows.find((f) => matchWhere(f, where, 'follow'));
        return found ? { ...found } : null;
      },
      findMany: async ({ where } = {}) =>
        store.follows.filter((f) => matchWhere(f, where, 'follow')).map((f) => ({ ...f })),
      count: async ({ where } = {}) =>
        store.follows.filter((f) => matchWhere(f, where, 'follow')).length,
      create: async ({ data }) => {
        const entry = {
          id: crypto.randomUUID(),
          followerId: data.followerId,
          cafeId: data.cafeId,
          createdAt: new Date(),
        };
        store.follows.push(entry);
        return { ...entry };
      },
      delete: async ({ where }) => {
        const idx = store.follows.findIndex((f) => matchWhere(f, where, 'follow'));
        if (idx === -1) throw new Error('Follow not found');
        const [removed] = store.follows.splice(idx, 1);
        return removed;
      },
    },

    tiffinPass: {
      findUnique: async ({ where, include }) => {
        const found = store.tiffinPasses.find((p) => matchWhere(p, where, 'tiffinPass'));
        if (!found) return null;
        const out = { ...found };
        if (include?.cafe) {
          const cafe = store.cafes.find((c) => c.id === found.cafeId) || null;
          out.cafe = cafe && include.cafe.select ? pick(cafe, include.cafe.select) : cafe;
        }
        return out;
      },
      findMany: async ({ where, orderBy, include } = {}) => {
        let list = store.tiffinPasses.filter((p) => matchWhere(p, where, 'tiffinPass'));
        list = sortItems(list, orderBy);
        return list.map((p) => {
          const out = { ...p };
          if (include?.cafe) {
            const cafe = store.cafes.find((c) => c.id === p.cafeId) || null;
            out.cafe = cafe && include.cafe.select ? pick(cafe, include.cafe.select) : cafe;
          }
          return out;
        });
      },
      create: async ({ data, include }) => {
        const ts = new Date();
        const entry = {
          id: crypto.randomUUID(),
          customerId: data.customerId,
          cafeId: data.cafeId,
          planType: data.planType,
          mealSlot: data.mealSlot || 'LUNCH',
          totalMeals: Number(data.totalMeals),
          remainingMeals: Number(data.remainingMeals),
          pricePaid: Number(data.pricePaid),
          discountPercent: Number(data.discountPercent ?? 10),
          skippedDates: data.skippedDates ?? null,
          status: data.status || 'ACTIVE',
          nextDeliveryDate: data.nextDeliveryDate ?? null,
          notes: data.notes ?? null,
          createdAt: ts,
          updatedAt: ts,
        };
        store.tiffinPasses.push(entry);
        const out = { ...entry };
        if (include?.cafe) {
          const cafe = store.cafes.find((c) => c.id === entry.cafeId) || null;
          out.cafe = cafe && include.cafe.select ? pick(cafe, include.cafe.select) : cafe;
        }
        return out;
      },
      update: async ({ where, data, include }) => {
        const idx = store.tiffinPasses.findIndex((p) => matchWhere(p, where, 'tiffinPass'));
        if (idx === -1) throw new Error('Tiffin pass not found');
        store.tiffinPasses[idx] = { ...store.tiffinPasses[idx], ...data, updatedAt: new Date() };
        const updated = store.tiffinPasses[idx];
        const out = { ...updated };
        if (include?.cafe) {
          const cafe = store.cafes.find((c) => c.id === updated.cafeId) || null;
          out.cafe = cafe && include.cafe.select ? pick(cafe, include.cafe.select) : cafe;
        }
        return out;
      },
    },

    $transaction: async (arg) => {
      if (typeof arg === 'function') {
        return arg(client);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return [];
    },

    $disconnect: async () => {},
  };

  return client;
}

const useRealDbInTests = process.env.USE_REAL_DB_TESTS === 'true';
const shouldUseMockDb =
  env.useMockDb || (env.nodeEnv === 'test' && !useRealDbInTests);

let prisma;
if (shouldUseMockDb) {
  prisma = createMockPrisma();
} else {
  if (!env.databaseUrl) {
    throw new Error(
      '[HomeCafe] DATABASE_URL is not configured. Set DATABASE_URL in backend/.env, or set USE_MOCK_DB=true for in-memory preview mode.'
    );
  }
  // Fail loudly if @prisma/client is missing or misconfigured instead of silently falling back.
  const { PrismaClient } = require('@prisma/client');
  prisma = new PrismaClient({
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });
}

module.exports = prisma;
