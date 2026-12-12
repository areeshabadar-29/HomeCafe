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
    hint: 'Pay in cash when your order arrives',
  },
  {
    value: 'JAZZCASH',
    label: 'JazzCash',
    shortLabel: 'JazzCash',
    hint: 'Pay via JazzCash mobile wallet',
  },
  {
    value: 'EASYPAISA',
    label: 'Easypaisa',
    shortLabel: 'Easypaisa',
    hint: 'Pay via Easypaisa mobile wallet',
  },
  {
    value: 'CARD',
    label: 'Card (Provider Checkout)',
    shortLabel: 'Card',
    hint: 'Redirected to payment provider — card details are never stored here',
  },
];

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

export function formatAddressLabel(value) {
  const match = ADDRESS_LABEL_OPTIONS.find((opt) => opt.value === value);
  return match ? match.label : value || 'Home';
}
