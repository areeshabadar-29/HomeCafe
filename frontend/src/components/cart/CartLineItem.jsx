import { formatCurrency } from '../../utils/format';

function CartLineItem({ item, onQuantityChange, onRemove }) {
  return (
    <div className="cart-line">
      {item.imageUrl && (
        <img
          src={item.imageUrl}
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
        <p className="cafe-card__meta tabular-nums">{formatCurrency(item.price)} each</p>

        <div className="cart-line__controls">
          <div className="quantity-stepper">
            <button
              type="button"
              onClick={() => onQuantityChange(item.foodId, item.quantity - 1)}
              aria-label={`Decrease quantity of ${item.name}`}
            >
              −
            </button>
            <span className="tabular-nums">{item.quantity}</span>
            <button
              type="button"
              onClick={() => onQuantityChange(item.foodId, item.quantity + 1)}
              disabled={item.quantity >= (item.maxQuantity ?? Infinity)}
              aria-label={`Increase quantity of ${item.name}`}
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="button--danger"
            onClick={() => onRemove(item.foodId)}
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

export default CartLineItem;
