import useCart from '../../hooks/useCart';

function CartSwitchBanner() {
  const { pendingSwitch, confirmCafeSwitch, cancelCafeSwitch } = useCart();

  if (!pendingSwitch) return null;

  return (
    <div className="cart-switch-backdrop" role="dialog" aria-modal="true" aria-labelledby="switch-title">
      <div className="cart-switch-modal">
        <h2 id="switch-title">Start a new tiffin order?</h2>
        <p>
          Your tiffin currently has dishes from <strong>{pendingSwitch.currentCafeName}</strong>.
          Adding from <strong>{pendingSwitch.nextCafeName}</strong> will clear your current items.
        </p>
        <div className="cart-switch-modal__actions">
          <button type="button" className="button--secondary" onClick={cancelCafeSwitch}>
            Keep current tiffin
          </button>
          <button type="button" onClick={confirmCafeSwitch}>
            Start new tiffin
          </button>
        </div>
      </div>
    </div>
  );
}

export default CartSwitchBanner;
