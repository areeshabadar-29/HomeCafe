// Sandbox / stub payment provider for non-COD payment methods
// (e.g., JazzCash, EasyPaisa, or simulated online checkout).
// Intentionally performs NO real card handling or external gateway calls.

const crypto = require('crypto');
const { PaymentProvider } = require('./paymentProvider.interface');
const { PAYMENT_STATUS, PAYMENT_PROVIDERS } = require('../constants/payment');

class SandboxPaymentProvider extends PaymentProvider {
  constructor() {
    super(PAYMENT_PROVIDERS.SANDBOX);
  }

  async createIntent({ amount, method = 'SANDBOX' }) {
    const safeAmount = Number(amount || 0);
    if (!Number.isFinite(safeAmount) || safeAmount < 0) {
      throw new Error('Sandbox payment amount must be a non-negative number');
    }
    const prefix = String(method || 'SBX')
      .replace(/[^A-Z0-9]/gi, '')
      .slice(0, 4)
      .toUpperCase();
    const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();

    return {
      provider: PAYMENT_PROVIDERS.SANDBOX,
      status: PAYMENT_STATUS.AUTHORIZED,
      reference: `SBX-${prefix}-${suffix}`,
      paidAt: null,
    };
  }

  async capture({ reference }) {
    return {
      provider: PAYMENT_PROVIDERS.SANDBOX,
      status: PAYMENT_STATUS.PAID,
      reference: reference || `SBX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      paidAt: new Date(),
    };
  }

  async refund({ reference, currentStatus }) {
    const nextStatus =
      currentStatus === PAYMENT_STATUS.PAID || currentStatus === PAYMENT_STATUS.AUTHORIZED
        ? PAYMENT_STATUS.REFUNDED
        : PAYMENT_STATUS.PENDING;
    return {
      provider: PAYMENT_PROVIDERS.SANDBOX,
      status: nextStatus,
      reference: reference || null,
    };
  }

  async getStatus({ reference, currentStatus }) {
    return {
      provider: PAYMENT_PROVIDERS.SANDBOX,
      status: currentStatus || PAYMENT_STATUS.AUTHORIZED,
      reference: reference || null,
    };
  }
}

module.exports = new SandboxPaymentProvider();
