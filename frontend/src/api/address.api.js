import client from './client';

async function listAddresses() {
  const { data } = await client.get('/addresses');
  return data.data.addresses;
}

async function createAddress(payload) {
  const { data } = await client.post('/addresses', payload);
  return data.data.address;
}

async function updateAddress(addressId, payload) {
  const { data } = await client.patch(`/addresses/${addressId}`, payload);
  return data.data.address;
}

async function setDefaultAddress(addressId) {
  const { data } = await client.patch(`/addresses/${addressId}/default`);
  return data.data.address;
}

async function deleteAddress(addressId) {
  await client.delete(`/addresses/${addressId}`);
}

export default {
  listAddresses,
  createAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
};
