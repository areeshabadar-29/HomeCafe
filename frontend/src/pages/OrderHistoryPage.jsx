import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import orderApi from '../api/order.api';
import discoveryApi from '../api/discovery.api';
import communityApi from '../api/community.api';
import useCart from '../hooks/useCart';
import { useSocket } from '../context/SocketContext.jsx';
import OrderStatusBadge from '../components/order/OrderStatusBadge.jsx';
import { ListRowSkeleton } from '../components/common/ListState.jsx';
import { formatCurrency, formatDate } from '../utils/format';
import { buildReorderCartItems } from '../utils/storefront';

function OrderHistoryPage() {
  const navigate = useNavigate();
  const { replaceCartWithReorder } = useCart();
  const { unreadByOrder } = useSocket();

  const [orders, setOrders] = useState([]);
  const [tiffinPasses, setTiffinPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [passNotice, setPassNotice] = useState('');
  const [busyPassId, setBusyPassId] = useState(null);
  const [reorderingId, setReorderingId] = useState(null);

  useEffect(() => {
    Promise.all([
      orderApi.listMyOrders(),
      communityApi.listMyTiffinPasses().catch(() => []),
    ])
      .then(([ordersList, passesList]) => {
        setOrders(ordersList);
        setTiffinPasses(passesList || []);
      })
      .catch(() => setError('Could not load your orders.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSkipTomorrow(passId) {
    setBusyPassId(passId);
    setError('');
    setPassNotice('');
    try {
      const updated = await communityApi.skipTomorrow(passId);
      setTiffinPasses((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setPassNotice(
        `Tomorrow skipped on ${updated.cafe?.name || 'your pass'} — all ${updated.remainingMeals} meal credits rolled forward!`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not skip tomorrow.');
    } finally {
      setBusyPassId(null);
    }
  }

  async function handleRedeemCredit(passId) {
    setBusyPassId(passId);
    setError('');
    setPassNotice('');
    try {
      const updated = await communityApi.redeemMealCredit(passId);
      setTiffinPasses((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setPassNotice(
        `1 meal credit redeemed from ${updated.cafe?.name || 'your pass'} (${updated.remainingMeals} left).`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not redeem meal credit.');
    } finally {
      setBusyPassId(null);
    }
  }

  async function handleTogglePassStatus(pass) {
    setBusyPassId(pass.id);
    setError('');
    setPassNotice('');
    const nextStatus = pass.status === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
    try {
      const updated = await communityApi.updateTiffinPassStatus(pass.id, nextStatus);
      setTiffinPasses((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setPassNotice(
        nextStatus === 'PAUSED' ? 'Tiffin pass paused.' : 'Tiffin pass resumed.'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update pass status.');
    } finally {
      setBusyPassId(null);
    }
  }

  async function handleReorder(order) {
    if (!order?.cafe?.id) return;
    setReorderingId(order.id);
    setError('');
    try {
      const profile = await discoveryApi.getCafeProfile(order.cafe.id);
      const { cartItems, skippedNames } = buildReorderCartItems(order, profile.menu || []);
      if (cartItems.length === 0) {
        setError(`None of the items from Order #${order.orderNumber} are available right now.`);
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
      setReorderingId(null);
    }
  }

  return (
    <div className="container storefront" style={{ maxWidth: 880 }}>
      <div className="section-header">
        <h1>Your orders</h1>
        <Link to="/browse" className="text-link">
          Browse kitchens →
        </Link>
      </div>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {passNotice && (
        <p role="status" className="form-notice">
          {passNotice}
        </p>
      )}

      {tiffinPasses.length > 0 && (
        <section className="tiffin-passes-section" aria-label="My Student Tiffin Passes">
          <div className="section-header" style={{ marginBottom: '0.65rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>
              My Student Tiffin Passes ({tiffinPasses.length})
            </h2>
          </div>
          <div className="tiffin-pass-grid">
            {tiffinPasses.map((pass) => {
              const pct = Math.round((pass.remainingMeals / Math.max(1, pass.totalMeals)) * 100);
              return (
                <article key={pass.id} className="panel-card tiffin-pass-card">
                  <div className="section-header" style={{ marginBottom: '4px' }}>
                    <strong>{pass.cafe?.name || 'Home Kitchen'}</strong>
                    <span
                      className={`payment-status-pill payment-status-pill--${
                        pass.status === 'ACTIVE'
                          ? 'paid'
                          : pass.status === 'PAUSED'
                            ? 'pending'
                            : 'refunded'
                      }`}
                    >
                      {pass.status}
                    </span>
                  </div>
                  <p className="cafe-card__meta" style={{ margin: '0 0 8px' }}>
                    {pass.planLabel} · {pass.mealSlot === 'DINNER' ? 'Dinner' : 'Lunch'} · Saved{' '}
                    {pass.discountPercent}%
                  </p>
                  <div className="tiffin-credits-bar">
                    <div className="tiffin-credits-bar__fill" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="cafe-card__meta tabular-nums" style={{ margin: '6px 0 10px' }}>
                    <strong>{pass.remainingMeals}</strong> of {pass.totalMeals} meal credits left
                    {pass.nextDeliveryDate ? ` · Next: ${pass.nextDeliveryDate}` : ''}
                    {pass.isTomorrowSkipped ? ' · Tomorrow skipped' : ''}
                  </p>
                  {pass.status !== 'COMPLETED' && pass.status !== 'CANCELLED' && (
                    <div className="tiffin-pass-card__actions">
                      <button
                        type="button"
                        className="btn-forest btn-compact"
                        disabled={
                          busyPassId === pass.id ||
                          pass.status !== 'ACTIVE' ||
                          pass.isTomorrowSkipped ||
                          pass.remainingMeals <= 0
                        }
                        onClick={() => handleSkipTomorrow(pass.id)}
                      >
                        {pass.isTomorrowSkipped ? 'Tomorrow skipped ✓' : 'Skip tomorrow (roll credit)'}
                      </button>
                      <button
                        type="button"
                        className="button--secondary btn-compact"
                        disabled={
                          busyPassId === pass.id ||
                          pass.status !== 'ACTIVE' ||
                          pass.remainingMeals <= 0
                        }
                        onClick={() => handleRedeemCredit(pass.id)}
                      >
                        Use 1 meal credit
                      </button>
                      <button
                        type="button"
                        className="button--secondary btn-compact"
                        disabled={busyPassId === pass.id}
                        onClick={() => handleTogglePassStatus(pass)}
                      >
                        {pass.status === 'PAUSED' ? 'Resume' : 'Pause'}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {loading ? (
        <ListRowSkeleton count={4} />
      ) : orders.length === 0 ? (
        <div className="empty-panel">
          <p className="cafe-card__meta">You haven&apos;t placed any orders yet.</p>
          <Link to="/browse" className="btn-primary" style={{ marginTop: '0.75rem' }}>
            Explore home kitchens
          </Link>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((order) => (
            <div key={order.id} className="order-list__card">
              <Link to={`/orders/${order.id}`} className="order-list__row-link">
                <div>
                  <strong>
                    <span className="tabular-nums">#{order.orderNumber}</span> · {order.cafe?.name}
                  </strong>
                  <p className="cafe-card__meta">
                    {formatDate(order.createdAt)} · {order.items.length} item
                    {order.items.length === 1 ? '' : 's'} ·{' '}
                    {order.fulfillmentType === 'DELIVERY' ? 'Delivery' : 'Pickup'}
                    {order.scheduledDate ? ` · ${order.scheduledDate}` : ''}
                  </p>
                </div>
                <div className="order-list__right">
                  {unreadByOrder[order.id] > 0 && (
                    <span className="topbar-badge tabular-nums" title="Unread chat messages">
                      {unreadByOrder[order.id]} new msg
                    </span>
                  )}
                  <span className="tabular-nums">{formatCurrency(order.total)}</span>
                  <OrderStatusBadge status={order.status} />
                </div>
              </Link>
              <button
                type="button"
                className="button--secondary btn-compact order-list__reorder"
                disabled={reorderingId === order.id}
                onClick={() => handleReorder(order)}
              >
                {reorderingId === order.id ? 'Adding…' : 'Order again'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default OrderHistoryPage;
