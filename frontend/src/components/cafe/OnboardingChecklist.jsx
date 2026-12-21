function OnboardingChecklist({ cafe, foods = [], onNavigateTab, onReopenKitchen }) {
  if (!cafe) return null;

  const dishCount = foods.length;
  const steps = [
    {
      id: 'dishes',
      label: `Add at least 1 dish to your menu (${dishCount > 0 ? `${dishCount} added` : '0/1 added'})`,
      done: dishCount >= 1,
      actionLabel: dishCount === 0 ? 'Add first dish' : 'Add more dishes',
      onAction: () => onNavigateTab('menu'),
    },
    {
      id: 'hours',
      label: 'Set daily opening & closing hours',
      done: Boolean(cafe.openingTime && cafe.closingTime),
      actionLabel: 'Set hours',
      onAction: () => onNavigateTab('settings'),
    },
    {
      id: 'cutoff',
      label: 'Set daily order cutoff time',
      done: Boolean(cafe.cutoffTime),
      actionLabel: 'Set cutoff',
      onAction: () => onNavigateTab('rail'),
    },
    {
      id: 'publish',
      label: 'Publish kitchen to accept orders',
      done: Boolean(cafe.isActive),
      actionLabel: 'Publish kitchen',
      onAction: onReopenKitchen,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  // Auto-hide checklist once every onboarding step is complete
  if (completedCount === steps.length) {
    return null;
  }

  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const ratio = completedCount / steps.length;
  const dashOffset = circumference * (1 - ratio);

  return (
    <section className="panel-card onboarding-checklist" aria-labelledby="onboarding-heading">
      <div className="onboarding-checklist__head">
        <div className="onboarding-checklist__ring-wrap">
          <svg
            width="64"
            height="64"
            viewBox="0 0 64 64"
            className="onboarding-ring"
            aria-hidden="true"
          >
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              strokeWidth="6"
              className="onboarding-ring__track"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 32 32)"
              className="onboarding-ring__progress"
            />
          </svg>
          <span className="onboarding-ring__label tabular-nums">
            {completedCount}/{steps.length}
          </span>
        </div>

        <div>
          <h2 id="onboarding-heading" style={{ margin: '0 0 4px' }}>
            Finish setting up {cafe.name}
          </h2>
          <p className="cafe-card__meta">
            Complete these remaining kitchen checks to start getting neighborhood orders. This
            checklist hides automatically once complete.
          </p>
        </div>
      </div>

      <ul className="onboarding-checklist__items">
        {steps.map((step) => (
          <li
            key={step.id}
            className={`onboarding-step ${step.done ? 'onboarding-step--done' : ''}`}
          >
            <div className="onboarding-step__left">
              <span className="onboarding-step__mark" aria-hidden="true">
                {step.done ? '✓' : '○'}
              </span>
              <span>{step.label}</span>
            </div>
            {!step.done && (
              <button
                type="button"
                className="button--secondary btn-compact"
                onClick={step.onAction}
              >
                {step.actionLabel}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default OnboardingChecklist;
