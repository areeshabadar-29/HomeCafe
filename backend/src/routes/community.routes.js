const express = require('express');
const communityController = require('../controllers/community.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const { verifyAccessToken } = require('../services/token.service');
const {
  createTiffinPassSchema,
  passIdParamSchema,
  updateTiffinPassStatusSchema,
  cafeIdCommunitySchema,
} = require('../validators/community.validator');

const router = express.Router();

function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const payload = verifyAccessToken(header.slice('Bearer '.length));
      req.user = { id: payload.sub, email: payload.email, role: payload.role };
    } catch {
      // Guest fallback if token is invalid/expired on public endpoint
    }
  }
  next();
}

// --- Hall of Taste Community Leaderboard ---
router.get('/leaderboard', optionalAuth, communityController.getLeaderboard);

// --- Kitchen Follow & Favorite ---
router.get(
  '/cafes/:cafeId/state',
  optionalAuth,
  validate(cafeIdCommunitySchema),
  communityController.getCafeCommunityState
);
router.post(
  '/cafes/:cafeId/follow',
  authenticate,
  validate(cafeIdCommunitySchema),
  communityController.toggleFollow
);
router.post(
  '/cafes/:cafeId/favorite',
  authenticate,
  validate(cafeIdCommunitySchema),
  communityController.toggleFavorite
);

// --- Weekly & Monthly Student Tiffin Passes ---
router.get('/tiffin-passes/me', authenticate, communityController.listMyTiffinPasses);
router.post(
  '/tiffin-passes',
  authenticate,
  validate(createTiffinPassSchema),
  communityController.createTiffinPass
);
router.post(
  '/tiffin-passes/:passId/skip-tomorrow',
  authenticate,
  validate(passIdParamSchema),
  communityController.skipTomorrow
);
router.post(
  '/tiffin-passes/:passId/redeem',
  authenticate,
  validate(passIdParamSchema),
  communityController.redeemMealCredit
);
router.patch(
  '/tiffin-passes/:passId/status',
  authenticate,
  validate(updateTiffinPassStatusSchema),
  communityController.updateTiffinPassStatus
);

module.exports = router;
