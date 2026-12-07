// Mounted at /api/foods — for looking up a single dish by id without
// knowing its café (e.g. a shared link, or a cart line re-validating its
// item). Café-scoped menu management lives in food.routes.js.

const express = require('express');
const foodController = require('../controllers/food.controller');
const discoveryController = require('../controllers/discovery.controller');
const reviewController = require('../controllers/review.controller');
const validate = require('../middleware/validate');
const { publicFoodIdSchema } = require('../validators/food.validator');
const { searchFoodsSchema } = require('../validators/discovery.validator');
const { listFoodReviewsSchema } = require('../validators/review.validator');

const router = express.Router();

// Dish search across every café. Registered before '/:foodId' so the
// literal root path isn't captured as a param.
router.get('/', validate(searchFoodsSchema), discoveryController.searchFoods);

router.get('/:foodId/reviews', validate(listFoodReviewsSchema), reviewController.listFoodReviews);
router.get('/:foodId', validate(publicFoodIdSchema), foodController.getPublicFood);

module.exports = router;
