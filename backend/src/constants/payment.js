// Single source of truth for payment lifecycle statuses and providers.
// Never store or handle real card numbers; non-COD methods run through
// the clean sandbox/stub provider until an external gateway is integrated.

const PAYMENT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  AUTHORIZED: 'AUTHORIZED',
  PAID: 'PAID',
  REFUNDED: 'REFUNDED',
  FAILED: 'FAILED',
});

const PAYMENT_PROVIDERS = Object.freeze({
  COD: 'COD',
  SANDBOX: 'SANDBOX',
});

module.exports = {
  PAYMENT_STATUS,
  PAYMENT_PROVIDERS,
};
