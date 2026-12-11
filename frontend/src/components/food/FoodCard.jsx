import { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/format';

function FoodCard({
  food,
  onEdit,
  onToggleEnabled,
  onToggleAvailableToday,
  onDuplicate,
  onQuantityChange,
  onDelete,
}) {
  const [quantity, setQuantity] = useState(String(food.availableQuantity));
  const [savingQuantity, setSavingQuantity] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    setQuantity(String(food.availableQuantity));
  }, [food.availableQuantity]);

  async function commitQuantity(nextVal) {
    const parsed = Math.max(0, Math.floor(Number(nextVal)));
    if (!Number.isFinite(parsed)) return;
    setQuantity(String(parsed));
    if (parsed === food.availableQuantity) return;

    setSavingQuantity(true);
    try {
      await onQuantityChange(food.id, parsed);
    } finally {
      setSavingQuantity(false);
    }
  }

  function handleQuantitySave() {
    commitQuantity(quantity);
  }

  const currentQty = Number(food.availableQuantity ?? 0);
  const isAvailableToday = Boolean(food.isEnabled && currentQty > 0);
  const restockTarget = Number(food.dailyCapacity || 0) > 0 ? Number(food.dailyCapacity) : 10;

  async function handleOneTapAvailability() {
    setSavingQuantity(true);
    try {
      if (onToggleAvailableToday) {
        await onToggleAvailableToday(food, !isAvailableToday);
      } else {
        await onQuantityChange(food.id, isAvailableToday ? 0 : restockTarget);
      }
    } finally {
      setSavingQuantity(false);
    }
  }

  async function handleDuplicateClick() {
    if (!onDuplicate) return;
    setDuplicating(true);
    try {
      await onDuplicate(food);
    } finally {
      setDuplicating(false);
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
          {food.dailyCapacity > 0 ? ` · Daily cap ${food.dailyCapacity}` : ''}
          {!food.isEnabled && ' · Hidden'}
          {food.isEnabled && currentQty === 0 && ' · Sold out'}
        </p>

        {food.description && <p className="food-card__desc">{food.description}</p>}

        {food.ingredientList?.length > 0 && (
          <p className="food-card__ingredients">{food.ingredientList.join(' · ')}</p>
        )}

        <div className="food-card__stock-row">
          <div className="stock-stepper">
            <label htmlFor={`qty-${food.id}`}>Plates left</label>
            <div className="stock-stepper__controls">
              <button
                type="button"
                className="button--secondary stock-stepper__btn"
                aria-label={`Decrease ${food.name} stock`}
                disabled={savingQuantity || currentQty <= 0}
                onClick={() => commitQuantity(Math.max(0, currentQty - 1))}
              >
                −
              </button>
              <input
                id={`qty-${food.id}`}
                type="number"
                min="0"
                className="tabular-nums"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                onBlur={handleQuantitySave}
              />
              <button
                type="button"
                className="button--secondary stock-stepper__btn"
                aria-label={`Increase ${food.name} stock`}
                disabled={savingQuantity}
                onClick={() => commitQuantity(currentQty + 1)}
              >
                +
              </button>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isAvailableToday}
            className={`btn-compact stock-soldout-btn ${
              isAvailableToday ? 'btn-forest' : 'button--danger'
            }`}
            disabled={savingQuantity}
            onClick={handleOneTapAvailability}
          >
            {isAvailableToday ? 'Available today ✓' : 'Sold out'}
          </button>
        </div>
        {savingQuantity && <small className="cafe-card__meta">Saving stock…</small>}

        <div className="food-card__actions">
          <button type="button" onClick={() => onEdit(food)}>
            Edit
          </button>
          {onDuplicate && (
            <button
              type="button"
              disabled={duplicating}
              onClick={handleDuplicateClick}
              className="button--secondary"
            >
              {duplicating ? 'Copying…' : 'Duplicate'}
            </button>
          )}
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
