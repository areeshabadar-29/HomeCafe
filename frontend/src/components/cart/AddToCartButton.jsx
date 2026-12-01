import { useState } from 'react';
import useCart from '../../hooks/useCart';

/**
 * `food` needs id, name, price, imageUrl, availableQuantity, and cafeId +
 * cafeName (the two aren't always on a bare Food record, so callers that
 * only have a dish without its café — e.g. a search result — should pass
 * them through explicitly).
 *
 * Building a cart does not require an account — only checkout does, which
 * CartPage enforces. So this button works for anonymous visitors too.
 */
function AddToCartButton({ food, cafeId, cafeName, disabled }) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const soldOut = food.availableQuantity === 0;

  function handleClick() {
    const added = addItem(
      {
        id: food.id,
        name: food.name,
        price: food.price,
        imageUrl: food.imageUrl,
        availableQuantity: food.availableQuantity,
        cafeId: cafeId || food.cafeId,
        cafeName: cafeName || food.cafe?.name,
      },
      1
    );

    if (added) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1200);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || soldOut}
      className={justAdded ? '' : 'button--secondary'}
    >
      {soldOut ? 'Sold out' : justAdded ? 'Added ✓' : 'Add to cart'}
    </button>
  );
}

export default AddToCartButton;
