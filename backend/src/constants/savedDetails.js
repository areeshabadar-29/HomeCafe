// Allowed string constants for saved customer details (SQL Server / Prisma has no native enums).

const ADDRESS_LABELS = Object.freeze({
  HOME: 'HOME',
  WORK: 'WORK',
  OTHER: 'OTHER',
});

const ADDRESS_LABEL_LIST = Object.values(ADDRESS_LABELS);

const PAYMENT_METHODS = Object.freeze({
  CASH_ON_DELIVERY: 'CASH_ON_DELIVERY',
  JAZZCASH: 'JAZZCASH',
  EASYPAISA: 'EASYPAISA',
  CARD: 'CARD',
});

const PAYMENT_METHOD_LIST = Object.values(PAYMENT_METHODS);

module.exports = {
  ADDRESS_LABELS,
  ADDRESS_LABEL_LIST,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LIST,
};
