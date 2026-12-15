import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import communityApi from '../api/community.api';
import useAuth from '../hooks/useAuth';
import { formatCurrency } from '../utils/format';

function CommunityPage() {
  const { isAuthenticated } = useAuth();
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('chefs'); // 'chefs' | 'reordered' | 'riders'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyCafeId, setBusyCafeId] = useState(null);

  useEffect(() => {
    setLoading(true);
    communityApi
      .getLeaderboard()
      .then(setData)
      .catch(() => setError('Could not load Hall of Taste leaderboard right now.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleToggleFollow(cafeId) {
    if (!isAuthenticated) return;
    setBusyCafeId(cafeId);
    try {
      const res = await communityApi.toggleFollow(cafeId);
      setData((prev) => {
        if (!prev) return prev;
        const nextIds = res.following
          ? [...new Set([...(prev.myFollowingIds || []), cafeId])]
          : (prev.myFollowingIds || []).filter((id) => id !== cafeId);
        const patchList = (list) =>
          (list || []).map((c) =>
            c.id === cafeId ? { ...c, followerCount: res.followerCount } : c
          );
        return {
          ...prev,
          myFollowingIds: nextIds,
          bestChefs: patchList(prev.bestChefs),
          mostReordered: patchList(prev.mostReordered),
        };
      });
    } catch {
      // ignore transient error
    } finally {
      setBusyCafeId(null);
    }
  }

  function renderKitchenRow(chef, idx) {
    const isFollowing = (data?.myFollowingIds || []).includes(chef.id);
    const cafePath = chef.slug ? `/cafe/${chef.slug}` : `/cafes/${chef.id}`;
    return (
      <article key={chef.id} className="panel-card leaderboard-card">
        <div className="leaderboard-card__rank tabular-nums">#{idx + 1}</div>
        <div className="leaderboard-card__main">
          <div className="leaderboard-card__title-row">
            <Link to={cafePath} className="leaderboard-card__name">
              <strong>{chef.name}</strong>
            </Link>
            <span className="cafe-card__meta">by {chef.ownerName}</span>
          </div>
          <p className="cafe-card__meta" style={{ margin: '2px 0 8px' }}>
            {chef.locationText}
            {chef.avgDishPrice ? ` · Avg meal ${formatCurrency(chef.avgDishPrice)}` : ''}
            {chef.avgRating ? ` · ★ ${chef.avgRating} (${chef.reviewCount})` : ' · New kitchen'}
            {` · ${chef.totalOrders} orders · ${chef.followerCount} followers`}
          </p>
          <div className="leaderboard-badges">
            {(chef.badges || []).map((badge) => (
              <span
                key={badge}
                className={badge === 'Best Chef of the Month' ? 'best-chef-pill' : 'studio-basic-tag'}
              >
                {badge === 'Best Chef of the Month' ? '★ ' : ''}
                {badge}
              </span>
            ))}
          </div>
        </div>
        <div className="leaderboard-card__actions">
          {isAuthenticated && (
            <button
              type="button"
              disabled={busyCafeId === chef.id}
              className={`filter-pill ${isFollowing ? 'filter-pill--active' : ''}`}
              onClick={() => handleToggleFollow(chef.id)}
            >
              {isFollowing ? '✓ Following' : '+ Follow'}
            </button>
          )}
          <Link to={cafePath} className="btn-forest btn-compact">
            Open menu →
          </Link>
        </div>
      </article>
    );
  }

  return (
    <div className="container storefront" style={{ maxWidth: 920 }}>
      <div className="section-header">
        <div>
          <span className="studio-basic-tag">HOMECAFE COMMUNITY</span>
          <h1 style={{ margin: '6px 0 4px' }}>Hall of Taste</h1>
          <p className="cafe-card__meta" style={{ margin: 0 }}>
            Celebrating our top-rated home chefs, student-favorite kitchens, and trusted local riders.
          </p>
        </div>
        <Link to="/browse" className="button--secondary">
          Browse all kitchens →
        </Link>
      </div>

      <div className="segmented-tabs" role="tablist" aria-label="Leaderboard category" style={{ margin: '1rem 0' }}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'chefs'}
          className={`segmented-tab ${activeTab === 'chefs' ? 'segmented-tab--active' : ''}`}
          onClick={() => setActiveTab('chefs')}
        >
          Best Chefs of the Month
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reordered'}
          className={`segmented-tab ${activeTab === 'reordered' ? 'segmented-tab--active' : ''}`}
          onClick={() => setActiveTab('reordered')}
        >
          Most Reordered
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'riders'}
          className={`segmented-tab ${activeTab === 'riders' ? 'segmented-tab--active' : ''}`}
          onClick={() => setActiveTab('riders')}
        >
          Top Local Riders
        </button>
      </div>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      {loading ? (
        <p>Loading Hall of Taste…</p>
      ) : activeTab === 'chefs' ? (
        <div className="leaderboard-list">
          {(data?.bestChefs || []).length === 0 ? (
            <div className="empty-panel">
              <p className="cafe-card__meta">No ranked kitchens yet.</p>
            </div>
          ) : (
            data.bestChefs.map(renderKitchenRow)
          )}
        </div>
      ) : activeTab === 'reordered' ? (
        <div className="leaderboard-list">
          {(data?.mostReordered || []).length === 0 ? (
            <div className="empty-panel">
              <p className="cafe-card__meta">No completed orders yet.</p>
            </div>
          ) : (
            data.mostReordered.map(renderKitchenRow)
          )}
        </div>
      ) : (
        <div className="leaderboard-list">
          {(data?.topRiders || []).length === 0 ? (
            <div className="empty-panel">
              <p className="cafe-card__meta">
                No completed driver deliveries yet. Local riders appear here once they deliver orders.
              </p>
            </div>
          ) : (
            data.topRiders.map((rider, idx) => (
              <article key={rider.driverId} className="panel-card leaderboard-card">
                <div className="leaderboard-card__rank tabular-nums">#{idx + 1}</div>
                <div className="leaderboard-card__main">
                  <strong>{rider.name}</strong>
                  <p className="cafe-card__meta" style={{ margin: '2px 0 0' }}>
                    {rider.vehicleType}
                    {rider.plateNumber ? ` · Plate ${rider.plateNumber}` : ''}
                  </p>
                </div>
                <div className="leaderboard-card__actions">
                  <span className="payment-status-pill payment-status-pill--paid tabular-nums">
                    {rider.completedDeliveries}{' '}
                    {rider.completedDeliveries === 1 ? 'delivery' : 'deliveries'}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default CommunityPage;
