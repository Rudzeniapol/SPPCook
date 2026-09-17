import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../lib/async-handler.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { searchRecipesSchema, upsertRecipeSchema, type SearchRecipesInput } from './recipes.schema.js';
import * as service from './recipes.service.js';

const idParams = z.object({ id: z.string().uuid('Некорректный идентификатор') });

export const recipesRouter = Router();

recipesRouter.get(
  '/',
  optionalAuth,
  validate(searchRecipesSchema, 'query'),
  asyncHandler(async (req, res) => {
    const params = res.locals.query as SearchRecipesInput;
    res.json(await service.search(params, req.user?.sub));
  }),
);

recipesRouter.get(
  '/:id',
  optionalAuth,
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    res.json(await service.getById(req.params.id!, req.user?.sub));
  }),
);

recipesRouter.post(
  '/',
  requireAuth,
  validate(upsertRecipeSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.create(req.body, req.user!.sub));
  }),
);

recipesRouter.put(
  '/:id',
  requireAuth,
  validate(idParams, 'params'),
  validate(upsertRecipeSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.update(req.params.id!, req.body, req.user!.sub));
  }),
);

recipesRouter.delete(
  '/:id',
  requireAuth,
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    await service.remove(req.params.id!, req.user!.sub);
    res.status(204).send();
  }),
);
