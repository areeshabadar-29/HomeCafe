import { createContext, useState, useEffect, useCallback } from 'react';
import cafeApi from '../api/cafe.api';
import useAuth from '../hooks/useAuth';

const CafeContext = createContext(null);

/**
 * Holds the café belonging to the logged-in user (null if they don't have
 * one). Scoped to the *owner's own* café — browsing other people's cafés
 * is per-page data fetching, not global state, and arrives in Phase 5.
 */
function CafeProvider({ children }) {
  const { isAuthenticated, initializing: authInitializing, updateSession } = useAuth();

  const [cafe, setCafe] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadMyCafe = useCallback(async () => {
    setLoading(true);
    try {
      const myCafe = await cafeApi.getMyCafe();
      setCafe(myCafe);
      return myCafe;
    } catch {
      setCafe(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authInitializing) return;

    if (isAuthenticated) {
      loadMyCafe();
    } else {
      setCafe(null);
    }
  }, [isAuthenticated, authInitializing, loadMyCafe]);

  const createCafe = useCallback(
    async (fields) => {
      const { cafe: created, accessToken, user } = await cafeApi.createCafe(fields);
      setCafe(created);
      // Creating a café promoted this account to CAFE_OWNER — adopt the
      // new token so owner-only routes work immediately.
      updateSession({ user, accessToken });
      return created;
    },
    [updateSession]
  );

  const updateCafe = useCallback(async (cafeId, fields) => {
    const updated = await cafeApi.updateCafe(cafeId, fields);
    setCafe(updated);
    return updated;
  }, []);

  const setActiveState = useCallback(async (cafeId, isActive) => {
    const updated = await cafeApi.setActiveState(cafeId, isActive);
    setCafe(updated);
    return updated;
  }, []);

  const value = {
    cafe,
    hasCafe: Boolean(cafe),
    loading,
    loadMyCafe,
    createCafe,
    updateCafe,
    setActiveState,
  };

  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>;
}

export { CafeContext, CafeProvider };
