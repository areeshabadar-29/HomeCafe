import { Link } from 'react-router-dom';
import useCart from '../../hooks/useCart';
import { formatCurrency } from '../../utils/format';

function StickyTiffinBar() {
  const { isEmpty, itemCount, subtotal, cafeName } = useCart();

  if (isEmpty) return null;

  return (
    <div className="sticky-tiffin" role="region" aria-label="Current tiffin order">
      <div className="sticky-tiffin__inner container">
        <div className="sticky-tiffin__info">
          <strong>
            Tiffin box: {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </strong>
          <span>
            {cafeName} · {formatCurrency(subtotal)}
          </span>
        </div>
        <Link to="/cart" className="sticky-tiffin__btn">
          Review order →
        </Link>
      </div>
    </div>
  );
}

export default StickyTiffinBar;
