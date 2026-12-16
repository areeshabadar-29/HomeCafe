// Clean PaymentProvider interface contract.
// Concrete providers (COD, Sandbox/Stub, or future Stripe/JazzCash adapters)
// implement these four async methods without leaking card handling into core services.

class PaymentProvider {
  constructor(name) {
    this.name = name;
  }

  /**
   * Create/initialize a payment for a new order.
   * @param {{ orderId?: string, amount: number, currency?: string, method: string, customerId?: string }} params
   * @returns {Promise<{ provider: string, status: string, reference: string, paidAt: Date | null }>}
   */
  async createIntent(_params) {
    throw new Error(`${this.name}: createIntent() must be implemented`);
  }

  /**
   * Capture/mark payment as collected (e.g., cash collected on delivery or sandbox capture).
   * @param {{ reference: string, amount: number, currentStatus?: string }} params
   * @returns {Promise<{ provider: string, status: string, reference: string, paidAt: Date }>}
   */
  async capture(_params) {
    throw new Error(`${this.name}: capture() must be implemented`);
  }

  /**
   * Refund or void a payment when an order is cancelled or rejected.
   * @param {{ reference: string, amount: number, currentStatus?: string, reason?: string }} params
   * @returns {Promise<{ provider: string, status: string, reference: string }>}
   */
  async refund(_params) {
    throw new Error(`${this.name}: refund() must be implemented`);
  }

  /**
   * Retrieve current status of a payment reference.
   * @param {{ reference: string, currentStatus?: string }} params
   * @returns {Promise<{ provider: string, status: string, reference: string }>}
   */
  async getStatus(_params) {
    throw new Error(`${this.name}: getStatus() must be implemented`);
  }
}

function assertPaymentProvider(provider) {
  const requiredMethods = ['createIntent', 'capture', 'refund', 'getStatus'];
  for (const fn of requiredMethods) {
    if (!provider || typeof provider[fn] !== 'function') {
      throw new Error(`Invalid payment provider: missing ${fn}()`);
    }
  }
  return provider;
}

module.exports = {
  PaymentProvider,
  assertPaymentProvider,
};
