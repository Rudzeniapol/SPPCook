import type { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { notificationHub, type NotificationEvent } from '../../realtime/notification-hub.js';

type NotificationWithActor = Prisma.NotificationGetPayload<{
  include: { actor: { select: { id: true; name: true } } };
}>;

export const notificationInclude = {
  actor: { select: { id: true, name: true } },
} satisfies Prisma.NotificationInclude;

export function serialize(notification: NotificationWithActor): NotificationEvent {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    isRead: notification.isRead,
    createdAt: notification.createdAt.toISOString(),
    recipeId: notification.recipeId,
    actor: notification.actor,
  };
}

export function countUnread(userId: string) {
  return prisma.notification.count({ where: { userId, isRead: false } });
}

interface NotifyParams {
  userId: string;
  actorId?: string | null;
  recipeId?: string | null;
  type: NotificationType;
  title: string;
  body: string;
}

/**
 * Сохраняет уведомление и сразу же отправляет его получателю по WebSocket.
 *
 * Запись в БД первична: если пользователь сейчас офлайн, он увидит
 * уведомление при следующей загрузке страницы. Сокет — только доставка.
 * Собственные действия пользователя уведомлений не порождают.
 */
export async function notify(params: NotifyParams): Promise<NotificationEvent | null> {
  if (params.actorId && params.actorId === params.userId) return null;

  const notification = await prisma.notification.create({
    data: {
      userId: params.userId,
      actorId: params.actorId ?? null,
      recipeId: params.recipeId ?? null,
      type: params.type,
      title: params.title,
      body: params.body,
    },
    include: notificationInclude,
  });

  const payload = serialize(notification);
  notificationHub.publish(params.userId, { type: 'notification', payload });
  notificationHub.publish(params.userId, {
    type: 'unread',
    unreadCount: await countUnread(params.userId),
  });

  return payload;
}
