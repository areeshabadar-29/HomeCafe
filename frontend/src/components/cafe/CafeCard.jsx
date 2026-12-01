import { Link } from 'react-router-dom';

function CafeCard({ cafe }) {
  const fulfillment = [cafe.supportsPickup && 'Pickup', cafe.supportsDelivery && 'Delivery']
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="cafe-card">
      <Link to={`/cafes/${cafe.id}`} className="cafe-card__link">
        {cafe.bannerImageUrl ? (
          <img src={cafe.bannerImageUrl} alt="" className="cafe-card__banner" />
        ) : (
          <div className="cafe-card__banner cafe-card__banner--empty" aria-hidden="true" />
        )}

        <div className="cafe-card__body">
          <header className="cafe-card__header">
            {cafe.profileImageUrl && (
              <img src={cafe.profileImageUrl} alt="" className="cafe-card__avatar" />
            )}
            <div>
              <h3>{cafe.name}</h3>
              <p className="cafe-card__meta">{cafe.locationText || 'Location not set'}</p>
            </div>
          </header>

          {cafe.description && <p className="cafe-card__description">{cafe.description}</p>}

          <p className="cafe-card__meta">
            {cafe.foodCount} {cafe.foodCount === 1 ? 'dish' : 'dishes'}
            {fulfillment && ` · ${fulfillment}`}
            {/* isOpenNow is null when the owner hasn't set hours */}
            {cafe.isOpenNow === true && ' · Open now'}
            {cafe.isOpenNow === false && ' · Closed now'}
          </p>
        </div>
      </Link>
    </article>
  );
}

export default CafeCard;
