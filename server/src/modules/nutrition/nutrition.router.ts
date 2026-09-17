import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../lib/async-handler.js';
import { validate } from '../../middleware/validate.js';
import { getRecipeNutrition } from './nutrition.service.js';

const recipeParams = z.object({ recipeId: z.string().uuid('Некорректный идентификатор') });

// mergeParams — роутер монтируется как /api/recipes/:recipeId/nutrition
export const nutritionRouter = Router({ mergeParams: true });

/** Пищевая ценность рецепта по данным стороннего сервиса Open Food Facts. */
nutritionRouter.get(
  '/',
  validate(recipeParams, 'params'),
  asyncHandler(async (req, res) => {
    const nutrition = await getRecipeNutrition(req.params.recipeId!);
    res.json(nutrition);
  }),
);
