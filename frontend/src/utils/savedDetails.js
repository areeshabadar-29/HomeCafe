export const ADDRESS_LABEL_OPTIONS = [
  { value: 'HOME', label: 'Home' },
  { value: 'WORK', label: 'Work' },
  { value: 'OTHER', label: 'Other' },
];

export const PAYMENT_METHOD_OPTIONS = [
  {
    value: 'CASH_ON_DELIVERY',
    label: 'Cash on Delivery',
    shortLabel: 'Cash',
    badge: 'Pay at door',
    hint: 'Pay in cash on delivery or pickup — no online charge now.',
    checkoutNote:
      'No online charge now. Pay cash when your food arrives or at pickup; the driver or kitchen confirms collection.',
  },
  {
    value: 'JAZZCASH',
    label: 'JazzCash',
    shortLabel: 'JazzCash',
    badge: 'Sandbox wallet',
    hint: 'Instant sandbox authorization with demo receipt reference.',
    checkoutNote:
      'Sandbox wallet mode: your order is authorized immediately with a demo reference and auto-refunds if cancelled.',
  },
  {
    value: 'EASYPAISA',
    label: 'Easypaisa',
    shortLabel: 'Easypaisa',
    badge: 'Sandbox wallet',
    hint: 'Instant sandbox authorization with demo receipt reference.',
    checkoutNote:
      'Sandbox wallet mode: your order is authorized immediately with a demo reference and auto-refunds if cancelled.',
  },
  {
    value: 'CARD',
    label: 'Card Checkout',
    shortLabel: 'Card',
    badge: 'Sandbox hosted',
    hint: 'Hosted provider stub — card numbers are never stored here.',
    checkoutNote:
      'Sandbox hosted card mode: HomeCafe never collects or stores real card numbers. Authorized immediately for demo orders.',
  },
];

export function getPaymentMethodOption(value) {
  return (
    PAYMENT_METHOD_OPTIONS.find((opt) => opt.value === value) || PAYMENT_METHOD_OPTIONS[0]
  );
}

export function formatPaymentMethod(value) {
  const match = PAYMENT_METHOD_OPTIONS.find((opt) => opt.value === value);
  return match ? match.label : value || 'Cash on Delivery';
}

export function formatPaymentStatus(status, paymentMethod) {
  const normalized = String(status || 'PENDING').toUpperCase();
  if (normalized === 'PAID') return 'Paid';
  if (normalized === 'AUTHORIZED') return 'Authorized (Sandbox)';
  if (normalized === 'REFUNDED') return 'Refunded';
  if (normalized === 'FAILED') return 'Payment failed';
  return paymentMethod === 'CASH_ON_DELIVERY' ? 'Pay cash on delivery' : 'Payment pending';
}

export function getPaymentStatusTone(status) {
  const normalized = String(status || 'PENDING').toUpperCase();
  if (normalized === 'PAID') return 'paid';
  if (normalized === 'AUTHORIZED') return 'authorized';
  if (normalized === 'REFUNDED') return 'refunded';
  if (normalized === 'FAILED') return 'failed';
  return 'pending';
}

export function formatAddressLabel(value) {
  const match = ADDRESS_LABEL_OPTIONS.find((opt) => opt.value === value);
  return match ? match.label : value || 'Home';
}
