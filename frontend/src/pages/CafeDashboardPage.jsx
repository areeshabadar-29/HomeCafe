import { Link, Navigate } from 'react-router-dom';
import { useOwnerSidebar } from '../context/OwnerSidebarContext.jsx';
import useOwnerDashboard from '../hooks/useOwnerDashboard';
import OwnerSidebar from '../components/cafe/OwnerSidebar.jsx';
import OnboardingChecklist from '../components/cafe/OnboardingChecklist.jsx';
import CafeDecoratorStudio from '../components/cafe/CafeDecoratorStudio.jsx';
import SubscriptionCheckoutModal from '../components/subscription/SubscriptionCheckoutModal.jsx';
import OwnerOrdersTab from '../components/owner/OwnerOrdersTab.jsx';
import OwnerMenuTab from '../components/owner/OwnerMenuTab.jsx';
import OwnerAnalyticsTab from '../components/owner/OwnerAnalyticsTab.jsx';
import OwnerReviewsTab from '../components/owner/OwnerReviewsTab.jsx';
import OwnerSubscriptionTab from '../components/owner/OwnerSubscriptionTab.jsx';
import OwnerSettingsTab from '../components/owner/OwnerSettingsTab.jsx';

function CafeDashboardPage({ section = 'rail' }) {
  const { collapsed } = useOwnerSidebar();
  const dashboard = useOwnerDashboard(section);

  const {
    cafe,
    hasCafe,
    loading,
    loadMyCafe,
    t,
    tab,
    navigateTab,
    foods,
    reviewsData,
    reviewSummary,
    showPopupCard,
    setShowPopupCard,
    error,
    notice,
    subData,
    billingCycle,
    checkoutPlan,
    setCheckoutPlan,
    checkoutProcessing,
    checkoutError,
    togglingPause,
    planTier,
    usage,
    newOrdersCount,
    openCheckoutForTier,
    handleConfirmSubscriptionChange,
    handleTogglePauseOrders,
  } = dashboard;

  if (loading) return <p className="container storefront">Loading your kitchen…</p>;
  if (!hasCafe) return <Navigate to="/cafe/create" replace />;

  const tabTitles = {
    menu: t('ownerMenu'),
    studio: t('ownerStudio'),
    analytics: t('ownerAnalytics'),
    reviews: t('ownerReviews'),
    subscription: t('ownerPlan'),
    settings: t('ownerSettings'),
  };

  return (
    <div className={`owner-shell ${collapsed ? 'owner-shell--collapsed' : ''}`}>
      <OwnerSidebar
        cafe={cafe}
        newOrdersCount={newOrdersCount}
        reviewCount={reviewsData?.reviews?.length ?? 0}
        planTier={planTier}
        usage={usage}
        onUpgradeClick={() =>
          openCheckoutForTier(planTier === 'FREE' ? 'BASIC' : 'PRO', { switchToSubTab: true })
        }
      />

      <div className="owner-shell__main">
        <div className="owner-shell__content storefront">
          {cafe.status === 'SUSPENDED' && (
            <div className="alert-banner alert-banner--danger" role="alert">
              Your kitchen is currently suspended by platform administration. Orders and menu edits
              are paused.
            </div>
          )}

          {tab === 'rail' ? (
            <>
              <header className="owner-header">
                <div>
                  <p className="cafe-card__meta">
                    Kitchen workspace · Status: <strong>{cafe.status}</strong> ·{' '}
                    {cafe.isActive ? 'Accepting orders' : 'Closed to customers'}
                    {reviewSummary?.avgRating
                      ? ` · ★ ${reviewSummary.avgRating} (${reviewSummary.reviewCount} reviews) · ★ ${
                          reviewSummary.avgServingRating ?? reviewSummary.avgRating
                        } serving`
                      : ''}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <h1>{cafe.name}</h1>
                    {reviewSummary?.isBestChefOfMonth && (
                      <span className="best-chef-pill">
                        <span aria-hidden="true">★</span> Best Chef of the Month
                      </span>
                    )}
                  </div>
                  <p className="cafe-card__meta">
                    Public link:{' '}
                    <Link to={`/cafe/${cafe.slug}`} className="text-link mono">
                      /cafe/{cafe.slug}
                    </Link>{' '}
                    ·{' '}
                    <Link to="/feedback" className="text-link">
                      App feedback &amp; requests
                    </Link>
                  </p>
                </div>

                <div className="owner-header__actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => navigateTab('menu')}
                  >
                    Edit daily menu ({foods.length})
                  </button>
                  <button
                    type="button"
                    className="button--secondary"
                    onClick={() => navigateTab('reviews')}
                  >
                    Share &amp; QR
                  </button>
                  <Link to="/cafe/menu" className="button--secondary">
                    Categories &amp; full menu
                  </Link>
                  <button
                    type="button"
                    className="button--secondary"
                    onClick={handleTogglePauseOrders}
                    disabled={togglingPause}
                  >
                    {cafe.isActive ? 'Pause kitchen' : 'Reopen kitchen'}
                  </button>
                </div>
              </header>

              <OnboardingChecklist
                cafe={cafe}
                foods={foods}
                onNavigateTab={navigateTab}
                onReopenKitchen={handleTogglePauseOrders}
              />
            </>
          ) : (
            <header className="owner-tab-header">
              <div>
                <p className="cafe-card__meta" style={{ margin: 0 }}>
                  {cafe.name}
                </p>
                <h1 style={{ margin: '2px 0 0' }}>{tabTitles[tab] || t('ownerSettings')}</h1>
              </div>
              {tab === 'menu' && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {!showPopupCard && (
                    <button
                      type="button"
                      className="button--secondary btn-compact"
                      onClick={() => setShowPopupCard(true)}
                    >
                      + Popup note
                    </button>
                  )}
                  <Link to="/cafe/menu" className="button--secondary btn-compact">
                    Categories &amp; full menu
                  </Link>
                </div>
              )}
            </header>
          )}

          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          {notice && <p className="form-notice">{notice}</p>}

          {tab === 'rail' && <OwnerOrdersTab dashboard={dashboard} />}
          {tab === 'menu' && <OwnerMenuTab dashboard={dashboard} />}
          {tab === 'studio' && (
            <CafeDecoratorStudio
              cafe={cafe}
              planTier={planTier}
              onSaved={loadMyCafe}
              onGoToSubscription={() => navigateTab('subscription')}
            />
          )}
          {tab === 'analytics' && <OwnerAnalyticsTab dashboard={dashboard} />}
          {tab === 'reviews' && <OwnerReviewsTab dashboard={dashboard} />}
          {tab === 'subscription' && <OwnerSubscriptionTab dashboard={dashboard} />}
          {tab === 'settings' && <OwnerSettingsTab dashboard={dashboard} />}

          <SubscriptionCheckoutModal
            isOpen={Boolean(checkoutPlan)}
            targetPlan={checkoutPlan}
            currentPlanTier={planTier}
            currentBillingCycle={subData?.subscription?.billingCycle || 'MONTHLY'}
            initialBillingCycle={billingCycle}
            processing={checkoutProcessing}
            error={checkoutError}
            onConfirm={handleConfirmSubscriptionChange}
            onClose={() => setCheckoutPlan(null)}
          />
        </div>
      </div>
    </div>
  );
}

export default CafeDashboardPage;
