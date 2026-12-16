const asyncHandler = require('express-async-handler');
const addressService = require('../services/address.service');
const { sendSuccess } = require('../utils/ApiResponse');

const listAddresses = asyncHandler(async (req, res) => {
  const addresses = await addressService.listMyAddresses(req.user.id);
  sendSuccess(res, 200, 'Saved addresses', { addresses });
});

const createAddress = asyncHandler(async (req, res) => {
  const address = await addressService.createAddress(req.user.id, req.body);
  sendSuccess(res, 201, 'Address saved', { address });
});

const updateAddress = asyncHandler(async (req, res) => {
  const address = await addressService.updateAddress(req.user.id, req.params.addressId, req.body);
  sendSuccess(res, 200, 'Address updated', { address });
});

const setDefaultAddress = asyncHandler(async (req, res) => {
  const address = await addressService.setDefaultAddress(req.user.id, req.params.addressId);
  sendSuccess(res, 200, 'Default address updated', { address });
});

const deleteAddress = asyncHandler(async (req, res) => {
  await addressService.deleteAddress(req.user.id, req.params.addressId);
  sendSuccess(res, 200, 'Address deleted');
});

module.exports = {
  listAddresses,
  createAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
};
