import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * Autosaves form state to localStorage so non-technical users never lose their
 * typing if they refresh, lose internet, or close the tab.
 *
 * Returns { restored, lastSavedAt, clearDraft }.
 */
export default function useFormDraft(storageKey, value, onRestore, enabled = true) {
  const [restored, setRestored] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const hydratedRef = useRef(false);
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;

  // Restore saved draft once on mount (if enabled)
  useEffect(() => {
    if (!enabled || !storageKey || hydratedRef.current) return;
    hydratedRef.current = true;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.data) {
        onRestoreRef.current?.(parsed.data);
        setRestored(true);
        if (parsed.savedAt) {
          setLastSavedAt(parsed.savedAt);
        }
      }
    } catch {
      // Ignore malformed draft data
    }
  }, [storageKey, enabled]);

  // Autosave on changes (debounced lightly to avoid excessive writes)
  useEffect(() => {
    if (!enabled || !storageKey || !hydratedRef.current) return undefined;
    const timer = setTimeout(() => {
      try {
        const now = Date.now();
        localStorage.setItem(storageKey, JSON.stringify({ data: value, savedAt: now }));
        setLastSavedAt(now);
      } catch {
        // Ignore quota/private-browsing errors
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [storageKey, value, enabled]);

  const clearDraft = useCallback(() => {
    setRestored(false);
    setLastSavedAt(null);
    if (!storageKey) return;
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  return { restored, lastSavedAt, clearDraft };
}
