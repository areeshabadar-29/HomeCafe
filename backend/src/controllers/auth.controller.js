const asyncHandler = require('express-async-handler');
const authService = require('../services/auth.service');
const env = require('../config/env');
const { sendSuccess } = require('../utils/ApiResponse');

function getRefreshCookieOptions(req) {
  const isHttps =
    env.refreshCookie.secure ||
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https';
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function setRefreshCookie(req, res, token) {
  res.cookie(env.refreshCookie.name, token, getRefreshCookieOptions(req));
}

function clearRefreshCookie(req, res) {
  const opts = getRefreshCookieOptions(req);
  res.clearCookie(env.refreshCookie.name, {
    path: opts.path,
    secure: opts.secure,
    sameSite: opts.sameSite,
  });
}

const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.register(req.body);
  setRefreshCookie(req, res, refreshToken);
  sendSuccess(res, 201, 'Account created', { user, accessToken });
});

const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.login(req.body);
  setRefreshCookie(req, res, refreshToken);
  sendSuccess(res, 200, 'Logged in', { user, accessToken });
});

const refresh = asyncHandler(async (req, res) => {
  const incomingRefreshToken = req.cookies?.[env.refreshCookie.name];
  const { user, accessToken, refreshToken } = await authService.refresh(incomingRefreshToken);
  setRefreshCookie(req, res, refreshToken);
  sendSuccess(res, 200, 'Token refreshed', { user, accessToken });
});

const logout = asyncHandler(async (req, res) => {
  const incomingRefreshToken = req.cookies?.[env.refreshCookie.name];
  await authService.logout(incomingRefreshToken);
  clearRefreshCookie(req, res);
  sendSuccess(res, 200, 'Logged out');
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getById(req.user.id);
  sendSuccess(res, 200, 'Current user', { user });
});

const updatePreferences = asyncHandler(async (req, res) => {
  const user = await authService.updatePreferences(req.user.id, req.body);
  sendSuccess(res, 200, 'Preferences updated', { user });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.requestPasswordReset(req.body);
  sendSuccess(
    res,
    200,
    'If an account exists for this email, password reset instructions have been prepared.',
    result
  );
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  clearRefreshCookie(req, res);
  sendSuccess(res, 200, 'Password updated. You can now sign in with your new password.', {
    reset: true,
  });
});

const superAdminStatus = asyncHandler(async (req, res) => {
  const status = await authService.getSuperAdminBootstrapStatus();
  sendSuccess(res, 200, 'Super Admin status', status);
});

const claimSuperAdmin = asyncHandler(async (req, res) => {
  const setupSecret = req.body.setupSecret || req.headers['x-setup-secret'];
  const { user, accessToken, refreshToken } = await authService.claimSuperAdmin({
    ...req.body,
    setupSecret,
  });
  setRefreshCookie(req, res, refreshToken);
  sendSuccess(res, 201, 'Super Admin claimed', { user, accessToken });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
  updatePreferences,
  forgotPassword,
  resetPassword,
  superAdminStatus,
  claimSuperAdmin,
};
