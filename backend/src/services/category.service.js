// Business logic for per-café menu categories.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');

function toPublicCategory(category) {
  if (!category) return null;
  return {
    id: category.id,
    cafeId: category.cafeId,
    name: category.name,
    sortOrder: category.sortOrder,
    foodCount: category._count?.foods,
  };
}

async function listCategories(cafeId) {
  const categories = await prisma.category.findMany({
    where: { cafeId },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { foods: true } } },
  });
  return categories.map(toPublicCategory);
}

async function createCategory(cafeId, { name, sortOrder }) {
  const duplicate = await prisma.category.findFirst({ where: { cafeId, name } });
  if (duplicate) {
    throw ApiError.conflict('You already have a category with that name');
  }

  const category = await prisma.category.create({
    data: { cafeId, name, sortOrder: sortOrder ?? 0 },
  });
  return toPublicCategory(category);
}

/** Loads a category and confirms it belongs to the café in the route. */
async function getOwnedCategory(cafeId, categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.cafeId !== cafeId) {
    // Same 404 either way — don't reveal that another café's category id exists.
    throw ApiError.notFound('Category not found');
  }
  return category;
}

async function updateCategory(cafeId, categoryId, data) {
  await getOwnedCategory(cafeId, categoryId);

  if (data.name) {
    const duplicate = await prisma.category.findFirst({
      where: { cafeId, name: data.name, NOT: { id: categoryId } },
    });
    if (duplicate) {
      throw ApiError.conflict('You already have a category with that name');
    }
  }

  const category = await prisma.category.update({ where: { id: categoryId }, data });
  return toPublicCategory(category);
}

/**
 * Refuses to delete a category that still has foods in it. Cascading would
 * silently delete menu items the owner may not realise are attached, and
 * nulling categoryId would quietly scatter dishes into "Uncategorised".
 * Better to make the owner decide explicitly.
 */
async function deleteCategory(cafeId, categoryId) {
  await getOwnedCategory(cafeId, categoryId);

  const foodCount = await prisma.food.count({ where: { categoryId } });
  if (foodCount > 0) {
    throw ApiError.conflict(
      `This category still has ${foodCount} item(s). Move or delete them first.`
    );
  }

  await prisma.category.delete({ where: { id: categoryId } });
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getOwnedCategory,
  toPublicCategory,
};
