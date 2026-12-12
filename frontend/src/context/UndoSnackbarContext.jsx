import { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';

const UndoSnackbarContext = createContext({
  toast: null,
  showUndo: () => {},
  triggerUndo: () => {},
  dismissToast: () => {},
});

export function UndoSnackbarProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);
  const activeToastRef = useRef(null);

  const flushPendingCommit = useCallback((item) => {
    if (!item || item.settled) return;
    item.settled = true;
    if (typeof item.onCommit === 'function') {
      Promise.resolve(item.onCommit()).catch(() => {
        // Callers handle their own error reporting if needed
      });
    }
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    const current = activeToastRef.current;
    activeToastRef.current = null;
    setToast(null);
    flushPendingCommit(current);
  }, [clearTimer, flushPendingCommit]);

  const triggerUndo = useCallback(() => {
    clearTimer();
    const current = activeToastRef.current;
    activeToastRef.current = null;
    setToast(null);
    if (current && !current.settled) {
      current.settled = true;
      if (typeof current.onUndo === 'function') {
        Promise.resolve(current.onUndo()).catch(() => {
          // Callers handle restore errors if needed
        });
      }
    }
  }, [clearTimer]);

  /**
   * Show an Undo snackbar instead of an "Are you sure?" confirmation popup.
   * - If `onCommit` is provided, it runs automatically when the snackbar expires or closes
   *   unless the user taps Undo.
   * - If the action already ran, pass `onUndo` to reverse it cleanly.
   */
  const showUndo = useCallback(
    ({ message, undoLabel, onUndo, onCommit, durationMs = 5500 }) => {
      clearTimer();
      if (activeToastRef.current) {
        flushPendingCommit(activeToastRef.current);
      }

      const next = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        message,
        undoLabel,
        onUndo,
        onCommit,
        durationMs,
        settled: false,
      };
      activeToastRef.current = next;
      setToast(next);

      timerRef.current = setTimeout(() => {
        if (activeToastRef.current?.id === next.id) {
          activeToastRef.current = null;
          setToast(null);
          flushPendingCommit(next);
        }
      }, durationMs);
    },
    [clearTimer, flushPendingCommit]
  );

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  return (
    <UndoSnackbarContext.Provider
      value={{
        toast,
        showUndo,
        triggerUndo,
        dismissToast,
      }}
    >
      {children}
    </UndoSnackbarContext.Provider>
  );
}

export function useUndoSnackbar() {
  return useContext(UndoSnackbarContext);
}
