import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { HttpError } from '../../lib/http-error.js';
import { slugify } from '../../lib/slug.js';
import type { SearchRecipesInput, UpsertRecipeInput } from './recipes.schema.js';

const listSelect = {
  id: true,
  title: true,
  description: true,
  cookingMinutes: true,
  servings: true,
  difficulty: true,
  imageUrl: true,
  ratingAvg: true,
  ratingCount: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
  category: { select: { id: true, name: true, slug: true } },
  tags: { select: { id: true, name: true, slug: true } },
  _count: { select: { favorites: true, reviews: true } },
} satisfies Prisma.RecipeSelect;

const detailInclude = {
  author: { select: { id: true, name: true } },
  category: { select: { id: true, name: true, slug: true } },
  tags: { select: { id: true, name: true, slug: true } },
  ingredients: { orderBy: { position: 'asc' } },
  steps: { orderBy: { position: 'asc' } },
  _count: { select: { favorites: true, reviews: true } },
} satisfies Prisma.RecipeInclude;

function buildWhere(params: SearchRecipesInput): Prisma.RecipeWhereInput {
  const and: Prisma.RecipeWhereInput[] = [{ isPublished: true }];

  if (params.q) {
    and.push({
      OR: [
        { title: { contains: params.q, mode: 'insensitive' } },
        { description: { contains: params.q, mode: 'insensitive' } },
        { ingredients: { some: { name: { contains: params.q, mode: 'insensitive' } } } },
      ],
    });
  }
  if (params.categoryId) and.push({ categoryId: params.categoryId });
  if (params.categorySlug) and.push({ category: { slug: params.categorySlug } });
  if (params.difficulty) and.push({ difficulty: params.difficulty });
  if (params.maxMinutes) and.push({ cookingMinutes: { lte: params.maxMinutes } });
  if (params.minRating) and.push({ ratingAvg: { gte: params.minRating } });
  if (params.authorId) and.push({ authorId: params.authorId });

  for (const slug of params.tags ?? []) {
    and.push({ tags: { some: { slug } } });
  }
  // AND по ингредиентам: отдельное условие some на каждый — иначе один
  // ингредиент удовлетворил бы весь список.
  for (const name of params.includeIngredients ?? []) {
    and.push({ ingredients: { some: { name: { contains: name, mode: 'insensitive' } } } });
  }
  if (params.excludeIngredients?.length) {
    for (const name of params.excludeIngredients) {
      and.push({ ingredients: { none: { name: { contains: name, mode: 'insensitive' } } } });
    }
  }

  return { AND: and };
}

function buildOrderBy(sort: SearchRecipesInput['sort']): Prisma.RecipeOrderByWithRelationInput[] {
  switch (sort) {
    case 'oldest':
      return [{ createdAt: 'asc' }];
    case 'rating':
      return [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }];
    case 'popular':
      return [{ favorites: { _count: 'desc' } }, { createdAt: 'desc' }];
    case 'fastest':
      return [{ cookingMinutes: 'asc' }];
    case 'newest':
    default:
      return [{ createdAt: 'desc' }];
  }
}

/** Множество id рецептов, добавленных пользователем в избранное. */
async function favoriteIds(userId: string | undefined, recipeIds: string[]): Promise<Set<string>> {
  if (!userId || recipeIds.length === 0) return new Set();
  const rows = await prisma.favorite.findMany({
    where: { userId, recipeId: { in: recipeIds } },
    select: { recipeId: true },
  });
  return new Set(rows.map((r) => r.recipeId));
}

async function runSearch(
  params: SearchRecipesInput,
  userId: string | undefined,
  restrictToIds?: string[],
) {
  const where: Prisma.RecipeWhereInput = restrictToIds
    ? { AND: [buildWhere(params), { id: { in: restrictToIds } }] }
    : buildWhere(params);
  const skip = (params.page - 1) * params.limit;

  const [total, rows] = await prisma.$transaction([
    prisma.recipe.count({ where }),
    prisma.recipe.findMany({
      where,
      select: listSelect,
      orderBy: buildOrderBy(params.sort),
      skip,
      take: params.limit,
    }),
  ]);

  const favorites = await favoriteIds(userId, rows.map((r) => r.id));

  return {
    items: rows.map((r) => ({
      ...r,
      favoritesCount: r._count.favorites,
      reviewsCount: r._count.reviews,
      isFavorite: favorites.has(r.id),
      _count: undefined,
    })),
    page: params.page,
    limit: params.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / params.limit)),
  };
}

export function search(params: SearchRecipesInput, userId?: string) {
  return runSearch(params, userId);
}

/** Поиск, ограниченный набором id (используется для списка избранного). */
export function searchByIds(ids: string[], params: SearchRecipesInput, userId?: string) {
  return runSearch(params, userId, ids);
}

export async function getById(id: string, userId?: string) {
  const recipe = await prisma.recipe.findUnique({ where: { id }, include: detailInclude });
  if (!recipe) throw HttpError.notFound('Рецепт не найден');

  const favorites = await favoriteIds(userId, [recipe.id]);
  const myReview = userId
    ? await prisma.review.findUnique({
        where: { userId_recipeId: { userId, recipeId: recipe.id } },
      })
    : null;

  return {
    ...recipe,
    favoritesCount: recipe._count.favorites,
    reviewsCount: recipe._count.reviews,
    isFavorite: favorites.has(recipe.id),
    isOwner: recipe.authorId === userId,
    myReview,
    _count: undefined,
  };
}

/** Находит существующие теги по slug и создаёт недостающие. */
async function connectTags(tx: Prisma.TransactionClient, names: string[]) {
  const unique = new Map<string, string>();
  for (const name of names) {
    const slug = slugify(name);
    if (slug) unique.set(slug, name.trim());
  }
  const result: { id: string }[] = [];
  for (const [slug, name] of unique) {
    const tag = await tx.tag.upsert({
      where: { slug },
      update: {},
      create: { slug, name },
      select: { id: true },
    });
    result.push(tag);
  }
  return result;
}

function nestedChildren(input: UpsertRecipeInput) {
  return {
    ingredients: input.ingredients.map((ing, index) => ({
      name: ing.name,
      amount: ing.amount || null,
      unit: ing.unit || null,
      position: index,
    })),
    steps: input.steps.map((text, index) => ({ text, position: index })),
  };
}

export async function create(input: UpsertRecipeInput, authorId: string) {
  const children = nestedChildren(input);

  return prisma.$transaction(async (tx) => {
    const tags = await connectTags(tx, input.tags);
    return tx.recipe.create({
      data: {
        title: input.title,
        description: input.description,
        cookingMinutes: input.cookingMinutes,
        servings: input.servings,
        difficulty: input.difficulty,
        imageUrl: input.imageUrl || null,
        categoryId: input.categoryId || null,
        authorId,
        ingredients: { create: children.ingredients },
        steps: { create: children.steps },
        tags: { connect: tags },
      },
      include: detailInclude,
    });
  });
}

async function assertOwner(recipeId: string, userId: string) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: { authorId: true },
  });
  if (!recipe) throw HttpError.notFound('Рецепт не найден');
  if (recipe.authorId !== userId) throw HttpError.forbidden('Можно изменять только свои рецепты');
}

export async function update(id: string, input: UpsertRecipeInput, userId: string) {
  await assertOwner(id, userId);
  const children = nestedChildren(input);

  return prisma.$transaction(async (tx) => {
    const tags = await connectTags(tx, input.tags);
    // Вложенные коллекции проще пересоздать целиком, чем диффить порядок.
    await tx.recipeIngredient.deleteMany({ where: { recipeId: id } });
    await tx.step.deleteMany({ where: { recipeId: id } });

    return tx.recipe.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description,
        cookingMinutes: input.cookingMinutes,
        servings: input.servings,
        difficulty: input.difficulty,
        imageUrl: input.imageUrl || null,
        categoryId: input.categoryId || null,
        ingredients: { create: children.ingredients },
        steps: { create: children.steps },
        tags: { set: tags },
      },
      include: detailInclude,
    });
  });
}

export async function remove(id: string, userId: string) {
  await assertOwner(id, userId);
  await prisma.recipe.delete({ where: { id } });
}
