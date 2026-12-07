import { useEffect, useState } from 'react';
import { formatCurrency } from '../../utils/format';

const TIER_RANK = { FREE: 0, BASIC: 1, PRO: 2 };

function SubscriptionCheckoutModal({
  isOpen,
  targetPlan,
  currentPlanTier,
  currentBillingCycle,
  initialBillingCycle,
  processing,
  error,
  onConfirm,
  onClose,
}) {
  const [billingCycle, setBillingCycle] = useState(initialBillingCycle || 'MONTHLY');
  const [paymentChannel, setPaymentChannel] = useState('MOCK_CARD');
  const [cardHolder, setCardHolder] = useState('Kitchen Owner');
  const [cardLast4, setCardLast4] = useState('4242');
  const [expiry, setExpiry] = useState('09/28');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setBillingCycle(initialBillingCycle || 'MONTHLY');
      setLocalError('');
    }
  }, [isOpen, initialBillingCycle, targetPlan?.tier]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !processing) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, processing, onClose]);

  if (!isOpen || !targetPlan) return null;

  const isFreeTarget = targetPlan.tier === 'FREE';
  const currentRank = TIER_RANK[currentPlanTier] ?? 0;
  const targetRank = TIER_RANK[targetPlan.tier] ?? 0;
  const isDowngrade = targetRank < currentRank;
  const isSamePlanCycleChange =
    targetPlan.tier === currentPlanTier && billingCycle !== currentBillingCycle;

  const effectiveCycle = isFreeTarget ? 'MONTHLY' : billingCycle;
  const chargeAmount = isFreeTarget
    ? 0
    : effectiveCycle === 'YEARLY'
      ? Number(targetPlan.pricePerYear ?? targetPlan.pricePerMonth * 12)
      : Number(targetPlan.pricePerMonth ?? 0);

  const monthlyEquivalent = isFreeTarget
    ? 0
    : effectiveCycle === 'YEARLY'
      ? Number(targetPlan.yearlyMonthlyEquivalent ?? targetPlan.pricePerMonth)
      : Number(targetPlan.pricePerMonth ?? 0);

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');

    if (!isFreeTarget && paymentChannel === 'MOCK_CARD') {
      const cleaned = cardLast4.replace(/\D/g, '');
      if (cleaned.length !== 4) {
        setLocalError('Enter any 4 test digits for the mock card (e.g., 4242).');
        return;
      }
      if (!cardHolder.trim()) {
        setLocalError('Enter a cardholder name for the test receipt.');
        return;
      }
    }

    const cleanedLast4 = cardLast4.replace(/\D/g, '').slice(0, 4) || '4242';
    const methodCode =
      paymentChannel === 'MOCK_WALLET' ? 'MOCK_WALLET' : `MOCK_CARD_${cleanedLast4}`;

    await onConfirm({
      plan: targetPlan.tier,
      billingCycle: effectiveCycle,
      paymentMethod: methodCode,
      cardLast4: paymentChannel === 'MOCK_CARD' ? cleanedLast4 : undefined,
    });
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !processing) onClose();
      }}
    >
      <div
        className="modal-card checkout-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-modal-title"
      >
        <div className="checkout-modal__header">
          <div>
            <span className="modal-card__eyebrow">
              {isDowngrade
                ? 'Confirm plan downgrade'
                : isSamePlanCycleChange
                  ? 'Switch billing interval'
                  : 'Test subscription checkout'}
            </span>
            <h2 id="checkout-modal-title" style={{ margin: '4px 0 0' }}>
              {isDowngrade
                ? `Downgrade to ${targetPlan.name}`
                : `${targetPlan.name} plan checkout`}
            </h2>
          </div>
          <button
            type="button"
            className="button--secondary btn-compact"
            disabled={processing}
            onClick={onClose}
            aria-label="Close checkout dialog"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="checkout-modal__form">
          {!isFreeTarget && (
            <div className="checkout-modal__cycle">
              <span className="checkout-block__label">Billing schedule</span>
              <div className="segmented-tabs" role="group" aria-label="Checkout billing cycle">
                <button
                  type="button"
                  aria-pressed={effectiveCycle === 'MONTHLY'}
                  className={`segmented-tab ${
                    effectiveCycle === 'MONTHLY' ? 'segmented-tab--active' : ''
                  }`}
                  onClick={() => setBillingCycle('MONTHLY')}
                >
                  Monthly ({formatCurrency(targetPlan.pricePerMonth)}/mo)
                </button>
                <button
                  type="button"
                  aria-pressed={effectiveCycle === 'YEARLY'}
                  className={`segmented-tab ${
                    effectiveCycle === 'YEARLY' ? 'segmented-tab--active' : ''
                  }`}
                  onClick={() => setBillingCycle('YEARLY')}
                >
                  Yearly ({formatCurrency(targetPlan.yearlyMonthlyEquivalent)}/mo · Save 20%)
                </button>
              </div>
            </div>
          )}

          <div className="checkout-modal__summary">
            <div>
              <strong>{targetPlan.name} plan</strong>
              <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                {isFreeTarget
                  ? 'Capped at 30 monthly orders · Standard storefront'
                  : effectiveCycle === 'YEARLY'
                    ? `Billed annually · ${formatCurrency(monthlyEquivalent)}/mo effective rate`
                    : 'Billed monthly · Cancel or switch anytime'}
              </p>
            </div>
            <div className="checkout-modal__price tabular-nums">
              <strong>{chargeAmount === 0 ? 'Rs 0' : formatCurrency(chargeAmount)}</strong>
              {!isFreeTarget && (
                <small>{effectiveCycle === 'YEARLY' ? 'per year' : 'per month'}</small>
              )}
            </div>
          </div>

          {isDowngrade ? (
            <div className="checkout-downgrade-note" role="note">
              <strong>What changes when switching to {targetPlan.name}:</strong>
              <ul>
                {targetPlan.tier === 'FREE' ? (
                  <>
                    <li>Monthly orders will be capped at 30 orders/month.</li>
                    <li>Pro analytics charts, promo codes, and 3D decorations will be locked.</li>
                  </>
                ) : (
                  <>
                    <li>You keep unlimited monthly orders and up to 6 basic 3D props.</li>
                    <li>
                      Pro sales charts, customer promo codes, and Pro 3D stickers will be locked.
                    </li>
                  </>
                )}
              </ul>
            </div>
          ) : (
            <div className="checkout-payment-fields">
              <span className="checkout-block__label">Sandbox payment method (no real charge)</span>
              <div className="fulfillment-toggle" role="group" aria-label="Mock payment method">
                <button
                  type="button"
                  aria-pressed={paymentChannel === 'MOCK_CARD'}
                  className={`fulfillment-toggle__btn ${
                    paymentChannel === 'MOCK_CARD' ? 'fulfillment-toggle__btn--active' : ''
                  }`}
                  onClick={() => setPaymentChannel('MOCK_CARD')}
                >
                  Test Card
                </button>
                <button
                  type="button"
                  aria-pressed={paymentChannel === 'MOCK_WALLET'}
                  className={`fulfillment-toggle__btn ${
                    paymentChannel === 'MOCK_WALLET' ? 'fulfillment-toggle__btn--active' : ''
                  }`}
                  onClick={() => setPaymentChannel('MOCK_WALLET')}
                >
                  Local Wallet (Sandbox)
                </button>
              </div>

              {paymentChannel === 'MOCK_CARD' ? (
                <div className="checkout-card-grid">
                  <div>
                    <label htmlFor="mock-card-holder">Name on test card</label>
                    <input
                      id="mock-card-holder"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="mock-card-last4">Test card last 4 digits</label>
                    <input
                      id="mock-card-last4"
                      inputMode="numeric"
                      maxLength={4}
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="mock-card-exp">Expiry (MM/YY)</label>
                    <input
                      id="mock-card-exp"
                      maxLength={5}
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <p className="cafe-card__meta" style={{ margin: '0.5rem 0 0' }}>
                  Instant sandbox approval using Local Wallet test account. A receipt code will be
                  added to your billing history.
                </p>
              )}
            </div>
          )}

          {(localError || error) && (
            <p role="alert" className="form-error">
              {localError || error}
            </p>
          )}

          <div className="checkout-modal__actions">
            <button
              type="button"
              className="button--secondary"
              disabled={processing}
              onClick={onClose}
            >
              {isDowngrade ? 'Keep current plan' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={processing}
              className={isDowngrade ? 'button--danger' : 'btn-primary'}
            >
              {processing
                ? 'Processing…'
                : isDowngrade
                  ? `Confirm switch to ${targetPlan.name}`
                  : chargeAmount === 0
                    ? `Switch to ${targetPlan.name}`
                    : `Pay ${formatCurrency(chargeAmount)} & activate ${targetPlan.name}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SubscriptionCheckoutModal;
