import "server-only";
import type { Role } from "@prisma/client";
import { cache } from "react";
import { db } from "@/lib/db";

export type PendingPayout = { id: string; amount: number; currency: string; from: string };

/**
 * Непрочитанные (сколько и последнее) + выплаты, ждущие ответа, — для колокольчика и зелёных полос.
 * Тот же ответ отдаёт /api/notifications/unread для опроса с телефона.
 */
export async function loadUnread(userId: string) {
  const [count, latest, payouts] = await Promise.all([
    db.notificationRecipient.count({ where: { userId, readAt: null } }),
    db.notificationRecipient.findFirst({
      where: { userId, readAt: null },
      orderBy: { notification: { createdAt: "desc" } },
      select: { notification: { select: { id: true, title: true } } },
    }),
    db.payout.findMany({
      where: { userId, status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 5,
      select: { id: true, amount: true, currency: true, createdBy: { select: { name: true } } },
    }),
  ]);
  return {
    count,
    latest: latest?.notification ?? null,
    payouts: payouts.map((p): PendingPayout => ({ id: p.id, amount: p.amount, currency: p.currency, from: p.createdBy.name })),
  };
}

/** Один раз за рендер (шапка и полосы). */
export const unreadState = cache(loadUnread);

export function listNotifications(userId: string) {
  return db.notificationRecipient.findMany({
    where: { userId },
    orderBy: { notification: { createdAt: "desc" } },
    take: 100,
    select: { id: true, readAt: true, notification: { select: { title: true, body: true, createdAt: true } } },
  });
}

export function markAllRead(userId: string) {
  return db.notificationRecipient.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}

/**
 * Кому слать «всем»: люди с активным членством нужной роли в незаблокированных точках.
 * Админам и заблокированным — не шлём.
 */
export async function recipientsByRoles(roles: Role[]): Promise<string[]> {
  const rows = await db.membership.findMany({
    where: {
      role: { in: roles },
      active: true,
      user: { blockedAt: null, isAdmin: false },
      organization: { archivedAt: null, business: { blockedAt: null } },
    },
    select: { userId: true },
    distinct: ["userId"],
  });
  return rows.map((r) => r.userId);
}

/** Из выбранных людей — только те, кто действительно работает в этой точке. */
export async function recipientsInOrg(organizationId: string, userIds: string[]): Promise<string[]> {
  const rows = await db.membership.findMany({
    where: { organizationId, active: true, userId: { in: userIds }, user: { blockedAt: null, isAdmin: false } },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}

/** Точки с людьми — для формы отправки в админке. */
export function orgsWithPeople() {
  return db.organization.findMany({
    where: { archivedAt: null },
    orderBy: [{ business: { name: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      business: { select: { name: true } },
      memberships: {
        where: { active: true, user: { blockedAt: null, isAdmin: false } },
        orderBy: [{ role: "asc" }, { user: { name: "asc" } }],
        select: { role: true, user: { select: { id: true, name: true, login: true } } },
      },
    },
  });
}

/** История отправленного: сколько получили и сколько прочитали. */
export async function sentNotifications() {
  const list = await db.notification.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, title: true, body: true, audience: true, createdAt: true, _count: { select: { recipients: true } } },
  });
  const read = await db.notificationRecipient.groupBy({
    by: ["notificationId"],
    where: { notificationId: { in: list.map((n) => n.id) }, readAt: { not: null } },
    _count: { _all: true },
  });
  const readOf = new Map(read.map((r) => [r.notificationId, r._count._all]));
  return list.map((n) => ({ ...n, total: n._count.recipients, read: readOf.get(n.id) ?? 0 }));
}
