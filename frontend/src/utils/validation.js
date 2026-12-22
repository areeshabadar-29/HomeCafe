// Centralized client-side input validation patterns and numeric/length bounds.

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
export const EMAIL_HTML_PATTERN = '^[^\\s@]+@[^\\s@]+\\.[A-Za-z]{2,}$';

// Accepts local & international phone formats: 03001234567, 0300-1234567, +92 300 1234567
export const PHONE_REGEX = /^\+?\d[\d\s-]{6,18}\d$/;
export const PHONE_HTML_PATTERN = '^\\+?\\d[\\d\\s-]{6,18}\\d$';

// Vehicle registration plate format (letters, numbers, spaces, hyphens)
export const PLATE_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s-]{1,18}[A-Za-z0-9]$/;
export const PLATE_HTML_PATTERN = '^[A-Za-z0-9][A-Za-z0-9\\s-]{1,18}[A-Za-z0-9]$';

export const BOUNDS = {
  NAME_MIN: 2,
  NAME_MAX: 80,
  EMAIL_MAX: 120,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 72,
  PHONE_MIN: 8,
  PHONE_MAX: 20,
  PRICE_MIN: 1,
  PRICE_MAX: 500000,
  QTY_MIN: 0,
  QTY_MAX: 10000,
  PREP_MIN: 0,
  PREP_MAX: 480,
};

export function validateEmailAddress(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed || trimmed.length > BOUNDS.EMAIL_MAX || !EMAIL_REGEX.test(trimmed)) {
    return false;
  }
  return true;
}

export function validatePhoneNumber(value, { required = false } = {}) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return !required;
  return PHONE_REGEX.test(trimmed);
}
