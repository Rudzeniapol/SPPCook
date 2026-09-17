import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../lib/async-handler.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { HttpError } from '../../lib/http-error.js';
import { notify } from '../notifications/notifications.service.js';
import { searchRecipesSchema, type SearchRecipesInput } from '../recipes/recipes.schema.js';
import * as recipesService from '../recipes/recipes.service.js';

const idParams = z.object({ id: z.string().uuid('Некорректный идентификатор') });

export const favoritesRouter = Router();

favoritesRouter.use(requireAuth);

/** Избранное текущего пользователя с той же пагинацией, что и обычный поиск. */
favoritesRouter.get(
  '/',
  validate(searchRecipesSchema, 'query'),
  asyncHandler(async (req, res) => {
    const params = res.locals.query as SearchRecipesInput;
    const userId = req.user!.sub;

    const favorites = await prisma.favorite.findMany({
      where: { userId },
      select: { recipeId: true },
    });
    const ids = favorites.map((f) => f.recipeId);
    if (ids.length === 0) {
      res.json({ items: [], page: params.page, limit: params.limit, total: 0, totalPages: 1 });
      return;
    }

    const result = await recipesService.searchByIds(ids, params, userId);
    res.json(result);
  }),
);

favoritesRouter.post(
  '/:id',
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    const recipeId = req.params.id!;
    const userId = req.user!.sub;
    const recipe = await prisma.recipe.findUnique({
      where: { id: recipeId },
      select: { id: true, title: true, authorId: true },
    });
    if (!recipe) throw HttpError.notFound('Рецепт не найден');

    // Повторное добавление не должно порождать второе уведомление.
    const already = await prisma.favorite.findUnique({
      where: { userId_recipeId: { userId, recipeId } },
      select: { recipeId: true },
    });

    await prisma.favorite.upsert({
      where: { userId_recipeId: { userId, recipeId } },
      update: {},
      create: { userId, recipeId },
    });
    const favoritesCount = await prisma.favorite.count({ where: { recipeId } });

    if (!already) {
      const actor = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });
      await notify({
        userId: recipe.authorId,
        actorId: userId,
        recipeId,
        type: 'RECIPE_FAVORITED',
        title: `«${recipe.title}» добавили в избранное`,
        body: `${actor?.name ?? 'Пользователь'} сохранил ваш рецепт. Всего в избранном: ${favoritesCount}.`,
      });
    }

    res.status(201).json({ recipeId, isFavorite: true, favoritesCount });
  }),
);

favoritesRouter.delete(
  '/:id',
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    const recipeId = req.params.id!;
    await prisma.favorite.deleteMany({ where: { userId: req.user!.sub, recipeId } });
    const favoritesCount = await prisma.favorite.count({ where: { recipeId } });
    res.json({ recipeId, isFavorite: false, favoritesCount });
  }),
);
