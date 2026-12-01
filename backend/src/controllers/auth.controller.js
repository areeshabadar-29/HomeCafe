const asyncHandler = require('express-async-handler');
const authService = require('../services/auth.service');
const env = require('../config/env');
const { sendSuccess } = require('../utils/ApiResponse');

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.refreshCookie.secure,
  sameSite: 'lax',
  path: '/api/auth', // only sent back on auth endpoints, not every request
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matches JWT_REFRESH_EXPIRES_IN default
};

function setRefreshCookie(res, token) {
  res.cookie(env.refreshCookie.name, token, REFRESH_COOKIE_OPTIONS);
}

function clearRefreshCookie(res) {
  res.clearCookie(env.refreshCookie.name, { path: REFRESH_COOKIE_OPTIONS.path });
}

const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.register(req.body);
  setRefreshCookie(res, refreshToken);
  sendSuccess(res, 201, 'Account created', { user, accessToken });
});

const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.login(req.body);
  setRefreshCookie(res, refreshToken);
  sendSuccess(res, 200, 'Logged in', { user, accessToken });
});

const refresh = asyncHandler(async (req, res) => {
  const incomingRefreshToken = req.cookies?.[env.refreshCookie.name];
  const { user, accessToken, refreshToken } = await authService.refresh(incomingRefreshToken);
  setRefreshCookie(res, refreshToken);
  sendSuccess(res, 200, 'Token refreshed', { user, accessToken });
});

const logout = asyncHandler(async (req, res) => {
  clearRefreshCookie(res);
  sendSuccess(res, 200, 'Logged out');
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getById(req.user.id);
  sendSuccess(res, 200, 'Current user', { user });
});

module.exports = { register, login, refresh, logout, me };
