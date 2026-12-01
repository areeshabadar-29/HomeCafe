import { useState } from 'react';
import { formatCurrency } from '../../utils/format';

/**
 * One dish in the owner's menu list. Quantity is editable inline because
 * owners adjust "how many left today" far more often than anything else.
 */
function FoodCard({ food, onEdit, onToggleEnabled, onQuantityChange, onDelete }) {
  const [quantity, setQuantity] = useState(String(food.availableQuantity));
  const [savingQuantity, setSavingQuantity] = useState(false);

  async function handleQuantitySave() {
    const parsed = Number(quantity);
    if (!Number.isInteger(parsed) || parsed < 0) return;
    if (parsed === food.availableQuantity) return;

    setSavingQuantity(true);
    try {
      await onQuantityChange(food.id, parsed);
    } finally {
      setSavingQuantity(false);
    }
  }

  return (
    <article className={`food-card ${food.isEnabled ? '' : 'food-card--disabled'}`}>
      {food.imageUrl && <img src={food.imageUrl} alt="" className="food-card__image" />}

      <div className="food-card__body">
        <header className="food-card__header">
          <h3>{food.name}</h3>
          <strong>{formatCurrency(food.price)}</strong>
        </header>

        <p className="food-card__meta">
          {food.categoryName || 'Uncategorised'}
          {food.preparationTimeMinutes ? ` · ${food.preparationTimeMinutes} min` : ''}
          {!food.isEnabled && ' · Hidden'}
          {food.isEnabled && food.availableQuantity === 0 && ' · Sold out'}
        </p>

        {food.description && <p>{food.description}</p>}

        {food.ingredientList?.length > 0 && (
          <ul className="ingredient-tags">
            {food.ingredientList.map((ingredient) => (
              <li key={ingredient}>{ingredient}</li>
            ))}
          </ul>
        )}

        <div className="food-card__quantity">
          <label htmlFor={`qty-${food.id}`}>Qty left</label>
          <input
            id={`qty-${food.id}`}
            type="number"
            min="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            onBlur={handleQuantitySave}
          />
          {savingQuantity && <small>Saving…</small>}
        </div>

        <div className="food-card__actions">
          <button onClick={() => onEdit(food)}>Edit</button>
          <button onClick={() => onToggleEnabled(food)} className="button--secondary">
            {food.isEnabled ? 'Hide' : 'Show'}
          </button>
          <button onClick={() => onDelete(food)} className="button--danger">
            Delete
          </button>
        </div>
      </div>
    </article>
  );
}

export default FoodCard;
