import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import { prisma } from '../../lib/prisma.js';

export const tagsRouter = Router();

tagsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const tags = await prisma.tag.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { recipes: true } } },
    });
    res.json(
      tags
        .filter((t) => t._count.recipes > 0)
        .map((t) => ({ id: t.id, name: t.name, slug: t.slug, recipesCount: t._count.recipes })),
    );
  }),
);
