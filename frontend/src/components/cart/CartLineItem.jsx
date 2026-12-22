import { formatCurrency } from '../../utils/format';
import { formatCustomizationSummary } from '../../utils/storefront';
import { resolveMediaUrl } from '../../utils/safeUrl';

function CartLineItem({ item, totalForFoodInCart, onQuantityChange, onRemove }) {
  const customSummary = formatCustomizationSummary(item.customizations);
  const itemKey = item.itemKey || item.foodId;
  const maxStock = item.maxQuantity ?? Infinity;
  const totalInCart = totalForFoodInCart ?? item.quantity;
  const atStockLimit = totalInCart >= maxStock;

  return (
    <div className="cart-line">
      {item.imageUrl && (
        <img
          src={resolveMediaUrl(item.imageUrl)}
          alt={item.name}
          className="cart-line__image"
          referrerPolicy="no-referrer"
        />
      )}

      <div className="cart-line__body">
        <div className="cart-line__header">
          <span>{item.name}</span>
          <strong className="tabular-nums">{formatCurrency(item.price * item.quantity)}</strong>
        </div>

        {customSummary && <p className="cart-line__custom">{customSummary}</p>}

        <p className="cafe-card__meta tabular-nums">{formatCurrency(item.price)} each</p>

        <div className="cart-line__controls">
          <div className="quantity-stepper">
            <button
              type="button"
              onClick={() => onQuantityChange(itemKey, item.quantity - 1)}
              aria-label={`Decrease quantity of ${item.name}`}
            >
              −
            </button>
            <span className="tabular-nums">{item.quantity}</span>
            <button
              type="button"
              onClick={() => onQuantityChange(itemKey, item.quantity + 1)}
              disabled={atStockLimit}
              aria-label={`Increase quantity of ${item.name}`}
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="button--danger"
            onClick={() => onRemove(itemKey)}
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

export default CartLineItem;
