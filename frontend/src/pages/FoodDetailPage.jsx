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

  if (loading) return <p className="container">Loading dish…</p>;

  if (error) {
    return (
      <div className="container" style={{ paddingTop: '2rem' }}>
        <p role="alert">{error}</p>
        <Link to="/browse">← Back to browsing</Link>
      </div>
    );
  }

  const soldOut = food.availableQuantity === 0;

  return (
    <div className="container" style={{ paddingTop: '1rem', maxWidth: 720 }}>
      <p>
        {food.cafe ? (
          <Link to={`/cafes/${food.cafe.id}`}>← {food.cafe.name}</Link>
        ) : (
          <Link to="/browse">← Back to browsing</Link>
        )}
      </p>

      {food.imageUrl && <img src={food.imageUrl} alt="" className="profile-banner" />}

      <h1>{food.name}</h1>
      <p style={{ fontSize: '1.3rem', fontWeight: 600, margin: 0 }}>
        {formatCurrency(food.price)}
      </p>

      <p className="cafe-card__meta">
        {food.categoryName || 'Uncategorised'}
        {food.preparationTimeMinutes ? ` · ready in ~${food.preparationTimeMinutes} min` : ''}
        {soldOut ? ' · Sold out' : ` · ${food.availableQuantity} available`}
      </p>

      {food.description && <p>{food.description}</p>}

      {food.ingredientList?.length > 0 && (
        <>
          <h2 style={{ fontSize: '1.05rem' }}>Ingredients</h2>
          <ul className="ingredient-tags">
            {food.ingredientList.map((ingredient) => (
              <li key={ingredient}>{ingredient}</li>
            ))}
          </ul>
        </>
      )}

      <div style={{ marginTop: '1.5rem' }}>
        <AddToCartButton food={food} cafeId={food.cafe?.id} cafeName={food.cafe?.name} />
      </div>
    </div>
  );
}

export default FoodDetailPage;
