// Two-tier driver approvals: Super Admin global approval & Café Owner per-kitchen approval.

const prisma = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { DRIVER_APPROVAL_STATUS } = require('../../constants/driver');
const notificationService = require('../notification.service');
const { isApprovedForCafe, toPublicDriverProfile } = require('./driverSerializer');

async function listAllDriversForAdmin() {
  const profiles = await prisma.driverProfile.findMany({
    orderBy: [{ createdAt: 'desc' }],
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
      cafeApprovals: {
        include: { cafe: { select: { id: true, name: true } } },
      },
    },
  });
  return profiles.map(toPublicDriverProfile);
}

async function setGlobalDriverApproval(driverProfileId, approvalStatus) {
  const profile = await prisma.driverProfile.findUnique({
    where: { id: driverProfileId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      cafeApprovals: { include: { cafe: { select: { id: true, name: true } } } },
    },
  });
  if (!profile) {
    throw ApiError.notFound('Driver profile not found');
  }

  const updated = await prisma.driverProfile.update({
    where: { id: driverProfileId },
    data: {
      approvalStatus,
      ...(approvalStatus === DRIVER_APPROVAL_STATUS.REJECTED ? { isOnline: false } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      cafeApprovals: { include: { cafe: { select: { id: true, name: true } } } },
    },
  });

  await notificationService.createNotification({
    userId: profile.userId,
    type: 'DRIVER_APPROVAL',
    title:
      approvalStatus === DRIVER_APPROVAL_STATUS.APPROVED
        ? 'You are approved for all HomeCafe kitchens!'
        : `Driver application status: ${approvalStatus}`,
    message:
      approvalStatus === DRIVER_APPROVAL_STATUS.APPROVED
        ? 'Super Admin approved your driver profile. You can now go online and accept deliveries from any café.'
        : `Your global driver approval status was updated to ${approvalStatus}.`,
  });

  return toPublicDriverProfile(updated);
}

async function listDriversForOwner(cafeId) {
  const profiles = await prisma.driverProfile.findMany({
    where: { user: { isActive: true } },
    orderBy: [{ isOnline: 'desc' }, { createdAt: 'desc' }],
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      cafeApprovals: {
        where: { cafeId },
        include: { cafe: { select: { id: true, name: true } } },
      },
    },
  });

  return profiles.map((p) => {
    const cafeApproval = p.cafeApprovals?.[0] || null;
    const approvedForThisCafe = isApprovedForCafe(p, cafeId);
    return {
      ...toPublicDriverProfile(p),
      cafeApprovalStatus: cafeApproval?.status || null,
      approvedForThisCafe,
    };
  });
}

async function setCafeDriverApproval(cafeId, driverProfileId, status) {
  const [cafe, profile] = await Promise.all([
    prisma.cafe.findUnique({ where: { id: cafeId }, select: { id: true, name: true } }),
    prisma.driverProfile.findUnique({ where: { id: driverProfileId } }),
  ]);

  if (!cafe) throw ApiError.notFound('Café not found');
  if (!profile) throw ApiError.notFound('Driver profile not found');

  if (profile.approvalStatus === DRIVER_APPROVAL_STATUS.REJECTED && status === 'APPROVED') {
    throw ApiError.forbidden('This driver was suspended/rejected by platform administration');
  }

  await prisma.driverCafeApproval.upsert({
    where: { cafeId_driverProfileId: { cafeId, driverProfileId } },
    create: { cafeId, driverProfileId, status },
    update: { status },
  });

  await notificationService.createNotification({
    userId: profile.userId,
    type: 'DRIVER_CAFE_APPROVAL',
    title:
      status === DRIVER_APPROVAL_STATUS.APPROVED
        ? `${cafe.name} approved you as a driver`
        : `${cafe.name} removed driver approval`,
    message:
      status === DRIVER_APPROVAL_STATUS.APPROVED
        ? `You can now go online and accept delivery orders from ${cafe.name}.`
        : `Your driver approval for ${cafe.name} was set to ${status}.`,
  });

  const drivers = await listDriversForOwner(cafeId);
  return drivers.find((d) => d.id === driverProfileId);
}

module.exports = {
  listAllDriversForAdmin,
  setGlobalDriverApproval,
  listDriversForOwner,
  setCafeDriverApproval,
};
