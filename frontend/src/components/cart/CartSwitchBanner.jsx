import useCart from '../../hooks/useCart';

function CartSwitchBanner() {
  const { pendingSwitch, confirmCafeSwitch, cancelCafeSwitch } = useCart();

  if (!pendingSwitch) return null;

  return (
    <div className="cart-switch-backdrop" role="dialog" aria-modal="true" aria-labelledby="switch-title">
      <div className="cart-switch-modal">
        <h2 id="switch-title">Switch to {pendingSwitch.nextCafeName}?</h2>
        <p>
          Your current tiffin has dishes from <strong>{pendingSwitch.currentCafeName}</strong>.
          Don&apos;t worry — we will <strong>save</strong> your{' '}
          <strong>{pendingSwitch.currentCafeName}</strong> tiffin in My Cart so you can place that
          order whenever you&apos;re ready.
        </p>
        <div className="cart-switch-modal__actions">
          <button type="button" className="button--secondary" onClick={cancelCafeSwitch}>
            Stay with {pendingSwitch.currentCafeName}
          </button>
          <button type="button" className="btn-primary" onClick={confirmCafeSwitch}>
            Save &amp; switch kitchen
          </button>
        </div>
      </div>
    </div>
  );
}

export default CartSwitchBanner;
