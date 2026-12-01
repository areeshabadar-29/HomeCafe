import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import PublicFoodCard from '../components/food/PublicFoodCard.jsx';

function CafeProfilePage() {
  const { slug, cafeId } = useParams();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = slug
          ? await discoveryApi.getCafeProfileBySlug(slug)
          : await discoveryApi.getCafeProfile(cafeId);
        if (!cancelled) setProfile(data);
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

  function handleCopyShareLink(publicPath) {
    const url = `${window.location.origin}${publicPath}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      });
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
  const fulfillment = [cafe.supportsPickup && 'Pickup', cafe.supportsDelivery && 'Delivery']
    .filter(Boolean)
    .join(' · ');
  const awningColor = cafe.awningColor || '#1B4D3E';
  const publicPath = cafe.slug ? `/cafe/${cafe.slug}` : `/cafes/${cafe.id}`;

  return (
    <div className="container storefront">
      <p>
        <Link to="/" className="text-link">
          ← All kitchens
        </Link>
      </p>

      <section className="kitchen-window">
        <div className="kitchen-window__header" style={{ backgroundColor: awningColor }}>
          <div className="kitchen-window__top">
            <span className="kitchen-window__status">
              Home kitchen · {cafe.isOpenNow === false ? 'Closed now' : 'Open now'}
            </span>
            <button
              type="button"
              className="kitchen-window__share"
              onClick={() => handleCopyShareLink(publicPath)}
            >
              {copiedLink ? 'Link copied ✓' : `Share ${publicPath}`}
            </button>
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

        <div className="kitchen-window__meta">
          <div className="kitchen-window__meta-row">
            {cafe.profileImageUrl && (
              <img
                src={cafe.profileImageUrl}
                alt={cafe.name}
                className="profile-avatar"
                referrerPolicy="no-referrer"
              />
            )}
            <div>
              <p className="cafe-card__meta">
                {cafe.locationText || 'Location not set'}
                {fulfillment ? ` · ${fulfillment}` : ''}
                {cafe.cuisineTags ? ` · ${cafe.cuisineTags}` : ''}
              </p>
              {cafe.description && <p className="kitchen-window__desc">{cafe.description}</p>}
            </div>
          </div>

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

      <div className="section-header" style={{ marginTop: '1.75rem' }}>
        <h2>On the stove today ({totalItems})</h2>
      </div>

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
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

export default CafeProfilePage;
