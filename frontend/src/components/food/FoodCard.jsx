import { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/format';
import { resolveMediaUrl } from '../../utils/safeUrl';

function FoodCard({
  food,
  onEdit,
  onToggleEnabled,
  onToggleAvailableToday,
  onSetSurplusDeal,
  onDuplicate,
  onQuantityChange,
  onDelete,
}) {
  const [quantity, setQuantity] = useState(String(food.availableQuantity));
  const [savingQuantity, setSavingQuantity] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [surplusPickerOpen, setSurplusPickerOpen] = useState(false);
  const [savingSurplus, setSavingSurplus] = useState(false);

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

  async function handleSurplusSelect(discountPercent) {
    if (!onSetSurplusDeal) return;
    setSavingSurplus(true);
    try {
      await onSetSurplusDeal(food, discountPercent, 3);
      setSurplusPickerOpen(false);
    } finally {
      setSavingSurplus(false);
    }
  }

  return (
    <article className={`food-card ${food.isEnabled ? '' : 'food-card--disabled'}`}>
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

      <div className="food-card__body">
        <header className="food-card__header">
          <h3>{food.name}</h3>
          <div className="food-card__price-group">
            {food.isSurplusActive ? (
              <>
                <span className="food-card__price-strike tabular-nums">
                  {formatCurrency(food.originalPrice ?? food.price)}
                </span>
                <strong className="tabular-nums food-card__price-surplus">
                  {formatCurrency(food.effectivePrice)}
                </strong>
              </>
            ) : (
              <strong className="tabular-nums">{formatCurrency(food.price)}</strong>
            )}
          </div>
        </header>

        {food.isSurplusActive && (
          <div className="surplus-active-strip">
            <span className="surplus-pill">
              −{food.surplusDiscountPercent}% Surplus deal (3h)
            </span>
            {onSetSurplusDeal && (
              <button
                type="button"
                className="surplus-clear-link"
                disabled={savingSurplus}
                onClick={() => handleSurplusSelect(0)}
              >
                {savingSurplus ? 'Ending…' : 'End deal'}
              </button>
            )}
          </div>
        )}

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

        {surplusPickerOpen && onSetSurplusDeal && (
          <div className="surplus-picker-bar" role="group" aria-label="Choose surplus discount">
            <span className="cafe-card__meta" style={{ margin: 0 }}>
              End-of-day discount (3 hrs):
            </span>
            {[30, 40, 50].map((pct) => (
              <button
                key={pct}
                type="button"
                className="browse-pill-chip"
                disabled={savingSurplus}
                onClick={() => handleSurplusSelect(pct)}
              >
                −{pct}%
              </button>
            ))}
            <button
              type="button"
              className="surplus-clear-link"
              disabled={savingSurplus}
              onClick={() => setSurplusPickerOpen(false)}
            >
              Cancel
            </button>
          </div>
        )}

        <div className="food-card__actions">
          <button type="button" onClick={() => onEdit(food)}>
            Edit
          </button>
          {onSetSurplusDeal && !food.isSurplusActive && (
            <button
              type="button"
              className="button--secondary"
              disabled={savingSurplus}
              onClick={() => setSurplusPickerOpen((v) => !v)}
            >
              Surplus deal
            </button>
          )}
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
