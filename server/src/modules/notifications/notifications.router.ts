import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../lib/async-handler.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { notificationHub } from '../../realtime/notification-hub.js';
import { countUnread, notificationInclude, serialize } from './notifications.service.js';

const idParams = z.object({ id: z.string().uuid('Некорректный идентификатор') });

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  onlyUnread: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

/** История уведомлений: нужна, чтобы страница открывалась с актуальным списком. */
notificationsRouter.get(
  '/',
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { limit, onlyUnread } = res.locals.query as z.infer<typeof listQuerySchema>;
    const userId = req.user!.sub;

    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId, ...(onlyUnread ? { isRead: false } : {}) },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: notificationInclude,
      }),
      countUnread(userId),
    ]);

    res.json({ items: items.map(serialize), unreadCount });
  }),
);

notificationsRouter.post(
  '/:id/read',
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    const userId = req.user!.sub;
    // updateMany с userId в условии — чужое уведомление прочитать нельзя.
    const updated = await prisma.notification.updateMany({
      where: { id: req.params.id!, userId },
      data: { isRead: true },
    });
    if (updated.count === 0) throw HttpError.notFound('Уведомление не найдено');

    const unreadCount = await countUnread(userId);
    notificationHub.publish(userId, { type: 'unread', unreadCount });
    res.json({ unreadCount });
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    const userId = req.user!.sub;
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    notificationHub.publish(userId, { type: 'unread', unreadCount: 0 });
    res.json({ unreadCount: 0 });
  }),
);

notificationsRouter.delete(
  '/:id',
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    const userId = req.user!.sub;
    const deleted = await prisma.notification.deleteMany({
      where: { id: req.params.id!, userId },
    });
    if (deleted.count === 0) throw HttpError.notFound('Уведомление не найдено');

    const unreadCount = await countUnread(userId);
    notificationHub.publish(userId, { type: 'unread', unreadCount });
    res.json({ unreadCount });
  }),
);
