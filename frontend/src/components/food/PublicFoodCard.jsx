import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/format';
import AddToCartButton from '../cart/AddToCartButton.jsx';

function PublicFoodCard({ food, showCafe = false, cafeId, cafeName, cafeSlug }) {
  const soldOut = food.availableQuantity === 0;
  const stockMax = Math.max(12, food.availableQuantity);
  const stockPercent = Math.min(100, Math.round((food.availableQuantity / stockMax) * 100));

  return (
    <article className={`food-card ${soldOut ? 'food-card--disabled' : ''}`}>
      <Link to={`/foods/${food.id}`} className="food-card__link">
        {food.imageUrl ? (
          <img
            src={food.imageUrl}
            alt={food.name}
            className="food-card__image"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="food-card__image food-card__image--empty">
            <span>{food.name.slice(0, 1).toUpperCase()}</span>
          </div>
        )}

        <div className="food-card__body">
          <header className="food-card__header">
            <h3>{food.name}</h3>
            <strong className="tabular-nums">{formatCurrency(food.price)}</strong>
          </header>

          <p className="food-card__meta">
            {showCafe && food.cafe ? food.cafe.name : food.categoryName || 'Homemade'}
            {food.preparationTimeMinutes ? ` · ${food.preparationTimeMinutes} min` : ''}
            {soldOut ? ' · Sold out' : ` · ${food.availableQuantity} plates left`}
          </p>

          <div className="stock-bar" aria-hidden="true">
            <div className="stock-bar__fill" style={{ width: `${stockPercent}%` }} />
          </div>

          {food.description && <p className="food-card__desc">{food.description}</p>}

          {food.ingredientList?.length > 0 && (
            <p className="food-card__ingredients">
              {food.ingredientList.slice(0, 5).join(' · ')}
            </p>
          )}
        </div>
      </Link>

      <div className="food-card__actions">
        <AddToCartButton
          food={food}
          cafeId={cafeId}
          cafeName={cafeName}
          cafeSlug={cafeSlug}
        />
      </div>
    </article>
  );
}

export default PublicFoodCard;
