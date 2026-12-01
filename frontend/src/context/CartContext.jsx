import { createContext, useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'homecafe_cart';

const EMPTY_CART = { cafeId: null, cafeName: null, cafeSlug: null, items: [] };

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_CART;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return EMPTY_CART;
    return parsed;
  } catch {
    return EMPTY_CART;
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

  const applyAddItem = useCallback((food, quantity, replaceExisting) => {
    setCart((prev) => {
      const base = replaceExisting ? EMPTY_CART : prev;
      const existing = base.items.find((item) => item.foodId === food.id);

      const nextQuantity = Math.min(
        (existing?.quantity || 0) + quantity,
        food.availableQuantity ?? Infinity
      );

      const nextItems = existing
        ? base.items.map((item) =>
            item.foodId === food.id ? { ...item, quantity: nextQuantity } : item
          )
        : [
            ...base.items,
            {
              foodId: food.id,
              name: food.name,
              price: food.price,
              imageUrl: food.imageUrl,
              quantity: nextQuantity,
              maxQuantity: food.availableQuantity ?? Infinity,
            },
          ];

      return {
        cafeId: food.cafeId,
        cafeName: food.cafeName,
        cafeSlug: food.cafeSlug || base.cafeSlug || null,
        items: nextItems,
      };
    });
  }, []);

  const addItem = useCallback(
    (food, quantity = 1) => {
      if (cart.cafeId && cart.cafeId !== food.cafeId && cart.items.length > 0) {
        setPendingSwitch({
          food,
          quantity,
          currentCafeName: cart.cafeName,
          nextCafeName: food.cafeName,
        });
        return false;
      }

      applyAddItem(food, quantity, false);
      return true;
    },
    [cart.cafeId, cart.cafeName, cart.items.length, applyAddItem]
  );

  const confirmCafeSwitch = useCallback(() => {
    if (!pendingSwitch) return;
    applyAddItem(pendingSwitch.food, pendingSwitch.quantity, true);
    setPendingSwitch(null);
  }, [pendingSwitch, applyAddItem]);

  const cancelCafeSwitch = useCallback(() => {
    setPendingSwitch(null);
  }, []);

  const updateQuantity = useCallback((foodId, quantity) => {
    setCart((prev) => {
      if (quantity <= 0) {
        const items = prev.items.filter((item) => item.foodId !== foodId);
        return items.length === 0 ? EMPTY_CART : { ...prev, items };
      }
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.foodId === foodId
            ? { ...item, quantity: Math.min(quantity, item.maxQuantity ?? Infinity) }
            : item
        ),
      };
    });
  }, []);

  const removeItem = useCallback((foodId) => {
    setCart((prev) => {
      const items = prev.items.filter((item) => item.foodId !== foodId);
      return items.length === 0 ? EMPTY_CART : { ...prev, items };
    });
  }, []);

  const clearCart = useCallback(() => setCart(EMPTY_CART), []);

  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const value = {
    cafeId: cart.cafeId,
    cafeName: cart.cafeName,
    cafeSlug: cart.cafeSlug,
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
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export { CartContext, CartProvider };
