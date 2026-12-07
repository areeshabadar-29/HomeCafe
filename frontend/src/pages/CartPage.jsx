import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import useCart from '../hooks/useCart';
import useAuth from '../hooks/useAuth';
import useLocationPrefs from '../hooks/useLocationPrefs';
import orderApi from '../api/order.api';
import discoveryApi from '../api/discovery.api';
import CartLineItem from '../components/cart/CartLineItem.jsx';
import { formatCurrency } from '../utils/format';
import {
  getLocalDateKey,
  getUpcomingOrderDates,
  buildTimeSlots,
  computeCutoffStatus,
} from '../utils/storefront';

function CartPage() {
  const cart = useCart();
  const { isAuthenticated } = useAuth();
  const { location } = useLocationPrefs();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const reorderNotice = routerLocation.state?.notice || '';

  const [cafe, setCafe] = useState(null);
  const [fulfillmentType, setFulfillmentType] = useState('');
  const [deliverySlot, setDeliverySlot] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState(
    location.label && location.label !== 'All areas' && location.label !== 'Current GPS location'
      ? location.label
      : ''
  );
  const [promoCode, setPromoCode] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);

  const dateOptions = getUpcomingOrderDates(4);
  const todayKey = getLocalDateKey();
  const activeDate = cart.scheduledDate >= todayKey ? cart.scheduledDate : todayKey;

  useEffect(() => {
    if (!cart.cafeId) return;
    discoveryApi
      .getCafeProfile(cart.cafeId)
      .then(({ cafe: loadedCafe }) => {
        setCafe(loadedCafe);
        setFulfillmentType((prev) => {
          if (prev === 'DELIVERY' && loadedCafe.supportsDelivery) return 'DELIVERY';
          if (prev === 'PICKUP' && loadedCafe.supportsPickup) return 'PICKUP';
          return loadedCafe.supportsPickup ? 'PICKUP' : 'DELIVERY';
        });
      })
      .catch(() => setError('Could not load kitchen details.'));
  }, [cart.cafeId]);

  const timeSlots = buildTimeSlots(cafe, activeDate);

  useEffect(() => {
    if (timeSlots.length > 0 && !timeSlots.includes(deliverySlot)) {
      setDeliverySlot(timeSlots[0]);
    }
  }, [timeSlots, deliverySlot]);

  const cutoffInfo = cafe
    ? computeCutoffStatus(cafe.cutoffTime, cafe.cutoffStatus)
    : { isAfterCutoff: false };
  const isTodayAfterCutoff = activeDate === todayKey && cutoffInfo.isAfterCutoff;
  const isQuotaReached = Boolean(cafe?.orderQuotaReached);

  async function handlePlaceOrder(e) {
    e.preventDefault();
    setError('');

    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/cart' } });
      return;
    }

    if (isTodayAfterCutoff) {
      setError("Today's order cutoff has passed. Switch order date to tomorrow to pre-order.");
      return;
    }

    setPlacing(true);
    try {
      const order = await orderApi.createOrder({
        cafeId: cart.cafeId,
        items: cart.items.map((item) => ({
          foodId: item.foodId,
          quantity: item.quantity,
          ...(item.customizationPayload ? { customizations: item.customizationPayload } : {}),
        })),
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : undefined,
        deliverySlot: deliverySlot || undefined,
        scheduledDate: activeDate,
        promoCode: promoCode.trim() || undefined,
        notes: notes || undefined,
      });
      cart.clearCart();
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      const details = err.response?.data?.details;
      setError(details?.[0]?.message || err.response?.data?.message || 'Could not place your order.');
    } finally {
      setPlacing(false);
    }
  }

  if (cart.isEmpty) {
    return (
      <div className="container storefront" style={{ maxWidth: 680 }}>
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
  const matchedPromo = availablePromos.find(
    (p) => p.code.toUpperCase() === promoCode.trim().toUpperCase()
  );
  const discountAmount = matchedPromo
    ? Math.round(((cart.subtotal * matchedPromo.discountPercent) / 100) * 100) / 100
    : 0;
  const liveTotal = Math.round(Math.max(0, cart.subtotal - discountAmount) * 100) / 100;

  return (
    <div className="container storefront" style={{ maxWidth: 720 }}>
      <p>
        <Link to={backPath} className="text-link">
          ← {cart.cafeName}
        </Link>
      </p>

      <h1>Your tiffin box</h1>

      {reorderNotice && (
        <p role="status" className="form-notice">
          {reorderNotice}
        </p>
      )}

      <div className="cart-lines">
        {cart.items.map((item) => (
          <CartLineItem
            key={item.itemKey || item.foodId}
            item={item}
            totalForFoodInCart={cart.getFoodTotalInCart(item.foodId)}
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
        {/* Pre-order day picker */}
        <div className="checkout-block">
          <span className="checkout-block__label">Schedule date</span>
          <div className="date-picker-strip__options" role="group" aria-label="Order date">
            {dateOptions.map((opt) => {
              const selected = activeDate === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => cart.setScheduledDate(opt.value)}
                  className={`date-chip ${selected ? 'date-chip--active' : ''}`}
                >
                  <strong>{opt.label}</strong>
                  <span>{opt.shortDate}</span>
                </button>
              );
            })}
          </div>
          {isTodayAfterCutoff && (
            <p className="form-error" role="alert" style={{ marginTop: '0.5rem' }}>
              Today&apos;s order cutoff ({cafe?.cutoffTime}) has passed. Select Tomorrow above to
              pre-order.
            </p>
          )}
        </div>

        {/* Pickup / Delivery toggle */}
        {cafe && (cafe.supportsDelivery || cafe.supportsPickup) && (
          <div className="checkout-block">
            <span className="checkout-block__label">Pickup or delivery</span>
            <div className="fulfillment-toggle" role="group" aria-label="Fulfillment method">
              {cafe.supportsPickup && (
                <button
                  type="button"
                  aria-pressed={fulfillmentType === 'PICKUP'}
                  onClick={() => setFulfillmentType('PICKUP')}
                  className={`fulfillment-toggle__btn ${
                    fulfillmentType === 'PICKUP' ? 'fulfillment-toggle__btn--active' : ''
                  }`}
                >
                  Pickup from kitchen
                </button>
              )}
              {cafe.supportsDelivery && (
                <button
                  type="button"
                  aria-pressed={fulfillmentType === 'DELIVERY'}
                  onClick={() => setFulfillmentType('DELIVERY')}
                  className={`fulfillment-toggle__btn ${
                    fulfillmentType === 'DELIVERY' ? 'fulfillment-toggle__btn--active' : ''
                  }`}
                >
                  Home delivery
                </button>
              )}
            </div>
          </div>
        )}

        {/* Delivery / Pickup Time-Slot Picker */}
        <div className="checkout-block">
          <span className="checkout-block__label">
            {fulfillmentType === 'DELIVERY' ? 'Delivery time slot' : 'Pickup time window'}
          </span>
          <div className="slot-picker-grid" role="group" aria-label="Preferred time slot">
            {timeSlots.map((slot) => {
              const active = deliverySlot === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDeliverySlot(slot)}
                  className={`slot-chip ${active ? 'slot-chip--active' : ''}`}
                >
                  {slot}
                </button>
              );
            })}
          </div>
        </div>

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

        <div className="cart-totals-box">
          <p className="cart-summary-row">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatCurrency(cart.subtotal)}</span>
          </p>
          {discountAmount > 0 && (
            <p className="cart-summary-row cart-summary-row--discount">
              <span>Promo ({matchedPromo.code})</span>
              <span className="tabular-nums">−{formatCurrency(discountAmount)}</span>
            </p>
          )}
          <p className="cart-summary">
            <span>Total</span>
            <strong className="tabular-nums">{formatCurrency(liveTotal)}</strong>
          </p>
        </div>

        {isQuotaReached && (
          <p role="alert" className="form-error">
            This kitchen has reached its 30-order monthly limit and cannot accept new orders right
            now.
          </p>
        )}

        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}

        {!isAuthenticated && (
          <p className="cafe-card__meta">You&apos;ll need to sign in before placing this order.</p>
        )}

        <button type="submit" disabled={placing || isTodayAfterCutoff || isQuotaReached}>
          {placing
            ? 'Placing order…'
            : isQuotaReached
              ? 'Kitchen monthly limit reached'
              : isTodayAfterCutoff
                ? 'Switch date to pre-order'
                : isAuthenticated
                  ? `Place order · ${formatCurrency(liveTotal)}`
                  : 'Sign in to order'}
        </button>
      </form>
    </div>
  );
}

export default CartPage;
