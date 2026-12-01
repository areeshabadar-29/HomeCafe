import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import orderApi from '../api/order.api';
import OrderStatusBadge from '../components/order/OrderStatusBadge.jsx';
import { formatCurrency, formatDate } from '../utils/format';

function OrderHistoryPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    orderApi
      .listMyOrders()
      .then(setOrders)
      .catch(() => setError('Could not load your orders.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container storefront" style={{ maxWidth: 820 }}>
      <div className="section-header">
        <h1>Your orders</h1>
        <Link to="/browse" className="text-link">
          Browse kitchens →
        </Link>
      </div>

      {loading ? (
        <p>Loading…</p>
      ) : error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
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
            <Link to={`/orders/${order.id}`} key={order.id} className="order-list__row">
              <div>
                <strong>
                  <span className="tabular-nums">#{order.orderNumber}</span> · {order.cafe?.name}
                </strong>
                <p className="cafe-card__meta">
                  {formatDate(order.createdAt)} · {order.items.length} item
                  {order.items.length === 1 ? '' : 's'} ·{' '}
                  {order.fulfillmentType === 'DELIVERY' ? 'Delivery' : 'Pickup'}
                </p>
              </div>
              <div className="order-list__right">
                <span className="tabular-nums">{formatCurrency(order.total)}</span>
                <OrderStatusBadge status={order.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default OrderHistoryPage;
