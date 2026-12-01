import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/format';
import AddToCartButton from '../cart/AddToCartButton.jsx';

/**
 * Customer-facing dish card. Distinct from FoodCard, which is the owner's
 * management view with editing controls — this one is read-only and links
 * through to the dish detail page.
 *
 * `cafeId`/`cafeName` are optional overrides for pages (like the café
 * profile) that already know the café and don't get it embedded on each
 * food record — search results do embed `food.cafe`, so those pages can
 * omit the props.
 */
function PublicFoodCard({ food, showCafe = false, cafeId, cafeName }) {
  const soldOut = food.availableQuantity === 0;

  return (
    <article className={`food-card ${soldOut ? 'food-card--disabled' : ''}`}>
      <Link to={`/foods/${food.id}`} className="food-card__link">
        {food.imageUrl && <img src={food.imageUrl} alt="" className="food-card__image" />}

        <div className="food-card__body">
          <header className="food-card__header">
            <h3>{food.name}</h3>
            <strong>{formatCurrency(food.price)}</strong>
          </header>

          <p className="food-card__meta">
            {showCafe && food.cafe ? food.cafe.name : food.categoryName || 'Uncategorised'}
            {food.preparationTimeMinutes ? ` · ${food.preparationTimeMinutes} min` : ''}
            {soldOut && ' · Sold out'}
          </p>

          {food.description && <p>{food.description}</p>}

          {food.ingredientList?.length > 0 && (
            <ul className="ingredient-tags">
              {food.ingredientList.slice(0, 5).map((ingredient) => (
                <li key={ingredient}>{ingredient}</li>
              ))}
            </ul>
          )}
        </div>
      </Link>

      <div className="food-card__actions">
        <AddToCartButton food={food} cafeId={cafeId} cafeName={cafeName} />
      </div>
    </article>
  );
}

export default PublicFoodCard;
