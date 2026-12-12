// Full Cash on Delivery (COD) payment provider.
// Orders start in PENDING status and move to PAID once cash is collected
// (automatically on delivery or explicitly by the owner/assigned driver).

const crypto = require('crypto');
const { PaymentProvider } = require('./paymentProvider.interface');
const { PAYMENT_STATUS, PAYMENT_PROVIDERS } = require('../constants/payment');

class CashOnDeliveryProvider extends PaymentProvider {
  constructor() {
    super(PAYMENT_PROVIDERS.COD);
  }

  async createIntent({ amount }) {
    const safeAmount = Number(amount || 0);
    if (!Number.isFinite(safeAmount) || safeAmount < 0) {
      throw new Error('COD amount must be a non-negative number');
    }
    const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    return {
      provider: PAYMENT_PROVIDERS.COD,
      status: PAYMENT_STATUS.PENDING,
      reference: `COD-${suffix}`,
      paidAt: null,
    };
  }

  async capture({ reference }) {
    return {
      provider: PAYMENT_PROVIDERS.COD,
      status: PAYMENT_STATUS.PAID,
      reference: reference || `COD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      paidAt: new Date(),
    };
  }

  async refund({ reference, currentStatus }) {
    // Cash was never collected yet -> remains PENDING; if already collected -> REFUNDED.
    const nextStatus =
      currentStatus === PAYMENT_STATUS.PAID ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PENDING;
    return {
      provider: PAYMENT_PROVIDERS.COD,
      status: nextStatus,
      reference: reference || null,
    };
  }

  async getStatus({ reference, currentStatus }) {
    return {
      provider: PAYMENT_PROVIDERS.COD,
      status: currentStatus || PAYMENT_STATUS.PENDING,
      reference: reference || null,
    };
  }
}

module.exports = new CashOnDeliveryProvider();
