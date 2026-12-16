// Conversation types for order-scoped chat (SQL Server string constants).

const CONVERSATION_TYPES = Object.freeze({
  CUSTOMER_OWNER: 'CUSTOMER_OWNER',
  CUSTOMER_DRIVER: 'CUSTOMER_DRIVER',
});

const CONVERSATION_TYPE_LIST = Object.values(CONVERSATION_TYPES);

module.exports = {
  CONVERSATION_TYPES,
  CONVERSATION_TYPE_LIST,
};
