// Swappable Voice AI parsing service behind a single provider boundary.
// Defaults to the deterministic `mock` parser when AI_PROVIDER=mock or AI_API_KEY is unset.
// Never stores audio and never mutates database records — always returns validated preview JSON.

const { z } = require('zod');
const env = require('../config/env');
const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');

const parsedDishOutputSchema = z.object({
  name: z.string().trim().min(2, 'Could not detect a valid dish name').max(120),
  price: z.coerce
    .number()
    .finite()
    .positive('Could not detect a valid dish price (try saying e.g. "Chicken Biryani 450 rupees 10 plates")')
    .max(999999),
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

  // Extract price (e.g. "450 rupees", "PKR 450", "Rs. 450", "450 روپے", "for 450")
  let price = null;
  let priceMatchedSpan = null;
  const pricePatterns = [
    /(?:pkr|rs\.?|rupees?|rupay|price(?:\s+is)?|for|at|کی\s+قیمت|قیمت)\s*(\d+(?:\.\d{1,2})?)/i,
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

  // Extract dish name by stripping filler verbs, price span, quantity span, and descriptors
  let cleaned = text;
  if (priceMatchedSpan) cleaned = cleaned.replace(priceMatchedSpan, ' ');
  if (qtyMatchedSpan) cleaned = cleaned.replace(qtyMatchedSpan, ' ');

  cleaned = cleaned
    .replace(
      /^(?:please\s+)?(?:add|create|new\s+dish|add\s+dish|dish\s+name\s+is|today\s+i\s+made|today\s+we\s+have|i\s+have|menu\s+mein|شامل\s+کریں|نیا\s+ڈش)\s+/i,
      ''
    )
    .replace(/\b(?:category|in|under|available|today|only|per\s+plate|each|is|for|at|with|and)\b/gi, ',')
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
 * Deterministic mock parser for the small fixed set of voice commands.
 */
function mockParseCommand(rawTranscript) {
  const text = normalizeDigits(rawTranscript).trim();

  // Command 1: "mark order 104 ready" / "order #104 is ready" / "آرڈر 104 تیار ہے"
  const orderReadyMatch =
    text.match(/(?:mark\s+)?(?:order|آرڈر)\s*#?\s*(\d+)\s*(?:is\s+|ko\s+|کو\s+)?(?:ready|tayar|tayyar|تیار)/i) ||
    text.match(/(?:ready|tayar|تیار)\s+(?:order|آرڈر)\s*#?\s*(\d+)/i);
  if (orderReadyMatch) {
    return {
      action: 'MARK_ORDER_READY',
      orderNumber: parseInt(orderReadyMatch[1], 10),
    };
  }

  // Command 2: "<dish> is finished" / "<dish> sold out" / "<dish> khatam ho gayi" / "<dish> ختم"
  const soldOutPatterns = [
    /^(.+?)\s+(?:is\s+)?(?:finished|sold\s*out|out\s+of\s+stock|over|done|unavailable|khatam(?:\s+ho\s+gayi|\s+ho\s+gaya|\s+hai)?|ختم(?:\s+ہو\s+گئی|\s+ہو\s+گیا|\s+ہے)?)\s*[.!?]*$/i,
    /^(?:mark|set|turn\s+off|disable|band\s+kar\s+do)\s+(.+?)\s+(?:as\s+)?(?:finished|sold\s*out|off|unavailable)\s*[.!?]*$/i,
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
    console.error(`[ai.service] External provider "${provider}" failed:`, err.message);
    throw ApiError.badRequest(
      'AI parser is temporarily unavailable. Please try again or enter the dish details manually.'
    );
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

  let rawParsed;
  if (provider === 'mock') {
    rawParsed = mockParseDish(transcript, { defaultQuantity, existingCategories });
  } else {
    const categoryHint = existingCategories.map((c) => c.name).join(', ') || 'Mains, Snacks, Desserts, Drinks';
    const systemPrompt = [
      'You extract a homemade food menu item from a busy home-cook voice transcript (English or Urdu).',
      'Return ONLY a valid JSON object with exact keys: name (string), price (number), availableQuantity (integer), description (string), category (string or null).',
      `Default availableQuantity to ${defaultQuantity} if not mentioned. Prefer matching one of these categories: ${categoryHint}.`,
      'No markdown, no code fences, no explanation.',
    ].join(' ');
    rawParsed = await callExternalLlmJson(systemPrompt, `[lang=${language}] ${transcript}`);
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
    provider,
    dish: {
      ...dish,
      categoryId: matchedCategory?.id || '',
    },
  };
}

async function parseCommandFromTranscript(ownerUserId, { transcript, language = 'en-US' }) {
  const cafe = await prisma.cafe.findUnique({
    where: { ownerId: ownerUserId },
    select: { id: true, name: true },
  });
  if (!cafe) {
    throw ApiError.notFound('You need a café before using kitchen voice commands');
  }

  const provider = getActiveProviderName();
  let rawCmd;
  if (provider === 'mock') {
    rawCmd = mockParseCommand(transcript);
  } else {
    const systemPrompt = [
      'You parse a home-cook voice command into ONE of two strict JSON shapes, or {"action":"UNKNOWN"}.',
      '1) Dish sold out/finished: {"action":"MARK_DISH_SOLD_OUT","dishQuery":"<dish name>"}',
      '2) Mark order ready: {"action":"MARK_ORDER_READY","orderNumber":104}',
      'Return ONLY valid JSON. No markdown or prose.',
    ].join(' ');
    rawCmd = await callExternalLlmJson(systemPrompt, `[lang=${language}] ${transcript}`);
  }

  const validated = parsedCommandOutputSchema.safeParse(rawCmd);
  if (!validated.success) {
    throw ApiError.badRequest(
      'Command not recognized. Try saying "<dish> is finished" or "mark order 101 ready".'
    );
  }

  const cmd = validated.data;

  // Resolve target STRICTLY inside THIS owner's café so other cafés can never be affected.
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
      provider,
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
      provider,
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
