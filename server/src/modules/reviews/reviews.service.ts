import { prisma } from '../../lib/prisma.js';

/**
 * Пересчитывает денормализованный рейтинг рецепта по его отзывам.
 * Вызывается после каждого изменения отзыва.
 */
export async function recalculateRating(recipeId: string) {
  const aggregate = await prisma.review.aggregate({
    where: { recipeId },
    _avg: { rating: true },
    _count: { rating: true },
  });

  const ratingCount = aggregate._count.rating;
  const ratingAvg = ratingCount > 0 ? Number((aggregate._avg.rating ?? 0).toFixed(2)) : 0;

  await prisma.recipe.update({
    where: { id: recipeId },
    data: { ratingAvg, ratingCount },
  });

  return { ratingAvg, ratingCount };
}
