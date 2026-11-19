import "server-only";
import type { Role } from "@prisma/client";
import { cache } from "react";
import { dictionaries, type Dictionary } from "@/i18n";
import { isLang } from "@/i18n/langs";
import { db } from "@/lib/db";

export type PendingPayout = {
  id: string;
  amount: number;
  currency: string;
  from: string;
  comment: string | null;
  orgId: string;
  /** Название точки — человек может работать в нескольких (TZ 12е Ж1) */
  org: string;
};

/**
 * Непрочитанные (сколько и последнее) + выплаты, ждущие ответа, — для колокольчика и зелёных полос.
 * Тот же ответ отдаёт /api/notifications/unread для опроса с телефона.
 */
export async function loadUnread(userId: string) {
  const [count, latest, payouts, stamp] = await Promise.all([
    db.notificationRecipient.count({ where: { userId, readAt: null } }),
    db.notificationRecipient.findFirst({
      where: { userId, readAt: null },
      orderBy: { notification: { createdAt: "desc" } },
      select: { notification: { select: { id: true, title: true } } },
    }),
    db.payout.findMany({
      where: { userId, status: "PENDING", deletedAt: null },
      orderBy: { createdAt: "asc" },
      take: 5,
      select: {
        id: true,
        amount: true,
        currency: true,
        comment: true,
        organizationId: true,
        createdBy: { select: { name: true } },
        organization: { select: { name: true } },
      },
    }),
    contextStamp(userId),
  ]);
  return {
    count,
    stamp,
    latest: latest?.notification ?? null,
    payouts: payouts.map(
      (p): PendingPayout => ({
        id: p.id,
        amount: p.amount,
        currency: p.currency,
        from: p.createdBy.name,
        comment: p.comment,
        orgId: p.organizationId,
        org: p.organization.name,
      }),
    ),
  };
}

/**
 * «Отпечаток» того, что видно в шапке: точки, роли, должности, оплачено до.
 * Админ поменял роль или продлил подписку → отпечаток другой → телефон сам обновляет экран (TZ 12д А3, А4).
 */
async function contextStamp(userId: string): Promise<string> {
  const rows = await db.membership.findMany({
    where: { userId, active: true, organization: { archivedAt: null, business: { blockedAt: null } } },
    orderBy: { organizationId: "asc" },
    select: { organizationId: true, role: true, title: true, organization: { select: { business: { select: { paidUntil: true } } } } },
  });
  return rows
    .map((r) => `${r.organizationId}:${r.role}:${r.title ?? ""}:${r.organization.business.paidUntil?.toISOString() ?? ""}`)
    .join("|");
}

/** Один раз за рендер (шапка и полосы). */
export const unreadState = cache(loadUnread);

export function listNotifications(userId: string) {
  return db.notificationRecipient.findMany({
    where: { userId },
    orderBy: { notification: { createdAt: "desc" } },
    take: 100,
    select: {
      id: true,
      readAt: true,
      notification: { select: { title: true, body: true, href: true, kind: true, system: true, createdAt: true } },
    },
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
    // Служебные (приглашение, изменение выплаты) — не рассылки админа
    where: { system: false },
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

/** Вид служебного уведомления — от него цвет в списке (TZ 12е Ж10). */
export const NOTIFICATION_KINDS = ["payout_new", "payout_accepted", "payout_rejected", "payout_changed", "payout_deleted"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/**
 * Служебное уведомление одному человеку на ЕГО языке (TZ 12д Г4, Е3): приглашение, выплата.
 * В «Уведомлениях» админки не показывается (system = true). Текст — по строкам (перевод строки):
 * в списке каждая строка отдельно, чтобы «Сотрудник: …» и «кто что сделал» не сливались (Ж10).
 */
export async function notifyUser(
  userId: string,
  createdById: string,
  build: (t: Dictionary) => { title: string; body: string },
  href?: string,
  kind?: NotificationKind,
) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { lang: true, isAdmin: true } });
  if (!u || u.isAdmin) return;
  const { title, body } = build(dictionaries[isLang(u.lang) ? u.lang : "ru"]);
  await db.notification.create({
    data: {
      title,
      body,
      href: href ?? null,
      kind: kind ?? null,
      system: true,
      audience: title,
      createdById,
      recipients: { create: { userId } },
    },
  });
}
