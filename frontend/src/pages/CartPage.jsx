import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useCart from '../hooks/useCart';
import useAuth from '../hooks/useAuth';
import useLocationPrefs from '../hooks/useLocationPrefs';
import orderApi from '../api/order.api';
import discoveryApi from '../api/discovery.api';
import CartLineItem from '../components/cart/CartLineItem.jsx';
import { formatCurrency } from '../utils/format';

function CartPage() {
  const cart = useCart();
  const { isAuthenticated } = useAuth();
  const { location } = useLocationPrefs();
  const navigate = useNavigate();

  const [cafe, setCafe] = useState(null);
  const [fulfillmentType, setFulfillmentType] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState(
    location.label && location.label !== 'All areas' && location.label !== 'Current GPS location'
      ? location.label
      : ''
  );
  const [promoCode, setPromoCode] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!cart.cafeId) return;
    discoveryApi
      .getCafeProfile(cart.cafeId)
      .then(({ cafe: loadedCafe }) => {
        setCafe(loadedCafe);
        setFulfillmentType(loadedCafe.supportsPickup ? 'PICKUP' : 'DELIVERY');
      })
      .catch(() => setError('Could not load kitchen details.'));
  }, [cart.cafeId]);

  async function handlePlaceOrder(e) {
    e.preventDefault();
    setError('');

    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/cart' } });
      return;
    }

    setPlacing(true);
    try {
      const order = await orderApi.createOrder({
        cafeId: cart.cafeId,
        items: cart.items.map((item) => ({ foodId: item.foodId, quantity: item.quantity })),
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : undefined,
        promoCode: promoCode.trim() || undefined,
        notes: notes || undefined,
      });
      cart.clearCart();
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not place your order.');
    } finally {
      setPlacing(false);
    }
  }

  if (cart.isEmpty) {
    return (
      <div className="container storefront" style={{ maxWidth: 640 }}>
        <h1>Your tiffin box</h1>
        <div className="empty-panel">
          <p className="cafe-card__meta">Your tiffin box is empty.</p>
          <Link to="/browse" className="btn-primary" style={{ marginTop: '0.75rem' }}>
            Browse kitchens
          </Link>
        </div>
      </div>
    );
  }

  const backPath = cart.cafeSlug ? `/cafe/${cart.cafeSlug}` : `/cafes/${cart.cafeId}`;
  const availablePromos = cafe?.activePromotions || [];

  return (
    <div className="container storefront" style={{ maxWidth: 640 }}>
      <p>
        <Link to={backPath} className="text-link">
          ← {cart.cafeName}
        </Link>
      </p>

      <h1>Your tiffin box</h1>

      <div className="cart-lines">
        {cart.items.map((item) => (
          <CartLineItem
            key={item.foodId}
            item={item}
            onQuantityChange={cart.updateQuantity}
            onRemove={cart.removeItem}
          />
        ))}
      </div>

      {availablePromos.length > 0 && (
        <div className="promo-callout" style={{ marginTop: '1rem' }}>
          <span>
            Active kitchen offer: <strong>{availablePromos[0].discountPercent}% off</strong> with{' '}
            <button
              type="button"
              className="promo-apply-chip"
              onClick={() => setPromoCode(availablePromos[0].code)}
            >
              Use {availablePromos[0].code}
            </button>
          </span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="checkout-form">
        {cafe && (cafe.supportsDelivery || cafe.supportsPickup) && (
          <>
            <label htmlFor="fulfillment">How would you like it?</label>
            <select
              id="fulfillment"
              value={fulfillmentType}
              onChange={(e) => setFulfillmentType(e.target.value)}
            >
              {cafe.supportsPickup && <option value="PICKUP">Pickup</option>}
              {cafe.supportsDelivery && <option value="DELIVERY">Delivery</option>}
            </select>
          </>
        )}

        {fulfillmentType === 'DELIVERY' && (
          <>
            <label htmlFor="delivery-address">Delivery address</label>
            <textarea
              id="delivery-address"
              rows={2}
              required
              placeholder="House/Apt, Street, Area"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
            />
          </>
        )}

        <label htmlFor="promo-code">Promo code (optional)</label>
        <input
          id="promo-code"
          placeholder="e.g. HOME15"
          value={promoCode}
          onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
        />

        <label htmlFor="notes">Notes for the kitchen (optional)</label>
        <textarea
          id="notes"
          rows={2}
          placeholder="Spice preference, gate instructions…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <p className="cart-summary">
          <span>Subtotal</span>
          <strong className="tabular-nums">{formatCurrency(cart.subtotal)}</strong>
        </p>

        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}

        {!isAuthenticated && (
          <p className="cafe-card__meta">You&apos;ll need to sign in before placing this order.</p>
        )}

        <button type="submit" disabled={placing}>
          {placing ? 'Placing order…' : isAuthenticated ? 'Place order' : 'Sign in to order'}
        </button>
      </form>
    </div>
  );
}

export default CartPage;
