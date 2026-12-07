// Single source of truth for order lifecycle states and legal transitions.

const ORDER_STATUS = Object.freeze({
  PLACED: 'PLACED',
  ACCEPTED: 'ACCEPTED',
  COOKING: 'COOKING',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
});

const ORDER_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PLACED]: [
    ORDER_STATUS.ACCEPTED,
    ORDER_STATUS.COOKING,
    ORDER_STATUS.READY,
    ORDER_STATUS.REJECTED,
    ORDER_STATUS.CANCELLED,
  ],
  [ORDER_STATUS.ACCEPTED]: [
    ORDER_STATUS.COOKING,
    ORDER_STATUS.READY,
    ORDER_STATUS.REJECTED,
    ORDER_STATUS.CANCELLED,
  ],
  [ORDER_STATUS.COOKING]: [ORDER_STATUS.READY],
  [ORDER_STATUS.READY]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
  [ORDER_STATUS.REJECTED]: [],
});

const CUSTOMER_ALLOWED_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PLACED]: [ORDER_STATUS.CANCELLED],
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
