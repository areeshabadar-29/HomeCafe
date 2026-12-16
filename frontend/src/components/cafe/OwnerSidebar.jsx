import { NavLink } from 'react-router-dom';
import { useOwnerSidebar } from '../../context/OwnerSidebarContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

function NavIcon({ name }) {
  const props = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    className: 'owner-sidebar__icon',
  };

  switch (name) {
    case 'receipt':
      return (
        <svg {...props}>
          <path d="M4 3h16v18l-3-2-2.5 2L12 19l-2.5 2L7 19l-3 2V3z" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <line x1="8" y1="12" x2="16" y2="12" />
          <line x1="8" y1="16" x2="12" y2="16" />
        </svg>
      );
    case 'utensils':
      return (
        <svg {...props}>
          <path d="M3 2v7c0 1.66 1.34 3 3 3h0v10" />
          <path d="M7 2v7" />
          <path d="M11 2v7c0 1.66-1.34 3-3 3" />
          <path d="M16 2v20" />
          <path d="M16 2c2.5 0 4 2.5 4 6 0 2.5-1.2 4-4 4" />
        </svg>
      );
    case 'cube':
      return (
        <svg {...props}>
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      );
    case 'chart':
      return (
        <svg {...props}>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
          <line x1="3" y1="20" x2="21" y2="20" />
        </svg>
      );
    case 'star':
      return (
        <svg {...props}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case 'card':
      return (
        <svg {...props}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
          <line x1="6" y1="15" x2="10" y2="15" />
        </svg>
      );
    case 'gear':
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
  }
}

function formatPlanLabel(tier) {
  if (tier === 'PRO') return 'Pro';
  if (tier === 'BASIC') return 'Basic';
  return 'Free';
}

function OwnerSidebar({
  cafe,
  newOrdersCount = 0,
  reviewCount = 0,
  planTier = 'FREE',
  usage,
  onUpgradeClick,
}) {
  const { mobileOpen, closeMobile, collapsed, toggleCollapsed } = useOwnerSidebar();
  const { t } = useLanguage();

  const isPublished = Boolean(cafe?.isActive && cafe?.status === 'APPROVED');
  const statusLabel = isPublished ? t('ownerPublished') : t('ownerPaused');

  const used = Number(usage?.usedThisMonth ?? 0);
  const limit = usage?.limit;
  const hasCap = limit !== null && limit !== undefined && limit > 0;
  const percent = hasCap ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const isBlocked = hasCap && used >= limit;
  const isWarning = hasCap && !isBlocked && percent >= 80;

  const navItems = [
    {
      key: 'rail',
      to: '/owner/orders',
      label: t('ownerOrders'),
      icon: 'receipt',
      badge: newOrdersCount > 0 ? String(newOrdersCount) : '0',
      badgeTone: newOrdersCount > 0 ? 'accent' : 'neutral',
    },
    {
      key: 'menu',
      to: '/owner/menu',
      label: t('ownerMenu'),
      icon: 'utensils',
    },
    {
      key: 'studio',
      to: '/owner/studio',
      label: t('ownerStudio'),
      icon: 'cube',
    },
    {
      key: 'analytics',
      to: '/owner/analytics',
      label: t('ownerAnalytics'),
      icon: 'chart',
    },
    {
      key: 'reviews',
      to: '/owner/reviews',
      label: t('ownerReviews'),
      icon: 'star',
      badge: String(reviewCount),
      badgeTone: 'neutral',
    },
    {
      key: 'subscription',
      to: '/owner/subscription',
      label: t('ownerPlan'),
      icon: 'card',
      badge: formatPlanLabel(planTier),
      badgeTone: planTier === 'FREE' ? 'neutral' : 'forest',
    },
    {
      key: 'settings',
      to: '/owner/settings',
      label: t('ownerSettings'),
      icon: 'gear',
    },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          className="owner-sidebar-backdrop"
          aria-hidden="true"
          onClick={closeMobile}
        />
      )}

      <aside
        id="owner-sidebar-nav"
        className={`owner-sidebar ${collapsed ? 'owner-sidebar--collapsed' : ''} ${
          mobileOpen ? 'owner-sidebar--open' : ''
        }`}
        aria-label="Kitchen workspace sidebar"
      >
        {/* Top: Cafe name + status badge + collapse/close */}
        <div className="owner-sidebar__top">
          <div className="owner-sidebar__brand">
            <strong className="owner-sidebar__cafe-name" title={cafe?.name}>
              {cafe?.name}
            </strong>
            <span
              className={`owner-sidebar__status ${
                isPublished ? 'owner-sidebar__status--published' : 'owner-sidebar__status--draft'
              }`}
              title={
                isPublished
                  ? 'Visible and accepting orders'
                  : 'Paused or pending publication'
              }
            >
              {statusLabel}
            </span>
          </div>

          <button
            type="button"
            className="owner-sidebar__collapse-btn"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {collapsed ? (
                <polyline points="9 18 15 12 9 6" />
              ) : (
                <polyline points="15 18 9 12 15 6" />
              )}
            </svg>
          </button>

          <button
            type="button"
            className="owner-sidebar__close-btn"
            onClick={closeMobile}
            aria-label="Close navigation menu"
          >
            ✕
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="owner-sidebar__nav" aria-label="Owner dashboard sections">
          {navItems.map((item) => (
            <NavLink
              key={item.key}
              to={item.to}
              onClick={closeMobile}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              className={({ isActive }) =>
                `owner-sidebar__link ${isActive ? 'owner-sidebar__link--active' : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="visually-hidden">{isActive ? 'Current section: ' : ''}</span>
                  <NavIcon name={item.icon} />
                  <span className="owner-sidebar__label">{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`owner-sidebar__badge owner-sidebar__badge--${item.badgeTone} tabular-nums`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom: Compact Plan Meter + Upgrade button on Free plan */}
        <div
          className={`owner-sidebar__footer ${
            isBlocked
              ? 'owner-sidebar__footer--blocked'
              : isWarning
                ? 'owner-sidebar__footer--warning'
                : ''
          }`}
        >
          {hasCap ? (
            <>
              <div className="owner-sidebar__meter-text tabular-nums">
                <strong>
                  {used} of {limit}
                </strong>{' '}
                <span>free orders used</span>
              </div>
              <div
                className="quota-meter owner-sidebar__meter-track"
                role="progressbar"
                aria-valuenow={used}
                aria-valuemin={0}
                aria-valuemax={limit}
                aria-label={`${used} of ${limit} free orders used`}
                title={`${used} of ${limit} free orders used (${percent}%)`}
              >
                <div className="quota-meter__fill" style={{ width: `${percent}%` }} />
              </div>
              {planTier === 'FREE' && (
                <button
                  type="button"
                  className="btn-primary owner-sidebar__upgrade-btn"
                  onClick={() => {
                    closeMobile();
                    onUpgradeClick?.();
                  }}
                  title="Upgrade from Free plan"
                >
                  <span className="owner-sidebar__upgrade-full">Upgrade</span>
                  <span className="owner-sidebar__upgrade-mini" aria-hidden="true">
                    ↑
                  </span>
                </button>
              )}
            </>
          ) : (
            <div className="owner-sidebar__meter-text tabular-nums">
              <strong>{formatPlanLabel(planTier)} plan</strong> · {used} orders this month
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

export default OwnerSidebar;
