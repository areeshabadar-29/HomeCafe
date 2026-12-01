import { statusLabel } from '../../utils/orderStatus';

const TONE_BY_STATUS = {
  PENDING: 'badge--neutral',
  ACCEPTED: 'badge--info',
  PREPARING: 'badge--info',
  READY: 'badge--info',
  OUT_FOR_DELIVERY: 'badge--info',
  DELIVERED: 'badge--success',
  CANCELLED: 'badge--muted',
  REJECTED: 'badge--danger',
};

function OrderStatusBadge({ status }) {
  return <span className={`badge ${TONE_BY_STATUS[status] || 'badge--neutral'}`}>{statusLabel(status)}</span>;
}

export default OrderStatusBadge;
