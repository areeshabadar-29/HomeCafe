import { createContext, useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'homecafe_cart';

// A cart holds dishes from exactly one café — this matches how virtually
// every food-ordering app works, and keeps checkout simple: one order,
// one café, one delivery/pickup choice. Adding a dish from a different
// café asks the user to clear the current cart first rather than silently
// merging two cafés into one order.
const EMPTY_CART = { cafeId: null, cafeName: null, items: [] };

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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Storage can fail (private browsing, quota) — the cart still works
      // for the rest of this session, it just won't survive a reload.
    }
  }, [cart]);

  /**
   * Adds a dish, or increases its quantity if already present.
   * `food` needs: id, name, price, imageUrl, availableQuantity, cafeId,
   * cafeName. Returns false without changing anything if the user has
   * items from a different café and declines to clear the cart.
   */
  const addItem = useCallback((food, quantity = 1) => {
    let added = true;

    setCart((prev) => {
      const isDifferentCafe = prev.cafeId && prev.cafeId !== food.cafeId;

      if (isDifferentCafe) {
        const confirmed = window.confirm(
          `Your cart has items from ${prev.cafeName}. Starting an order from ${food.cafeName} will clear it. Continue?`
        );
        if (!confirmed) {
          added = false;
          return prev;
        }
      }

      const base = isDifferentCafe ? EMPTY_CART : prev;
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

      return { cafeId: food.cafeId, cafeName: food.cafeName, items: nextItems };
    });

    return added;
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
    items: cart.items,
    itemCount,
    subtotal,
    isEmpty: cart.items.length === 0,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export { CartContext, CartProvider };
