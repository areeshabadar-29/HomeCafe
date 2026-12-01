// Mirrors backend/src/constants/orderStatus.js. The frontend and backend
// are separate deployable apps with no shared package, so this is a
// deliberate duplication for display/UI-gating purposes only — the
// backend is always the source of truth and re-validates every
// transition itself. If the backend's transition map changes, update
// this file to match.

const ORDER_STATUS = Object.freeze({
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
});

const STATUS_LABELS = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  PREPARING: 'Preparing',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REJECTED: 'Rejected',
};

// Statuses at which the customer is still allowed to cancel.
const CUSTOMER_CANCELLABLE_STATUSES = [ORDER_STATUS.PENDING, ORDER_STATUS.ACCEPTED];

function canCustomerCancel(status) {
  return CUSTOMER_CANCELLABLE_STATUSES.includes(status);
}

function statusLabel(status) {
  return STATUS_LABELS[status] || status;
}

export { ORDER_STATUS, STATUS_LABELS, canCustomerCancel, statusLabel };
