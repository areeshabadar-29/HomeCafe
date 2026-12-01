const ROLES = Object.freeze({
  CUSTOMER: 'CUSTOMER',
  CAFE_OWNER: 'CAFE_OWNER',
  SUPER_ADMIN: 'SUPER_ADMIN',
  // Alias kept for compatibility with any existing references
  ADMIN: 'SUPER_ADMIN',
});

const PUBLIC_SIGNUP_ROLES = [ROLES.CUSTOMER, ROLES.CAFE_OWNER];

module.exports = { ROLES, PUBLIC_SIGNUP_ROLES };
