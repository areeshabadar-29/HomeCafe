import { useState } from 'react';
import useCart from '../../hooks/useCart';

function AddToCartButton({ food, cafeId, cafeName, cafeSlug, disabled, compact = false }) {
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
        cafeSlug: cafeSlug || food.cafe?.slug,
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
      className={`${compact ? 'btn-plus' : justAdded ? '' : 'button--secondary'}`}
      aria-label={soldOut ? `${food.name} sold out` : `Add ${food.name} to tiffin`}
    >
      {compact ? (soldOut ? '×' : justAdded ? '✓' : '+') : soldOut ? 'Sold out' : justAdded ? 'Added ✓' : 'Add to tiffin'}
    </button>
  );
}

export default AddToCartButton;
