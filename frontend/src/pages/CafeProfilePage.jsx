import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import PublicFoodCard from '../components/food/PublicFoodCard.jsx';

function CafeProfilePage() {
  const { cafeId } = useParams();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await discoveryApi.getCafeProfile(cafeId);
        if (!cancelled) setProfile(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.status === 404
              ? 'This café is not available.'
              : 'Could not load this café.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    // Guards against a stale response landing after the user navigates away.
    return () => {
      cancelled = true;
    };
  }, [cafeId]);

  if (loading) return <p className="container">Loading café…</p>;

  if (error) {
    return (
      <div className="container" style={{ paddingTop: '2rem' }}>
        <p role="alert">{error}</p>
        <Link to="/browse">← Back to browsing</Link>
      </div>
    );
  }

  const { cafe, menu, totalItems } = profile;
  const fulfillment = [cafe.supportsPickup && 'Pickup', cafe.supportsDelivery && 'Delivery']
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="container" style={{ paddingTop: '1rem' }}>
      <p>
        <Link to="/browse">← Back to browsing</Link>
      </p>

      {cafe.bannerImageUrl && (
        <img src={cafe.bannerImageUrl} alt="" className="profile-banner" />
      )}

      <header className="profile-header">
        {cafe.profileImageUrl && (
          <img src={cafe.profileImageUrl} alt="" className="profile-avatar" />
        )}
        <div>
          <h1>{cafe.name}</h1>
          <p className="cafe-card__meta">
            {cafe.locationText || 'Location not set'}
            {cafe.owner?.name && ` · by ${cafe.owner.name}`}
          </p>
          <p className="cafe-card__meta">
            {cafe.openingTime && cafe.closingTime
              ? `${cafe.openingTime} – ${cafe.closingTime}`
              : 'Hours not set'}
            {fulfillment && ` · ${fulfillment}`}
            {cafe.isOpenNow === true && ' · Open now'}
            {cafe.isOpenNow === false && ' · Closed now'}
          </p>
        </div>
      </header>

      {cafe.description && <p>{cafe.description}</p>}

      <h2>Menu ({totalItems})</h2>

      {menu.length === 0 ? (
        <p style={{ color: '#6b7280' }}>This café hasn’t published any dishes yet.</p>
      ) : (
        menu.map((group) => (
          <section key={group.categoryId ?? 'other'} style={{ marginTop: '1.5rem' }}>
            <h3>{group.categoryName}</h3>
            <div className="food-grid">
              {group.foods.map((food) => (
                <PublicFoodCard key={food.id} food={food} cafeId={cafe.id} cafeName={cafe.name} />
              ))}
            </div>
          </section>
        ))
      )}

      <p style={{ color: '#6b7280', marginTop: '2rem' }}>
        Reviews and favourites arrive in Phase 8.
      </p>
    </div>
  );
}

export default CafeProfilePage;
