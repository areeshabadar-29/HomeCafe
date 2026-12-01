import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useCart from '../hooks/useCart';
import useAuth from '../hooks/useAuth';
import orderApi from '../api/order.api';
import discoveryApi from '../api/discovery.api';
import CartLineItem from '../components/cart/CartLineItem.jsx';
import { formatCurrency } from '../utils/format';

function CartPage() {
  const cart = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [cafe, setCafe] = useState(null);
  const [fulfillmentType, setFulfillmentType] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);

  // Load the café's fulfillment options so the form only offers what it
  // actually supports.
  useEffect(() => {
    if (!cart.cafeId) return;
    discoveryApi
      .getCafeProfile(cart.cafeId)
      .then(({ cafe: loadedCafe }) => {
        setCafe(loadedCafe);
        setFulfillmentType(loadedCafe.supportsPickup ? 'PICKUP' : 'DELIVERY');
      })
      .catch(() => setError('Could not load café details.'));
  }, [cart.cafeId]);

  async function handlePlaceOrder(e) {
    e.preventDefault();
    setError('');

    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/cart' } });
      return;
    }

    setPlacing(true);
    try {
      const order = await orderApi.createOrder({
        cafeId: cart.cafeId,
        items: cart.items.map((item) => ({ foodId: item.foodId, quantity: item.quantity })),
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : undefined,
        notes: notes || undefined,
      });
      cart.clearCart();
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      // A stock conflict (409) or a dish that vanished mid-checkout comes
      // back with a message the customer can act on directly.
      setError(err.response?.data?.message || 'Could not place your order.');
    } finally {
      setPlacing(false);
    }
  }

  if (cart.isEmpty) {
    return (
      <div className="container" style={{ paddingTop: '2rem' }}>
        <h1>Your cart</h1>
        <p style={{ color: '#6b7280' }}>Your cart is empty.</p>
        <Link to="/browse">Browse cafés</Link>
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: '2rem', maxWidth: 640 }}>
      <p>
        <Link to={`/cafes/${cart.cafeId}`}>← {cart.cafeName}</Link>
      </p>

      <h1>Your cart</h1>

      <div className="cart-lines">
        {cart.items.map((item) => (
          <CartLineItem
            key={item.foodId}
            item={item}
            onQuantityChange={cart.updateQuantity}
            onRemove={cart.removeItem}
          />
        ))}
      </div>

      <form onSubmit={handlePlaceOrder}>
        {cafe && (cafe.supportsDelivery || cafe.supportsPickup) && (
          <>
            <label htmlFor="fulfillment">How would you like it?</label>
            <select
              id="fulfillment"
              value={fulfillmentType}
              onChange={(e) => setFulfillmentType(e.target.value)}
            >
              {cafe.supportsPickup && <option value="PICKUP">Pickup</option>}
              {cafe.supportsDelivery && <option value="DELIVERY">Delivery</option>}
            </select>
          </>
        )}

        {fulfillmentType === 'DELIVERY' && (
          <>
            <label htmlFor="delivery-address">Delivery address</label>
            <textarea
              id="delivery-address"
              rows={2}
              required
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
            />
          </>
        )}

        <label htmlFor="notes">Notes for the café (optional)</label>
        <textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />

        <p className="cart-summary">
          <span>Total</span>
          <strong>{formatCurrency(cart.subtotal)}</strong>
        </p>

        {error && (
          <p role="alert" style={{ color: 'crimson' }}>
            {error}
          </p>
        )}

        {!isAuthenticated && (
          <p style={{ color: '#6b7280' }}>You'll need to log in to place this order.</p>
        )}

        <button type="submit" disabled={placing}>
          {placing ? 'Placing order…' : isAuthenticated ? 'Place order' : 'Log in to order'}
        </button>
      </form>
    </div>
  );
}

export default CartPage;
