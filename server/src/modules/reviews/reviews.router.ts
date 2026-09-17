import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../lib/async-handler.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { HttpError } from '../../lib/http-error.js';
import { notify } from '../notifications/notifications.service.js';
import { recalculateRating } from './reviews.service.js';

const recipeParams = z.object({ recipeId: z.string().uuid('Некорректный идентификатор') });

const upsertReviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Оценка от 1 до 5').max(5, 'Оценка от 1 до 5'),
  comment: z.string().trim().max(1000).optional().or(z.literal('')),
});

// mergeParams — роутер монтируется как /api/recipes/:recipeId/reviews
export const reviewsRouter = Router({ mergeParams: true });

reviewsRouter.get(
  '/',
  validate(recipeParams, 'params'),
  asyncHandler(async (req, res) => {
    const reviews = await prisma.review.findMany({
      where: { recipeId: req.params.recipeId! },
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, name: true } } },
    });
    res.json(reviews);
  }),
);

/** Создаёт или обновляет отзыв текущего пользователя (один отзыв на рецепт). */
reviewsRouter.put(
  '/',
  requireAuth,
  validate(recipeParams, 'params'),
  validate(upsertReviewSchema),
  asyncHandler(async (req, res) => {
    const recipeId = req.params.recipeId!;
    const userId = req.user!.sub;

    const recipe = await prisma.recipe.findUnique({
      where: { id: recipeId },
      select: { authorId: true, title: true },
    });
    if (!recipe) throw HttpError.notFound('Рецепт не найден');
    if (recipe.authorId === userId) {
      throw HttpError.forbidden('Нельзя оценивать собственный рецепт');
    }

    const data = { rating: req.body.rating, comment: req.body.comment || null };
    const review = await prisma.review.upsert({
      where: { userId_recipeId: { userId, recipeId } },
      update: data,
      create: { ...data, userId, recipeId },
      include: { user: { select: { id: true, name: true } } },
    });

    const rating = await recalculateRating(recipeId);

    // Уведомление автору рецепта — уходит в его открытые вкладки по WebSocket.
    await notify({
      userId: recipe.authorId,
      actorId: userId,
      recipeId,
      type: 'REVIEW_ADDED',
      title: `Новый отзыв на «${recipe.title}»`,
      body: `${review.user.name} поставил${review.comment ? ' оценку' : ''} ${review.rating} из 5${
        review.comment ? `: ${review.comment.slice(0, 120)}` : ''
      }`,
    });

    res.json({ review, rating });
  }),
);

reviewsRouter.delete(
  '/',
  requireAuth,
  validate(recipeParams, 'params'),
  asyncHandler(async (req, res) => {
    const recipeId = req.params.recipeId!;
    const deleted = await prisma.review.deleteMany({
      where: { userId: req.user!.sub, recipeId },
    });
    if (deleted.count === 0) throw HttpError.notFound('Отзыв не найден');

    const rating = await recalculateRating(recipeId);
    res.json({ rating });
  }),
);
