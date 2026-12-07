import { createContext, useState, useEffect, useCallback } from 'react';
import { getLocalDateKey } from '../utils/storefront';

const STORAGE_KEY = 'homecafe_cart';

function getEmptyCart() {
  return {
    cafeId: null,
    cafeName: null,
    cafeSlug: null,
    scheduledDate: getLocalDateKey(),
    items: [],
  };
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getEmptyCart();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return getEmptyCart();
    const today = getLocalDateKey();
    const validDate =
      parsed.scheduledDate && parsed.scheduledDate >= today ? parsed.scheduledDate : today;
    // Ensure legacy cart items without itemKey receive one cleanly
    const items = parsed.items.map((item) => ({
      ...item,
      itemKey: item.itemKey || `${item.foodId}::base`,
    }));
    return {
      cafeId: parsed.cafeId || null,
      cafeName: parsed.cafeName || null,
      cafeSlug: parsed.cafeSlug || null,
      scheduledDate: validDate,
      items,
    };
  } catch {
    return getEmptyCart();
  }
}

const CartContext = createContext(null);

function CartProvider({ children }) {
  const [cart, setCart] = useState(loadFromStorage);
  const [pendingSwitch, setPendingSwitch] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  const applyAddItem = useCallback((food, quantity, replaceExisting, explicitDate) => {
    setCart((prev) => {
      const base = replaceExisting ? getEmptyCart() : prev;
      const itemKey = food.itemKey || `${food.id}::base`;
      const maxStock = food.availableQuantity ?? Infinity;

      // Total quantity already in cart for the same dish (across all customisation variants)
      const totalOtherVariants = base.items
        .filter((i) => i.foodId === food.id && i.itemKey !== itemKey)
        .reduce((sum, i) => sum + i.quantity, 0);
      const maxForThisLine = Math.max(0, maxStock - totalOtherVariants);

      const existing = base.items.find((item) => item.itemKey === itemKey);
      const nextQuantity = Math.min((existing?.quantity || 0) + quantity, maxForThisLine);

      if (nextQuantity <= 0) {
        return prev;
      }

      const nextItems = existing
        ? base.items.map((item) =>
            item.itemKey === itemKey
              ? {
                  ...item,
                  quantity: nextQuantity,
                  maxQuantity: maxStock,
                  price: food.price,
                }
              : item
          )
        : [
            ...base.items,
            {
              itemKey,
              foodId: food.id,
              name: food.name,
              price: Number(food.price),
              basePrice: Number(food.basePrice ?? food.price),
              imageUrl: food.imageUrl,
              quantity: nextQuantity,
              maxQuantity: maxStock,
              customizations: food.customizations || null,
              customizationPayload: food.customizationPayload || undefined,
            },
          ];

      return {
        cafeId: food.cafeId,
        cafeName: food.cafeName,
        cafeSlug: food.cafeSlug || base.cafeSlug || null,
        scheduledDate: explicitDate || base.scheduledDate || getLocalDateKey(),
        items: nextItems,
      };
    });
  }, []);

  const addItem = useCallback(
    (food, quantity = 1, explicitDate) => {
      if (cart.cafeId && cart.cafeId !== food.cafeId && cart.items.length > 0) {
        setPendingSwitch({
          food,
          quantity,
          explicitDate,
          currentCafeName: cart.cafeName,
          nextCafeName: food.cafeName,
        });
        return false;
      }

      applyAddItem(food, quantity, false, explicitDate);
      return true;
    },
    [cart.cafeId, cart.cafeName, cart.items.length, applyAddItem]
  );

  const confirmCafeSwitch = useCallback(() => {
    if (!pendingSwitch) return;
    applyAddItem(
      pendingSwitch.food,
      pendingSwitch.quantity,
      true,
      pendingSwitch.explicitDate
    );
    setPendingSwitch(null);
  }, [pendingSwitch, applyAddItem]);

  const cancelCafeSwitch = useCallback(() => {
    setPendingSwitch(null);
  }, []);

  const updateQuantity = useCallback((itemKeyOrFoodId, quantity) => {
    setCart((prev) => {
      const target = prev.items.find(
        (i) => i.itemKey === itemKeyOrFoodId || i.foodId === itemKeyOrFoodId
      );
      if (!target) return prev;

      if (quantity <= 0) {
        const items = prev.items.filter((item) => item.itemKey !== target.itemKey);
        return items.length === 0 ? getEmptyCart() : { ...prev, items };
      }

      const otherVariantsQty = prev.items
        .filter((i) => i.foodId === target.foodId && i.itemKey !== target.itemKey)
        .reduce((sum, i) => sum + i.quantity, 0);
      const cap = Math.max(0, (target.maxQuantity ?? Infinity) - otherVariantsQty);

      return {
        ...prev,
        items: prev.items.map((item) =>
          item.itemKey === target.itemKey
            ? { ...item, quantity: Math.min(quantity, cap) }
            : item
        ),
      };
    });
  }, []);

  const removeItem = useCallback((itemKeyOrFoodId) => {
    setCart((prev) => {
      const items = prev.items.filter(
        (item) => item.itemKey !== itemKeyOrFoodId && item.foodId !== itemKeyOrFoodId
      );
      return items.length === 0 ? getEmptyCart() : { ...prev, items };
    });
  }, []);

  const setScheduledDate = useCallback((dateStr) => {
    const today = getLocalDateKey();
    const safeDate = dateStr && dateStr >= today ? dateStr : today;
    setCart((prev) => ({ ...prev, scheduledDate: safeDate }));
  }, []);

  const replaceCartWithReorder = useCallback((cafeMeta, reorderItems) => {
    const today = getLocalDateKey();
    setCart({
      cafeId: cafeMeta.id,
      cafeName: cafeMeta.name,
      cafeSlug: cafeMeta.slug || null,
      scheduledDate: today,
      items: reorderItems,
    });
  }, []);

  const clearCart = useCallback(() => setCart(getEmptyCart()), []);

  const getFoodTotalInCart = useCallback(
    (foodId) =>
      cart.items
        .filter((item) => item.foodId === foodId)
        .reduce((sum, item) => sum + item.quantity, 0),
    [cart.items]
  );

  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal =
    Math.round(cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;

  const value = {
    cafeId: cart.cafeId,
    cafeName: cart.cafeName,
    cafeSlug: cart.cafeSlug,
    scheduledDate: cart.scheduledDate || getLocalDateKey(),
    items: cart.items,
    itemCount,
    subtotal,
    isEmpty: cart.items.length === 0,
    pendingSwitch,
    addItem,
    confirmCafeSwitch,
    cancelCafeSwitch,
    updateQuantity,
    removeItem,
    setScheduledDate,
    getFoodTotalInCart,
    replaceCartWithReorder,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export { CartContext, CartProvider };
