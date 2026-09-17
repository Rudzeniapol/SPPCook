import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../lib/async-handler.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { slugify } from '../../lib/slug.js';
import { HttpError } from '../../lib/http-error.js';

const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Название минимум 2 символа').max(60),
});

export const categoriesRouter = Router();

categoriesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { recipes: true } } },
    });
    res.json(
      categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        recipesCount: c._count.recipes,
      })),
    );
  }),
);

categoriesRouter.post(
  '/',
  requireAuth,
  validate(createCategorySchema),
  asyncHandler(async (req, res) => {
    const slug = slugify(req.body.name);
    if (!slug) throw HttpError.badRequest('Из названия не удалось построить slug');
    res.status(201).json(
      await prisma.category.create({ data: { name: req.body.name, slug } }),
    );
  }),
);
