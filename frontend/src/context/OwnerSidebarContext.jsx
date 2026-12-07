import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';

const STORAGE_KEY = 'homecafe_owner_sidebar_collapsed';

const OwnerSidebarContext = createContext(null);

export function OwnerSidebarProvider({ children }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const toggleMobile = useCallback(() => setMobileOpen((prev) => !prev), []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Close mobile drawer when route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!mobileOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <OwnerSidebarContext.Provider
      value={{
        mobileOpen,
        setMobileOpen,
        closeMobile,
        toggleMobile,
        collapsed,
        toggleCollapsed,
      }}
    >
      {children}
    </OwnerSidebarContext.Provider>
  );
}

export function useOwnerSidebar() {
  const ctx = useContext(OwnerSidebarContext);
  if (!ctx) {
    throw new Error('useOwnerSidebar must be used within OwnerSidebarProvider');
  }
  return ctx;
}
