// Storefront helpers for cutoff countdowns, pre-order dates, delivery time slots,
// and dish customisation normalization.

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getUpcomingOrderDates(days = 4) {
  const list = [];
  const base = new Date();
  for (let i = 0; i < days; i++) {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const value = getLocalDateKey(dt);
    let label;
    if (i === 0) label = 'Today';
    else if (i === 1) label = 'Tomorrow';
    else label = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    const shortDate = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    list.push({ value, label, shortDate, isToday: i === 0 });
  }
  return list;
}

export function computeCutoffStatus(cutoffTime, serverCutoffStatus = null, now = new Date()) {
  if (!cutoffTime || !/^\d{2}:\d{2}$/.test(cutoffTime)) {
    return {
      hasCutoff: false,
      cutoffTime: null,
      isAfterCutoff: false,
      minutesRemaining: null,
      label: '',
    };
  }

  const [ch, cm] = cutoffTime.split(':').map(Number);
  const cutoffMin = ch * 60 + cm;
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const clientDiff = cutoffMin - currentMin;
  const isAfterCutoff = clientDiff <= 0 || Boolean(serverCutoffStatus?.isAfterCutoff);
  const minutesRemaining = isAfterCutoff ? 0 : Math.max(0, clientDiff);

  let label;
  if (isAfterCutoff) {
    label = `Orders closed for today (cutoff ${cutoffTime})`;
  } else if (minutesRemaining <= 1) {
    label = `Orders close in < 1 min (${cutoffTime})`;
  } else if (minutesRemaining < 60) {
    label = `Orders close in ${minutesRemaining} min`;
  } else {
    const hrs = Math.floor(minutesRemaining / 60);
    const mins = minutesRemaining % 60;
    label =
      mins === 0
        ? `Orders close in ${hrs}h (${cutoffTime})`
        : `Orders close in ${hrs}h ${mins}m (${cutoffTime})`;
  }

  return {
    hasCutoff: true,
    cutoffTime,
    isAfterCutoff,
    minutesRemaining,
    label,
  };
}

function parseMinutes(hhmm, fallback) {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return fallback;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatSlotTime(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildTimeSlots(cafe, scheduledDate, now = new Date()) {
  const todayKey = getLocalDateKey(now);
  const isToday = !scheduledDate || scheduledDate === todayKey;

  const openMin = parseMinutes(cafe?.openingTime, 11 * 60);
  let closeMin = parseMinutes(cafe?.closingTime, 22 * 60);
  if (closeMin <= openMin) closeMin = 22 * 60;

  const currentMin = now.getHours() * 60 + now.getMinutes();
  const slots = [];

  if (isToday) {
    slots.push('ASAP (30–40 min)');
  }

  // Generate 1-hour windows across the open service span
  const startHour = Math.max(openMin, isToday ? Math.ceil((currentMin + 45) / 60) * 60 : openMin);
  for (let m = startHour; m + 30 <= closeMin && slots.length < 6; m += 60) {
    slots.push(`${formatSlotTime(m)} – ${formatSlotTime(m + 30)}`);
  }

  if (slots.length === 0) {
    slots.push(`${formatSlotTime(openMin)} – ${formatSlotTime(openMin + 30)}`);
  }

  return slots;
}

export function getEffectiveCustomOptions(food) {
  const base = food?.customizationOptions || {};
  const spiceLevels = Array.isArray(base.spiceLevels) ? base.spiceLevels : [];
  const extras = Array.isArray(base.extras) ? base.extras : [];
  let removals = Array.isArray(base.removals) ? base.removals : [];

  if (removals.length === 0 && Array.isArray(food?.ingredientList) && food.ingredientList.length > 0) {
    removals = food.ingredientList.slice(0, 3).map((ing) => `No ${ing}`);
  }

  return { spiceLevels, extras, removals };
}

export function normalizeCustomizations(selected = {}, options = {}) {
  const spiceLevel = selected.spiceLevel || null;
  const extraIds = Array.isArray(selected.extras) ? [...selected.extras].sort() : [];
  const removals = Array.isArray(selected.removals) ? [...selected.removals].sort() : [];

  const availableExtras = options.extras || [];
  const selectedExtraObjs = availableExtras.filter(
    (ex) => extraIds.includes(ex.id) || extraIds.includes(ex.label)
  );
  const extrasTotal =
    Math.round(selectedExtraObjs.reduce((s, ex) => s + Number(ex.priceDelta || 0), 0) * 100) / 100;

  const hasAny = Boolean(spiceLevel) || selectedExtraObjs.length > 0 || removals.length > 0;

  return {
    hasAny,
    extrasTotal,
    selectedExtraObjs,
    payload: hasAny
      ? {
          ...(spiceLevel ? { spiceLevel } : {}),
          ...(selectedExtraObjs.length > 0
            ? { extras: selectedExtraObjs.map((ex) => ex.id) }
            : {}),
          ...(removals.length > 0 ? { removals } : {}),
        }
      : undefined,
    displayCustomizations: hasAny
      ? {
          spiceLevel,
          extras: selectedExtraObjs,
          removals,
        }
      : null,
  };
}

export function getCustomizationKey(foodId, normalizedPayload) {
  if (!normalizedPayload) return `${foodId}::base`;
  const spice = normalizedPayload.spiceLevel || '';
  const extras = [...(normalizedPayload.extras || [])].sort().join(',');
  const removals = [...(normalizedPayload.removals || [])].sort().join(',');
  if (!spice && !extras && !removals) return `${foodId}::base`;
  return `${foodId}::s=${spice}|e=${extras}|r=${removals}`;
}

export function formatCustomizationSummary(customizations) {
  if (!customizations) return '';
  const parts = [];
  if (customizations.spiceLevel) parts.push(`Spice: ${customizations.spiceLevel}`);
  if (Array.isArray(customizations.extras) && customizations.extras.length > 0) {
    parts.push(
      ...customizations.extras.map((ex) =>
        typeof ex === 'string'
          ? `+ ${ex}`
          : `+ ${ex.label}${ex.priceDelta ? ` (+Rs ${ex.priceDelta})` : ''}`
      )
    );
  }
  if (Array.isArray(customizations.removals) && customizations.removals.length > 0) {
    parts.push(...customizations.removals);
  }
  return parts.join(' · ');
}

export function buildReorderCartItems(order, freshMenuGroups = []) {
  const freshFoodsById = new Map();
  for (const group of freshMenuGroups) {
    for (const f of group.foods || []) {
      freshFoodsById.set(f.id, f);
    }
  }

  const remainingByFoodId = new Map();
  const cartItems = [];
  const skippedNames = [];

  for (const item of order.items || []) {
    const freshFood = freshFoodsById.get(item.foodId);
    const isAvailable = freshFood ? freshFood.isEnabled && freshFood.availableQuantity > 0 : false;
    if (!freshFood || !isAvailable) {
      skippedNames.push(item.name || 'Dish');
      continue;
    }

    if (!remainingByFoodId.has(item.foodId)) {
      remainingByFoodId.set(item.foodId, freshFood.availableQuantity);
    }
    const stockLeft = remainingByFoodId.get(item.foodId);
    if (stockLeft <= 0) {
      skippedNames.push(item.name || freshFood.name);
      continue;
    }

    const qty = Math.min(item.quantity, stockLeft);
    remainingByFoodId.set(item.foodId, stockLeft - qty);

    const options = getEffectiveCustomOptions(freshFood);
    const savedCustom = item.customizations || {};
    const requested = {
      spiceLevel:
        savedCustom.spiceLevel && options.spiceLevels.includes(savedCustom.spiceLevel)
          ? savedCustom.spiceLevel
          : null,
      extras: Array.isArray(savedCustom.extras)
        ? savedCustom.extras
            .map((ex) => (typeof ex === 'string' ? ex : ex?.id))
            .filter(Boolean)
        : [],
      removals: Array.isArray(savedCustom.removals) ? savedCustom.removals : [],
    };
    const normalized = normalizeCustomizations(requested, options);
    const unitPrice = Math.round((Number(freshFood.price) + normalized.extrasTotal) * 100) / 100;
    const itemKey = getCustomizationKey(freshFood.id, normalized.payload);

    cartItems.push({
      itemKey,
      foodId: freshFood.id,
      name: freshFood.name,
      price: unitPrice,
      basePrice: Number(freshFood.price),
      imageUrl: freshFood.imageUrl || item.imageUrl,
      quantity: qty,
      maxQuantity: freshFood.availableQuantity,
      customizations: normalized.displayCustomizations,
      customizationPayload: normalized.payload,
    });
  }

  return { cartItems, skippedNames };
}

