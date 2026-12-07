import { formatDate } from '../../utils/format';

function OwnerReviewsPanel({ reviewsData }) {
  const summary = reviewsData?.summary || {};
  const breakdown = reviewsData?.ratingBreakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const tagCounts = reviewsData?.tagCounts || [];
  const reviews = reviewsData?.reviews || [];
  const totalReviews = Number(summary.reviewCount || reviews.length || 0);

  return (
    <section className="panel-card owner-reviews-panel" aria-labelledby="owner-reviews-heading">
      <div className="section-header">
        <div>
          <h2 id="owner-reviews-heading" style={{ margin: 0 }}>
            Customer ratings &amp; recent reviews
          </h2>
          <p className="cafe-card__meta">
            Live ratings submitted on your storefront and after delivered orders.
          </p>
        </div>

        {summary.isBestChefOfMonth && (
          <span className="best-chef-pill">
            <span aria-hidden="true">★</span> Best Chef of the Month
          </span>
        )}
      </div>

      <div className="owner-reviews-summary">
        <div className="owner-reviews-scores">
          <div className="owner-score-box">
            <span>Food &amp; taste</span>
            <strong className="tabular-nums">
              {summary.avgRating ? `★ ${summary.avgRating}/5` : 'No ratings yet'}
            </strong>
            <small className="tabular-nums">
              {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
            </small>
          </div>

          <div className="owner-score-box">
            <span>Serving &amp; care</span>
            <strong className="tabular-nums">
              {summary.avgServingRating ? `★ ${summary.avgServingRating}/5` : 'No ratings yet'}
            </strong>
            <small>Packaging &amp; punctuality</small>
          </div>
        </div>

        <div className="owner-rating-bars" aria-label="Star distribution">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = breakdown[star] || 0;
            const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
            return (
              <div key={star} className="rating-bar-row">
                <span className="rating-bar-row__star tabular-nums">{star} ★</span>
                <div className="rating-bar-row__track">
                  <div className="rating-bar-row__fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="rating-bar-row__count tabular-nums">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {tagCounts.length > 0 && (
        <div className="owner-tag-totals">
          <span className="dish-customiser__label">Top customer praise</span>
          <div className="quick-tag-row">
            {tagCounts.map((t) => (
              <span key={t.tag} className="review-quick-tag tabular-nums">
                {t.tag} ({t.count})
              </span>
            ))}
          </div>
        </div>
      )}

      {reviews.length === 0 ? (
        <p className="cafe-card__meta" style={{ marginTop: '1rem' }}>
          No customer reviews yet. When customers rate their delivered orders or review your menu,
          their feedback appears here.
        </p>
      ) : (
        <ul className="review-list" style={{ marginTop: '1rem' }}>
          {reviews.map((rev) => (
            <li key={rev.id} className="review-item">
              <div className="review-item__top">
                <div>
                  <strong>{rev.customerName}</strong>
                  {rev.foodName && (
                    <span className="cafe-card__meta"> · Dish: {rev.foodName}</span>
                  )}
                  {rev.isVerifiedOrder && <span className="verified-tag"> · Verified order</span>}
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
    </section>
  );
}

export default OwnerReviewsPanel;
