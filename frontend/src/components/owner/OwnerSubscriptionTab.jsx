import PlanMeter from '../subscription/PlanMeter.jsx';
import { formatCurrency, formatDate } from '../../utils/format';

const TIER_RANK = { FREE: 0, BASIC: 1, PRO: 2 };

export default function OwnerSubscriptionTab({ dashboard }) {
  const {
    subData,
    planTier,
    planName,
    usage,
    billingCycle,
    setBillingCycle,
    openCheckoutForTier,
  } = dashboard;

  if (!subData) {
    return (
      <section className="dashboard-section">
        <div className="panel-card">
          <p className="cafe-card__meta">Loading subscription details…</p>
        </div>
      </section>
    );
  }

  return (
    <section className="dashboard-section">
      <div className="panel-card">
        <div className="section-header">
          <div>
            <h2 style={{ margin: 0 }}>
              Current plan: {subData.planInfo.name}
              {planTier !== 'FREE' && subData.subscription?.billingCycle && (
                <span className="cafe-card__meta">
                  {' '}
                  ({subData.subscription.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'})
                </span>
              )}
            </h2>
            <p className="cafe-card__meta">
              {planTier === 'FREE'
                ? 'Free tier allows up to 30 monthly customer orders.'
                : `Active period ends ${formatDate(subData.subscription?.currentPeriodEnd)}`}
            </p>
          </div>
        </div>

        <div style={{ marginTop: '0.75rem' }}>
          <PlanMeter usage={usage} planName={planName} />
        </div>

        <div className="billing-cycle-bar">
          <div>
            <strong>Choose billing interval</strong>
            <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
              Switch to Yearly to save 20% across Basic and Pro plans.
            </p>
          </div>
          <div className="segmented-tabs" role="group" aria-label="Plan billing cycle">
            <button
              type="button"
              aria-pressed={billingCycle === 'MONTHLY'}
              className={`segmented-tab ${
                billingCycle === 'MONTHLY' ? 'segmented-tab--active' : ''
              }`}
              onClick={() => setBillingCycle('MONTHLY')}
            >
              Monthly
            </button>
            <button
              type="button"
              aria-pressed={billingCycle === 'YEARLY'}
              className={`segmented-tab ${
                billingCycle === 'YEARLY' ? 'segmented-tab--active' : ''
              }`}
              onClick={() => setBillingCycle('YEARLY')}
            >
              Yearly · Save 20%
            </button>
          </div>
        </div>

        <div className="plan-grid" style={{ marginTop: '1rem' }}>
          {(subData.catalog || []).map((plan) => {
            const currentBilling = subData.subscription?.billingCycle || 'MONTHLY';
            const isSameTier = plan.tier === planTier;
            const isExactCurrent =
              isSameTier && (plan.tier === 'FREE' || currentBilling === billingCycle);
            const isYearly = billingCycle === 'YEARLY' && plan.pricePerMonth > 0;
            const displayMonthly = isYearly
              ? plan.yearlyMonthlyEquivalent ?? plan.pricePerMonth
              : plan.pricePerMonth;
            const isDowngrade = (TIER_RANK[plan.tier] ?? 0) < (TIER_RANK[planTier] ?? 0);

            let ctaLabel = `Upgrade to ${plan.name}`;
            if (isExactCurrent) {
              ctaLabel = 'Current plan';
            } else if (isSameTier) {
              ctaLabel = `Switch to ${billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'}`;
            } else if (isDowngrade) {
              ctaLabel = `Downgrade to ${plan.name}`;
            }

            return (
              <div
                key={plan.tier}
                className={`plan-card ${isExactCurrent ? 'plan-card--selected' : ''}`}
              >
                <div className="plan-card__head">
                  <div>
                    <strong>{plan.name}</strong>
                    <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                      {plan.tagline}
                    </p>
                  </div>
                  <div className="plan-card__price-stack tabular-nums">
                    {isYearly && (
                      <span className="plan-card__strike">
                        {formatCurrency(plan.pricePerMonth)}/mo
                      </span>
                    )}
                    <strong>
                      {plan.pricePerMonth === 0
                        ? 'Free'
                        : `${formatCurrency(displayMonthly)}/mo`}
                    </strong>
                    {isYearly && (
                      <span className="plan-card__savings">
                        {formatCurrency(plan.pricePerYear)}/yr · Save{' '}
                        {formatCurrency(plan.yearlySavings)}
                      </span>
                    )}
                  </div>
                </div>
                <ul className="plan-features">
                  {(plan.features || []).map((feat) => (
                    <li key={feat}>{feat}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={isExactCurrent}
                  className={
                    isExactCurrent
                      ? 'button--secondary'
                      : isDowngrade
                        ? 'button--secondary'
                        : 'btn-forest'
                  }
                  onClick={() => openCheckoutForTier(plan.tier)}
                >
                  {ctaLabel}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel-card" style={{ marginTop: '1.5rem' }}>
        <h2>Billing history</h2>
        {(subData.payments || []).length === 0 ? (
          <p className="cafe-card__meta">No subscription charges yet.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Plan</th>
                <th>Reference</th>
                <th>Method</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {subData.payments.map((pay) => (
                <tr key={pay.id}>
                  <td>{formatDate(pay.createdAt)}</td>
                  <td>{pay.plan}</td>
                  <td className="mono">{pay.referenceCode}</td>
                  <td>{pay.paymentMethod}</td>
                  <td className="tabular-nums">{formatCurrency(pay.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
