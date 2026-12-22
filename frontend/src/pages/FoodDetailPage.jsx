import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import cafeApi from '../api/cafe.api';
import useAuth from '../hooks/useAuth';
import { formatCurrency, formatDate } from '../utils/format';
import { resolveMediaUrl } from '../utils/safeUrl';
import {
  getEffectiveCustomOptions,
  normalizeCustomizations,
  getCustomizationKey,
} from '../utils/storefront';
import AddToCartButton from '../components/cart/AddToCartButton.jsx';
import DishCustomiser from '../components/food/DishCustomiser.jsx';
import StarRating from '../components/common/StarRating.jsx';

function FoodDetailPage() {
  const { foodId } = useParams();
  const { isAuthenticated } = useAuth();

  const [food, setFood] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCustom, setSelectedCustom] = useState({
    spiceLevel: null,
    extras: [],
    removals: [],
  });

  const [rating, setRating] = useState(5);
  const [servingRating, setServingRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');

  const loadDishReviews = useCallback(async () => {
    try {
      const data = await discoveryApi.getFoodReviews(foodId);
      setReviews(data.reviews || []);
      setSummary(data.summary || null);
    } catch {
      // ignore non-fatal errors
    }
  }, [foodId]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await discoveryApi.getFoodById(foodId);
        if (!cancelled) {
          setFood(data);
          const opts = getEffectiveCustomOptions(data);
          setSelectedCustom({
            spiceLevel: opts.spiceLevels[0] || null,
            extras: [],
            removals: [],
          });
        }
        const revData = await discoveryApi.getFoodReviews(foodId);
        if (!cancelled) {
          setReviews(revData.reviews || []);
          setSummary(revData.summary || null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.status === 404
              ? 'This dish is not available.'
              : 'Could not load this dish.'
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
  }, [foodId]);

  async function handleReviewSubmit(e) {
    e.preventDefault();
    if (!food?.cafe?.id) return;
    setReviewError('');
    setReviewNotice('');
    setSubmitting(true);
    try {
      await cafeApi.submitCafeReview(food.cafe.id, {
        foodId: food.id,
        rating,
        servingRating,
        comment: comment.trim() || undefined,
      });
      setComment('');
      setReviewNotice('Your dish & serving review has been saved!');
      await loadDishReviews();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Could not submit dish review.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="container storefront">Loading dish…</p>;

  if (error) {
    return (
      <div className="container storefront">
        <p role="alert" className="form-error">
          {error}
        </p>
        <Link to="/browse">← Back to browsing</Link>
      </div>
    );
  }

  const options = getEffectiveCustomOptions(food);
  const normalized = normalizeCustomizations(selectedCustom, options);
  const livePrice = Math.round((Number(food.price) + normalized.extrasTotal) * 100) / 100;
  const itemKey = getCustomizationKey(food.id, normalized.payload);

  const soldOut = food.availableQuantity === 0;
  const capacity = Math.max(food.dailyCapacity || 12, food.availableQuantity, 1);
  const stockPercent = soldOut
    ? 0
    : Math.min(100, Math.max(6, Math.round((food.availableQuantity / capacity) * 100)));

  const backUrl = food.cafe?.slug
    ? `/cafe/${food.cafe.slug}`
    : food.cafe
      ? `/cafes/${food.cafe.id}`
      : '/browse';

  return (
    <div className="container storefront" style={{ maxWidth: 820 }}>
      <p>
        <Link to={backUrl} className="text-link">
          ← {food.cafe ? food.cafe.name : 'Back to browsing'}
        </Link>
      </p>

      {food.imageUrl && (
        <img
          src={resolveMediaUrl(food.imageUrl)}
          alt={food.name}
          className="profile-banner"
          referrerPolicy="no-referrer"
        />
      )}

      <div className="section-header" style={{ marginTop: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0 }}>{food.name}</h1>
          {soldOut && <span className="sold-out-badge sold-out-badge--inline">Sold out</span>}
        </div>
        <p className="tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0 }}>
          {formatCurrency(livePrice)}
        </p>
      </div>

      <p className="cafe-card__meta" style={{ marginTop: '0.4rem' }}>
        {food.categoryName || 'Homemade'}
        {food.preparationTimeMinutes ? ` · ready in ~${food.preparationTimeMinutes} min` : ''}
        {soldOut ? ' · Sold out' : ` · ${food.availableQuantity} plates left`}
        {summary?.avgRating
          ? ` · ★ ${summary.avgRating} (${summary.reviewCount} ${
              summary.reviewCount === 1 ? 'review' : 'reviews'
            })`
          : ''}
      </p>

      <div className="stock-bar" style={{ marginTop: '0.5rem' }} aria-hidden="true">
        <div
          className={`stock-bar__fill ${soldOut ? 'stock-bar__fill--soldout' : ''}`}
          style={{ width: `${stockPercent}%` }}
        />
      </div>

      {food.description && <p>{food.description}</p>}

      {food.ingredientList?.length > 0 && (
        <div className="ingredient-block">
          <h2>Ingredients</h2>
          <p>{food.ingredientList.join(' · ')}</p>
        </div>
      )}

      <div className="panel-card" style={{ marginTop: '1rem' }}>
        <h2 style={{ marginTop: 0 }}>Customize your plate</h2>
        <DishCustomiser
          options={options}
          selected={selectedCustom}
          onChange={setSelectedCustom}
          disabled={soldOut}
          idPrefix={`detail-${food.id}`}
        />

        <div style={{ marginTop: '1rem' }}>
          <AddToCartButton
            food={food}
            cafeId={food.cafe?.id}
            cafeName={food.cafe?.name}
            cafeSlug={food.cafe?.slug}
            effectivePrice={livePrice}
            customizations={normalized.displayCustomizations}
            customizationPayload={normalized.payload}
            itemKey={itemKey}
          />
        </div>
      </div>

      <section className="reviews-section" style={{ marginTop: '2.25rem' }}>
        <div className="reviews-layout">
          <div className="panel-card">
            <h2>Review this dish &amp; serving</h2>
            {!isAuthenticated ? (
              <div className="feedback-login-prompt">
                <p>Sign in to rate {food.name} and its serving.</p>
                <Link to="/login" state={{ from: `/foods/${food.id}` }} className="btn-primary">
                  Sign in to review
                </Link>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit}>
                <label htmlFor="dish-taste">Dish taste rating</label>
                <StarRating id="dish-taste" value={rating} onChange={setRating} />

                <label htmlFor="dish-serving">Serving &amp; portion rating</label>
                <StarRating id="dish-serving" value={servingRating} onChange={setServingRating} />

                <label htmlFor="dish-comment">Review comment</label>
                <textarea
                  id="dish-comment"
                  rows={3}
                  placeholder="Share how this dish tasted and how it was served…"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />

                {reviewError && (
                  <p role="alert" className="form-error">
                    {reviewError}
                  </p>
                )}
                {reviewNotice && <p className="form-notice">{reviewNotice}</p>}

                <button type="submit" disabled={submitting} className="btn-forest">
                  {submitting ? 'Submitting…' : 'Submit dish review'}
                </button>
              </form>
            )}
          </div>

          <div className="panel-card">
            <h2>Dish reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <p className="cafe-card__meta">No reviews for this dish yet.</p>
            ) : (
              <ul className="review-list">
                {reviews.map((rev) => (
                  <li key={rev.id} className="review-item">
                    <div className="review-item__top">
                      <strong>{rev.customerName}</strong>
                      <span className="cafe-card__meta">{formatDate(rev.createdAt)}</span>
                    </div>
                    <div className="review-item__scores tabular-nums">
                      <span>Taste: ★ {rev.rating}/5</span>
                      <span>Serving: ★ {rev.servingRating ?? rev.rating}/5</span>
                    </div>
                    {rev.comment && <p className="review-item__comment">{rev.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default FoodDetailPage;
