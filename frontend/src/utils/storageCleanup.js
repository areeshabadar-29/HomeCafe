// Clears all cached private user data from browser storage on logout
// while preserving non-sensitive UI preferences (theme & language).

const PRESERVED_LOCAL_KEYS = new Set(['hc_theme', 'hc_lang']);

const EXPLICIT_PRIVATE_KEYS = [
  'homecafe_cart',
  'homecafe_saved_tiffins',
  'hc_location_prefs',
  'hc_saved_addresses',
  'hc_recent_searches',
];

export function clearPrivateUserStorage() {
  if (typeof window === 'undefined') return;

  try {
    for (const key of EXPLICIT_PRIVATE_KEYS) {
      localStorage.removeItem(key);
    }

    // Remove all autosaved form drafts (hc_draft_*) and any other private cached keys
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || PRESERVED_LOCAL_KEYS.has(k)) continue;
      if (k.startsWith('hc_draft_') || k.startsWith('homecafe_') || k.startsWith('hc_private_')) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }

  try {
    sessionStorage.clear();
  } catch {
    // Ignore sessionStorage errors
  }
}

export const LOGOUT_EVENT = 'homecafe:logout';
export const FORBIDDEN_EVENT = 'homecafe:forbidden';
