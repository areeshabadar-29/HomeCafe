import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { useParams, Link } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import cafeApi from '../api/cafe.api';
import communityApi from '../api/community.api';
import useAuth from '../hooks/useAuth';
import useCart from '../hooks/useCart';
import PublicFoodCard from '../components/food/PublicFoodCard.jsx';
import TiffinPassBanner from '../components/cafe/TiffinPassBanner.jsx';
import StarRating from '../components/common/StarRating.jsx';

const CafeScene3D = lazy(() => import('../components/cafe/CafeScene3D.jsx'));
import { formatCurrency, formatDate } from '../utils/format';
import { resolveMediaUrl } from '../utils/safeUrl';
import {
  getLocalDateKey,
  getUpcomingOrderDates,
  computeCutoffStatus,
} from '../utils/storefront';

function CafeProfilePage() {
  const { slug, cafeId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const { scheduledDate, setScheduledDate } = useCart();

  const [profile, setProfile] = useState(null);
  const [reviewsData, setReviewsData] = useState({ summary: null, reviews: [] });
  const [selectedDishFilter, setSelectedDishFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [nowTick, setNowTick] = useState(() => new Date());

  // Popup notice modal & 3D chalkboard menu modal state
  const [showPopupModal, setShowPopupModal] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const menuSectionRef = useRef(null);

  // Follow & Favorite community state
  const [communityState, setCommunityState] = useState({
    followerCount: 0,
    favoriteCount: 0,
    following: false,
    favorited: false,
  });
  const [togglingCommunity, setTogglingCommunity] = useState(false);

  // Review form state
  const [reviewForm, setReviewForm] = useState({
    foodId: '',
    rating: 5,
    servingRating: 5,
    comment: '',
  });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');

  const loadReviews = useCallback(async (targetCafeId, foodIdFilter) => {
    try {
      const data = await cafeApi.getCafeReviews(targetCafeId, foodIdFilter || undefined);
      setReviewsData(data);
    } catch {
      // Non-fatal if reviews fail to load
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = slug
          ? await discoveryApi.getCafeProfileBySlug(slug)
          : await discoveryApi.getCafeProfile(cafeId);
        if (cancelled) return;
        setProfile(data);

        // Open kitchen owner's popup note automatically if present and not dismissed for this version
        if (data.cafe?.popupNote) {
          const noteVersion = data.cafe.popupNoteUpdatedAt || data.cafe.popupNote;
          const seenKey = `hc_popup_seen_${data.cafe.id}_${noteVersion}`;
          try {
            if (!sessionStorage.getItem(seenKey)) {
              setShowPopupModal(true);
            }
          } catch {
            setShowPopupModal(true);
          }
        }

        const [rev, comm] = await Promise.all([
          cafeApi.getCafeReviews(data.cafe.id),
          communityApi.getCafeCommunityState(data.cafe.id).catch(() => null),
        ]);
        if (!cancelled) {
          setReviewsData(rev);
          if (comm) setCommunityState(comm);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.status === 404
              ? 'This kitchen is not available right now.'
              : 'Could not load this kitchen.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [slug, cafeId]);

  useEffect(() => {
    if (!profile?.cafe?.id) return;
    loadReviews(profile.cafe.id, selectedDishFilter);
  }, [profile?.cafe?.id, selectedDishFilter, loadReviews]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(new Date());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  async function handleToggleFollow() {
    if (!isAuthenticated || !profile?.cafe?.id) return;
    setTogglingCommunity(true);
    try {
      const res = await communityApi.toggleFollow(profile.cafe.id);
      setCommunityState((prev) => ({
        ...prev,
        following: res.following,
        followerCount: res.followerCount,
      }));
    } catch {
      // ignore transient error
    } finally {
      setTogglingCommunity(false);
    }
  }

  async function handleToggleFavorite() {
    if (!isAuthenticated || !profile?.cafe?.id) return;
    setTogglingCommunity(true);
    try {
      const res = await communityApi.toggleFavorite(profile.cafe.id);
      setCommunityState((prev) => ({
        ...prev,
        favorited: res.favorited,
        favoriteCount: res.favoriteCount,
      }));
    } catch {
      // ignore transient error
    } finally {
      setTogglingCommunity(false);
    }
  }

  function dismissPopup() {
    if (profile?.cafe?.popupNote) {
      const noteVersion = profile.cafe.popupNoteUpdatedAt || profile.cafe.popupNote;
      const seenKey = `hc_popup_seen_${profile.cafe.id}_${noteVersion}`;
      try {
        sessionStorage.setItem(seenKey, '1');
      } catch {
        // Ignore storage errors
      }
    }
    setShowPopupModal(false);
  }

  function handleCopyShareLink(publicPath) {
    const url = `${window.location.origin}${publicPath}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      });
    }
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    setReviewError('');
    setReviewNotice('');
    setSubmittingReview(true);
    try {
      const result = await cafeApi.submitCafeReview(profile.cafe.id, {
        rating: reviewForm.rating,
        servingRating: reviewForm.servingRating,
        foodId: reviewForm.foodId || null,
        comment: reviewForm.comment.trim() || undefined,
      });
      setReviewsData({ summary: result.summary, reviews: result.reviews });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              cafe: {
                ...prev.cafe,
                avgRating: result.summary.avgRating,
                avgServingRating: result.summary.avgServingRating,
                reviewCount: result.summary.reviewCount,
                isBestChefOfMonth: result.summary.isBestChefOfMonth,
              },
            }
          : prev
      );
      setReviewForm((p) => ({ ...p, comment: '' }));
      setReviewNotice('Thanks! Your kitchen & serving review has been published.');
    } catch (err) {
      const details = err.response?.data?.details;
      setReviewError(
        details?.[0]?.message || err.response?.data?.message || 'Could not save your review.'
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) return <p className="container storefront">Loading kitchen menu…</p>;

  if (error) {
    return (
      <div className="container storefront">
        <p role="alert" className="form-error">
          {error}
        </p>
        <Link to="/browse">← Back to kitchens</Link>
      </div>
    );
  }

  const { cafe, menu, totalItems } = profile;
  const allFoods = menu.flatMap((g) => g.foods || []);
  const fulfillment = [cafe.supportsPickup && 'Pickup', cafe.supportsDelivery && 'Delivery']
    .filter(Boolean)
    .join(' · ');
  const awningColor = cafe.awningColor || '#1B4D3E';
  const publicPath = cafe.slug ? `/cafe/${cafe.slug}` : `/cafes/${cafe.id}`;
  const isOwnKitchen = user?.id && cafe.ownerId === user.id;
  const summary = reviewsData.summary || cafe;

  const dateOptions = getUpcomingOrderDates(4);
  const todayKey = getLocalDateKey(nowTick);
  const activeDate = scheduledDate && scheduledDate >= todayKey ? scheduledDate : todayKey;
  const isOrderingToday = activeDate === todayKey;
  const cutoffInfo = computeCutoffStatus(cafe.cutoffTime, cafe.cutoffStatus, nowTick);
  const cutoffClosedToday = isOrderingToday && cutoffInfo.hasCutoff && cutoffInfo.isAfterCutoff;
  const quotaReached = Boolean(cafe.orderQuotaReached);
  const orderingDisabled = !cafe.isActive || cutoffClosedToday || quotaReached;
  const tomorrowOption = dateOptions[1];

  return (
    <div className="container storefront">
      <p>
        <Link to="/" className="text-link">
          ← All kitchens
        </Link>
      </p>

      <div
        className={`cafe-profile-shell ${
          showPopupModal && cafe.popupNote ? 'cafe-profile-shell--with-note' : ''
        }`}
      >
        <div className="cafe-profile-shell__main">
          <section className="kitchen-window">
            {cafe.scene ? (
              <div className="cafe-3d-hero">
                <div className="cafe-3d-hero__bar" style={{ backgroundColor: awningColor }}>
                  <div>
                    <span className="kitchen-window__status">
                      Interactive 3D kitchen · {cafe.isOpenNow === false ? 'Closed now' : 'Open now'}
                      {summary?.isBestChefOfMonth ? ' · ★ Best Chef of the Month' : ''}
                    </span>
                    <div className="cafe-3d-hero__title-row">
                      <h1>{cafe.name}</h1>
                      <span className="kitchen-window__sub">
                        {cafe.owner?.name ? `Cooked by ${cafe.owner.name}` : 'Neighborhood kitchen'}
                        {cafe.openingTime && cafe.closingTime
                          ? ` · Today ${cafe.openingTime} – ${cafe.closingTime}`
                          : ''}
                      </span>
                    </div>
                  </div>
                  <div className="kitchen-window__btn-group">
                    {cafe.popupNote && !showPopupModal && (
                      <button
                        type="button"
                        className="kitchen-window__share"
                        onClick={() => setShowPopupModal(true)}
                      >
                        Show side note
                      </button>
                    )}
                <button
                  type="button"
                  className="kitchen-window__share"
                  onClick={() => handleCopyShareLink(publicPath)}
                >
                  {copiedLink ? 'Link copied ✓' : `Share ${publicPath}`}
                </button>
              </div>
            </div>
            <Suspense
              fallback={
                <div className="lazy-scene-skeleton" style={{ height: 430 }}>
                  Loading 3D café scene…
                </div>
              }
            >
              <CafeScene3D
                cafeName={cafe.name}
                awningColor={awningColor}
                sceneConfig={cafe.scene}
                height={430}
                onMenuClick={() => setShowMenuModal(true)}
              />
            </Suspense>
          </div>
        ) : (
          <>
            <div className="kitchen-window__header" style={{ backgroundColor: awningColor }}>
              <div className="kitchen-window__top">
                <span className="kitchen-window__status">
                  Home kitchen · {cafe.isOpenNow === false ? 'Closed now' : 'Open now'}
                  {summary?.isBestChefOfMonth ? ' · ★ Best Chef of the Month' : ''}
                </span>
                <div className="kitchen-window__btn-group">
                  {cafe.popupNote && !showPopupModal && (
                    <button
                      type="button"
                      className="kitchen-window__share"
                      onClick={() => setShowPopupModal(true)}
                    >
                      Show side note
                    </button>
                  )}
                  <button
                    type="button"
                    className="kitchen-window__share"
                    onClick={() => handleCopyShareLink(publicPath)}
                  >
                    {copiedLink ? 'Link copied ✓' : `Share ${publicPath}`}
                  </button>
                </div>
              </div>
              <h1>{cafe.name}</h1>
              <p className="kitchen-window__sub">
                {cafe.owner?.name ? `Cooked by ${cafe.owner.name}` : 'Neighborhood kitchen'}
                {cafe.openingTime && cafe.closingTime
                  ? ` · Today ${cafe.openingTime} – ${cafe.closingTime}`
                  : ''}
              </p>
            </div>

            {/* Scalloped awning edge */}
            <div
              className="kitchen-window__scallops"
              style={{ '--awning-color': awningColor }}
              aria-hidden="true"
            />
          </>
        )}

        <div className="kitchen-window__meta">
          <div className="kitchen-window__meta-row">
            {cafe.profileImageUrl && (
              <img
                src={resolveMediaUrl(cafe.profileImageUrl)}
                alt={cafe.name}
                className="profile-avatar"
                referrerPolicy="no-referrer"
              />
            )}
            <div style={{ flex: 1 }}>
              <p className="cafe-card__meta">
                {cafe.locationText || 'Location not set'}
                {fulfillment ? ` · ${fulfillment}` : ''}
                {cafe.cuisineTags ? ` · ${cafe.cuisineTags}` : ''}
              </p>
              {cafe.description && <p className="kitchen-window__desc">{cafe.description}</p>}

              <div className="kitchen-rating-strip">
                {summary?.isBestChefOfMonth && (
                  <span className="best-chef-pill">
                    <span aria-hidden="true">★</span> Best Chef of the Month
                  </span>
                )}
                {summary?.avgRating ? (
                  <span className="tabular-nums">
                    <strong>★ {summary.avgRating}</strong> Kitchen ({summary.reviewCount}{' '}
                    {summary.reviewCount === 1 ? 'review' : 'reviews'}) ·{' '}
                    <strong>★ {summary.avgServingRating ?? summary.avgRating}</strong> Serving
                  </span>
                ) : (
                  <span className="cafe-card__meta">No customer ratings yet</span>
                )}

                <div className="kitchen-community-actions">
                  {isAuthenticated ? (
                    <>
                      <button
                        type="button"
                        aria-pressed={communityState.following}
                        disabled={togglingCommunity}
                        className={`filter-pill ${
                          communityState.following ? 'filter-pill--active' : ''
                        }`}
                        onClick={handleToggleFollow}
                      >
                        {communityState.following ? '✓ Following' : '+ Follow'}
                        {communityState.followerCount > 0
                          ? ` (${communityState.followerCount})`
                          : ''}
                      </button>
                      <button
                        type="button"
                        aria-pressed={communityState.favorited}
                        disabled={togglingCommunity}
                        className={`filter-pill ${
                          communityState.favorited ? 'filter-pill--active' : ''
                        }`}
                        onClick={handleToggleFavorite}
                      >
                        {communityState.favorited ? '♥ Saved' : '♡ Save'}
                      </button>
                    </>
                  ) : (
                    communityState.followerCount > 0 && (
                      <span className="cafe-card__meta tabular-nums">
                        {communityState.followerCount}{' '}
                        {communityState.followerCount === 1 ? 'follower' : 'followers'}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>

          <TiffinPassBanner
            cafe={cafe}
            avgDishPrice={
              allFoods.length > 0
                ? allFoods.reduce((s, d) => s + Number(d.price || 0), 0) / allFoods.length
                : 320
            }
            isAuthenticated={isAuthenticated}
          />

          {cafe.popupNote && (
            <div className="kitchen-note-banner">
              <strong>Owner&apos;s note:</strong> {cafe.popupNote}
            </div>
          )}

          {cafe.activePromotions?.length > 0 && (
            <div className="promo-callout">
              <strong>
                {cafe.activePromotions[0].discountPercent}% off with code{' '}
                <span className="mono">{cafe.activePromotions[0].code}</span>
              </strong>
              <span> — {cafe.activePromotions[0].title}</span>
            </div>
          )}
        </div>
      </section>

      {/* Live Cutoff Countdown & Pre-order Day Picker */}
      <section className="storefront-controls" aria-label="Order timing and date selection">
        {quotaReached && (
          <div className="cutoff-banner cutoff-banner--closed" role="status">
            <div className="cutoff-banner__text">
              <strong>Monthly order limit reached</strong>
              <span className="cutoff-banner__sub">
                This kitchen has reached its monthly order allowance and is temporarily not accepting
                new orders.
              </span>
            </div>
          </div>
        )}
        <div
          className={`cutoff-banner ${
            cutoffClosedToday
              ? 'cutoff-banner--closed'
              : cutoffInfo.hasCutoff && cutoffInfo.minutesRemaining <= 60
                ? 'cutoff-banner--urgent'
                : ''
          }`}
        >
          <div className="cutoff-banner__text">
            <strong>
              {cutoffInfo.hasCutoff
                ? cutoffInfo.label
                : cafe.closingTime
                  ? `Open today until ${cafe.closingTime}`
                  : 'Accepting fresh kitchen orders'}
            </strong>
            {cutoffClosedToday && (
              <span className="cutoff-banner__sub">
                Same-day menu is closed. Pre-order below for tomorrow&apos;s fresh batch.
              </span>
            )}
          </div>
          {cutoffClosedToday && tomorrowOption && (
            <button
              type="button"
              className="btn-forest btn-compact"
              onClick={() => setScheduledDate(tomorrowOption.value)}
            >
              Pre-order for tomorrow
            </button>
          )}
        </div>

        <div className="date-picker-strip" role="group" aria-label="Choose order date">
          <span className="date-picker-strip__label">Order date:</span>
          <div className="date-picker-strip__options">
            {dateOptions.map((opt) => {
              const selected = activeDate === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setScheduledDate(opt.value)}
                  className={`date-chip ${selected ? 'date-chip--active' : ''}`}
                >
                  <strong>{opt.label}</strong>
                  <span>{opt.shortDate}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div ref={menuSectionRef} className="section-header" style={{ marginTop: '1.25rem' }}>
        <h2>
          {isOrderingToday
            ? `On the stove today (${totalItems})`
            : `Pre-order menu for ${
                dateOptions.find((d) => d.value === activeDate)?.label || activeDate
              } (${totalItems})`}
        </h2>
      </div>

      <div className={orderingDisabled ? 'menu-section--cutoff' : ''}>
        {menu.length === 0 ? (
          <div className="empty-panel">
            <p className="cafe-card__meta">This kitchen hasn&apos;t published any dishes yet.</p>
          </div>
        ) : (
          menu.map((group) => (
            <section key={group.categoryId ?? 'other'} style={{ marginTop: '1.5rem' }}>
              <h3 className="menu-group__title">{group.categoryName}</h3>
              <div className="food-grid">
                {group.foods.map((food) => (
                  <PublicFoodCard
                    key={food.id}
                    food={food}
                    cafeId={cafe.id}
                    cafeName={cafe.name}
                    cafeSlug={cafe.slug}
                    orderingDisabled={orderingDisabled}
                    scheduledDate={activeDate}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Customer Reviews & Rating Section */}
      <section className="reviews-section" style={{ marginTop: '2.5rem' }}>
        <div className="section-header">
          <div>
            <h2>Customer reviews &amp; serving ratings</h2>
            <p className="cafe-card__meta">
              Rate both the dish quality and the kitchen&apos;s serving. Top-rated kitchens earn
              the Best Chef of the Month star.
            </p>
          </div>

          {allFoods.length > 0 && (
            <select
              aria-label="Filter reviews by dish"
              className="review-filter-select"
              value={selectedDishFilter}
              onChange={(e) => setSelectedDishFilter(e.target.value)}
            >
              <option value="">All kitchen &amp; dish reviews</option>
              {allFoods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="reviews-layout">
          <div className="panel-card">
            <h3>Rate {cafe.name}</h3>
            {!isAuthenticated ? (
              <div className="feedback-login-prompt">
                <p>Sign in to rate this kitchen, its dishes, and its serving.</p>
                <Link to="/login" state={{ from: publicPath }} className="btn-primary">
                  Sign in to leave a review
                </Link>
              </div>
            ) : isOwnKitchen ? (
              <p className="cafe-card__meta">
                You own this kitchen — customers can submit ratings and reviews here.
              </p>
            ) : (
              <form onSubmit={handleReviewSubmit}>
                <label htmlFor="rev-dish">Dish (optional — leave blank for overall kitchen)</label>
                <select
                  id="rev-dish"
                  value={reviewForm.foodId}
                  onChange={(e) => setReviewForm((p) => ({ ...p, foodId: e.target.value }))}
                >
                  <option value="">Overall kitchen experience</option>
                  {allFoods.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>

                <label htmlFor="rev-rating">Food &amp; taste rating</label>
                <StarRating
                  id="rev-rating"
                  label="Food and taste rating"
                  value={reviewForm.rating}
                  onChange={(val) => setReviewForm((p) => ({ ...p, rating: val }))}
                />

                <label htmlFor="rev-serving">Serving &amp; hospitality rating</label>
                <StarRating
                  id="rev-serving"
                  label="Serving and hospitality rating"
                  value={reviewForm.servingRating}
                  onChange={(val) => setReviewForm((p) => ({ ...p, servingRating: val }))}
                />

                <label htmlFor="rev-comment">Your review (optional)</label>
                <textarea
                  id="rev-comment"
                  rows={3}
                  placeholder="How did the food taste? How was the portion size and serving?"
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((p) => ({ ...p, comment: e.target.value }))}
                />

                {reviewError && (
                  <p role="alert" className="form-error">
                    {reviewError}
                  </p>
                )}
                {reviewNotice && <p className="form-notice">{reviewNotice}</p>}

                <button type="submit" disabled={submittingReview} className="btn-forest">
                  {submittingReview ? 'Saving review…' : 'Submit review'}
                </button>
              </form>
            )}
          </div>

          <div className="panel-card">
            <h3>
              Recent reviews ({reviewsData.reviews.length})
            </h3>
            {reviewsData.reviews.length === 0 ? (
              <p className="cafe-card__meta">
                No reviews match this filter yet. Be the first customer to rate this kitchen!
              </p>
            ) : (
              <ul className="review-list">
                {reviewsData.reviews.map((rev) => (
                  <li key={rev.id} className="review-item">
                    <div className="review-item__top">
                      <div>
                        <strong>{rev.customerName}</strong>
                        {rev.foodName && (
                          <span className="cafe-card__meta"> · Dish: {rev.foodName}</span>
                        )}
                        {rev.isVerifiedOrder && (
                          <span className="verified-tag"> · Verified order</span>
                        )}
                      </div>
                      <span className="cafe-card__meta">{formatDate(rev.createdAt)}</span>
                    </div>
                    <div className="review-item__scores tabular-nums">
                      <span>Taste: ★ {rev.rating}/5</span>
                      <span>Serving: ★ {rev.servingRating ?? rev.rating}/5</span>
                    </div>
                    {rev.tags?.length > 0 && (
                      <div className="quick-tag-row">
                        {rev.tags.map((tag) => (
                          <span key={tag} className="review-quick-tag">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {rev.comment && <p className="review-item__comment">{rev.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
        </div>

        {/* Non-blocking side card on the same screen */}
        {showPopupModal && cafe.popupNote && (
          <aside className="kitchen-side-note" aria-labelledby="kitchen-note-title">
            <div className="kitchen-side-note__bar" style={{ backgroundColor: awningColor }} />
            <div className="kitchen-side-note__body">
              <div className="kitchen-side-note__head">
                <p className="popup-note-modal__eyebrow">Message from {cafe.name}</p>
                <button
                  type="button"
                  className="kitchen-side-note__close"
                  onClick={dismissPopup}
                  aria-label="Hide side note"
                >
                  ×
                </button>
              </div>
              <h2 id="kitchen-note-title">Today&apos;s Kitchen Note</h2>
              <p className="popup-note-modal__text">{cafe.popupNote}</p>
              <button type="button" className="btn-forest btn-full" onClick={dismissPopup}>
                Got it
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* 3D Chalkboard Menu Overlay Modal */}
      {showMenuModal && (
        <div
          className="chalkboard-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="chalkboard-menu-title"
          onClick={() => setShowMenuModal(false)}
        >
          <div className="chalkboard-modal" onClick={(e) => e.stopPropagation()}>
            <div className="chalkboard-modal__head">
              <div>
                <p className="chalkboard-modal__eyebrow">Today&apos;s Chalkboard Menu</p>
                <h2 id="chalkboard-menu-title">{cafe.name}</h2>
              </div>
              <button
                type="button"
                className="chalkboard-modal__close"
                aria-label="Close menu"
                onClick={() => setShowMenuModal(false)}
              >
                ✕
              </button>
            </div>

            {menu.length === 0 ? (
              <p className="chalkboard-modal__empty">
                This kitchen hasn&apos;t added any dishes yet.
              </p>
            ) : (
              <div className="chalkboard-modal__body">
                {menu.map((group) => (
                  <div key={group.categoryId ?? 'other'} className="chalkboard-modal__group">
                    <h3>{group.categoryName}</h3>
                    <ul className="chalkboard-modal__list">
                      {group.foods.map((food) => {
                        const soldOut = Number(food.availableQuantity ?? 0) <= 0;
                        return (
                          <li key={food.id} className="chalkboard-modal__item">
                            <div className="chalkboard-modal__item-info">
                              <Link
                                to={`/foods/${food.id}`}
                                className="chalkboard-modal__dish-link"
                                onClick={() => setShowMenuModal(false)}
                              >
                                {food.name}
                              </Link>
                              {food.description && (
                                <p className="chalkboard-modal__desc">{food.description}</p>
                              )}
                            </div>
                            <div className="chalkboard-modal__item-right tabular-nums">
                              <strong>{formatCurrency(food.price)}</strong>
                              <span
                                className={`chalkboard-modal__stock ${
                                  soldOut ? 'chalkboard-modal__stock--out' : ''
                                }`}
                              >
                                {soldOut ? 'Sold out' : `${food.availableQuantity} left`}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            <div className="chalkboard-modal__footer">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setShowMenuModal(false);
                  menuSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                Order from full menu ↓
              </button>
              <button
                type="button"
                className="button--secondary"
                onClick={() => setShowMenuModal(false)}
              >
                Back to 3D café
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CafeProfilePage;
