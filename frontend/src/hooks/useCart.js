import { useContext } from 'react';
import { CartContext } from '../context/CartContext.jsx';

function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}

export default useCart;
