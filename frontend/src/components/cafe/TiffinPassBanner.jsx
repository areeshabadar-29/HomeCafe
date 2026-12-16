import { useState } from 'react';
import { Link } from 'react-router-dom';
import communityApi from '../../api/community.api';
import { formatCurrency } from '../../utils/format';

function TiffinPassBanner({ cafe, avgDishPrice = 320, isAuthenticated }) {
  const [expanded, setExpanded] = useState(false);
  const [planType, setPlanType] = useState('WEEKLY_5');
  const [mealSlot, setMealSlot] = useState('LUNCH');
  const [submitting, setSubmitting] = useState(false);
  const [activatedPass, setActivatedPass] = useState(null);
  const [error, setError] = useState('');

  const perMeal = Math.max(180, Math.min(750, Math.round(Number(avgDishPrice) || 320)));
  const weeklyPrice = Math.round(perMeal * 5 * 0.9);
  const monthlyPrice = Math.round(perMeal * 20 * 0.82);

  async function handleSubscribe() {
    if (!cafe?.id) return;
    setSubmitting(true);
    setError('');
    try {
      const created = await communityApi.createTiffinPass({
        cafeId: cafe.id,
        planType,
        mealSlot,
      });
      setActivatedPass(created);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not activate Tiffin Pass right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="tiffin-pass-banner" aria-label="Student Tiffin Pass">
      <div className="tiffin-pass-banner__head">
        <div>
          <span className="studio-basic-tag">STUDENT &amp; OFFICE MESS PASS</span>
          <h3 style={{ margin: '4px 0 2px', fontSize: '1.04rem' }}>
            Weekly or Monthly Tiffin Pass from {cafe?.name}
          </h3>
          <p className="cafe-card__meta" style={{ margin: 0 }}>
            Save up to 18% on daily homemade meals — tap <strong>Skip tomorrow</strong> anytime to
            roll your meal credit forward without wasting money.
          </p>
        </div>
        <button
          type="button"
          className={expanded ? 'button--secondary btn-compact' : 'btn-forest btn-compact'}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? 'Hide plans' : 'View Tiffin Pass'}
        </button>
      </div>

      {expanded && (
        <div className="tiffin-pass-banner__body">
          {activatedPass ? (
            <div className="auth-reset-notice" style={{ marginTop: 0 }}>
              <h4 className="auth-reset-notice__title" style={{ margin: '0 0 4px' }}>
                {activatedPass.planLabel} activated!
              </h4>
              <p className="cafe-card__meta" style={{ margin: '0 0 8px' }}>
                {activatedPass.remainingMeals} {activatedPass.mealSlot.toLowerCase()} credits ready
                · Paid {formatCurrency(activatedPass.pricePaid)} (saved{' '}
                {activatedPass.discountPercent}%).
              </p>
              <Link to="/orders" className="btn-forest btn-compact">
                Manage pass &amp; Skip tomorrow on Orders →
              </Link>
            </div>
          ) : (
            <>
              <div className="tiffin-pass-options" role="group" aria-label="Choose tiffin pass">
                <button
                  type="button"
                  aria-pressed={planType === 'WEEKLY_5'}
                  className={`payment-choice-card ${
                    planType === 'WEEKLY_5' ? 'payment-choice-card--active' : ''
                  }`}
                  onClick={() => setPlanType('WEEKLY_5')}
                >
                  <div className="payment-choice-card__top">
                    <strong>Weekly 5-Day Pass</strong>
                    <span className="payment-choice-card__badge">Save 10%</span>
                  </div>
                  <span>5 homemade meals · Est. {formatCurrency(weeklyPrice)}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={planType === 'MONTHLY_20'}
                  className={`payment-choice-card ${
                    planType === 'MONTHLY_20' ? 'payment-choice-card--active' : ''
                  }`}
                  onClick={() => setPlanType('MONTHLY_20')}
                >
                  <div className="payment-choice-card__top">
                    <strong>Monthly 20-Day Pass</strong>
                    <span className="payment-choice-card__badge">Save 18%</span>
                  </div>
                  <span>20 weekday meals · Est. {formatCurrency(monthlyPrice)}</span>
                </button>
              </div>

              <div className="tiffin-pass-banner__footer">
                <div className="browse-pill-bar" style={{ margin: 0 }} role="group" aria-label="Meal time">
                  <button
                    type="button"
                    aria-pressed={mealSlot === 'LUNCH'}
                    className={`filter-pill ${mealSlot === 'LUNCH' ? 'filter-pill--active' : ''}`}
                    onClick={() => setMealSlot('LUNCH')}
                  >
                    {mealSlot === 'LUNCH' ? '✓ ' : ''}Lunch tiffin
                  </button>
                  <button
                    type="button"
                    aria-pressed={mealSlot === 'DINNER'}
                    className={`filter-pill ${mealSlot === 'DINNER' ? 'filter-pill--active' : ''}`}
                    onClick={() => setMealSlot('DINNER')}
                  >
                    {mealSlot === 'DINNER' ? '✓ ' : ''}Dinner tiffin
                  </button>
                </div>

                {isAuthenticated ? (
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={submitting}
                    onClick={handleSubscribe}
                  >
                    {submitting
                      ? 'Activating…'
                      : `Start ${planType === 'WEEKLY_5' ? '5-Day' : '20-Day'} Pass · ${formatCurrency(
                          planType === 'WEEKLY_5' ? weeklyPrice : monthlyPrice
                        )}`}
                  </button>
                ) : (
                  <Link to="/login" className="btn-primary-link">
                    Sign in to start Tiffin Pass
                  </Link>
                )}
              </div>

              {error && (
                <p role="alert" className="form-error" style={{ marginTop: '8px' }}>
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default TiffinPassBanner;
