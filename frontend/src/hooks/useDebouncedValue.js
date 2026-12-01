import { useState, useEffect } from 'react';

/**
 * Delays propagating a fast-changing value — used on the search box so a
 * request fires once the user pauses, not on every keystroke.
 */
function useDebouncedValue(value, delayMs = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export default useDebouncedValue;
