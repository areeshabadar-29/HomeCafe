const ORDER_STATUS = Object.freeze({
  PLACED: 'PLACED',
  ACCEPTED: 'ACCEPTED',
  COOKING: 'COOKING',
  READY: 'READY',
  ASSIGNED: 'ASSIGNED',
  PICKED_UP: 'PICKED_UP',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
});

const STATUS_LABELS = {
  PLACED: 'Placed',
  ACCEPTED: 'Accepted',
  COOKING: 'Cooking',
  READY: 'Ready',
  ASSIGNED: 'Driver assigned',
  PICKED_UP: 'Picked up',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REJECTED: 'Rejected',
};

const CUSTOMER_CANCELLABLE_STATUSES = [ORDER_STATUS.PLACED, ORDER_STATUS.ACCEPTED];

function canCustomerCancel(status) {
  return CUSTOMER_CANCELLABLE_STATUSES.includes(status);
}

function statusLabel(status) {
  return STATUS_LABELS[status] || status;
}

export { ORDER_STATUS, STATUS_LABELS, canCustomerCancel, statusLabel };
