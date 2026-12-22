// Client-side URL protocol guard and cross-origin media resolver.
// - Blocks javascript:/vbscript:/data:text/html XSS URLs.
// - Resolves backend-hosted `/uploads/...` paths against the API origin when
//   the frontend is deployed separately (e.g. Netlify frontend + Render API).

const SAFE_PROTOCOL_RE = /^(https?:|\/)/i;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i;

function getBackendOrigin() {
  const apiBase = import.meta.env.VITE_API_BASE_URL || '';
  if (/^https?:\/\//i.test(apiBase)) {
    return apiBase.replace(/\/api\/?$/, '').replace(/\/$/, '');
  }
  return '';
}

export function toSafeUrl(rawUrl, fallback = '') {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  if (SAFE_PROTOCOL_RE.test(trimmed) || SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function resolveMediaUrl(rawUrl, fallback = '') {
  const safe = toSafeUrl(rawUrl, fallback);
  if (!safe) return fallback;
  if (safe.startsWith('/uploads/')) {
    const origin = getBackendOrigin();
    return origin ? `${origin}${safe}` : safe;
  }
  return safe;
}

export function toSafePhoneHref(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') return '#';
  const cleaned = rawPhone.replace(/[^\d+\-\s()]/g, '').trim();
  return cleaned ? `tel:${cleaned}` : '#';
}
