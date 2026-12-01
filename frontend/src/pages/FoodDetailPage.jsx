import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import discoveryApi from '../api/discovery.api';
import { formatCurrency } from '../utils/format';
import AddToCartButton from '../components/cart/AddToCartButton.jsx';

function FoodDetailPage() {
  const { foodId } = useParams();

  const [food, setFood] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await discoveryApi.getFoodById(foodId);
        if (!cancelled) setFood(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.status === 404
              ? 'This dish is not available.'
              : 'Could not load this dish.'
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
  }, [foodId]);

  if (loading) return <p className="container storefront">Loading dish…</p>;

  if (error) {
    return (
      <div className="container storefront">
        <p role="alert" className="form-error">
          {error}
        </p>
        <Link to="/browse">← Back to browsing</Link>
      </div>
    );
  }

  const soldOut = food.availableQuantity === 0;
  const backUrl = food.cafe?.slug
    ? `/cafe/${food.cafe.slug}`
    : food.cafe
      ? `/cafes/${food.cafe.id}`
      : '/browse';

  return (
    <div className="container storefront" style={{ maxWidth: 720 }}>
      <p>
        <Link to={backUrl} className="text-link">
          ← {food.cafe ? food.cafe.name : 'Back to browsing'}
        </Link>
      </p>

      {food.imageUrl && (
        <img
          src={food.imageUrl}
          alt={food.name}
          className="profile-banner"
          referrerPolicy="no-referrer"
        />
      )}

      <div className="section-header" style={{ marginTop: '1rem' }}>
        <h1 style={{ margin: 0 }}>{food.name}</h1>
        <p className="tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0 }}>
          {formatCurrency(food.price)}
        </p>
      </div>

      <p className="cafe-card__meta" style={{ marginTop: '0.4rem' }}>
        {food.categoryName || 'Homemade'}
        {food.preparationTimeMinutes ? ` · ready in ~${food.preparationTimeMinutes} min` : ''}
        {soldOut ? ' · Sold out' : ` · ${food.availableQuantity} plates left`}
      </p>

      {food.description && <p>{food.description}</p>}

      {food.ingredientList?.length > 0 && (
        <div className="ingredient-block">
          <h2>Ingredients</h2>
          <p>{food.ingredientList.join(' · ')}</p>
        </div>
      )}

      <div style={{ marginTop: '1.5rem' }}>
        <AddToCartButton
          food={food}
          cafeId={food.cafe?.id}
          cafeName={food.cafe?.name}
          cafeSlug={food.cafe?.slug}
        />
      </div>
    </div>
  );
}

export default FoodDetailPage;
