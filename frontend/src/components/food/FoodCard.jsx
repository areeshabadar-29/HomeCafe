import { useState } from 'react';
import { formatCurrency } from '../../utils/format';

function FoodCard({ food, onEdit, onToggleEnabled, onQuantityChange, onDelete }) {
  const [quantity, setQuantity] = useState(String(food.availableQuantity));
  const [savingQuantity, setSavingQuantity] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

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
          {food.categoryName || 'Uncategorised'}
          {food.preparationTimeMinutes ? ` · ${food.preparationTimeMinutes} min` : ''}
          {!food.isEnabled && ' · Hidden'}
          {food.isEnabled && food.availableQuantity === 0 && ' · Sold out'}
        </p>

        {food.description && <p className="food-card__desc">{food.description}</p>}

        {food.ingredientList?.length > 0 && (
          <p className="food-card__ingredients">{food.ingredientList.join(' · ')}</p>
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
          <button type="button" onClick={() => onEdit(food)}>
            Edit
          </button>
          <button type="button" onClick={() => onToggleEnabled(food)} className="button--secondary">
            {food.isEnabled ? 'Hide' : 'Show'}
          </button>
          {confirmingDelete ? (
            <>
              <button
                type="button"
                className="button--danger"
                onClick={() => {
                  setConfirmingDelete(false);
                  onDelete(food);
                }}
              >
                Confirm delete
              </button>
              <button
                type="button"
                className="button--secondary"
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="button--danger"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default FoodCard;
