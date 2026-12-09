import { prisma } from '../../prisma/db.js';
import { HttpError } from '../../lib/http.js';

const maxPageSize = 50;

export async function listNotifications(userId: string, requestedLimit?: number) {
  const take = Math.max(1, Math.min(maxPageSize, Math.floor(requestedLimit ?? 20)));
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { items, unreadCount };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const notification = await prisma.notification.findFirst({ where: { id: notificationId, userId } });
  if (!notification) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Notification not found');
  if (notification.readAt) return notification;
  await prisma.notification.updateMany({
    where: { id: notificationId, userId, readAt: null },
    data: { readAt: new Date() },
  });
  return prisma.notification.findFirst({ where: { id: notificationId, userId } });
}

export async function markAllNotificationsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updated: result.count };
}
