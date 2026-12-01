import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import orderApi from '../api/order.api';
import OrderStatusBadge from '../components/order/OrderStatusBadge.jsx';
import { canCustomerCancel } from '../utils/orderStatus';
import { formatCurrency, formatDate } from '../utils/format';

function OrderDetailPage() {
  const { orderId } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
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
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCancel() {
    if (!window.confirm('Cancel this order?')) return;
    setCancelling(true);
    try {
      const updated = await orderApi.cancelOrder(orderId);
      setOrder(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel this order.');
    } finally {
      setCancelling(false);
    }
  }

  if (loading) return <p className="container">Loading order…</p>;

  if (error && !order) {
    return (
      <div className="container" style={{ paddingTop: '2rem' }}>
        <p role="alert">{error}</p>
        <Link to="/orders">← Your orders</Link>
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: '2rem', maxWidth: 640 }}>
      <p>
        <Link to="/orders">← Your orders</Link>
      </p>

      <div className="section-header">
        <h1>Order from {order.cafe?.name}</h1>
        <OrderStatusBadge status={order.status} />
      </div>

      <p className="cafe-card__meta">
        Placed {formatDate(order.createdAt)} · {order.fulfillmentType === 'DELIVERY' ? 'Delivery' : 'Pickup'}
      </p>

      {order.deliveryAddress && <p>Delivering to: {order.deliveryAddress}</p>}
      {order.notes && <p>Note: {order.notes}</p>}

      <div className="cart-lines" style={{ marginTop: '1.5rem' }}>
        {order.items.map((item) => (
          <div key={item.id} className="cart-line">
            {item.imageUrl && <img src={item.imageUrl} alt="" className="cart-line__image" />}
            <div className="cart-line__body">
              <div className="cart-line__header">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <strong>{formatCurrency(item.lineTotal)}</strong>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="cart-summary">
        <span>Total</span>
        <strong>{formatCurrency(order.total)}</strong>
      </p>

      {error && (
        <p role="alert" style={{ color: 'crimson' }}>
          {error}
        </p>
      )}

      {canCustomerCancel(order.status) && (
        <button className="button--danger" onClick={handleCancel} disabled={cancelling}>
          {cancelling ? 'Cancelling…' : 'Cancel order'}
        </button>
      )}
    </div>
  );
}

export default OrderDetailPage;
