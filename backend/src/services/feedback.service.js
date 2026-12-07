// Business logic for platform-wide app reviews and change requests from customers & kitchen owners.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');

function toPublicFeedback(entry) {
  return {
    id: entry.id,
    userId: entry.userId,
    authorName: entry.user?.name || 'HomeCafe User',
    userRole: entry.userRole,
    category: entry.category,
    rating: entry.rating,
    message: entry.message,
    status: entry.status,
    createdAt: entry.createdAt,
  };
}

async function listAppFeedback() {
  const entries = await prisma.appFeedback.findMany({
    orderBy: [{ createdAt: 'desc' }],
    include: { user: { select: { id: true, name: true } } },
  });
  return entries.map(toPublicFeedback);
}

async function createAppFeedback(user, { category, rating, message }) {
  const created = await prisma.appFeedback.create({
    data: {
      userId: user.id,
      userRole: user.role,
      category,
      rating,
      message,
      status: 'NEW',
    },
    include: { user: { select: { id: true, name: true } } },
  });
  return toPublicFeedback(created);
}

async function updateFeedbackStatus(feedbackId, status) {
  const existing = await prisma.appFeedback.findUnique({ where: { id: feedbackId } });
  if (!existing) {
    throw ApiError.notFound('Feedback item not found');
  }
  const updated = await prisma.appFeedback.update({
    where: { id: feedbackId },
    data: { status },
    include: { user: { select: { id: true, name: true } } },
  });
  return toPublicFeedback(updated);
}

module.exports = {
  listAppFeedback,
  createAppFeedback,
  updateFeedbackStatus,
};
