import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import useLocationPrefs from '../hooks/useLocationPrefs';
import useDebouncedValue from '../hooks/useDebouncedValue';
import useAuth from '../hooks/useAuth';
import useCafe from '../hooks/useCafe';
import LocationBar from '../components/common/LocationBar.jsx';
import CafeCard from '../components/cafe/CafeCard.jsx';
import AppFeedbackBox from '../components/common/AppFeedbackBox.jsx';

const CUISINE_CARDS = [
  {
    id: 'biryani',
    label: 'Biryani',
    image: '/assets/images/dish_chicken_biryani_1796123128799.jpg',
  },
  {
    id: 'pakistani',
    label: 'Pakistani',
    image: '/assets/images/dish_paneer_tikka_1796123128829.jpg',
  },
  {
    id: 'bakery',
    label: 'Bakery',
    image: '/assets/images/dish_cardamom_bun_1796123130475.jpg',
  },
  {
    id: 'desserts',
    label: 'Desserts',
    image: '/assets/images/dish_pistachio_kheer_1796123129603.jpg',
  },
];

function HomePage() {
  const { isAuthenticated } = useAuth();
  const { hasCafe } = useCafe();
  const { location } = useLocationPrefs();

  const [fulfillmentTab, setFulfillmentTab] = useState('all'); // 'all' | 'delivery' | 'pickup'
  const [selectedCuisine, setSelectedCuisine] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const [cafes, setCafes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCafes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await discoveryApi.listCafes({
        search: debouncedSearch || undefined,
        cuisine: selectedCuisine || undefined,
        supportsDelivery: fulfillmentTab === 'delivery',
        supportsPickup: fulfillmentTab === 'pickup',
        lat: location.lat ?? undefined,
        lng: location.lng ?? undefined,
        radiusKm: location.lat !== null && location.radiusKm ? location.radiusKm : undefined,
        sort: location.lat !== null ? 'nearest' : undefined,
        pageSize: 12,
      });
      setCafes(data.cafes || []);
    } catch {
      setError('Could not load home kitchens near you.');
      setCafes([]);
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    selectedCuisine,
    fulfillmentTab,
    location.lat,
    location.lng,
    location.radiusKm,
  ]);

  useEffect(() => {
    loadCafes();
  }, [loadCafes]);

  const bestChefKitchen = cafes.find((c) => c.isBestChefOfMonth);

  return (
    <div className="container storefront">
      <LocationBar />

      <section className="hero-banner">
        <div className="hero-banner__copy">
          <p className="hero-banner__eyebrow">Neighborhood home kitchens</p>
          <h1>Homemade meals from kitchens near you</h1>
          <p className="hero-banner__sub">
            Discover independent cooks in your neighborhood, browse today&apos;s rotating specials,
            or launch your own kitchen storefront in minutes.
          </p>
          <div className="hero-banner__actions">
            <Link to="/browse" className="btn-primary">
              Explore all dishes
            </Link>
            {!hasCafe && (
              <Link
                to={isAuthenticated ? '/cafe/create' : '/register'}
                className="btn-secondary-light"
              >
                Open your kitchen
              </Link>
            )}
          </div>
        </div>
        <div className="hero-banner__media">
          <img
            src="/assets/images/cafe_kitchen_banner_1796123131707.jpg"
            alt="Warm home kitchen counter with freshly cooked food"
            referrerPolicy="no-referrer"
          />
        </div>
      </section>

      {bestChefKitchen && (
        <section className="best-chef-spotlight" aria-label="Best Chef of the Month">
          <div className="best-chef-spotlight__left">
            <span className="best-chef-pill">
              <span aria-hidden="true">★</span> Best Chef of the Month
            </span>
            <h2>
              {bestChefKitchen.name}{' '}
              <span className="cafe-card__meta">
                · cooked by {bestChefKitchen.owner?.name || 'Home chef'}
              </span>
            </h2>
            <p className="cafe-card__meta tabular-nums">
              Top-rated by customers: ★ {bestChefKitchen.avgRating} overall · ★{' '}
              {bestChefKitchen.avgServingRating} serving ({bestChefKitchen.reviewCount}{' '}
              {bestChefKitchen.reviewCount === 1 ? 'review' : 'reviews'})
            </p>
          </div>
          <Link
            to={
              bestChefKitchen.slug
                ? `/cafe/${bestChefKitchen.slug}`
                : `/cafes/${bestChefKitchen.id}`
            }
            className="btn-forest"
          >
            Open menu →
          </Link>
        </section>
      )}

      <section className="discovery-controls" aria-label="Search and filter kitchens">
        <div className="fulfillment-tabs" role="tablist" aria-label="Fulfillment type">
          <button
            type="button"
            role="tab"
            aria-selected={fulfillmentTab === 'all'}
            className={`fulfillment-tab ${fulfillmentTab === 'all' ? 'fulfillment-tab--active' : ''}`}
            onClick={() => setFulfillmentTab('all')}
          >
            All kitchens
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={fulfillmentTab === 'delivery'}
            className={`fulfillment-tab ${fulfillmentTab === 'delivery' ? 'fulfillment-tab--active' : ''}`}
            onClick={() => setFulfillmentTab('delivery')}
          >
            Delivery
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={fulfillmentTab === 'pickup'}
            className={`fulfillment-tab ${fulfillmentTab === 'pickup' ? 'fulfillment-tab--active' : ''}`}
            onClick={() => setFulfillmentTab('pickup')}
          >
            Pick-up
          </button>
        </div>

        <div className="discovery-search">
          <label htmlFor="home-search" className="visually-hidden">
            Search for kitchens, cuisines, and dishes
          </label>
          <input
            id="home-search"
            type="search"
            placeholder="Search kitchens, cooks, cuisines, or dishes…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
      </section>

      <section className="cuisines-section">
        <div className="section-header">
          <h2>Cuisines for you</h2>
          {selectedCuisine && (
            <button
              type="button"
              className="button--secondary btn-compact"
              onClick={() => setSelectedCuisine('')}
            >
              Clear cuisine
            </button>
          )}
        </div>

        <div className="cuisine-strip">
          {CUISINE_CARDS.map((item) => {
            const active = selectedCuisine === item.label;
            return (
              <button
                key={item.id}
                type="button"
                className={`cuisine-tile ${active ? 'cuisine-tile--active' : ''}`}
                onClick={() => setSelectedCuisine(active ? '' : item.label)}
              >
                <img src={item.image} alt={item.label} referrerPolicy="no-referrer" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="kitchens-section">
        <div className="section-header">
          <div>
            <h2>
              {selectedCuisine
                ? `${selectedCuisine} kitchens`
                : location.lat !== null
                  ? `Kitchens near ${location.label}`
                  : 'All home kitchens'}
            </h2>
            <p className="cafe-card__meta">
              Click any kitchen to view its daily menu, owner notice, and reviews.
            </p>
          </div>
          <Link to="/browse" className="text-link">
            Advanced filters →
          </Link>
        </div>

        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}

        {loading ? (
          <div className="skeleton-grid">
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </div>
        ) : cafes.length === 0 ? (
          <div className="empty-panel">
            <h3>No kitchens matched this area</h3>
            <p className="cafe-card__meta">
              Try widening your search radius in the location bar above or switching to &ldquo;All
              areas&rdquo;.
            </p>
          </div>
        ) : (
          <div className="cafe-grid">
            {cafes.map((cafe) => (
              <CafeCard key={cafe.id} cafe={cafe} />
            ))}
          </div>
        )}
      </section>

      <section style={{ marginTop: '2.75rem' }}>
        <AppFeedbackBox maxVisible={4} compact />
      </section>
    </div>
  );
}

export default HomePage;
