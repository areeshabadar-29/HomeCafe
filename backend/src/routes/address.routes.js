const express = require('express');
const addressController = require('../controllers/address.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  createAddressSchema,
  updateAddressSchema,
  addressIdParamSchema,
} = require('../validators/address.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', addressController.listAddresses);
router.post('/', validate(createAddressSchema), addressController.createAddress);
router.patch('/:addressId', validate(updateAddressSchema), addressController.updateAddress);
router.patch(
  '/:addressId/default',
  validate(addressIdParamSchema),
  addressController.setDefaultAddress
);
router.delete('/:addressId', validate(addressIdParamSchema), addressController.deleteAddress);

module.exports = router;
