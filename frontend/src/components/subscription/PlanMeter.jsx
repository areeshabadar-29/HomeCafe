function PlanMeter({ usage, planName = 'Free', onUpgradeClick, compact = false }) {
  if (!usage) return null;

  const used = Number(usage.usedThisMonth ?? 0);
  const limit = usage.limit;
  const hasCap = limit !== null && limit !== undefined && limit > 0;

  if (!hasCap) {
    return (
      <div className={`plan-meter plan-meter--unlimited ${compact ? 'plan-meter--compact' : ''}`}>
        <div className="plan-meter__row">
          <div>
            <strong>{planName} plan</strong>
            <span className="cafe-card__meta tabular-nums">
              {' '}
              · {used} {used === 1 ? 'order' : 'orders'} this month · Unlimited quota
            </span>
          </div>
          {onUpgradeClick && (
            <button
              type="button"
              className="button--secondary btn-compact"
              onClick={onUpgradeClick}
            >
              Manage plan
            </button>
          )}
        </div>
      </div>
    );
  }

  const percent = Math.min(100, Math.round((used / limit) * 100));
  const isBlocked = Boolean(usage.limitReached || used >= limit);
  const isWarning = !isBlocked && (Boolean(usage.warningThresholdReached) || percent >= 80);
  const remaining = Math.max(0, limit - used);

  const stateClass = isBlocked
    ? 'plan-meter--blocked'
    : isWarning
      ? 'plan-meter--warning'
      : 'plan-meter--ok';

  return (
    <div
      className={`plan-meter ${stateClass} ${compact ? 'plan-meter--compact' : ''}`}
      role={isBlocked || isWarning ? 'status' : undefined}
    >
      <div className="plan-meter__row">
        <div className="plan-meter__headline">
          <strong className="tabular-nums">
            {used} of {limit} free orders used
          </strong>
          <span className="plan-meter__pct tabular-nums">
            {percent}%{isBlocked ? ' · Limit reached' : isWarning ? ` · ${remaining} left` : ''}
          </span>
        </div>

        {onUpgradeClick && (
          <button
            type="button"
            className={isBlocked ? 'btn-primary btn-compact' : 'btn-forest btn-compact'}
            onClick={onUpgradeClick}
          >
            {isBlocked ? 'Upgrade to unlock orders' : 'Upgrade plan'}
          </button>
        )}
      </div>

      <div
        className="quota-meter"
        role="progressbar"
        aria-valuenow={used}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-label={`${used} of ${limit} free monthly orders used`}
      >
        <div className="quota-meter__fill" style={{ width: `${percent}%` }} />
      </div>

      {isWarning && (
        <p className="plan-meter__notice">
          Warning: You have used {percent}% of your Free monthly order allowance ({remaining} orders
          remaining). Upgrade to Basic or Pro so orders are never interrupted.
        </p>
      )}

      {isBlocked && (
        <p className="plan-meter__notice plan-meter__notice--blocked">
          Orders blocked: You have reached all {limit} free orders for this month. Upgrade to Basic
          or Pro to accept unlimited orders immediately.
        </p>
      )}
    </div>
  );
}

export default PlanMeter;
