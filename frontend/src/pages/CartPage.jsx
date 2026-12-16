import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import useCart from '../hooks/useCart';
import useAuth from '../hooks/useAuth';
import useLocationPrefs from '../hooks/useLocationPrefs';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useUndoSnackbar } from '../context/UndoSnackbarContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import orderApi from '../api/order.api';
import discoveryApi from '../api/discovery.api';
import addressApi from '../api/address.api';
import CartLineItem from '../components/cart/CartLineItem.jsx';
import { formatCurrency } from '../utils/format';
import {
  PAYMENT_METHOD_OPTIONS,
  getPaymentMethodOption,
  formatAddressLabel,
} from '../utils/savedDetails';
import {
  getLocalDateKey,
  getUpcomingOrderDates,
  buildTimeSlots,
  computeCutoffStatus,
} from '../utils/storefront';

const OCCASION_TAGS = [
  'Everyday',
  'Hostel Group',
  'Office Lunch',
  'Family Dinner',
  'Birthday / Party',
];

function CartPage() {
  const cart = useCart();
  const { user, isAuthenticated, updatePreferences } = useAuth();
  const { location } = useLocationPrefs();
  const { lang, t } = useLanguage();
  const { showUndo } = useUndoSnackbar();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const reorderNotice = routerLocation.state?.notice || '';

  const [cafe, setCafe] = useState(null);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [useCustomAddress, setUseCustomAddress] = useState(false);
  const [fulfillmentType, setFulfillmentType] = useState('');
  const [deliverySlot, setDeliverySlot] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState(
    location.label && location.label !== 'All areas' && location.label !== 'Current GPS location'
      ? location.label
      : ''
  );
  const [deliveryNote, setDeliveryNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(
    user?.defaultPaymentMethod || 'CASH_ON_DELIVERY'
  );
  const [savePaymentDefault, setSavePaymentDefault] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [occasionTag, setOccasionTag] = useState('Everyday');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);

  const dateOptions = getUpcomingOrderDates(4);
  const todayKey = getLocalDateKey();
  const activeDate = cart.scheduledDate >= todayKey ? cart.scheduledDate : todayKey;

  useEffect(() => {
    if (user?.defaultPaymentMethod) {
      setPaymentMethod(user.defaultPaymentMethod);
    }
  }, [user?.defaultPaymentMethod]);

  useEffect(() => {
    if (!isAuthenticated) {
      setSavedAddresses([]);
      setSelectedAddressId('');
      return;
    }
    addressApi
      .listAddresses()
      .then((list) => {
        setSavedAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.isDefault) || list[0];
          setSelectedAddressId(def.id);
          setDeliveryAddress(def.addressText);
          setDeliveryNote(def.deliveryNote || '');
          setUseCustomAddress(false);
        }
      })
      .catch(() => {
        // Non-fatal: manual address fallback stays available
      });
  }, [isAuthenticated]);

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
      .catch((err) => setError(getFriendlyError(err, lang)));
  }, [cart.cafeId, lang]);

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
      if (savePaymentDefault && paymentMethod !== user?.defaultPaymentMethod) {
        await updatePreferences({ defaultPaymentMethod: paymentMethod }).catch(() => {});
      }

      const usingSaved = fulfillmentType === 'DELIVERY' && !useCustomAddress && Boolean(selectedAddressId);

      const combinedNotes = [
        occasionTag && occasionTag !== 'Everyday' ? `[Occasion: ${occasionTag}]` : '',
        notes.trim(),
      ]
        .filter(Boolean)
        .join(' ');

      const order = await orderApi.createOrder({
        cafeId: cart.cafeId,
        items: cart.items.map((item) => ({
          foodId: item.foodId,
          quantity: item.quantity,
          ...(item.customizationPayload ? { customizations: item.customizationPayload } : {}),
        })),
        fulfillmentType,
        paymentMethod,
        addressId: usingSaved ? selectedAddressId : undefined,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : undefined,
        deliveryNote: fulfillmentType === 'DELIVERY' && deliveryNote.trim() ? deliveryNote.trim() : undefined,
        deliverySlot: deliverySlot || undefined,
        scheduledDate: activeDate,
        promoCode: promoCode.trim() || undefined,
        notes: combinedNotes || undefined,
      });
      cart.clearCart();
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      setError(getFriendlyError(err, lang));
    } finally {
      setPlacing(false);
    }
  }

  function handleRemoveCartItem(itemKey) {
    const removed = cart.items.find((i) => (i.itemKey || i.foodId) === itemKey);
    const snapshotCafe = {
      cafeId: cart.cafeId,
      cafeName: cart.cafeName,
      cafeSlug: cart.cafeSlug,
    };
    cart.removeItem(itemKey);
    if (!removed) return;
    showUndo({
      message: `${t('cartRemovedUndo')} (${removed.name})`,
      onUndo: () => {
        cart.addItem(
          {
            id: removed.foodId,
            itemKey: removed.itemKey,
            name: removed.name,
            price: removed.price,
            basePrice: removed.basePrice,
            imageUrl: removed.imageUrl,
            availableQuantity: removed.maxQuantity ?? 99,
            customizations: removed.customizations,
            customizationPayload: removed.customizationPayload,
            cafeId: snapshotCafe.cafeId,
            cafeName: snapshotCafe.cafeName,
            cafeSlug: snapshotCafe.cafeSlug,
          },
          removed.quantity
        );
      },
    });
  }

  function handleRemoveSavedTiffin(tiffin) {
    cart.removeSavedTiffin(tiffin.cafeId);
    showUndo({
      message: `Removed saved tiffin from ${tiffin.cafeName}.`,
      onUndo: () => cart.restoreSavedTiffin(tiffin),
    });
  }

  function renderSavedTiffinsSection() {
    const others = (cart.savedTiffins || []).filter((st) => st.cafeId !== cart.cafeId);
    if (others.length === 0) return null;

    return (
      <section className="saved-tiffins-panel" aria-label="Saved tiffins from other kitchens">
        <div className="section-header" style={{ marginBottom: '0.75rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
              Saved tiffins from other kitchens ({others.length})
            </h2>
            <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
              Switch to any saved kitchen tiffin to review and place that order.
            </p>
          </div>
        </div>

        <ul className="saved-tiffins-list">
          {others.map((tiffin) => {
            const count = tiffin.items.reduce((sum, i) => sum + i.quantity, 0);
            const sumTotal =
              Math.round(
                tiffin.items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0) * 100
              ) / 100;
            const preview = tiffin.items.map((i) => `${i.quantity}× ${i.name}`).join(', ');
            return (
              <li key={tiffin.cafeId} className="saved-tiffin-card">
                <div className="saved-tiffin-card__info">
                  <strong>{tiffin.cafeName}</strong>
                  <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                    {count} {count === 1 ? 'item' : 'items'} · {preview}
                  </p>
                  <p className="saved-tiffin-card__total tabular-nums">
                    {formatCurrency(sumTotal)}
                  </p>
                </div>
                <div className="saved-tiffin-card__actions">
                  <button
                    type="button"
                    className="btn-forest"
                    onClick={() => {
                      cart.switchToSavedTiffin(tiffin.cafeId);
                      setError('');
                    }}
                  >
                    Open &amp; order
                  </button>
                  <button
                    type="button"
                    className="button--secondary"
                    onClick={() => handleRemoveSavedTiffin(tiffin)}
                  >
                    {t('remove')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  if (cart.isEmpty) {
    return (
      <div className="container storefront" style={{ maxWidth: 680 }}>
        <h1>{t('cartTitle')}</h1>
        {cart.savedTiffins?.length > 0 ? (
          renderSavedTiffinsSection()
        ) : (
          <div className="empty-panel">
            <h3>{t('cartEmptyTitle')}</h3>
            <p className="cafe-card__meta">{t('cartEmptySub')}</p>
            <Link to="/browse" className="btn-primary" style={{ marginTop: '0.75rem' }}>
              {t('cartBrowseBtn')}
            </Link>
          </div>
        )}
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
  const deliveryFee =
    fulfillmentType === 'DELIVERY' ? Math.round(Number(cafe?.defaultDeliveryFee || 0) * 100) / 100 : 0;
  const liveTotal = Math.round((Math.max(0, cart.subtotal - discountAmount) + deliveryFee) * 100) / 100;
  const selectedPaymentOption = getPaymentMethodOption(paymentMethod);

  return (
    <div className="container storefront" style={{ maxWidth: 720 }}>
      <p>
        <Link to={backPath} className="text-link">
          ← {cart.cafeName}
        </Link>
      </p>

      <h1>{t('cartTitle')}</h1>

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
            onRemove={handleRemoveCartItem}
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

        {/* Optional Occasion / Event Pre-Order tag */}
        <div className="checkout-block">
          <span className="checkout-block__label">Occasion (optional)</span>
          <div className="browse-pill-bar" style={{ margin: 0 }} role="group" aria-label="Order occasion">
            {OCCASION_TAGS.map((tag) => {
              const active = occasionTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setOccasionTag(tag)}
                  className={`filter-pill ${active ? 'filter-pill--active' : ''}`}
                >
                  {active ? '✓ ' : ''}
                  {tag}
                </button>
              );
            })}
          </div>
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
          <div className="checkout-block">
            <div className="section-header" style={{ marginBottom: '0.4rem' }}>
              <span className="checkout-block__label" style={{ margin: 0 }}>
                Delivery address
              </span>
              {isAuthenticated && (
                <Link to="/addresses" className="text-link">
                  Manage addresses →
                </Link>
              )}
            </div>

            {savedAddresses.length > 0 && (
              <div className="saved-address-picker" role="group" aria-label="Saved delivery addresses">
                {savedAddresses.map((addr) => {
                  const selected = !useCustomAddress && selectedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedAddressId(addr.id);
                        setDeliveryAddress(addr.addressText);
                        setDeliveryNote(addr.deliveryNote || '');
                        setUseCustomAddress(false);
                      }}
                      className={`saved-address-chip ${selected ? 'saved-address-chip--active' : ''}`}
                    >
                      <strong>
                        {formatAddressLabel(addr.label)}
                        {addr.isDefault ? ' · Default' : ''}
                      </strong>
                      <span>{addr.addressText}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={useCustomAddress}
                  onClick={() => {
                    setUseCustomAddress(true);
                    setSelectedAddressId('');
                  }}
                  className={`saved-address-chip ${useCustomAddress ? 'saved-address-chip--active' : ''}`}
                >
                  <strong>Other address</strong>
                  <span>Type a different address for this order</span>
                </button>
              </div>
            )}

            {(savedAddresses.length === 0 || useCustomAddress) && (
              <>
                <label htmlFor="delivery-address">Street address</label>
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

            <label htmlFor="delivery-note">Delivery note (optional)</label>
            <input
              id="delivery-note"
              placeholder="Gate colour, floor, call on arrival…"
              value={deliveryNote}
              onChange={(e) => setDeliveryNote(e.target.value)}
            />
          </div>
        )}

        {/* Payment method preference (COD + Sandbox providers; no raw card credentials stored) */}
        <div className="checkout-block">
          <div className="section-header" style={{ marginBottom: '0.45rem' }}>
            <span className="checkout-block__label" style={{ margin: 0 }}>
              Payment method
            </span>
            <span className="payment-mode-pill">
              {selectedPaymentOption.badge}
            </span>
          </div>
          <div className="payment-choice-grid" role="group" aria-label="Payment method">
            {PAYMENT_METHOD_OPTIONS.map((opt) => {
              const selected = paymentMethod === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPaymentMethod(opt.value)}
                  className={`payment-choice-card ${selected ? 'payment-choice-card--active' : ''}`}
                >
                  <div className="payment-choice-card__top">
                    <strong>{opt.label}</strong>
                    <span className="payment-choice-card__badge">{opt.badge}</span>
                  </div>
                  <span>{opt.hint}</span>
                </button>
              );
            })}
          </div>
          <p className="payment-checkout-note" role="status">
            {selectedPaymentOption.checkoutNote}
          </p>
          {isAuthenticated && paymentMethod !== user?.defaultPaymentMethod && (
            <button
              type="button"
              role="switch"
              aria-checked={savePaymentDefault}
              onClick={() => setSavePaymentDefault((v) => !v)}
              className={`browse-pill-chip ${savePaymentDefault ? 'browse-pill-chip--active' : ''}`}
              style={{ marginTop: '0.55rem' }}
            >
              {savePaymentDefault
                ? `Saving ${selectedPaymentOption.shortLabel} as default`
                : `Save ${selectedPaymentOption.shortLabel} as my default`}
            </button>
          )}
        </div>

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
          {fulfillmentType === 'DELIVERY' && (
            <p className="cart-summary-row">
              <span>Delivery fee</span>
              <span className="tabular-nums">
                {deliveryFee > 0 ? formatCurrency(deliveryFee) : 'Free'}
              </span>
            </p>
          )}
          <p className="cart-summary-row">
            <span>Payment</span>
            <span>
              {selectedPaymentOption.label} ({selectedPaymentOption.badge})
            </span>
          </p>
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
            ? t('cartPlacingOrder')
            : isQuotaReached
              ? 'Kitchen monthly limit reached'
              : isTodayAfterCutoff
                ? 'Switch date to pre-order'
                : isAuthenticated
                  ? `${t('cartPlaceOrder')} · ${formatCurrency(liveTotal)}`
                  : t('cartSignInToOrder')}
        </button>
      </form>

      {renderSavedTiffinsSection()}
    </div>
  );
}

export default CartPage;
