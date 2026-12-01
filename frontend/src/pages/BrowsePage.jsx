import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import useDebouncedValue from '../hooks/useDebouncedValue';
import CafeCard from '../components/cafe/CafeCard.jsx';
import PublicFoodCard from '../components/food/PublicFoodCard.jsx';
import Pagination from '../components/common/Pagination.jsx';

const EMPTY_FILTERS = {
  categoryName: '',
  minPrice: '',
  maxPrice: '',
  supportsDelivery: false,
  supportsPickup: false,
  availableOnly: false,
};

function BrowsePage() {
  // Search params keep the URL shareable — a filtered search can be
  // bookmarked or sent to someone.
  const [searchParams, setSearchParams] = useSearchParams();

  const [mode, setMode] = useState(searchParams.get('mode') === 'dishes' ? 'dishes' : 'cafes');
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [filters, setFilters] = useState({
    ...EMPTY_FILTERS,
    categoryName: searchParams.get('categoryName') || '',
  });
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
        });
        setResults(data.cafes);
        setPagination(data.pagination);
      } else {
        const data = await discoveryApi.searchFoods(query);
        setResults(data.foods);
        setPagination(data.pagination);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load results.');
      setResults([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, [mode, debouncedSearch, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  // Reflect the active search in the URL without adding history entries
  // for every keystroke.
  useEffect(() => {
    const next = {};
    if (debouncedSearch) next.search = debouncedSearch;
    if (mode !== 'cafes') next.mode = mode;
    if (filters.categoryName) next.categoryName = filters.categoryName;
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, mode, filters.categoryName, setSearchParams]);

  // Any filter change invalidates the current page number.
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

  const hasActiveFilters =
    searchInput ||
    filters.categoryName ||
    filters.minPrice ||
    filters.maxPrice ||
    filters.supportsDelivery ||
    filters.supportsPickup ||
    filters.availableOnly;

  return (
    <div className="container" style={{ paddingTop: '2rem' }}>
      <p>
        <Link to="/">← Home</Link>
      </p>

      <h1>Discover home cafés</h1>

      <div className="mode-toggle" role="tablist">
        <button
          role="tab"
          aria-selected={mode === 'cafes'}
          className={mode === 'cafes' ? '' : 'button--secondary'}
          onClick={() => handleModeChange('cafes')}
        >
          Cafés
        </button>
        <button
          role="tab"
          aria-selected={mode === 'dishes'}
          className={mode === 'dishes' ? '' : 'button--secondary'}
          onClick={() => handleModeChange('dishes')}
        >
          Dishes
        </button>
      </div>

      <div className="search-bar">
        <label htmlFor="search" className="visually-hidden">
          Search
        </label>
        <input
          id="search"
          type="search"
          placeholder={
            mode === 'cafes' ? 'Search cafés, food or location…' : 'Search dishes or ingredients…'
          }
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value);
            setPage(1);
          }}
        />
      </div>

      <details className="filters" open>
        <summary>Filters</summary>

        <div className="filters__grid">
          <div>
            <label htmlFor="filter-category">Category</label>
            <input
              id="filter-category"
              value={filters.categoryName}
              placeholder="e.g. Desserts"
              onChange={(e) => updateFilter('categoryName', e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="filter-min">Min price</label>
            <input
              id="filter-min"
              type="number"
              min="0"
              value={filters.minPrice}
              onChange={(e) => updateFilter('minPrice', e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="filter-max">Max price</label>
            <input
              id="filter-max"
              type="number"
              min="0"
              value={filters.maxPrice}
              onChange={(e) => updateFilter('maxPrice', e.target.value)}
            />
          </div>
        </div>

        <div className="filters__checks">
          <label>
            <input
              type="checkbox"
              checked={filters.availableOnly}
              onChange={(e) => updateFilter('availableOnly', e.target.checked)}
            />{' '}
            In stock only
          </label>

          {mode === 'cafes' && (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={filters.supportsDelivery}
                  onChange={(e) => updateFilter('supportsDelivery', e.target.checked)}
                />{' '}
                Delivers
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={filters.supportsPickup}
                  onChange={(e) => updateFilter('supportsPickup', e.target.checked)}
                />{' '}
                Pickup
              </label>
            </>
          )}

          {hasActiveFilters && (
            <button type="button" className="button--secondary" onClick={clearFilters}>
              Clear all
            </button>
          )}
        </div>
      </details>

      {error && (
        <p role="alert" style={{ color: 'crimson' }}>
          {error}
        </p>
      )}

      {loading ? (
        <p>Searching…</p>
      ) : results.length === 0 ? (
        <p style={{ color: '#6b7280' }}>
          Nothing matched. Try a different search or clear your filters.
        </p>
      ) : (
        <>
          <p className="result-count">
            {pagination?.totalItems}{' '}
            {mode === 'cafes'
              ? pagination?.totalItems === 1
                ? 'café'
                : 'cafés'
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
