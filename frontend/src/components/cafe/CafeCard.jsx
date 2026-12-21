import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '../../utils/safeUrl';

function CafeCard({ cafe }) {
  const fulfillment = [cafe.supportsPickup && 'Pickup', cafe.supportsDelivery && 'Delivery']
    .filter(Boolean)
    .join(' · ');

  const targetUrl = cafe.slug ? `/cafe/${cafe.slug}` : `/cafes/${cafe.id}`;
  const awningColor = cafe.awningColor || '#C84B31';

  return (
    <article className={`cafe-card ${cafe.isBestChefOfMonth ? 'cafe-card--featured' : ''}`}>
      <Link to={targetUrl} className="cafe-card__link">
        <div className="cafe-card__awning" style={{ backgroundColor: awningColor }} aria-hidden="true" />
        <div className="cafe-card__media">
          {cafe.bannerImageUrl ? (
            <img
              src={resolveMediaUrl(cafe.bannerImageUrl)}
              alt={`${cafe.name} kitchen`}
              className="cafe-card__banner"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="cafe-card__banner cafe-card__banner--empty">
              <span>{cafe.name.slice(0, 1).toUpperCase()}</span>
            </div>
          )}
          {cafe.isBestChefOfMonth && (
            <div className="best-chef-ribbon" aria-label="Best Chef of the Month">
              <span aria-hidden="true">★</span> Best Chef of the Month
            </div>
          )}
        </div>

        <div className="cafe-card__body">
          <header className="cafe-card__header">
            {cafe.profileImageUrl && (
              <img
                src={resolveMediaUrl(cafe.profileImageUrl)}
                alt=""
                className="cafe-card__avatar"
                referrerPolicy="no-referrer"
              />
            )}
            <div className="cafe-card__title-wrap">
              <h3>{cafe.name}</h3>
              <p className="cafe-card__meta">
                {cafe.owner?.name ? `by ${cafe.owner.name}` : 'Home kitchen'}
                {cafe.locationText ? ` · ${cafe.locationText}` : ''}
                {cafe.distanceKm !== null && cafe.distanceKm !== undefined
                  ? ` · ${cafe.distanceKm} km`
                  : ''}
              </p>
            </div>
          </header>

          {cafe.description && <p className="cafe-card__description">{cafe.description}</p>}

          {cafe.popupNote && (
            <p className="cafe-card__note-teaser">Notice: {cafe.popupNote}</p>
          )}

          {cafe.activePromotion && (
            <p className="cafe-card__promo">
              {cafe.activePromotion.discountPercent}% off · Code {cafe.activePromotion.code}
            </p>
          )}

          <p className="cafe-card__meta cafe-card__footer-meta">
            {cafe.avgRating ? (
              <span className="cafe-card__rating tabular-nums">
                ★ {cafe.avgRating} ({cafe.reviewCount})
              </span>
            ) : (
              <span>New kitchen</span>
            )}
            <span>
              · {cafe.foodCount} {cafe.foodCount === 1 ? 'dish' : 'dishes'}
            </span>
            {fulfillment && <span>· {fulfillment}</span>}
            {cafe.has3dScene && <span>· 3D Storefront</span>}
            {cafe.isOpenNow === true && <span className="status-text-open">· Open now</span>}
            {cafe.isOpenNow === false && <span className="status-text-closed">· Closed</span>}
          </p>
        </div>
      </Link>
    </article>
  );
}

export default CafeCard;
