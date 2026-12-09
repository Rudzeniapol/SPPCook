import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { authRouter } from './modules/auth/auth.router.js';
import { categoriesRouter } from './modules/categories/categories.router.js';
import { favoritesRouter } from './modules/favorites/favorites.router.js';
import { notificationsRouter } from './modules/notifications/notifications.router.js';
import { nutritionRouter } from './modules/nutrition/nutrition.router.js';
import { recipesRouter } from './modules/recipes/recipes.router.js';
import { reviewsRouter } from './modules/reviews/reviews.router.js';
import { tagsRouter } from './modules/tags/tags.router.js';
import { uploadsRouter } from './modules/uploads/uploads.router.js';

export function createApp() {
  const uploadDir = path.resolve(env.uploadDir);
  fs.mkdirSync(uploadDir, { recursive: true });

  const app = express();

  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(
    '/uploads',
    express.static(uploadDir, {
      maxAge: '7d',
      setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/tags', tagsRouter);
  app.use('/api/favorites', favoritesRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/recipes/:recipeId/reviews', reviewsRouter);
  app.use('/api/recipes/:recipeId/nutrition', nutritionRouter);
  app.use('/api/recipes', recipesRouter);
  app.use('/api/uploads', uploadsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
