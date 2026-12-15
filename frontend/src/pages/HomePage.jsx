import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import useLocationPrefs from '../hooks/useLocationPrefs';
import useDebouncedValue from '../hooks/useDebouncedValue';
import useAuth from '../hooks/useAuth';
import useCafe from '../hooks/useCafe';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import { formatCurrency } from '../utils/format';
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
  const { lang, t } = useLanguage();

  const [fulfillmentTab, setFulfillmentTab] = useState('all'); // 'all' | 'delivery' | 'pickup'
  const [selectedCuisine, setSelectedCuisine] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const [cafes, setCafes] = useState([]);
  const [surplusFoods, setSurplusFoods] = useState([]);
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
    } catch (err) {
      setError(getFriendlyError(err, lang));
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
    lang,
  ]);

  useEffect(() => {
    loadCafes();
  }, [loadCafes]);

  useEffect(() => {
    let cancelled = false;
    discoveryApi
      .searchFoods({ surplusOnly: true, pageSize: 4 })
      .then((data) => {
        if (!cancelled) setSurplusFoods(data.foods || []);
      })
      .catch(() => {
        // non-blocking optional widget
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const bestChefKitchen = cafes.find((c) => c.isBestChefOfMonth);

  return (
    <div className="container storefront">
      <LocationBar />

      <section className="hero-banner">
        <div className="hero-banner__copy">
          <p className="hero-banner__eyebrow">{t('homeEyebrow')}</p>
          <h1>{t('homeHeroTitle')}</h1>
          <p className="hero-banner__sub">{t('homeHeroSub')}</p>
          <div className="hero-banner__actions">
            <Link to="/browse" className="btn-primary">
              {t('homeExploreBtn')}
            </Link>
            {!hasCafe && (
              <Link
                to={isAuthenticated ? '/cafe/create' : '/register'}
                className="btn-secondary-light"
              >
                {t('homeOpenKitchenBtn')}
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

      {/* Student Budget & Zero-Waste Surplus Finder */}
      <section className="budget-strip" aria-label="Student budget meals and surplus deals">
        <div className="budget-strip__top">
          <div>
            <strong>Student &amp; everyday budget meals</strong>
            <span className="cafe-card__meta" style={{ marginLeft: '8px' }}>
              Affordable homemade plates &amp; zero-waste end-of-day deals
            </span>
          </div>
          <div className="budget-strip__pills">
            <Link to="/browse?mode=dishes&maxPrice=300" className="filter-pill">
              Under Rs 300
            </Link>
            <Link to="/browse?mode=dishes&maxPrice=500" className="filter-pill">
              Under Rs 500
            </Link>
            <Link
              to="/browse?mode=dishes&surplusOnly=true"
              className="filter-pill filter-pill--surplus"
            >
              Tonight&apos;s Surplus Deals
              {surplusFoods.length > 0 ? ` (${surplusFoods.length})` : ''}
            </Link>
            <Link to="/community" className="filter-pill">
              ★ Hall of Taste
            </Link>
          </div>
        </div>

        {surplusFoods.length > 0 && (
          <div className="surplus-mini-grid">
            {surplusFoods.map((dish) => (
              <Link key={dish.id} to={`/foods/${dish.id}`} className="surplus-mini-card">
                <div className="surplus-mini-card__top">
                  <span className="surplus-pill">−{dish.surplusDiscountPercent}%</span>
                  <span className="cafe-card__meta tabular-nums">
                    {dish.availableQuantity} left
                  </span>
                </div>
                <strong>{dish.name}</strong>
                <span className="cafe-card__meta">{dish.cafe?.name || 'Home kitchen'}</span>
                <div className="food-card__price-group" style={{ marginTop: '4px' }}>
                  <span className="food-card__price-strike tabular-nums">
                    {formatCurrency(dish.originalPrice ?? dish.price)}
                  </span>
                  <strong className="tabular-nums food-card__price-surplus">
                    {formatCurrency(dish.effectivePrice)}
                  </strong>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {bestChefKitchen && (
        <section className="best-chef-spotlight" aria-label={t('homeBestChef')}>
          <div className="best-chef-spotlight__left">
            <span className="best-chef-pill">
              <span aria-hidden="true">★</span> {t('homeBestChef')}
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
            {t('homeOpenMenu')}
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
            {t('homeTabAll')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={fulfillmentTab === 'delivery'}
            className={`fulfillment-tab ${fulfillmentTab === 'delivery' ? 'fulfillment-tab--active' : ''}`}
            onClick={() => setFulfillmentTab('delivery')}
          >
            {t('homeTabDelivery')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={fulfillmentTab === 'pickup'}
            className={`fulfillment-tab ${fulfillmentTab === 'pickup' ? 'fulfillment-tab--active' : ''}`}
            onClick={() => setFulfillmentTab('pickup')}
          >
            {t('homeTabPickup')}
          </button>
        </div>

        <div className="discovery-search">
          <label htmlFor="home-search" className="visually-hidden">
            {t('homeSearchPlaceholder')}
          </label>
          <input
            id="home-search"
            type="search"
            placeholder={t('homeSearchPlaceholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
      </section>

      <section className="cuisines-section">
        <div className="section-header">
          <h2>{t('homeCuisinesTitle')}</h2>
          {selectedCuisine && (
            <button
              type="button"
              className="button--secondary btn-compact"
              onClick={() => setSelectedCuisine('')}
            >
              {t('homeClearFilter')}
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
                ? `${selectedCuisine}`
                : location.lat !== null
                  ? `${t('homeKitchensNear')} ${location.label}`
                  : t('homeAllKitchens')}
            </h2>
            <p className="cafe-card__meta">{t('homeKitchensHint')}</p>
          </div>
          <Link to="/browse" className="text-link">
            {t('homeMoreFilters')}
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
            <h3>{t('homeNoKitchensTitle')}</h3>
            <p className="cafe-card__meta">{t('homeNoKitchensDesc')}</p>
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
