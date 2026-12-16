// Swappable Voice AI parsing service behind a single provider boundary.
// Defaults to the deterministic `mock` parser when AI_PROVIDER=mock or AI_API_KEY is unset.
// Never stores audio and never mutates database records — always returns validated preview JSON.

const { z } = require('zod');
const env = require('../config/env');
const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');

const parsedDishOutputSchema = z.object({
  name: z.string().trim().min(2, 'Could not detect a valid dish name').max(120),
  price: z.union([z.coerce.number().finite().positive().max(999999), z.null()]).optional().default(null),
  availableQuantity: z.coerce.number().int().min(0).max(10000).default(10),
  description: z.string().trim().max(500).default(''),
  category: z.string().trim().max(80).nullable().default(null),
});

const parsedCommandOutputSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('MARK_DISH_SOLD_OUT'),
    dishQuery: z.string().trim().min(1).max(120),
  }),
  z.object({
    action: z.literal('MARK_ORDER_READY'),
    orderNumber: z.coerce.number().int().min(1).max(9999999),
  }),
  z.object({
    action: z.literal('REPEAT_YESTERDAY_MENU'),
  }),
  z.object({
    action: z.literal('UPDATE_DISH_PRICE'),
    dishQuery: z.string().trim().min(1).max(120),
    price: z.coerce.number().finite().positive().max(999999),
  }),
  z.object({
    action: z.literal('ADD_NEW_DISH'),
    name: z.string().trim().min(2).max(120),
    price: z.union([z.coerce.number().finite().positive().max(999999), z.null()]).optional().default(null),
    availableQuantity: z.coerce.number().int().min(0).max(10000).default(10),
    category: z.string().trim().max(80).nullable().default(null),
  }),
  z.object({
    action: z.literal('SET_KITCHEN_ACTIVE'),
    isActive: z.boolean(),
  }),
]);

// Convert Arabic-Indic / Extended Urdu digits (۰۱۲۳۴۵۶۷۸۹) to ASCII digits
function normalizeDigits(text) {
  return String(text || '').replace(/[۰-۹٠-٩]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
    if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
    return ch;
  });
}

function titleCase(str) {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/^[a-zA-Z]/.test(w) ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(' ');
}

function inferCategory(lowerText, existingCategories = []) {
  for (const cat of existingCategories) {
    if (lowerText.includes(cat.name.toLowerCase())) {
      return cat.name;
    }
  }
  const rules = [
    { category: 'Desserts', words: ['kheer', 'halwa', 'gulab', 'cake', 'sweet', 'dessert', 'mithai', 'custard', 'pudding', 'brownie', 'میٹھا', 'کھیر', 'حلوہ'] },
    { category: 'Drinks', words: ['chai', 'tea', 'lassi', 'juice', 'shake', 'coffee', 'drink', 'beverage', 'چائے', 'لسی'] },
    { category: 'Snacks', words: ['samosa', 'pakora', 'roll', 'chaat', 'fries', 'burger', 'sandwich', 'snack', 'سموسہ', 'پکوڑا', 'چاٹ'] },
    { category: 'Breakfast', words: ['paratha', 'halwa puri', 'omelette', 'breakfast', 'nashta', 'پراٹھا', 'ناشتہ'] },
    { category: 'Breads', words: ['naan', 'roti', 'chapati', 'kulcha', 'نان', 'روٹی'] },
    { category: 'Mains', words: ['biryani', 'karahi', 'pulao', 'nihari', 'haleem', 'qorma', 'korma', 'curry', 'daal', 'dal', 'handi', 'tikka', 'kabab', 'kebab', 'chowmein', 'pasta', 'mains', 'بریانی', 'کڑاہی', 'پلاؤ', 'دال', 'قورمہ'] },
  ];
  for (const r of rules) {
    if (r.words.some((w) => lowerText.includes(w))) {
      return r.category;
    }
  }
  return existingCategories[0]?.name || 'Mains';
}

/**
 * Deterministic mock parser for dish transcripts (English, Roman Urdu, and Urdu script).
 */
function mockParseDish(rawTranscript, { defaultQuantity = 10, existingCategories = [] } = {}) {
  const text = normalizeDigits(rawTranscript).trim();
  const lower = text.toLowerCase();

  // Extract quantity (e.g. "12 plates", "10 servings", "8 boxes", "15 پلیٹ", "10 عدد")
  let availableQuantity = defaultQuantity;
  let qtyMatchedSpan = null;
  const qtyRegex =
    /(\d+)\s*(?:plates?|servings?|portions?|boxes?|tiffins?|pcs?|pieces?|qty|quantity|orders?|پلیٹ|پلیٹیں|ڈبے|عدد)\b/i;
  const qtyMatch = text.match(qtyRegex);
  if (qtyMatch) {
    availableQuantity = parseInt(qtyMatch[1], 10);
    qtyMatchedSpan = qtyMatch[0];
  } else {
    const qtyPrefixMatch = text.match(/(?:quantity|qty|stock|plates?)\s*(?:is|of|:)?\s*(\d+)/i);
    if (qtyPrefixMatch) {
      availableQuantity = parseInt(qtyPrefixMatch[1], 10);
      qtyMatchedSpan = qtyPrefixMatch[0];
    }
  }

  // Extract price (e.g. "450 rupees", "PKR 450", "Rs. 450", "price add krdo 500 Rs", "450 روپے")
  let price = null;
  let priceMatchedSpan = null;
  const pricePatterns = [
    /(?:pkr|rs\.?|rupees?|rupay|price(?:\s+(?:is|add\s+krdo|add\s+kar\s+do|krdo|kar\s+do|set|rakh\s+do))?|for|at|کی\s+قیمت|قیمت)\s*(\d+(?:\.\d{1,2})?)(?:\s*(?:pkr|rs\.?|rupees?|rupay|روپے))?/i,
    /(\d+(?:\.\d{1,2})?)\s*(?:pkr|rs\.?|rupees?|rupay|روپے|روپے\s+کی|روپے\s+کا)/i,
  ];
  for (const pat of pricePatterns) {
    const m = text.match(pat);
    if (m) {
      price = Number(m[1]);
      priceMatchedSpan = m[0];
      break;
    }
  }

  // Fallback: if no currency keyword was spoken, take the first standalone number that isn't the quantity
  if (price === null) {
    const withoutQty = qtyMatchedSpan ? text.replace(qtyMatchedSpan, ' ') : text;
    const numMatch = withoutQty.match(/\b(\d+(?:\.\d{1,2})?)\b/);
    if (numMatch) {
      price = Number(numMatch[1]);
      priceMatchedSpan = numMatch[0];
    }
  }

  // Extract dish name by stripping English & Roman-Urdu/Urdu filler verbs, price span, quantity span
  let cleaned = text;
  if (priceMatchedSpan) cleaned = cleaned.replace(priceMatchedSpan, ' ');
  if (qtyMatchedSpan) cleaned = cleaned.replace(qtyMatchedSpan, ' ');

  cleaned = cleaned
    .replace(
      /\b(?:please|add\s+new\s+dish|new\s+dish|add\s+dish|add\s+to\s+menu|add\s+krdo|add\s+kar\s+do|add\s+karo|add|create|dish\s+name\s+is|today\s+i\s+made|today\s+we\s+have|i\s+have|menu\s+mein|shamil\s+karo|shamil\s+krdo|shamil\s+kar\s+do|laga\s+do|daal\s+do|rakh\s+do|krdo|kar\s+do|karo|price|keemat|qimat|ki|ka|ko|hai|rs\.?|pkr|rupees?|rupay)\b/gi,
      ' '
    )
    .replace(/(?:شامل\s+کریں|شامل\s+کرو|نئی\s+ڈش|نیا\s+ڈش|ڈش\s+شامل\s+کریں|قیمت|روپے|کر\s+دو|لگا\s+دو)/g, ' ')
    .replace(/\b(?:category|in|under|available|today|only|per\s+plate|each|is|for|at|with|and|to)\b/gi, ',')
    .replace(/[،,;]+/g, ',');

  const segments = cleaned
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const rawName = (segments[0] || '').replace(/\s+/g, ' ').trim();
  const name = rawName ? titleCase(rawName).slice(0, 120) : '';
  const extraNotes = segments.slice(1).join(', ').trim();
  const category = inferCategory(lower, existingCategories);

  const description = extraNotes
    ? `${extraNotes.charAt(0).toUpperCase()}${extraNotes.slice(1)}`
    : name
      ? `Fresh homemade ${name}`
      : '';

  return {
    name,
    price,
    availableQuantity,
    description: description.slice(0, 500),
    category,
  };
}

/**
 * Deterministic mock parser for owner voice commands (English, Roman Urdu, and Urdu script).
 */
function mockParseCommand(rawTranscript, dishCtx = {}) {
  const text = normalizeDigits(rawTranscript).trim();

  // Command 1: Repeat previous / yesterday's menu
  // e.g. "previous menu ko add krdo", "kal wala menu laga do", "repeat yesterday's menu", "پچھلا مینو لگا دو"
  if (
    /(?:previous|yesterday|last|kal\s+wala|kal\s+ka|purana|pichla|پچھلا|کل\s+کا|کل\s+والا).*(?:menu|مینو)/i.test(
      text
    ) ||
    /(?:menu|مینو).*(?:repeat|restore|dobara|wapis|دوبارہ|واپس)/i.test(text)
  ) {
    return { action: 'REPEAT_YESTERDAY_MENU' };
  }

  // Command 2: Pause / Reopen kitchen (vacation mode)
  if (
    /(?:pause|stop|close|band|بند|روک).*(?:kitchen|cafe|orders?|کچن|آرڈر)/i.test(text) ||
    /(?:kitchen|cafe|orders?|کچن|آرڈر).*(?:pause|stop|close|band\s+krdo|band\s+kar\s+do|band\s+karo|بند)/i.test(
      text
    )
  ) {
    return { action: 'SET_KITCHEN_ACTIVE', isActive: false };
  }
  if (
    /(?:resume|reopen|open|start|khol|chalu|کھول|شروع).*(?:kitchen|cafe|orders?|کچن|آرڈر)/i.test(
      text
    ) ||
    /(?:kitchen|cafe|orders?|کچن|آرڈر).*(?:resume|reopen|open|khol\s+do|khol\s+krdo|chalu|کھول)/i.test(
      text
    )
  ) {
    return { action: 'SET_KITCHEN_ACTIVE', isActive: true };
  }

  // Command 3: "mark order 104 ready" / "order #104 is ready" / "آرڈر 104 تیار ہے"
  const orderReadyMatch =
    text.match(/(?:mark\s+)?(?:order|آرڈر)\s*#?\s*(\d+)\s*(?:is\s+|ko\s+|کو\s+)?(?:ready|tayar|tayyar|تیار)/i) ||
    text.match(/(?:ready|tayar|تیار)\s+(?:order|آرڈر)\s*#?\s*(\d+)/i);
  if (orderReadyMatch) {
    return {
      action: 'MARK_ORDER_READY',
      orderNumber: parseInt(orderReadyMatch[1], 10),
    };
  }

  // Command 4: Update existing dish price
  // e.g. "Biryani ki price 500 Rs krdo", "change biryani price to 500", "بریانی کی قیمت 500 روپے کر دو"
  const priceUpdateMatch =
    text.match(
      /^(?:change|update|set)?\s*(.+?)\s*(?:ki|ka|ke|of|'s)?\s*(?:price|rate|keemat|qimat|قیمت)\s*(?:to|is|ko|add\s+krdo|krdo|kar\s+do|karo|rakh\s+do)?\s*(?:pkr|rs\.?|rupees?|rupay)?\s*(\d+(?:\.\d{1,2})?)/i
    ) ||
    text.match(
      /^(?:change|update|set)\s+(?:price|rate)\s+(?:of|for)\s+(.+?)\s+(?:to|at)\s*(?:pkr|rs\.?|rupees?|rupay)?\s*(\d+(?:\.\d{1,2})?)/i
    );
  if (priceUpdateMatch && !/\b(?:add\s+new\s+dish|new\s+dish|add\s+dish|نئی\s+ڈش)\b/i.test(text)) {
    const query = priceUpdateMatch[1]
      .replace(/^(?:the|dish)\s+/i, '')
      .trim();
    const nextPrice = Number(priceUpdateMatch[2]);
    if (query.length >= 2 && Number.isFinite(nextPrice) && nextPrice > 0) {
      return {
        action: 'UPDATE_DISH_PRICE',
        dishQuery: query,
        price: nextPrice,
      };
    }
  }

  // Command 5: "<dish> is finished" / "<dish> sold out" / "<dish> khatam ho gayi" / "<dish> ختم"
  const soldOutPatterns = [
    /^(.+?)\s+(?:is\s+)?(?:finished|sold\s*out|out\s+of\s+stock|over|done|unavailable|khatam(?:\s+ho\s+gayi|\s+ho\s+gaya|\s+hai)?|ختم(?:\s+ہو\s+گئی|\s+ہو\s+گیا|\s+ہے)?)\s*[.!?]*$/i,
    /^(?:mark|set|turn\s+off|disable|band\s+kar\s+do|band\s+krdo)\s+(.+?)\s+(?:as\s+)?(?:finished|sold\s*out|off|unavailable)\s*[.!?]*$/i,
    /^(?:turn\s+off|sold\s*out|finish)\s+(.+?)\s*[.!?]*$/i,
  ];
  for (const pat of soldOutPatterns) {
    const m = text.match(pat);
    if (m && m[1]?.trim()) {
      return {
        action: 'MARK_DISH_SOLD_OUT',
        dishQuery: m[1].trim(),
      };
    }
  }

  // Command 6: Add new dish straight from the command bar
  // e.g. "add chicken biryani 5 plates 450 rs", "new dish chicken pulao price add krdo 500 rs"
  if (
    /\b(?:add|new\s+dish|create\s+dish|shamil|menu\s+mein)\b/i.test(text) ||
    /(?:نئی\s+ڈش|شامل\s+کریں|شامل\s+کرو)/.test(text)
  ) {
    const dish = mockParseDish(text, dishCtx);
    if (dish.name && dish.name.length >= 2) {
      return {
        action: 'ADD_NEW_DISH',
        name: dish.name,
        price: dish.price,
        availableQuantity: dish.availableQuantity,
        category: dish.category,
      };
    }
  }

  return null;
}

async function callExternalLlmJson(systemPrompt, userPrompt) {
  const provider = env.ai.provider;
  const apiKey = env.ai.apiKey;
  const model = env.ai.model;

  if (!apiKey) {
    return null;
  }

  try {
    if (provider === 'openai') {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!response.ok) {
        throw new Error(`OpenAI returned HTTP ${response.status}`);
      }
      const data = await response.json();
      const raw = data?.choices?.[0]?.message?.content;
      return raw ? JSON.parse(raw) : null;
    }

    if (provider === 'gemini') {
      const geminiModel = model || 'gemini-1.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nTranscript: ${userPrompt}` }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!response.ok) {
        throw new Error(`Gemini returned HTTP ${response.status}`);
      }
      const data = await response.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      return raw ? JSON.parse(raw) : null;
    }
  } catch (err) {
    console.warn(`[ai.service] External provider "${provider}" failed (${err.message}); falling back to built-in local parser.`);
    return null;
  }

  return null;
}

function getActiveProviderName() {
  if (env.ai.provider !== 'mock' && env.ai.apiKey) {
    return env.ai.provider;
  }
  return 'mock';
}

async function parseDishFromTranscript(ownerUserId, { transcript, language = 'en-US' }) {
  const cafe = await prisma.cafe.findUnique({
    where: { ownerId: ownerUserId },
    include: { categories: { select: { id: true, name: true } } },
  });

  const defaultQuantity = Number(cafe?.defaultQuantity ?? 10) || 10;
  const existingCategories = cafe?.categories || [];
  const provider = getActiveProviderName();

  let activeProvider = provider;
  let rawParsed = null;
  if (provider !== 'mock') {
    const categoryHint = existingCategories.map((c) => c.name).join(', ') || 'Mains, Snacks, Desserts, Drinks';
    const systemPrompt = [
      'You extract a homemade food menu item from a busy home-cook voice transcript (English, Roman Urdu, or Urdu script).',
      'Return ONLY a valid JSON object with exact keys: name (string), price (number or null if not spoken), availableQuantity (integer), description (string), category (string or null).',
      `Default availableQuantity to ${defaultQuantity} if not mentioned. Prefer matching one of these categories: ${categoryHint}.`,
      'No markdown, no code fences, no explanation.',
    ].join(' ');
    rawParsed = await callExternalLlmJson(systemPrompt, `[lang=${language}] ${transcript}`);
    if (!rawParsed) {
      activeProvider = 'mock';
    }
  }
  if (!rawParsed) {
    rawParsed = mockParseDish(transcript, { defaultQuantity, existingCategories });
  }

  const validated = parsedDishOutputSchema.safeParse(rawParsed);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0]?.message || 'Could not understand dish details';
    throw ApiError.badRequest(firstIssue);
  }

  const dish = validated.data;
  const matchedCategory = existingCategories.find(
    (c) => dish.category && c.name.toLowerCase() === dish.category.toLowerCase()
  );

  return {
    provider: activeProvider,
    dish: {
      ...dish,
      categoryId: matchedCategory?.id || '',
    },
  };
}

async function parseCommandFromTranscript(ownerUserId, { transcript, language = 'en-US' }) {
  const cafe = await prisma.cafe.findUnique({
    where: { ownerId: ownerUserId },
    include: { categories: { select: { id: true, name: true } } },
  });
  if (!cafe) {
    throw ApiError.notFound('You need a café before using kitchen voice commands');
  }

  const defaultQuantity = Number(cafe.defaultQuantity ?? 10) || 10;
  const existingCategories = cafe.categories || [];
  const provider = getActiveProviderName();
  let activeProvider = provider;
  let rawCmd = null;

  if (provider !== 'mock') {
    const systemPrompt = [
      'You parse a home-cook voice command (English, Roman Urdu, or Urdu script) into ONE of these strict JSON shapes, or {"action":"UNKNOWN"}:',
      '1) Dish sold out: {"action":"MARK_DISH_SOLD_OUT","dishQuery":"<dish name>"}',
      '2) Mark order ready: {"action":"MARK_ORDER_READY","orderNumber":104}',
      '3) Repeat previous/yesterday menu: {"action":"REPEAT_YESTERDAY_MENU"}',
      '4) Update dish price: {"action":"UPDATE_DISH_PRICE","dishQuery":"<dish name>","price":500}',
      '5) Add new dish: {"action":"ADD_NEW_DISH","name":"<dish name>","price":500,"availableQuantity":10,"category":"Mains"}',
      '6) Pause or reopen kitchen: {"action":"SET_KITCHEN_ACTIVE","isActive":false}',
      'Return ONLY valid JSON. No markdown or prose.',
    ].join(' ');
    rawCmd = await callExternalLlmJson(systemPrompt, `[lang=${language}] ${transcript}`);
    if (!rawCmd) {
      activeProvider = 'mock';
    }
  }
  if (!rawCmd) {
    rawCmd = mockParseCommand(transcript, { defaultQuantity, existingCategories });
  }

  const validated = parsedCommandOutputSchema.safeParse(rawCmd);
  if (!validated.success) {
    throw ApiError.badRequest(
      'Command not recognized. Try saying "Add Chicken Biryani 450 Rs 5 plates", "Previous menu ko add krdo", "Biryani ki price 500 Rs krdo", "Biryani khatam ho gayi", or "Order 101 ready".'
    );
  }

  const cmd = validated.data;

  // Resolve target STRICTLY inside THIS owner's café so other cafés can never be affected.
  if (cmd.action === 'REPEAT_YESTERDAY_MENU') {
    return {
      provider: activeProvider,
      command: {
        action: 'REPEAT_YESTERDAY_MENU',
        cafeId: cafe.id,
        summary: 'Restore your previous / yesterday’s menu for today',
      },
    };
  }

  if (cmd.action === 'SET_KITCHEN_ACTIVE') {
    return {
      provider: activeProvider,
      command: {
        action: 'SET_KITCHEN_ACTIVE',
        cafeId: cafe.id,
        isActive: cmd.isActive,
        summary: cmd.isActive
          ? 'Reopen your kitchen to accept new orders'
          : 'Pause all new orders (Vacation mode)',
      },
    };
  }

  if (cmd.action === 'ADD_NEW_DISH') {
    const matchedCategory = existingCategories.find(
      (c) => cmd.category && c.name.toLowerCase() === cmd.category.toLowerCase()
    );
    const priceText = cmd.price ? `PKR ${cmd.price}` : 'price to be confirmed';
    return {
      provider: activeProvider,
      command: {
        action: 'ADD_NEW_DISH',
        cafeId: cafe.id,
        dish: {
          name: cmd.name,
          price: cmd.price,
          availableQuantity: cmd.availableQuantity,
          categoryId: matchedCategory?.id || '',
          category: cmd.category || null,
        },
        summary: `Add new dish "${cmd.name}" (${priceText}, ${cmd.availableQuantity} plates)`,
      },
    };
  }

  if (cmd.action === 'UPDATE_DISH_PRICE') {
    const foods = await prisma.food.findMany({
      where: { cafeId: cafe.id },
      select: { id: true, name: true, price: true },
    });
    const q = cmd.dishQuery.toLowerCase();
    const match =
      foods.find((f) => f.name.toLowerCase() === q) ||
      foods.find((f) => f.name.toLowerCase().includes(q)) ||
      foods.find((f) => q.includes(f.name.toLowerCase()));

    if (!match) {
      throw ApiError.notFound(
        `Could not find a dish matching "${cmd.dishQuery}" in your kitchen menu.`
      );
    }

    return {
      provider: activeProvider,
      command: {
        action: 'UPDATE_DISH_PRICE',
        cafeId: cafe.id,
        foodId: match.id,
        dishName: match.name,
        price: cmd.price,
        summary: `Update "${match.name}" price to PKR ${cmd.price}`,
      },
    };
  }

  if (cmd.action === 'MARK_DISH_SOLD_OUT') {
    const foods = await prisma.food.findMany({
      where: { cafeId: cafe.id },
      select: { id: true, name: true, availableQuantity: true, isEnabled: true },
    });
    const q = cmd.dishQuery.toLowerCase();
    const match =
      foods.find((f) => f.name.toLowerCase() === q) ||
      foods.find((f) => f.name.toLowerCase().includes(q)) ||
      foods.find((f) => q.includes(f.name.toLowerCase()));

    if (!match) {
      throw ApiError.notFound(
        `Could not find a dish matching "${cmd.dishQuery}" in your kitchen menu.`
      );
    }

    return {
      provider: activeProvider,
      command: {
        action: 'MARK_DISH_SOLD_OUT',
        cafeId: cafe.id,
        foodId: match.id,
        dishName: match.name,
        summary: `Mark "${match.name}" as Sold Out for today`,
      },
    };
  }

  if (cmd.action === 'MARK_ORDER_READY') {
    const order = await prisma.order.findFirst({
      where: { cafeId: cafe.id, orderNumber: cmd.orderNumber },
      orderBy: [{ createdAt: 'desc' }],
      select: { id: true, orderNumber: true, status: true },
    });
    if (!order) {
      throw ApiError.notFound(`Order #${cmd.orderNumber} was not found in your kitchen.`);
    }
    if (!['PLACED', 'ACCEPTED', 'COOKING'].includes(order.status)) {
      throw ApiError.badRequest(
        `Order #${order.orderNumber} is already ${order.status} and cannot be moved to READY.`
      );
    }

    return {
      provider: activeProvider,
      command: {
        action: 'MARK_ORDER_READY',
        cafeId: cafe.id,
        orderId: order.id,
        orderNumber: order.orderNumber,
        currentStatus: order.status,
        summary: `Mark Order #${order.orderNumber} as READY`,
      },
    };
  }

  throw ApiError.badRequest('Unsupported voice command');
}

module.exports = {
  parseDishFromTranscript,
  parseCommandFromTranscript,
  getActiveProviderName,
};
