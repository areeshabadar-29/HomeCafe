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
    <div className="container" style={{ paddingTop: '2rem' }}>
      <h1>Your orders</h1>

      {loading ? (
        <p>Loading…</p>
      ) : error ? (
        <p role="alert" style={{ color: 'crimson' }}>
          {error}
        </p>
      ) : orders.length === 0 ? (
        <div>
          <p style={{ color: '#6b7280' }}>You haven't placed any orders yet.</p>
          <Link to="/browse">Browse cafés</Link>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((order) => (
            <Link to={`/orders/${order.id}`} key={order.id} className="order-list__row">
              <div>
                <strong>{order.cafe?.name}</strong>
                <p className="cafe-card__meta">
                  {formatDate(order.createdAt)} · {order.items.length} item
                  {order.items.length === 1 ? '' : 's'}
                </p>
              </div>
              <div className="order-list__right">
                <span>{formatCurrency(order.total)}</span>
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
