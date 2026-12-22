import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/format';
import { resolveMediaUrl } from '../../utils/safeUrl';
import {
  getEffectiveCustomOptions,
  normalizeCustomizations,
  getCustomizationKey,
} from '../../utils/storefront';
import AddToCartButton from '../cart/AddToCartButton.jsx';
import DishCustomiser from './DishCustomiser.jsx';

function PublicFoodCard({
  food,
  showCafe = false,
  cafeId,
  cafeName,
  cafeSlug,
  orderingDisabled = false,
  scheduledDate,
}) {
  const options = getEffectiveCustomOptions(food);
  const [selected, setSelected] = useState({
    spiceLevel: options.spiceLevels[0] || null,
    extras: [],
    removals: [],
  });

  const normalized = normalizeCustomizations(selected, options);
  const baseUnitPrice = food.isSurplusActive
    ? Number(food.effectivePrice ?? food.price)
    : Number(food.price);
  const livePrice = Math.round((baseUnitPrice + normalized.extrasTotal) * 100) / 100;
  const originalLivePrice = food.isSurplusActive
    ? Math.round((Number(food.originalPrice ?? food.price) + normalized.extrasTotal) * 100) / 100
    : null;
  const itemKey = getCustomizationKey(food.id, normalized.payload);

  const soldOut = food.availableQuantity === 0;
  const lowStock = !soldOut && food.availableQuantity <= 3;
  const capacity = Math.max(food.dailyCapacity || 12, food.availableQuantity, 1);
  const stockPercent = soldOut
    ? 0
    : Math.min(100, Math.max(6, Math.round((food.availableQuantity / capacity) * 100)));

  return (
    <article
      className={`food-card ${soldOut ? 'food-card--soldout' : ''} ${
        orderingDisabled && !soldOut ? 'food-card--cutoff' : ''
      }`}
    >
      <div className="food-card__media-wrap">
        <Link to={`/foods/${food.id}`} className="food-card__link">
          {food.imageUrl ? (
            <img
              src={resolveMediaUrl(food.imageUrl)}
              alt={food.name}
              className="food-card__image"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="food-card__image food-card__image--empty">
              <span>{food.name.slice(0, 1).toUpperCase()}</span>
            </div>
          )}
        </Link>
        {soldOut ? (
          <span className="sold-out-badge" role="status">
            Sold out
          </span>
        ) : food.isSurplusActive ? (
          <span className="surplus-image-badge" role="status">
            −{food.surplusDiscountPercent}% Surplus
          </span>
        ) : null}
      </div>

      <div className="food-card__body">
        <header className="food-card__header">
          <Link to={`/foods/${food.id}`} className="food-card__title-link">
            <h3>{food.name}</h3>
          </Link>
          <div className="food-card__price-group">
            {originalLivePrice && (
              <span className="food-card__price-strike tabular-nums">
                {formatCurrency(originalLivePrice)}
              </span>
            )}
            <strong
              className={`tabular-nums food-card__live-price ${
                food.isSurplusActive ? 'food-card__price-surplus' : ''
              }`}
            >
              {formatCurrency(livePrice)}
            </strong>
          </div>
        </header>

        <div className="stock-meter">
          <div className="stock-meter__row">
            <span
              className={`stock-meter__count tabular-nums ${
                soldOut
                  ? 'stock-meter__count--soldout'
                  : lowStock
                    ? 'stock-meter__count--low'
                    : ''
              }`}
            >
              {soldOut ? 'Sold out' : `${food.availableQuantity} plates left`}
            </span>
            <span className="food-card__meta">
              {showCafe && food.cafe ? food.cafe.name : food.categoryName || 'Homemade'}
              {food.preparationTimeMinutes ? ` · ${food.preparationTimeMinutes} min` : ''}
            </span>
          </div>

          <div
            className="stock-bar"
            role="progressbar"
            aria-label={`${food.name} remaining plates`}
            aria-valuenow={food.availableQuantity}
            aria-valuemin={0}
            aria-valuemax={capacity}
          >
            <div
              className={`stock-bar__fill ${
                soldOut
                  ? 'stock-bar__fill--soldout'
                  : lowStock
                    ? 'stock-bar__fill--low'
                    : ''
              }`}
              style={{ width: `${stockPercent}%` }}
            />
          </div>
        </div>

        {food.description && <p className="food-card__desc">{food.description}</p>}

        {food.ingredientList?.length > 0 && (
          <p className="food-card__ingredients">{food.ingredientList.slice(0, 5).join(' · ')}</p>
        )}

        <DishCustomiser
          options={options}
          selected={selected}
          onChange={setSelected}
          disabled={soldOut || orderingDisabled}
          idPrefix={`card-${food.id}`}
        />
      </div>

      <div className="food-card__actions">
        <AddToCartButton
          food={food}
          cafeId={cafeId}
          cafeName={cafeName}
          cafeSlug={cafeSlug}
          disabled={orderingDisabled}
          scheduledDate={scheduledDate}
          effectivePrice={livePrice}
          customizations={normalized.displayCustomizations}
          customizationPayload={normalized.payload}
          itemKey={itemKey}
        />
      </div>
    </article>
  );
}

export default PublicFoodCard;
