import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import orderApi from '../api/order.api';
import OrderStatusBadge from '../components/order/OrderStatusBadge.jsx';
import { canCustomerCancel } from '../utils/orderStatus';
import { formatCurrency, formatDate } from '../utils/format';

const TRACKER_STEPS = [
  { key: 'PLACED', label: 'Order placed' },
  { key: 'ACCEPTED', label: 'Accepted by kitchen' },
  { key: 'COOKING', label: 'Cooking now' },
  { key: 'READY', label: 'Ready for pickup / delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
];

const ACTIVE_STATUSES = ['PLACED', 'ACCEPTED', 'COOKING', 'READY'];

function getTrackerHeadline(status) {
  switch (status) {
    case 'PLACED':
      return 'Order sent to the kitchen';
    case 'ACCEPTED':
      return 'Kitchen accepted your order';
    case 'COOKING':
      return 'Your food is simmering';
    case 'READY':
      return 'Packed and ready';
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

function SimmeringPotSvg({ isActive }) {
  return (
    <svg
      width="112"
      height="104"
      viewBox="0 0 112 104"
      fill="none"
      className={`pot-svg ${isActive ? 'pot-svg--active' : ''}`}
      aria-hidden="true"
    >
      {/* Steam wisps */}
      <path
        className="pot-steam"
        d="M42 26C39 20 44 15 41 10"
        stroke="#F6EAD7"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        className="pot-steam pot-steam--delay"
        d="M68 26C65 20 70 15 67 10"
        stroke="#F6EAD7"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Pot lid & handle */}
      <line x1="48" y1="30" x2="64" y2="30" stroke="#FFFBF5" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="22" y1="38" x2="90" y2="38" stroke="#FFFBF5" strokeWidth="3.5" strokeLinecap="round" />
      {/* Pot handles */}
      <line x1="15" y1="51" x2="27" y2="51" stroke="#FFFBF5" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="85" y1="51" x2="97" y2="51" stroke="#FFFBF5" strokeWidth="3.5" strokeLinecap="round" />
      {/* Pot body */}
      <path
        d="M27 45H85V74C85 83.9411 76.9411 92 67 92H45C35.0589 92 27 83.9411 27 74V45Z"
        fill="#E5A93C"
        stroke="#FFFBF5"
        strokeWidth="3.5"
      />
    </svg>
  );
}

function OrderDetailPage() {
  const { orderId } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await orderApi.getOrder(orderId);
      setOrder(data);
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
  }, [orderId]);

  useEffect(() => {
    load(false);
  }, [load]);

  // Poll every 8s while the order is active
  useEffect(() => {
    if (!order || !ACTIVE_STATUSES.includes(order.status)) return;
    const timer = setInterval(() => {
      load(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [order, load]);

  async function handleCancel() {
    setCancelling(true);
    setError('');
    try {
      const updated = await orderApi.cancelOrder(orderId);
      setOrder(updated);
      setConfirmingCancel(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel this order.');
    } finally {
      setCancelling(false);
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

  const activeIdx = TRACKER_STEPS.findIndex((s) => s.key === order.status);
  const isTerminalNegative = order.status === 'CANCELLED' || order.status === 'REJECTED';
  const menuLink = order.cafe?.slug
    ? `/cafe/${order.cafe.slug}`
    : order.cafe?.id
      ? `/cafes/${order.cafe.id}`
      : '/orders';

  return (
    <div className="container storefront" style={{ maxWidth: 680 }}>
      <div className="section-header" style={{ marginBottom: '1rem' }}>
        <Link to="/orders" className="text-link">
          ← Your orders
        </Link>
        <Link to={menuLink} className="text-link">
          Back to {order.cafe?.name || 'menu'}
        </Link>
      </div>

      {/* Live simmering-pot tracker */}
      <section className="tracker-card">
        <div className="tracker-card__top">
          <span className="tracker-card__number tabular-nums">Order #{order.orderNumber}</span>
          <button type="button" className="tracker-card__refresh" onClick={() => load(true)}>
            Refresh status
          </button>
        </div>

        <h1 className="tracker-card__headline">{getTrackerHeadline(order.status)}</h1>

        {!isTerminalNegative && (
          <>
            <div className="tracker-card__pot">
              <SimmeringPotSvg isActive={ACTIVE_STATUSES.includes(order.status)} />
            </div>

            <ol className="tracker-steps">
              {TRACKER_STEPS.map((step, index) => {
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
          </>
        )}

        {isTerminalNegative && (
          <p className="tracker-card__note">
            This order was {order.status.toLowerCase()}. Any plate stock has been returned to{' '}
            {order.cafe?.name}.
          </p>
        )}
      </section>

      {/* Receipt summary */}
      <section className="receipt-card">
        <div className="section-header">
          <h2>{order.cafe?.name}</h2>
          <OrderStatusBadge status={order.status} />
        </div>

        <p className="cafe-card__meta">
          Placed {formatDate(order.createdAt)} ·{' '}
          {order.fulfillmentType === 'DELIVERY' ? 'Delivery' : 'Pickup'}
        </p>

        {order.deliveryAddress && <p>Delivering to: {order.deliveryAddress}</p>}
        {order.notes && <p>Note: {order.notes}</p>}

        <div className="cart-lines" style={{ marginTop: '1rem' }}>
          {order.items.map((item) => (
            <div key={item.id} className="cart-line">
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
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
              </div>
            </div>
          ))}
        </div>

        {order.discountAmount > 0 && (
          <p className="cart-summary" style={{ fontSize: '0.95rem', marginTop: '0.75rem' }}>
            <span>Promo discount ({order.promoCode})</span>
            <strong className="tabular-nums">-{formatCurrency(order.discountAmount)}</strong>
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

        {canCustomerCancel(order.status) && (
          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {confirmingCancel ? (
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
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default OrderDetailPage;
