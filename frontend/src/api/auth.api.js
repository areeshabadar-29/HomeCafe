import client from './client';

async function register({ name, email, password, phone, role, vehicleType, plateNumber }) {
  const { data } = await client.post('/auth/register', {
    name,
    email,
    password,
    phone,
    role,
    ...(role === 'DRIVER' ? { vehicleType, plateNumber } : {}),
  });
  return data.data;
}

async function login({ email, password }) {
  const { data } = await client.post('/auth/login', { email, password });
  return data.data;
}

async function refresh() {
  const { data } = await client.post('/auth/refresh');
  return data.data;
}

async function logout() {
  await client.post('/auth/logout');
}

async function getMe() {
  const { data } = await client.get('/auth/me');
  return data.data.user;
}

async function updatePreferences({ defaultPaymentMethod }) {
  const { data } = await client.patch('/auth/preferences', { defaultPaymentMethod });
  return data.data.user;
}

async function forgotPassword({ email }) {
  const { data } = await client.post('/auth/forgot-password', { email });
  return data.data;
}

async function resetPassword({ token, newPassword }) {
  const { data } = await client.post('/auth/reset-password', { token, newPassword });
  return data.data;
}

async function getSuperAdminStatus() {
  const { data } = await client.get('/auth/super-admin/status');
  return data.data; // { claimed, envConfigured }
}

async function claimSuperAdmin({ name, email, password, setupSecret }) {
  const { data } = await client.post('/auth/super-admin/claim', {
    name,
    email,
    password,
    ...(setupSecret ? { setupSecret } : {}),
  });
  return data.data;
}

export default {
  register,
  login,
  refresh,
  logout,
  getMe,
  updatePreferences,
  forgotPassword,
  resetPassword,
  getSuperAdminStatus,
  claimSuperAdmin,
};
