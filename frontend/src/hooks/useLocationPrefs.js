import { useContext } from 'react';
import { LocationContext } from '../context/LocationContext.jsx';

function useLocationPrefs() {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationPrefs must be used within LocationProvider');
  }
  return ctx;
}

export default useLocationPrefs;
