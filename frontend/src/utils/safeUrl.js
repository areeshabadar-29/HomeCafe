// Client-side URL protocol guard preventing javascript:/vbscript:/data:text/html XSS.

const SAFE_PROTOCOL_RE = /^(https?:|\/)/i;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i;

export function toSafeUrl(rawUrl, fallback = '') {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  if (SAFE_PROTOCOL_RE.test(trimmed) || SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}
