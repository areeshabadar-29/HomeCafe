// Single source of truth for order lifecycle states and which transitions
// are legal. The order service (Phase 7) imports ORDER_TRANSITIONS and
// rejects any status change not listed here — this keeps the state machine
// enforced in one place instead of scattered `if` checks in controllers.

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

// key: current status -> value: set of statuses it may legally move to
const ORDER_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.ACCEPTED, ORDER_STATUS.REJECTED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.ACCEPTED]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.READY],
  [ORDER_STATUS.READY]: [ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.OUT_FOR_DELIVERY]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
  [ORDER_STATUS.REJECTED]: [],
});

// Statuses a CUSTOMER is allowed to move an order into themselves
// (cancellation only, and only while still early in the flow).
const CUSTOMER_ALLOWED_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.ACCEPTED]: [ORDER_STATUS.CANCELLED],
});

function isTransitionAllowed(fromStatus, toStatus) {
  const allowed = ORDER_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

function isCustomerTransitionAllowed(fromStatus, toStatus) {
  const allowed = CUSTOMER_ALLOWED_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

module.exports = {
  ORDER_STATUS,
  ORDER_TRANSITIONS,
  CUSTOMER_ALLOWED_TRANSITIONS,
  isTransitionAllowed,
  isCustomerTransitionAllowed,
};
