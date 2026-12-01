import { useContext } from 'react';
import { CafeContext } from '../context/CafeContext.jsx';

function useCafe() {
  const ctx = useContext(CafeContext);
  if (!ctx) {
    throw new Error('useCafe must be used within a CafeProvider');
  }
  return ctx;
}

export default useCafe;
