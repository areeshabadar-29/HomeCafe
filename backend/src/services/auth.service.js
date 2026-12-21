// Business logic for authentication and roles.

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { ROLES, PUBLIC_SIGNUP_ROLES } = require('../constants/roles');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('./token.service');

const SALT_ROUNDS = 12;
const PASSWORD_RESET_TTL_MINUTES = 15;
const PASSWORD_RESET_TTL_MS = PASSWORD_RESET_TTL_MINUTES * 60 * 1000;

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function safeEqualStrings(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.role,
    defaultPaymentMethod: user.defaultPaymentMethod || 'CASH_ON_DELIVERY',
    createdAt: user.createdAt,
  };
}

async function issueTokensFor(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: hashToken(refreshToken) },
  });
  return {
    user: toPublicUser(user),
    accessToken,
    refreshToken,
  };
}

async function register({ name, email, password, phone, role, vehicleType, plateNumber }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const assignedRole = PUBLIC_SIGNUP_ROLES.includes(role) ? role : ROLES.CUSTOMER;
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { name, email, passwordHash, phone, role: assignedRole },
    });

    if (assignedRole === ROLES.DRIVER) {
      await tx.driverProfile.create({
        data: {
          userId: created.id,
          vehicleType: vehicleType || 'BIKE',
          plateNumber: (plateNumber || '').trim().toUpperCase(),
          approvalStatus: 'PENDING',
          isOnline: false,
        },
      });
    }

    return created;
  });

  return issueTokensFor(user);
}

async function login({ email, password }) {
  // Optional environment-configured Super Admin override
  if (
    env.superAdmin.email &&
    env.superAdmin.passcode &&
    email === env.superAdmin.email.toLowerCase() &&
    password === env.superAdmin.passcode
  ) {
    let admin = await prisma.user.findUnique({ where: { email } });
    if (!admin) {
      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      admin = await prisma.user.create({
        data: {
          name: 'Platform Super Admin',
          email,
          passwordHash,
          role: ROLES.SUPER_ADMIN,
        },
      });
    }
    return issueTokensFor(admin);
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive || !user.passwordHash) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  return issueTokensFor(user);
}

async function getSuperAdminBootstrapStatus() {
  if (env.superAdmin.email && env.superAdmin.passcode) {
    return { claimed: true, envConfigured: true, setupSecretRequired: false };
  }
  const existing = await prisma.user.findFirst({ where: { role: ROLES.SUPER_ADMIN } });
  const configuredSetupSecret = process.env.SUPER_ADMIN_SETUP_SECRET || env.superAdmin.setupSecret;
  return {
    claimed: Boolean(existing),
    envConfigured: false,
    setupSecretRequired: true,
    claimEnabled: Boolean(!existing && configuredSetupSecret),
  };
}

async function claimSuperAdmin({ name, email, password, setupSecret }) {
  if (env.superAdmin.email && env.superAdmin.passcode) {
    throw ApiError.forbidden('Super Admin credentials are managed by server environment configuration');
  }

  const existingAdmin = await prisma.user.findFirst({ where: { role: ROLES.SUPER_ADMIN } });
  if (existingAdmin) {
    throw ApiError.forbidden('Super Admin setup is disabled because an administrator already exists');
  }

  const configuredSetupSecret = process.env.SUPER_ADMIN_SETUP_SECRET || env.superAdmin.setupSecret;
  if (!configuredSetupSecret) {
    throw ApiError.forbidden(
      'Super Admin claim is disabled until SUPER_ADMIN_SETUP_SECRET is configured on the server'
    );
  }
  if (!safeEqualStrings(setupSecret, configuredSetupSecret)) {
    throw ApiError.forbidden('Invalid Super Admin setup secret');
  }

  const existingEmail = await prisma.user.findUnique({ where: { email } });
  if (existingEmail) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const admin = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: ROLES.SUPER_ADMIN,
    },
  });

  return issueTokensFor(admin);
}

async function refresh(refreshToken) {
  if (!refreshToken) {
    throw ApiError.unauthorized('Missing refresh token');
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || !user.isActive || !user.refreshTokenHash) {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const incomingHash = hashToken(refreshToken);
  if (!safeEqualStrings(incomingHash, user.refreshTokenHash)) {
    // Possible refresh token reuse — revoke active session immediately.
    await prisma.user.update({
      where: { id: user.id },
      data: { refreshTokenHash: null },
    });
    throw ApiError.unauthorized('Refresh token has been revoked. Please sign in again.');
  }

  // Rotate refresh token on every successful refresh.
  return issueTokensFor(user);
}

async function logout(refreshToken) {
  if (!refreshToken) return;
  try {
    const payload = verifyRefreshToken(refreshToken);
    if (payload?.sub) {
      await prisma.user.update({
        where: { id: payload.sub },
        data: { refreshTokenHash: null },
      });
    }
  } catch {
    // Token may already be expired or invalid — cookie will still be cleared.
  }
}

async function getById(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) {
    throw ApiError.notFound('User not found');
  }
  return toPublicUser(user);
}

async function updatePreferences(userId, { defaultPaymentMethod }) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { defaultPaymentMethod },
  });
  return toPublicUser(user);
}

async function requestPasswordReset({ email }) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Always return a generic response so callers cannot enumerate registered emails.
  const baseResult = {
    sent: true,
    expiresInMinutes: PASSWORD_RESET_TTL_MINUTES,
  };

  if (!user || !user.isActive) {
    return baseResult;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: expiresAt,
    },
  });

  // Never return reset tokens in the HTTP response. In explicit local development,
  // log the reset link to the server console only.
  if (process.env.NODE_ENV === 'development') {
    console.log(
      `[HomeCafe Auth] Password reset link for ${user.email}: /reset-password?token=${rawToken}`
    );
  }

  return baseResult;
}

async function resetPassword({ token, newPassword }) {
  const tokenHash = hashToken(token);
  const now = new Date();

  const user = await prisma.user.findFirst({
    where: {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { gt: now },
      isActive: true,
    },
  });

  if (!user) {
    throw ApiError.badRequest(
      'This password reset link is invalid or has expired. Please request a new one.'
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      refreshTokenHash: null,
    },
  });

  return { reset: true };
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  getById,
  updatePreferences,
  requestPasswordReset,
  resetPassword,
  toPublicUser,
  getSuperAdminBootstrapStatus,
  claimSuperAdmin,
};
