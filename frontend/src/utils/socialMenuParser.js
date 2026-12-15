// Parses pasted Instagram, Facebook, or WhatsApp menu captions into structured dish drafts.
// Handles Pakistani/English formats: Rs, Rs., PKR, /-, dashes, colons, bullets, and plate counts.

export const SAMPLE_SOCIAL_CAPTION = `Today's Fresh Homemade Menu (Gulberg)
• Chicken Biryani - Rs 450 (10 plates)
• Daal Chawal with Raita: 280 PKR (8 plates)
• Shami Kabab 6 pcs - 360/-
• Aloo Paratha Rs. 150
• Pistachio Kheer Cup - 180 Rs
DM or WhatsApp 0300-1234567 to order! #homemade #lahorefood`;

function cleanDishName(raw) {
  return String(raw || '')
    // Strip leading bullets, list numbers, emojis/symbols
    .replace(/^[\s•●▪▫▸►★☆✓✔\-–—*#]+/, '')
    .replace(/^\d+[.)]\s*/, '')
    // Strip trailing separators & leftover currency words
    .replace(/[\s\-–—:|/]+$/, '')
    .replace(/\b(?:rs\.?|pkr|rupees?)\b/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function parseSocialMenuCaption(rawText, defaultQuantity = 10) {
  if (!rawText || typeof rawText !== 'string') return [];

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const items = [];
  const seenNames = new Set();

  for (let idx = 0; idx < lines.length; idx += 1) {
    let line = lines[idx];

    // Skip hashtag-only lines or phone-number / contact CTA lines
    if (/^#/.test(line)) continue;
    if (/(?:whatsapp|call|dm|contact|inbox|delivery|location)\b/i.test(line) && /\d{4,}/.test(line)) {
      continue;
    }

    // Remove inline hashtags
    line = line.replace(/#[\w-]+/g, '').trim();

    // Extract optional plate/portion count e.g. "(10 plates)" or "8 portions"
    let availableQuantity = defaultQuantity;
    const qtyMatch = line.match(
      /\(?\s*(\d{1,3})\s*(?:plates?|portions?|servings?|boxes?|tiffins?|cups?)\s*\)?/i
    );
    if (qtyMatch) {
      const parsedQty = Number(qtyMatch[1]);
      if (parsedQty >= 1 && parsedQty <= 500) {
        availableQuantity = parsedQty;
        line = line.replace(qtyMatch[0], ' ').trim();
      }
    }

    // Match explicit currency price first: "Rs 450", "Rs. 450", "PKR 450", "450 PKR", "450/-", "450 Rs"
    let price = null;
    let priceToken = '';

    const currencyBefore = line.match(/(?:rs\.?|pkr)\s*(\d{2,5}(?:\.\d{1,2})?)/i);
    const currencyAfter = line.match(/(\d{2,5}(?:\.\d{1,2})?)\s*(?:\/-|rs\.?|pkr)\b/i);
    const trailingNumber = line.match(/[-–—:|]\s*(\d{2,5}(?:\.\d{1,2})?)\s*$/);
    const bareEndNumber = line.match(/\s(\d{2,5})\s*$/);

    const match = currencyBefore || currencyAfter || trailingNumber || bareEndNumber;
    if (!match) continue;

    const candidatePrice = Number(match[1]);
    if (!Number.isFinite(candidatePrice) || candidatePrice < 20 || candidatePrice > 50000) {
      continue;
    }

    price = candidatePrice;
    priceToken = match[0];

    const namePart = cleanDishName(line.replace(priceToken, ' '));
    if (namePart.length < 2) continue;

    const dedupeKey = namePart.toLowerCase();
    if (seenNames.has(dedupeKey)) continue;
    seenNames.add(dedupeKey);

    items.push({
      id: `social-${idx}-${dedupeKey.slice(0, 12)}`,
      name: namePart.slice(0, 100),
      price: String(price),
      availableQuantity: String(availableQuantity),
      selected: true,
    });
  }

  return items;
}
