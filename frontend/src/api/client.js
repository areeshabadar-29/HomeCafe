// Shared axios instance. Every api/*.api.js file imports THIS instead of
// importing axios directly, so token attachment, refresh-on-401, and the
// base URL are handled in exactly one place.

import axios from 'axios';
import { FORBIDDEN_EVENT } from '../utils/storageCleanup';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const client = axios.create({
  baseURL,
  withCredentials: true, // sends the httpOnly refresh cookie
});

// The access token lives in memory only (set by AuthContext), never in
// localStorage — this keeps it out of reach of XSS-injected scripts that
// can read localStorage. It's lost on a hard refresh, which is exactly
// what the silent-refresh-on-load flow in AuthContext is for.
let accessToken = null;
const tokenListeners = new Set();

function getAccessToken() {
  return accessToken;
}

function setAccessToken(token) {
  accessToken = token;
  tokenListeners.forEach((fn) => {
    try {
      fn(token);
    } catch {
      // ignore listener errors
    }
  });
}

function subscribeAccessToken(listener) {
  tokenListeners.add(listener);
  return () => tokenListeners.delete(listener);
}

client.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// If a 401 comes back and we haven't already retried this request, try
// refreshing the access token once via the refresh cookie, then replay
// the original request.
let refreshHandler = null; // injected by AuthContext to avoid a circular import
function setRefreshHandler(fn) {
  refreshHandler = fn;
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthEndpoint = originalRequest?.url?.includes('/auth/');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint && refreshHandler) {
      originalRequest._retry = true;
      try {
        const newToken = await refreshHandler();
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return client(originalRequest);
        }
      } catch {
        // fall through to reject with the original error
      }
    }

    if (error.response?.status === 403 && typeof window !== 'undefined') {
      const msg =
        error.response?.data?.message ||
        'Access denied (403): you do not have permission to perform this action.';
      window.dispatchEvent(new CustomEvent(FORBIDDEN_EVENT, { detail: { message: msg } }));
    }

    return Promise.reject(error);
  }
);

export default client;
export { getAccessToken, setAccessToken, subscribeAccessToken, setRefreshHandler };
