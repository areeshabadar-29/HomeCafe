import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import orderApi from '../api/order.api';
import discoveryApi from '../api/discovery.api';
import useCart from '../hooks/useCart';
import { useSocket } from '../context/SocketContext.jsx';
import OrderStatusBadge from '../components/order/OrderStatusBadge.jsx';
import { formatCurrency, formatDate } from '../utils/format';
import { buildReorderCartItems } from '../utils/storefront';

function OrderHistoryPage() {
  const navigate = useNavigate();
  const { replaceCartWithReorder } = useCart();
  const { unreadByOrder } = useSocket();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reorderingId, setReorderingId] = useState(null);

  useEffect(() => {
    orderApi
      .listMyOrders()
      .then(setOrders)
      .catch(() => setError('Could not load your orders.'))
      .finally(() => setLoading(false));
  }, []);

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

      {loading ? (
        <p>Loading…</p>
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
