import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import useDebouncedValue from '../hooks/useDebouncedValue';
import useLocationPrefs from '../hooks/useLocationPrefs';
import { useLanguage } from '../context/LanguageContext.jsx';
import { getFriendlyError } from '../utils/friendlyError';
import LocationBar from '../components/common/LocationBar.jsx';
import CafeCard from '../components/cafe/CafeCard.jsx';
import PublicFoodCard from '../components/food/PublicFoodCard.jsx';
import Pagination from '../components/common/Pagination.jsx';
import { CardGridSkeleton, ErrorStatePanel } from '../components/common/ListState.jsx';

const EMPTY_FILTERS = {
  categoryName: '',
  minPrice: '',
  maxPrice: '',
  supportsDelivery: false,
  supportsPickup: false,
  availableOnly: false,
  surplusOnly: false,
};

function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { location } = useLocationPrefs();
  const { lang } = useLanguage();

  const [mode, setMode] = useState(searchParams.get('mode') === 'dishes' ? 'dishes' : 'cafes');
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [filters, setFilters] = useState({
    ...EMPTY_FILTERS,
    categoryName: searchParams.get('categoryName') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    surplusOnly: searchParams.get('surplusOnly') === 'true',
  });
  const [filtersOpen, setFiltersOpen] = useState(Boolean(searchParams.get('categoryName')));
  const [page, setPage] = useState(1);

  const [results, setResults] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = {
        search: debouncedSearch || undefined,
        categoryName: filters.categoryName || undefined,
        minPrice: filters.minPrice || undefined,
        maxPrice: filters.maxPrice || undefined,
        availableOnly: filters.availableOnly,
        page,
      };

      if (mode === 'cafes') {
        const data = await discoveryApi.listCafes({
          ...query,
          supportsDelivery: filters.supportsDelivery,
          supportsPickup: filters.supportsPickup,
          lat: location.lat ?? undefined,
          lng: location.lng ?? undefined,
          radiusKm: location.lat !== null && location.radiusKm ? location.radiusKm : undefined,
          sort: location.lat !== null ? 'nearest' : undefined,
        });
        setResults(data.cafes);
        setPagination(data.pagination);
      } else {
        const data = await discoveryApi.searchFoods({
          ...query,
          surplusOnly: filters.surplusOnly,
        });
        setResults(data.foods);
        setPagination(data.pagination);
      }
    } catch (err) {
      setError(getFriendlyError(err, lang));
      setResults([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, [mode, debouncedSearch, filters, page, location.lat, location.lng, location.radiusKm, lang]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const next = {};
    if (debouncedSearch) next.search = debouncedSearch;
    if (mode !== 'cafes') next.mode = mode;
    if (filters.categoryName) next.categoryName = filters.categoryName;
    if (filters.maxPrice) next.maxPrice = filters.maxPrice;
    if (filters.surplusOnly && mode === 'dishes') next.surplusOnly = 'true';
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, mode, filters.categoryName, filters.maxPrice, filters.surplusOnly, setSearchParams]);

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  }

  function handleModeChange(nextMode) {
    setMode(nextMode);
    setPage(1);
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setSearchInput('');
    setPage(1);
  }

  const advancedFilterCount =
    (filters.categoryName ? 1 : 0) +
    (filters.minPrice ? 1 : 0) +
    (filters.maxPrice ? 1 : 0);

  const hasActiveFilters =
    Boolean(searchInput) ||
    advancedFilterCount > 0 ||
    filters.supportsDelivery ||
    filters.supportsPickup ||
    filters.availableOnly ||
    filters.surplusOnly;

  function toggleBudgetCap(capString) {
    const isSame = filters.maxPrice === capString;
    if (!isSame && mode !== 'dishes') {
      setMode('dishes');
    }
    updateFilter('maxPrice', isSame ? '' : capString);
  }

  function toggleSurplusOnly() {
    const next = !filters.surplusOnly;
    if (next && mode !== 'dishes') {
      setMode('dishes');
    }
    updateFilter('surplusOnly', next);
  }

  return (
    <div className="container storefront">
      {mode === 'cafes' && <LocationBar compact />}

      <div className="section-header" style={{ marginTop: '0.85rem' }}>
        <h1>Discover home kitchens</h1>
        <div className="mode-toggle" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'cafes'}
            className={mode === 'cafes' ? '' : 'button--secondary'}
            onClick={() => handleModeChange('cafes')}
          >
            Kitchens
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'dishes'}
            className={mode === 'dishes' ? '' : 'button--secondary'}
            onClick={() => handleModeChange('dishes')}
          >
            Dishes
          </button>
        </div>
      </div>

      {/* Compact single-row Search + Collapsible Filters trigger */}
      <div className="browse-toolbar">
        <div className="browse-toolbar__search">
          <label htmlFor="search" className="visually-hidden">
            Search
          </label>
          <input
            id="search"
            type="search"
            placeholder={
              mode === 'cafes'
                ? 'Search kitchens, owners, cuisines, or neighborhood…'
                : 'Search dishes or ingredients…'
            }
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <button
          type="button"
          aria-expanded={filtersOpen}
          className={`browse-filter-trigger ${
            filtersOpen || advancedFilterCount > 0 ? 'browse-filter-trigger--active' : ''
          }`}
          onClick={() => setFiltersOpen((prev) => !prev)}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="7" y1="12" x2="17" y2="12" />
            <line x1="10" y1="18" x2="14" y2="18" />
          </svg>
          <span>Filters</span>
          {advancedFilterCount > 0 && (
            <span className="browse-filter-trigger__badge tabular-nums">{advancedFilterCount}</span>
          )}
        </button>
      </div>

      {/* Modern toggle pill strip (replaces plain checkboxes) */}
      <div className="browse-pill-bar" role="group" aria-label="Quick filters">
        <button
          type="button"
          aria-pressed={filters.availableOnly}
          className={`filter-pill ${filters.availableOnly ? 'filter-pill--active' : ''}`}
          onClick={() => updateFilter('availableOnly', !filters.availableOnly)}
        >
          {filters.availableOnly ? '✓ ' : ''}In stock
        </button>

        {mode === 'cafes' && (
          <>
            <button
              type="button"
              aria-pressed={filters.supportsDelivery}
              className={`filter-pill ${filters.supportsDelivery ? 'filter-pill--active' : ''}`}
              onClick={() => updateFilter('supportsDelivery', !filters.supportsDelivery)}
            >
              {filters.supportsDelivery ? '✓ ' : ''}Delivery
            </button>
            <button
              type="button"
              aria-pressed={filters.supportsPickup}
              className={`filter-pill ${filters.supportsPickup ? 'filter-pill--active' : ''}`}
              onClick={() => updateFilter('supportsPickup', !filters.supportsPickup)}
            >
              {filters.supportsPickup ? '✓ ' : ''}Pickup
            </button>
          </>
        )}

        <button
          type="button"
          aria-pressed={filters.surplusOnly}
          className={`filter-pill ${filters.surplusOnly ? 'filter-pill--active' : ''}`}
          onClick={toggleSurplusOnly}
        >
          {filters.surplusOnly ? '✓ ' : ''}Surplus deals
        </button>

        <button
          type="button"
          aria-pressed={filters.maxPrice === '300'}
          className={`filter-pill ${filters.maxPrice === '300' ? 'filter-pill--active' : ''}`}
          onClick={() => toggleBudgetCap('300')}
        >
          {filters.maxPrice === '300' ? '✓ ' : ''}Under Rs 300
        </button>

        <button
          type="button"
          aria-pressed={filters.maxPrice === '500'}
          className={`filter-pill ${filters.maxPrice === '500' ? 'filter-pill--active' : ''}`}
          onClick={() => toggleBudgetCap('500')}
        >
          {filters.maxPrice === '500' ? '✓ ' : ''}Under Rs 500
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            className="filter-pill filter-pill--clear"
            onClick={clearFilters}
          >
            ✕ Clear all
          </button>
        )}
      </div>

      {/* Collapsible compact Cuisine & Price panel */}
      {filtersOpen && (
        <div className="browse-advanced-bar" role="region" aria-label="Cuisine and price filters">
          <div>
            <label htmlFor="filter-category">Cuisine</label>
            <input
              id="filter-category"
              value={filters.categoryName}
              placeholder="e.g. Biryani, Desserts"
              onChange={(e) => updateFilter('categoryName', e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="filter-min">Min price (PKR)</label>
            <input
              id="filter-min"
              type="number"
              min="0"
              placeholder="0"
              value={filters.minPrice}
              onChange={(e) => updateFilter('minPrice', e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="filter-max">Max price (PKR)</label>
            <input
              id="filter-max"
              type="number"
              min="0"
              placeholder="Any"
              value={filters.maxPrice}
              onChange={(e) => updateFilter('maxPrice', e.target.value)}
            />
          </div>
        </div>
      )}

      {error && (
        <ErrorStatePanel
          title="Could not load results"
          message={error}
          onRetry={() => setPage((p) => p)}
        />
      )}

      {loading ? (
        <CardGridSkeleton count={6} />
      ) : results.length === 0 ? (
        <div className="empty-panel">
          <h3>Nothing matched</h3>
          <p className="cafe-card__meta">
            Try a different search, adjust your location radius, or clear your filters.
          </p>
        </div>
      ) : (
        <>
          <p className="result-count tabular-nums">
            {pagination?.totalItems}{' '}
            {mode === 'cafes'
              ? pagination?.totalItems === 1
                ? 'kitchen'
                : 'kitchens'
              : pagination?.totalItems === 1
                ? 'dish'
                : 'dishes'}{' '}
            found
          </p>

          <div className={mode === 'cafes' ? 'cafe-grid' : 'food-grid'}>
            {mode === 'cafes'
              ? results.map((cafe) => <CafeCard key={cafe.id} cafe={cafe} />)
              : results.map((food) => <PublicFoodCard key={food.id} food={food} showCafe />)}
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

export default BrowsePage;
