const asyncHandler = require('express-async-handler');
const cafeService = require('../services/cafe.service');
const { signAccessToken } = require('../services/token.service');
const { fileToPublicUrl } = require('../utils/fileUrl');
const { sendSuccess } = require('../utils/ApiResponse');

// Pulls the two optional image files out of a multipart request and maps
// them onto the café fields they belong to.
function imageFieldsFrom(req) {
  const fields = {};
  const profileImage = req.files?.profileImage?.[0];
  const bannerImage = req.files?.bannerImage?.[0];

  if (profileImage) fields.profileImageUrl = fileToPublicUrl(profileImage);
  if (bannerImage) fields.bannerImageUrl = fileToPublicUrl(bannerImage);

  return fields;
}

const createCafe = asyncHandler(async (req, res) => {
  const { cafe, user } = await cafeService.createCafe(req.user.id, {
    ...req.body,
    ...imageFieldsFrom(req),
  });

  // The caller's current access token still says role: CUSTOMER. Hand back
  // a fresh one carrying CAFE_OWNER so they can immediately hit
  // owner-only routes without logging out and back in.
  const accessToken = signAccessToken(user);

  sendSuccess(res, 201, 'Café created', {
    cafe,
    accessToken,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

const getMyCafe = asyncHandler(async (req, res) => {
  const cafe = await cafeService.getMyCafe(req.user.id);
  sendSuccess(res, 200, cafe ? 'Your café' : 'No café yet', { cafe });
});

const getCafeById = asyncHandler(async (req, res) => {
  const cafe = await cafeService.getCafeById(req.params.cafeId);
  sendSuccess(res, 200, 'Café details', { cafe });
});

const updateCafe = asyncHandler(async (req, res) => {
  const cafe = await cafeService.updateCafe(req.params.cafeId, {
    ...req.body,
    ...imageFieldsFrom(req),
  });
  sendSuccess(res, 200, 'Café updated', { cafe });
});

const setActiveState = asyncHandler(async (req, res) => {
  const cafe = await cafeService.setActiveState(req.params.cafeId, req.body.isActive);
  sendSuccess(res, 200, cafe.isActive ? 'Café activated' : 'Café deactivated', { cafe });
});

const setPopupNote = asyncHandler(async (req, res) => {
  const cafe = await cafeService.setPopupNote(req.params.cafeId, req.body.popupNote);
  sendSuccess(
    res,
    200,
    cafe.popupNote ? 'Kitchen popup note updated' : 'Kitchen popup note cleared',
    { cafe }
  );
});

const updateCafeScene = asyncHandler(async (req, res) => {
  const cafe = await cafeService.updateCafeScene(req.params.cafeId, req.body);
  sendSuccess(res, 200, '3D café scene & decorations saved', { cafe });
});

module.exports = {
  createCafe,
  getMyCafe,
  getCafeById,
  updateCafe,
  setActiveState,
  setPopupNote,
  updateCafeScene,
};
