import { createContext, useState, useEffect, useCallback, useRef } from 'react';
import authApi from '../api/auth.api';
import { setAccessToken, setRefreshHandler } from '../api/client';
import { clearPrivateUserStorage, LOGOUT_EVENT } from '../utils/storageCleanup';

const AuthContext = createContext(null);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // `initializing` covers the one-time silent-refresh attempt on app load
  // (we have no access token yet after a hard refresh, only the httpOnly
  // cookie) — consumers can show a loading state instead of flashing a
  // "logged out" UI before we know the real answer.
  const [initializing, setInitializing] = useState(true);
  const hasAttemptedInit = useRef(false);

  const applySession = useCallback((session) => {
    setAccessToken(session?.accessToken || null);
    setUser(session?.user || null);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const session = await authApi.refresh();
      applySession(session);
      return session.accessToken;
    } catch {
      applySession(null);
      return null;
    }
  }, [applySession]);

  useEffect(() => {
    // Let api/client.js call back into us when it gets a 401, without a
    // circular import between the two modules.
    setRefreshHandler(refreshSession);
  }, [refreshSession]);

  useEffect(() => {
    if (hasAttemptedInit.current) return;
    hasAttemptedInit.current = true;
    refreshSession().finally(() => setInitializing(false));
  }, [refreshSession]);

  const register = useCallback(
    async (fields) => {
      const session = await authApi.register(fields);
      applySession(session);
      return session.user;
    },
    [applySession]
  );

  const login = useCallback(
    async (credentials) => {
      const session = await authApi.login(credentials);
      applySession(session);
      return session.user;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      applySession(null);
      clearPrivateUserStorage();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(LOGOUT_EVENT));
      }
    }
  }, [applySession]);

  // Used when an action elsewhere in the app changes the user's role and
  // the server hands back a fresh token — e.g. creating a café promotes a
  // CUSTOMER to CAFE_OWNER, and the old token still carries the old role.
  const updateSession = useCallback(
    (session) => {
      applySession(session);
    },
    [applySession]
  );

  const updatePreferences = useCallback(async (prefs) => {
    const updatedUser = await authApi.updatePreferences(prefs);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    initializing,
    register,
    login,
    logout,
    updateSession,
    updatePreferences,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthContext, AuthProvider };
