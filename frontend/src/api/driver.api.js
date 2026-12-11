import client from './client';

// --- Driver self-service ---
async function getMyProfile() {
  const { data } = await client.get('/drivers/me');
  return data.data.driver;
}

async function updateMyProfile(payload) {
  const { data } = await client.patch('/drivers/me', payload);
  return data.data.driver;
}

async function setOnlineStatus(isOnline) {
  const { data } = await client.patch('/drivers/me/online', { isOnline });
  return data.data.driver;
}

async function updateLocation(lat, lng) {
  const { data } = await client.patch('/drivers/me/location', { lat, lng });
  return data.data.location;
}

async function listPool() {
  const { data } = await client.get('/drivers/pool');
  return data.data.orders;
}

async function listMyDeliveries() {
  const { data } = await client.get('/drivers/deliveries');
  return data.data.deliveries;
}

async function acceptOrder(orderId, { proposedFee } = {}) {
  const body = proposedFee !== undefined && proposedFee !== '' ? { proposedFee: Number(proposedFee) } : {};
  const { data } = await client.post(`/drivers/orders/${orderId}/accept`, body);
  return data.data.delivery;
}

async function updateDeliveryStatus(orderId, status) {
  const { data } = await client.patch(`/drivers/orders/${orderId}/status`, { status });
  return data.data.delivery;
}

async function proposeFee(orderId, proposedFee) {
  const { data } = await client.post(`/drivers/orders/${orderId}/propose-fee`, {
    proposedFee: Number(proposedFee),
  });
  return data.data.delivery;
}

// --- Customer / Owner fee negotiation response ---
async function respondToProposedFee(orderId, decision) {
  const { data } = await client.patch(`/orders/${orderId}/delivery-fee/respond`, { decision });
  return data.data;
}

// --- Café Owner driver management ---
async function listOwnerDrivers(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/drivers`);
  return data.data.drivers;
}

async function setCafeDriverApproval(cafeId, driverProfileId, status) {
  const { data } = await client.patch(`/cafes/${cafeId}/drivers/${driverProfileId}/approval`, {
    status,
  });
  return data.data.driver;
}

async function assignDriverByOwner(cafeId, orderId, { driverId, deliveryFee }) {
  const body = { driverId };
  if (deliveryFee !== undefined && deliveryFee !== '') {
    body.deliveryFee = Number(deliveryFee);
  }
  const { data } = await client.post(`/cafes/${cafeId}/orders/${orderId}/assign-driver`, body);
  return data.data.delivery;
}

// --- Super Admin driver approvals ---
async function listAdminDrivers() {
  const { data } = await client.get('/admin/drivers');
  return data.data.drivers;
}

async function setAdminDriverApproval(driverProfileId, approvalStatus) {
  const { data } = await client.patch(`/admin/drivers/${driverProfileId}/approval`, {
    approvalStatus,
  });
  return data.data.driver;
}

export default {
  getMyProfile,
  updateMyProfile,
  setOnlineStatus,
  updateLocation,
  listPool,
  listMyDeliveries,
  acceptOrder,
  updateDeliveryStatus,
  proposeFee,
  respondToProposedFee,
  listOwnerDrivers,
  setCafeDriverApproval,
  assignDriverByOwner,
  listAdminDrivers,
  setAdminDriverApproval,
};
