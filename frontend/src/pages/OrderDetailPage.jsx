import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import orderApi from '../api/order.api';
import discoveryApi from '../api/discovery.api';
import cafeApi from '../api/cafe.api';
import driverApi from '../api/driver.api';
import useAuth from '../hooks/useAuth';
import useCart from '../hooks/useCart';
import { useSocket } from '../context/SocketContext.jsx';
import OrderStatusBadge from '../components/order/OrderStatusBadge.jsx';
import OrderChatPanel from '../components/chat/OrderChatPanel.jsx';
import StarRating from '../components/common/StarRating.jsx';

const LiveDeliveryMap = lazy(() => import('../components/order/LiveDeliveryMap.jsx'));
import { emitOrderReadyAlert } from '../components/order/OrderNotificationWatcher.jsx';
import { canCustomerCancel } from '../utils/orderStatus';
import { formatCurrency, formatDate } from '../utils/format';
import { resolveMediaUrl } from '../utils/safeUrl';
import { formatCustomizationSummary, buildReorderCartItems } from '../utils/storefront';
import {
  formatPaymentMethod,
  formatPaymentStatus,
  getPaymentStatusTone,
} from '../utils/savedDetails';

const PICKUP_TRACKER_STEPS = [
  { key: 'PLACED', label: 'Order placed' },
  { key: 'ACCEPTED', label: 'Accepted by kitchen' },
  { key: 'COOKING', label: 'Cooking now' },
  { key: 'READY', label: 'Ready for pickup' },
  { key: 'DELIVERED', label: 'Delivered' },
];

const DELIVERY_TRACKER_STEPS = [
  { key: 'PLACED', label: 'Order placed' },
  { key: 'ACCEPTED', label: 'Accepted by kitchen' },
  { key: 'COOKING', label: 'Cooking now' },
  { key: 'READY', label: 'Ready for delivery' },
  { key: 'ASSIGNED', label: 'Driver assigned' },
  { key: 'PICKED_UP', label: 'Picked up · On the way' },
  { key: 'DELIVERED', label: 'Delivered' },
];

const ACTIVE_STATUSES = ['PLACED', 'ACCEPTED', 'COOKING', 'READY', 'ASSIGNED', 'PICKED_UP'];
const QUICK_REVIEW_TAGS = ['Tasty', 'On time', 'Good portion'];

const POT_FILL_BY_STATUS = {
  PLACED: 18,
  ACCEPTED: 35,
  COOKING: 58,
  READY: 76,
  ASSIGNED: 84,
  PICKED_UP: 94,
  DELIVERED: 100,
  CANCELLED: 0,
  REJECTED: 0,
};

function getTrackerHeadline(status) {
  switch (status) {
    case 'PLACED':
      return 'Order sent to the kitchen';
    case 'ACCEPTED':
      return 'Kitchen accepted your order';
    case 'COOKING':
      return 'Your food is simmering';
    case 'READY':
      return 'Packed and ready!';
    case 'ASSIGNED':
      return 'Driver is heading to the kitchen';
    case 'PICKED_UP':
      return 'Driver picked up your meal — on the way!';
    case 'DELIVERED':
      return 'Enjoy your meal';
    case 'CANCELLED':
      return 'Order cancelled';
    case 'REJECTED':
      return 'Order declined by kitchen';
    default:
      return 'Order update';
  }
}

function SimmeringPotSvg({ status }) {
  const isActive = ACTIVE_STATUSES.includes(status);
  const isNegative = status === 'CANCELLED' || status === 'REJECTED';
  const fillPercent = POT_FILL_BY_STATUS[status] ?? 20;
  // Pot cavity interior spans y=46 to y=90 (height 44px)
  const fillHeight = Math.round((44 * fillPercent) / 100);
  const fillY = 90 - fillHeight;

  return (
    <div className="pot-meter">
      <svg
        width="126"
        height="112"
        viewBox="0 0 112 104"
        fill="none"
        className={`pot-svg ${isActive ? 'pot-svg--active' : ''} ${
          status === 'COOKING' || status === 'READY' ? 'pot-svg--boiling' : ''
        }`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id="pot-interior-clip">
            <path d="M29 47H83V74C83 82.8366 75.8366 90 67 90H45C36.1634 90 29 82.8366 29 74V47Z" />
          </clipPath>
        </defs>

        {/* Steam wisps */}
        {!isNegative && (
          <>
            <path
              className="pot-steam"
              d="M42 26C39 20 44 15 41 10"
              stroke="#F6EAD7"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              className="pot-steam pot-steam--delay"
              d="M56 24C53 18 58 13 55 8"
              stroke="#F6EAD7"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              className="pot-steam"
              d="M70 26C67 20 72 15 69 10"
              stroke="#F6EAD7"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Pot lid & handle */}
        <line x1="48" y1="30" x2="64" y2="30" stroke="#FFFBF5" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="22" y1="38" x2="90" y2="38" stroke="#FFFBF5" strokeWidth="3.5" strokeLinecap="round" />
        {/* Pot handles */}
        <line x1="15" y1="51" x2="27" y2="51" stroke="#FFFBF5" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="85" y1="51" x2="97" y2="51" stroke="#FFFBF5" strokeWidth="3.5" strokeLinecap="round" />

        {/* Pot interior backdrop */}
        <path
          d="M27 45H85V74C85 83.9411 76.9411 92 67 92H45C35.0589 92 27 83.9411 27 74V45Z"
          fill={isNegative ? '#3A3A38' : '#0E2922'}
        />

        {/* Animated rising pot fill */}
        <g clipPath="url(#pot-interior-clip)">
          <rect
            x="27"
            y={fillY}
            width="58"
            height={fillHeight + 2}
            fill={status === 'READY' || status === 'DELIVERED' ? '#F0B951' : '#E5A93C'}
            className="pot-fill-rect"
          />
          {fillPercent > 0 && (
            <ellipse
              cx="56"
              cy={fillY}
              rx="29"
              ry="3"
              fill="#FBE4A8"
              opacity="0.7"
              className="pot-fill-surface"
            />
          )}
          {(status === 'COOKING' || status === 'READY') && (
            <>
              <circle cx="44" cy={Math.max(54, fillY + 10)} r="2.5" fill="#FFF7E2" className="pot-bubble" />
              <circle
                cx="64"
                cy={Math.max(58, fillY + 16)}
                r="2"
                fill="#FFF7E2"
                className="pot-bubble pot-bubble--delay"
              />
            </>
          )}
        </g>

        {/* Pot outer stroke */}
        <path
          d="M27 45H85V74C85 83.9411 76.9411 92 67 92H45C35.0589 92 27 83.9411 27 74V45Z"
          stroke="#FFFBF5"
          strokeWidth="3.5"
        />
      </svg>
      <span className="pot-meter__pct tabular-nums">
        {isNegative ? status : `${fillPercent}% prepared`}
      </span>
    </div>
  );
}

function OrderDetailPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { replaceCartWithReorder } = useCart();
  const { socket, unreadByOrder } = useSocket();

  const [order, setOrder] = useState(null);
  const [liveDriverLoc, setLiveDriverLoc] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [reorderNotice, setReorderNotice] = useState('');
  const [respondingFee, setRespondingFee] = useState(false);

  // Browser notification permission state
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Post-delivery rating & quick tags
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState(['Tasty']);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const [editingReview, setEditingReview] = useState(false);

  const prevStatusRef = useRef(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const data = await orderApi.getOrder(orderId);
        if (prevStatusRef.current && prevStatusRef.current !== 'READY' && data.status === 'READY') {
          emitOrderReadyAlert(data);
        }
        prevStatusRef.current = data.status;
        setOrder(data);

        if (data.review && !silent) {
          setRating(data.review.rating);
          setSelectedTags(data.review.tags || []);
          setComment(data.review.comment || '');
        }
      } catch (err) {
        setError(
          err.response?.status === 404
            ? 'Order not found.'
            : err.response?.status === 403
              ? "You don't have access to this order."
              : 'Could not load this order.'
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [orderId]
  );

  useEffect(() => {
    prevStatusRef.current = null;
    load(false);
  }, [load]);

  // Real-time Socket.IO room for live order status and driver location updates
  useEffect(() => {
    if (!socket || !orderId) return undefined;

    socket.emit('order:join', { orderId });

    function handleOrderStatus(payload) {
      if (payload?.orderId === orderId) {
        load(true);
      }
    }

    function handleDriverLocation(payload) {
      if (payload?.orderId === orderId && payload.lat != null && payload.lng != null) {
        setLiveDriverLoc({
          lat: payload.lat,
          lng: payload.lng,
          updatedAt: payload.updatedAt,
        });
      }
    }

    socket.on('order:status', handleOrderStatus);
    socket.on('driver:location', handleDriverLocation);
    return () => {
      socket.emit('order:leave', { orderId });
      socket.off('order:status', handleOrderStatus);
      socket.off('driver:location', handleDriverLocation);
    };
  }, [socket, orderId, load]);

  // Fallback polling while active (longer interval now that Socket.IO pushes live updates)
  useEffect(() => {
    if (!order || !ACTIVE_STATUSES.includes(order.status)) return;
    const timer = setInterval(() => {
      load(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [order, load]);

  async function handleEnableNotifications() {
    if (!('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      // ignore permission prompt error
    }
  }

  async function handleCancel() {
    setCancelling(true);
    setError('');
    try {
      const updated = await orderApi.cancelOrder(orderId);
      prevStatusRef.current = updated.status;
      setOrder(updated);
      setConfirmingCancel(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel this order.');
    } finally {
      setCancelling(false);
    }
  }

  async function handleConfirmCashPaid() {
    setConfirmingPayment(true);
    setError('');
    try {
      const updated = await orderApi.confirmPaymentCollected(orderId);
      setOrder((prev) => (prev ? { ...prev, ...updated } : updated));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not confirm payment collection.');
    } finally {
      setConfirmingPayment(false);
    }
  }

  async function handleReorder() {
    if (!order?.cafe?.id) return;
    setReordering(true);
    setReorderNotice('');
    setError('');
    try {
      const profile = await discoveryApi.getCafeProfile(order.cafe.id);
      const { cartItems, skippedNames } = buildReorderCartItems(order, profile.menu || []);
      if (cartItems.length === 0) {
        setReorderNotice('None of the dishes from this order are currently in stock.');
        return;
      }
      replaceCartWithReorder(
        {
          id: profile.cafe.id,
          name: profile.cafe.name,
          slug: profile.cafe.slug,
        },
        cartItems
      );
      if (skippedNames.length > 0) {
        navigate('/cart', {
          state: { notice: `Unavailable items skipped: ${skippedNames.join(', ')}` },
        });
      } else {
        navigate('/cart');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load kitchen menu for reorder.');
    } finally {
      setReordering(false);
    }
  }

  async function handleRespondProposedFee(decision) {
    setRespondingFee(true);
    setError('');
    try {
      await driverApi.respondToProposedFee(orderId, decision);
      await load(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update delivery fee proposal.');
    } finally {
      setRespondingFee(false);
    }
  }

  function toggleTag(tag) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleOrderReviewSubmit(e) {
    e.preventDefault();
    if (!order?.cafe?.id) return;
    setSubmittingReview(true);
    setReviewError('');
    setReviewNotice('');
    try {
      const saved = await cafeApi.submitCafeReview(order.cafe.id, {
        orderId: order.id,
        rating,
        servingRating: rating,
        tags: selectedTags,
        comment: comment.trim() || undefined,
      });
      setOrder((prev) => (prev ? { ...prev, review: saved.review } : prev));
      setEditingReview(false);
      setReviewNotice('Thanks for rating your order!');
    } catch (err) {
      const details = err.response?.data?.details;
      setReviewError(details?.[0]?.message || err.response?.data?.message || 'Could not save rating.');
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) return <p className="container storefront">Loading order…</p>;

  if (error && !order) {
    return (
      <div className="container storefront">
        <p role="alert" className="form-error">
          {error}
        </p>
        <Link to="/orders">← Your orders</Link>
      </div>
    );
  }

  const trackerSteps =
    order.fulfillmentType === 'DELIVERY' ? DELIVERY_TRACKER_STEPS : PICKUP_TRACKER_STEPS;
  const activeIdx = trackerSteps.findIndex((s) => s.key === order.status);
  const isTerminalNegative = order.status === 'CANCELLED' || order.status === 'REJECTED';
  const menuLink = order.cafe?.slug
    ? `/cafe/${order.cafe.slug}`
    : order.cafe?.id
      ? `/cafes/${order.cafe.id}`
      : '/orders';
  const existingReview = order.review;
  const showReviewForm = order.status === 'DELIVERED' && (!existingReview || editingReview);

  return (
    <div className="container storefront">
      <div className="section-header" style={{ marginBottom: '1rem' }}>
        <Link to="/orders" className="text-link">
          ← Your orders
        </Link>
        <Link to={menuLink} className="text-link">
          Back to {order.cafe?.name || 'menu'}
        </Link>
      </div>

      {order.status === 'READY' && (
        <div className="ready-banner" role="status" aria-live="polite">
          <strong>Your order #{order.orderNumber} is Ready!</strong>
          <span>
            {order.fulfillmentType === 'DELIVERY'
              ? `${order.cafe?.name || 'The kitchen'} has packed your meal for delivery.`
              : `${order.cafe?.name || 'The kitchen'} has your order hot and ready for pickup.`}
          </span>
        </div>
      )}

      <div className="order-detail-layout">
        {/* Live simmering pot-fill tracker */}
        <section className="tracker-card">
          <div className="tracker-card__top">
            <span className="tracker-card__number tabular-nums">Order #{order.orderNumber}</span>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              {ACTIVE_STATUSES.includes(order.status) && notifPermission === 'default' && (
                <button
                  type="button"
                  className="tracker-card__refresh"
                  onClick={handleEnableNotifications}
                >
                  Enable Ready alerts
                </button>
              )}
              <button type="button" className="tracker-card__refresh" onClick={() => load(true)}>
                Refresh status
              </button>
            </div>
          </div>

          <h1 className="tracker-card__headline">{getTrackerHeadline(order.status)}</h1>

          <div className="tracker-card__pot">
            <SimmeringPotSvg status={order.status} />
          </div>

          {!isTerminalNegative ? (
            <ol className="tracker-steps">
              {trackerSteps.map((step, index) => {
                let state = 'next';
                let stateLabel = 'Next';
                if (activeIdx > index || order.status === 'DELIVERED') {
                  state = 'done';
                  stateLabel = 'Done';
                } else if (activeIdx === index) {
                  state = 'now';
                  stateLabel = 'Now';
                }

                const stepLabel =
                  step.key === 'ACCEPTED' && order.cafe?.ownerName
                    ? `Accepted by ${order.cafe.ownerName}`
                    : step.key === 'READY'
                      ? order.fulfillmentType === 'DELIVERY'
                        ? 'Ready for delivery'
                        : 'Ready for pickup'
                      : step.label;

                return (
                  <li key={step.key} className={`tracker-step tracker-step--${state}`}>
                    <span>{stepLabel}</span>
                    <strong>{stateLabel}</strong>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="tracker-negative-box" role="status">
              <strong>
                {order.status === 'REJECTED' ? 'Declined by kitchen' : 'Order cancelled'}
              </strong>
              <p className="tracker-card__note" style={{ margin: '4px 0 0' }}>
                This order was {order.status.toLowerCase()}. All plate stock has been returned to{' '}
                {order.cafe?.name}.
              </p>
            </div>
          )}
        </section>

        {/* Right column: Receipt summary + Post-delivery rating */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <section className="receipt-card">
            <div className="section-header">
              <h2>{order.cafe?.name}</h2>
              <OrderStatusBadge status={order.status} />
            </div>

            <p className="cafe-card__meta">
              Placed {formatDate(order.createdAt)} ·{' '}
              {order.fulfillmentType === 'DELIVERY' ? 'Delivery' : 'Pickup'}
              {order.scheduledDate ? ` · For ${order.scheduledDate}` : ''}
              {order.deliverySlot ? ` (${order.deliverySlot})` : ''}
            </p>

            <div className="payment-receipt-strip" role="region" aria-label="Payment details">
              <div className="payment-receipt-strip__main">
                <div className="payment-receipt-strip__top">
                  <strong>{formatPaymentMethod(order.paymentMethod)}</strong>
                  <span
                    className={`payment-status-pill payment-status-pill--${getPaymentStatusTone(
                      order.paymentStatus
                    )}`}
                  >
                    {formatPaymentStatus(order.paymentStatus, order.paymentMethod)}
                  </span>
                </div>
                <p className="cafe-card__meta" style={{ margin: '4px 0 0' }}>
                  {order.paymentProvider ? `Provider: ${order.paymentProvider}` : 'Standard checkout'}
                  {order.paymentReference ? (
                    <>
                      {' '}· Ref: <span className="mono">{order.paymentReference}</span>
                    </>
                  ) : null}
                  {order.paidAt ? ` · Paid ${formatDate(order.paidAt)}` : ''}
                </p>
              </div>
              {order.paymentMethod === 'CASH_ON_DELIVERY' &&
                String(order.paymentStatus || 'PENDING').toUpperCase() !== 'PAID' &&
                order.status !== 'CANCELLED' &&
                order.status !== 'REJECTED' &&
                (user?.role === 'CAFE_OWNER' || user?.role === 'SUPER_ADMIN') && (
                  <button
                    type="button"
                    className="btn-forest btn-compact"
                    disabled={confirmingPayment}
                    onClick={handleConfirmCashPaid}
                  >
                    {confirmingPayment ? 'Confirming…' : 'Mark cash collected'}
                  </button>
                )}
            </div>

            {order.deliveryAddress && <p>Delivering to: {order.deliveryAddress}</p>}
            {order.deliveryNote && <p className="cafe-card__meta">Delivery note: {order.deliveryNote}</p>}
            {order.notes && <p>Note: {order.notes}</p>}

            {order.delivery?.driver && (
              <div className="driver-info-card" role="region" aria-label="Delivery driver details">
                <div className="section-header" style={{ marginBottom: '4px' }}>
                  <strong>Delivery driver: {order.delivery.driver.name}</strong>
                  <OrderStatusBadge status={order.delivery.status} />
                </div>
                <p className="cafe-card__meta" style={{ margin: 0 }}>
                  Vehicle: {order.delivery.driver.vehicleType || 'Vehicle'} · Plate{' '}
                  {order.delivery.driver.plateNumber || 'N/A'}
                  {order.delivery.driver.phone ? ` · Phone: ${order.delivery.driver.phone}` : ''}
                </p>
                {(liveDriverLoc ||
                  (order.delivery.driver.lastLat != null &&
                    order.delivery.driver.lastLng != null)) && (
                  <>
                    <p className="cafe-card__meta" style={{ margin: '4px 0 0' }}>
                      Live location:{' '}
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${
                          liveDriverLoc?.lat ?? order.delivery.driver.lastLat
                        }&mlon=${liveDriverLoc?.lng ?? order.delivery.driver.lastLng}#map=16/${
                          liveDriverLoc?.lat ?? order.delivery.driver.lastLat
                        }/${liveDriverLoc?.lng ?? order.delivery.driver.lastLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-link tabular-nums"
                      >
                        {Number(liveDriverLoc?.lat ?? order.delivery.driver.lastLat).toFixed(4)},{' '}
                        {Number(liveDriverLoc?.lng ?? order.delivery.driver.lastLng).toFixed(4)} (Open
                        in OpenStreetMap)
                      </a>
                    </p>
                    <Suspense
                      fallback={
                        <div className="lazy-scene-skeleton" style={{ height: 210, marginTop: 8 }}>
                          Loading live delivery map…
                        </div>
                      }
                    >
                      <LiveDeliveryMap
                        driverLat={liveDriverLoc?.lat ?? order.delivery.driver.lastLat}
                        driverLng={liveDriverLoc?.lng ?? order.delivery.driver.lastLng}
                        driverName={order.delivery.driver.name}
                        deliveryLat={order.deliveryLat}
                        deliveryLng={order.deliveryLng}
                      />
                    </Suspense>
                  </>
                )}
                {order.delivery.feeStatus === 'PROPOSED' && order.delivery.proposedFee != null && (
                  <div className="driver-fee-proposal" style={{ marginTop: '8px' }}>
                    <p style={{ margin: '0 0 6px' }}>
                      Driver proposed a delivery fee of{' '}
                      <strong>{formatCurrency(order.delivery.proposedFee)}</strong> (current:{' '}
                      {formatCurrency(order.delivery.deliveryFee)}).
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-forest btn-compact"
                        disabled={respondingFee}
                        onClick={() => handleRespondProposedFee('ACCEPT')}
                      >
                        Accept fee
                      </button>
                      <button
                        type="button"
                        className="button--secondary btn-compact"
                        disabled={respondingFee}
                        onClick={() => handleRespondProposedFee('REJECT')}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="cart-lines" style={{ marginTop: '1rem' }}>
              {order.items.map((item) => {
                const customSummary = formatCustomizationSummary(item.customizations);
                return (
                  <div key={item.id} className="cart-line">
                    {item.imageUrl && (
                      <img
                        src={resolveMediaUrl(item.imageUrl)}
                        alt={item.name}
                        className="cart-line__image"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <div className="cart-line__body">
                      <div className="cart-line__header">
                        <span>
                          {item.quantity} × {item.name}
                        </span>
                        <strong className="tabular-nums">{formatCurrency(item.lineTotal)}</strong>
                      </div>
                      {customSummary && <p className="cart-line__custom">{customSummary}</p>}
                    </div>
                  </div>
                );
              })}
            </div>

            {order.discountAmount > 0 && (
              <p className="cart-summary" style={{ fontSize: '0.95rem', marginTop: '0.75rem' }}>
                <span>Promo discount ({order.promoCode})</span>
                <strong className="tabular-nums">-{formatCurrency(order.discountAmount)}</strong>
              </p>
            )}

            {order.deliveryFee > 0 && (
              <p className="cart-summary" style={{ fontSize: '0.95rem', marginTop: '0.5rem' }}>
                <span>Delivery fee</span>
                <strong className="tabular-nums">{formatCurrency(order.deliveryFee)}</strong>
              </p>
            )}

            <p className="cart-summary">
              <span>Total</span>
              <strong className="tabular-nums">{formatCurrency(order.total)}</strong>
            </p>

            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {reorderNotice && (
              <p role="status" className="form-error">
                {reorderNotice}
              </p>
            )}

            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setChatOpen((prev) => !prev)}
              >
                {chatOpen ? 'Hide chat' : 'Message kitchen / driver'}
                {unreadByOrder[order.id] > 0 && (
                  <span className="topbar-badge tabular-nums" style={{ marginLeft: '6px' }}>
                    {unreadByOrder[order.id]}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="btn-forest"
                disabled={reordering}
                onClick={handleReorder}
              >
                {reordering ? 'Adding to tiffin…' : 'Order again'}
              </button>

              {canCustomerCancel(order.status) &&
                (confirmingCancel ? (
                  <>
                    <button
                      type="button"
                      className="button--danger"
                      onClick={handleCancel}
                      disabled={cancelling}
                    >
                      {cancelling ? 'Cancelling…' : 'Confirm cancel order'}
                    </button>
                    <button
                      type="button"
                      className="button--secondary"
                      onClick={() => setConfirmingCancel(false)}
                    >
                      Keep order
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="button--danger"
                    onClick={() => setConfirmingCancel(true)}
                  >
                    Cancel order
                  </button>
                ))}
            </div>
          </section>

          {chatOpen && (
            <OrderChatPanel
              orderId={order.id}
              title={`Chat · Order #${order.orderNumber}`}
              onClose={() => setChatOpen(false)}
            />
          )}

          {/* Post-delivery 1–5 star rating with quick tags */}
          {order.status === 'DELIVERED' && (
            <section className="receipt-card" aria-label="Rate your delivered order">
              <div className="section-header">
                <h2 style={{ margin: 0 }}>
                  {existingReview && !editingReview ? 'Your order rating' : 'How was your meal?'}
                </h2>
                {existingReview && !editingReview && (
                  <button
                    type="button"
                    className="button--secondary btn-compact"
                    onClick={() => setEditingReview(true)}
                  >
                    Edit
                  </button>
                )}
              </div>

              {reviewNotice && <p className="form-notice">{reviewNotice}</p>}

              {showReviewForm ? (
                <form onSubmit={handleOrderReviewSubmit} style={{ marginTop: '0.75rem' }}>
                  <label htmlFor="order-star-rating">Rate {order.cafe?.name}</label>
                  <StarRating id="order-star-rating" value={rating} onChange={setRating} />

                  <div style={{ marginTop: '0.75rem' }}>
                    <span className="dish-customiser__label">Quick tags</span>
                    <div className="quick-tag-row" role="group" aria-label="Quick review tags">
                      {QUICK_REVIEW_TAGS.map((tag) => {
                        const active = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleTag(tag)}
                            className={`custom-chip ${active ? 'custom-chip--active' : ''}`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label htmlFor="order-review-comment">Comment (optional)</label>
                  <textarea
                    id="order-review-comment"
                    rows={2}
                    placeholder="Share how your meal tasted and arrived…"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />

                  {reviewError && (
                    <p role="alert" className="form-error">
                      {reviewError}
                    </p>
                  )}

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button type="submit" disabled={submittingReview} className="btn-forest">
                      {submittingReview ? 'Saving…' : 'Submit rating'}
                    </button>
                    {editingReview && (
                      <button
                        type="button"
                        className="button--secondary"
                        onClick={() => setEditingReview(false)}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div style={{ marginTop: '0.75rem' }}>
                  <p className="tabular-nums" style={{ margin: '0 0 0.5rem', fontWeight: 700 }}>
                    ★ {existingReview.rating}/5
                  </p>
                  {existingReview.tags?.length > 0 && (
                    <div className="quick-tag-row">
                      {existingReview.tags.map((tag) => (
                        <span key={tag} className="review-quick-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  {existingReview.comment && (
                    <p className="review-item__comment" style={{ marginTop: '0.5rem' }}>
                      {existingReview.comment}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default OrderDetailPage;
