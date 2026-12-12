// Payment provider registry & selector.
// Always routes CASH_ON_DELIVERY to the full COD provider and routes
// non-COD methods to the clean sandbox/stub provider by default.

const { PAYMENT_PROVIDERS } = require('../constants/payment');
const { assertPaymentProvider } = require('./paymentProvider.interface');
const codProvider = require('./cod.provider');
const sandboxProvider = require('./sandbox.provider');

const PROVIDERS = Object.freeze({
  [PAYMENT_PROVIDERS.COD]: assertPaymentProvider(codProvider),
  [PAYMENT_PROVIDERS.SANDBOX]: assertPaymentProvider(sandboxProvider),
});

function getPaymentProviderForMethod(paymentMethod) {
  const normalized = String(paymentMethod || 'CASH_ON_DELIVERY').toUpperCase();
  if (normalized === 'CASH_ON_DELIVERY') {
    return PROVIDERS[PAYMENT_PROVIDERS.COD];
  }
  return PROVIDERS[PAYMENT_PROVIDERS.SANDBOX];
}

function getPaymentProviderByName(providerName) {
  const normalized = String(providerName || PAYMENT_PROVIDERS.COD).toUpperCase();
  return PROVIDERS[normalized] || PROVIDERS[PAYMENT_PROVIDERS.SANDBOX];
}

module.exports = {
  PROVIDERS,
  getPaymentProviderForMethod,
  getPaymentProviderByName,
};
