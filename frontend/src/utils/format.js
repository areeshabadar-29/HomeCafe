// Shared display formatting. Currency is centralised here so switching
// locale/currency later is a one-line change rather than a hunt through
// every component.

const CURRENCY = 'PKR';
const LOCALE = 'en-PK';

function formatCurrency(amount) {
  if (amount === null || amount === undefined) return '—';
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: CURRENCY,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' }).format(new Date(value));
}

export { formatCurrency, formatDate, CURRENCY };
