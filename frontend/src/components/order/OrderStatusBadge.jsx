import { statusLabel } from '../../utils/orderStatus';

const TONE_BY_STATUS = {
  PLACED: 'status-tag--placed',
  ACCEPTED: 'status-tag--accepted',
  COOKING: 'status-tag--cooking',
  READY: 'status-tag--ready',
  DELIVERED: 'status-tag--delivered',
  CANCELLED: 'status-tag--muted',
  REJECTED: 'status-tag--danger',
};

function OrderStatusBadge({ status }) {
  return (
    <span className={`status-tag ${TONE_BY_STATUS[status] || 'status-tag--placed'}`}>
      <span className="status-tag__dot" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}

export default OrderStatusBadge;
