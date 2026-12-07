import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import orderApi from '../../api/order.api';

const ACTIVE_STATUSES = new Set(['PLACED', 'ACCEPTED', 'COOKING', 'READY']);
const READY_EVENT_NAME = 'homecafe:order-ready';

export function emitOrderReadyAlert(order) {
  if (!order || order.status !== 'READY') return;
  const dedupeKey = `hc_ready_alert_${order.id}`;
  try {
    if (sessionStorage.getItem(dedupeKey)) return;
    sessionStorage.setItem(dedupeKey, '1');
  } catch {
    // ignore storage errors
  }

  window.dispatchEvent(new CustomEvent(READY_EVENT_NAME, { detail: order }));

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(`Order #${order.orderNumber} is Ready!`, {
        body: `${order.cafe?.name || 'Your kitchen'} finished preparing your order.`,
        tag: `order-ready-${order.id}`,
      });
    } catch {
      // ignore Notification constructor errors in restricted environments
    }
  }
}

function OrderNotificationWatcher() {
  const { isAuthenticated } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const prevStatusesRef = useRef(new Map());

  useEffect(() => {
    const onReadyEvent = (e) => {
      const order = e.detail;
      if (!order?.id) return;
      setAlerts((prev) => {
        if (prev.some((a) => a.id === order.id)) return prev;
        return [
          {
            id: order.id,
            orderNumber: order.orderNumber,
            cafeName: order.cafe?.name || 'Kitchen',
            fulfillmentType: order.fulfillmentType,
          },
          ...prev,
        ];
      });
    };

    window.addEventListener(READY_EVENT_NAME, onReadyEvent);
    return () => window.removeEventListener(READY_EVENT_NAME, onReadyEvent);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      prevStatusesRef.current = new Map();
      setAlerts([]);
      return;
    }

    let cancelled = false;
    let timerId = null;

    async function checkOrders() {
      try {
        const orders = await orderApi.listMyOrders();
        if (cancelled) return;

        const nextMap = new Map();
        for (const o of orders) {
          const prevStatus = prevStatusesRef.current.get(o.id);
          if (prevStatus && prevStatus !== 'READY' && o.status === 'READY') {
            emitOrderReadyAlert(o);
          }
          nextMap.set(o.id, o.status);
        }
        prevStatusesRef.current = nextMap;

        const hasActive = orders.some((o) => ACTIVE_STATUSES.has(o.status));
        timerId = setTimeout(checkOrders, hasActive ? 5000 : 15000);
      } catch {
        if (!cancelled) {
          timerId = setTimeout(checkOrders, 15000);
        }
      }
    }

    checkOrders();

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [isAuthenticated]);

  if (alerts.length === 0) return null;

  return (
    <div className="ready-toast-stack" role="region" aria-label="Order ready notifications">
      {alerts.map((alert) => (
        <div key={alert.id} className="ready-toast" role="status" aria-live="polite">
          <div className="ready-toast__body">
            <strong>
              Order #{alert.orderNumber} from {alert.cafeName} is Ready!
            </strong>
            <span>
              {alert.fulfillmentType === 'DELIVERY'
                ? 'Packed and heading out for delivery.'
                : 'Hot and packed for pickup.'}
            </span>
          </div>
          <div className="ready-toast__actions">
            <Link
              to={`/orders/${alert.id}`}
              className="btn-forest btn-compact"
              onClick={() => setAlerts((prev) => prev.filter((a) => a.id !== alert.id))}
            >
              View order
            </Link>
            <button
              type="button"
              className="button--secondary btn-compact"
              aria-label="Dismiss notification"
              onClick={() => setAlerts((prev) => prev.filter((a) => a.id !== alert.id))}
            >
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default OrderNotificationWatcher;
