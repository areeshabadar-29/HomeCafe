import { useState } from 'react';
import useCart from '../../hooks/useCart';
import { formatCurrency } from '../../utils/format';

function AddToCartButton({
  food,
  cafeId,
  cafeName,
  cafeSlug,
  disabled = false,
  compact = false,
  scheduledDate,
  effectivePrice,
  customizations,
  customizationPayload,
  itemKey,
}) {
  const { addItem, getFoodTotalInCart } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const soldOut = food.availableQuantity === 0;
  const inCartForFood = getFoodTotalInCart ? getFoodTotalInCart(food.id) : 0;
  const maxReached = !soldOut && inCartForFood >= (food.availableQuantity ?? Infinity);
  const unitPrice = effectivePrice != null ? Number(effectivePrice) : Number(food.price);

  function handleClick() {
    const added = addItem(
      {
        id: food.id,
        itemKey: itemKey || `${food.id}::base`,
        name: food.name,
        price: unitPrice,
        basePrice: Number(food.price),
        imageUrl: food.imageUrl,
        availableQuantity: food.availableQuantity,
        cafeId: cafeId || food.cafeId,
        cafeName: cafeName || food.cafe?.name,
        cafeSlug: cafeSlug || food.cafe?.slug,
        customizations: customizations || null,
        customizationPayload: customizationPayload || undefined,
      },
      1,
      scheduledDate
    );

    if (added) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1200);
    }
  }

  let buttonText;
  if (compact) {
    buttonText = soldOut ? '×' : justAdded ? '✓' : '+';
  } else if (soldOut) {
    buttonText = 'Sold out';
  } else if (disabled) {
    buttonText = 'Closed for today';
  } else if (maxReached) {
    buttonText = `All ${food.availableQuantity} in tiffin`;
  } else if (justAdded) {
    buttonText = 'Added ✓';
  } else if (effectivePrice != null && effectivePrice !== Number(food.price)) {
    buttonText = `Add to tiffin · ${formatCurrency(unitPrice)}`;
  } else {
    buttonText = 'Add to tiffin';
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || soldOut || maxReached}
      className={`${compact ? 'btn-plus' : justAdded ? '' : 'btn-forest'}`}
      aria-label={soldOut ? `${food.name} sold out` : `Add ${food.name} to tiffin`}
    >
      {buttonText}
    </button>
  );
}

export default AddToCartButton;
