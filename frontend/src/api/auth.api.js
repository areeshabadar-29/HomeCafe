import client from './client';

async function register({ name, email, password, phone }) {
  const { data } = await client.post('/auth/register', { name, email, password, phone });
  return data.data; // { user, accessToken }
}

async function login({ email, password }) {
  const { data } = await client.post('/auth/login', { email, password });
  return data.data; // { user, accessToken }
}

async function refresh() {
  const { data } = await client.post('/auth/refresh');
  return data.data; // { user, accessToken }
}

async function logout() {
  await client.post('/auth/logout');
}

async function getMe() {
  const { data } = await client.get('/auth/me');
  return data.data.user;
}

export default { register, login, refresh, logout, getMe };
