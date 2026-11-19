// Админка платформы: только для user.isAdmin. Права проверяются здесь и в каждом действии.
import "server-only";
import type { Prisma, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { dayToDbDate, dbDateToDay, type DayString } from "@/lib/dates";
import { db } from "@/lib/db";
import type { Period } from "@/lib/period";
import { reportListSelect } from "@/lib/queries";
import { summarize, type Totals } from "@/lib/report-rules";

/** Для страниц: не админ — на главную. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/");
  return user;
}

/** Для действий: не админ — null (действие вернёт «нет доступа»). */
export async function adminOrNull(): Promise<CurrentUser | null> {
  const user = await requireUser();
  return user.isAdmin ? user : null;
}

/** Счётчики в меню админки (TZ 12е Ж11): новые (необработанные) отзывы. */
export type AdminCounts = { feedback: number };
// cache: два меню (слева и сверху) в одном рендере — один запрос
export const adminCounts = cache(async (): Promise<AdminCounts> => ({
  feedback: await db.feedback.count({ where: { status: "NEW" } }),
}));

/** Запись в журнал действий админа. */
export function logAdmin(adminId: string, action: string, targetType: string, targetId: string, summary: string) {
  return db.adminLog.create({ data: { adminId, action, targetType, targetId, summary } });
}

const EMPTY: Totals = { count: 0, currencies: {} };

type Group = { key: string; amount: number; currency: string; paymentTypeCode: string; count: number };
function totalsByKey(groups: Group[]): Map<string, Totals> {
  const { rows } = summarize(groups.map((g) => ({ ...g, label: "" })));
  return new Map(rows.map((r) => [r.key, r]));
}

// ---------- Обзор: плитки ----------

export async function adminKpis(today: DayString) {
  const day = { businessDate: dayToDbDate(today) };
  const [groups, masters, duplicates, late, orgs, blockedUsers, users, unpaid, newFeedback] = await Promise.all([
    db.report.groupBy({
      by: ["currency", "paymentTypeCode"],
      where: { ...day, deletedAt: null },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    db.report.groupBy({ by: ["masterId"], where: { ...day, deletedAt: null } }),
    db.report.count({ where: { ...day, deletedAt: null, duplicateOfId: { not: null }, duplicateDismissed: false } }),
    db.report.count({ where: { ...day, deletedAt: null, isLate: true } }),
    db.organization.count({ where: { archivedAt: null, business: { blockedAt: null } } }),
    db.user.count({ where: { blockedAt: { not: null } } }),
    db.user.count(),
    // Подписка закончилась (срок ведётся и последний оплаченный день — до сегодня)
    db.business.count({ where: { paidUntil: { lt: dayToDbDate(today) } } }),
    db.feedback.count({ where: { status: "NEW" } }),
  ]);
  const today_ =
    totalsByKey(
      groups.map((g) => ({ key: "all", amount: g._sum.amount ?? 0, currency: g.currency, paymentTypeCode: g.paymentTypeCode, count: g._count._all })),
    ).get("all") ?? EMPTY;
  return { today: today_, activeMasters: masters.length, duplicates, late, orgs, blockedUsers, users, unpaid, newFeedback };
}

// ---------- Обзор: дерево владелец → барбершоп → точки → люди ----------

export type TreeMember = {
  membershipId: string;
  userId: string;
  name: string;
  login: string;
  role: Role;
  title: string | null;
  active: boolean;
  blocked: boolean;
};

export type TreeOrg = {
  id: string;
  name: string;
  blocked: boolean;
  /** Есть хоть один отчёт — тогда удалить нельзя, только заблокировать. */
  hasReports: boolean;
  today: Totals;
  members: TreeMember[];
};

export type TreeBusiness = {
  id: string;
  name: string;
  blocked: boolean;
  /** Подписка оплачена по этот день (null — не ведётся) */
  paidUntil: string | null;
  owner: { id: string; name: string; login: string; blocked: boolean };
  orgs: TreeOrg[];
};

export async function adminTree(today: DayString): Promise<TreeBusiness[]> {
  const [businesses, todayGroups] = await Promise.all([
    db.business.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        blockedAt: true,
        paidUntil: true,
        owner: { select: { id: true, name: true, login: true, blockedAt: true } },
        organizations: {
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            archivedAt: true,
            memberships: {
              orderBy: [{ active: "desc" }, { role: "asc" }, { user: { name: "asc" } }],
              select: {
                id: true,
                role: true,
                title: true,
                active: true,
                user: { select: { id: true, name: true, login: true, blockedAt: true } },
              },
            },
          },
        },
      },
    }),
    db.report.groupBy({
      by: ["organizationId", "currency", "paymentTypeCode"],
      where: { businessDate: dayToDbDate(today), deletedAt: null },
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);
  // «Есть ли отчёты» — по одному запросу на точку через индекс (подсчёт всех отчётов на миллионах строк — секунды)
  const orgIds = businesses.flatMap((b) => b.organizations.map((o) => o.id));
  const withReports = new Set(
    (
      await Promise.all(
        orgIds.map((id) => db.report.findFirst({ where: { organizationId: id }, select: { organizationId: true } })),
      )
    ).flatMap((r) => (r ? [r.organizationId] : [])),
  );

  const todayOf = totalsByKey(
    todayGroups.map((g) => ({
      key: g.organizationId,
      amount: g._sum.amount ?? 0,
      currency: g.currency,
      paymentTypeCode: g.paymentTypeCode,
      count: g._count._all,
    })),
  );

  return businesses.map((b) => ({
    id: b.id,
    name: b.name,
    blocked: b.blockedAt !== null,
    paidUntil: b.paidUntil ? dbDateToDay(b.paidUntil) : null,
    owner: { id: b.owner.id, name: b.owner.name, login: b.owner.login, blocked: b.owner.blockedAt !== null },
    orgs: b.organizations.map((o) => ({
      id: o.id,
      name: o.name,
      blocked: o.archivedAt !== null,
      hasReports: withReports.has(o.id),
      today: todayOf.get(o.id) ?? EMPTY,
      members: o.memberships.map((m) => ({
        membershipId: m.id,
        userId: m.user.id,
        name: m.user.name,
        login: m.user.login,
        role: m.role,
        title: m.title,
        active: m.active,
        blocked: m.user.blockedAt !== null,
      })),
    })),
  }));
}

// ---------- Отчёты всех точек ----------

export const ADMIN_FLAGS = ["duplicates", "late", "deleted", "photo"] as const;
export type AdminFlag = (typeof ADMIN_FLAGS)[number];
export type AdminReportFilters = {
  orgId?: string;
  type?: string;
  flag?: AdminFlag;
  q?: string;
  /** Сотрудник (TZ 12д Б2) */
  masterId?: string;
  /** С комментарием / без */
  comment?: "with" | "without";
};

/** Сортировка по колонке таблицы (TZ 12д Б2). На сервере — по всем отчётам, не только по странице. */
export const ADMIN_SORTS = ["date", "org", "master", "amount", "type"] as const;
export type AdminSortBy = (typeof ADMIN_SORTS)[number];
export type AdminSort = { by: AdminSortBy; dir: "asc" | "desc" };
export const DEFAULT_ADMIN_SORT: AdminSort = { by: "date", dir: "desc" };

function adminOrderBy(s: AdminSort): Prisma.ReportOrderByWithRelationInput[] {
  const d = s.dir;
  // При равенстве — свежие сверху
  const date: Prisma.ReportOrderByWithRelationInput[] = [{ businessDate: "desc" }, { deviceCreatedAt: "desc" }];
  switch (s.by) {
    case "date":
      return [{ businessDate: d }, { deviceCreatedAt: d }];
    case "amount":
      return [{ amount: d }, ...date];
    case "org":
      return [{ organization: { name: d } }, ...date];
    case "master":
      return [{ master: { name: d } }, ...date];
    case "type":
      return [{ paymentTypeCode: d }, ...date];
  }
}
export const ADMIN_PAGE = 50;

function adminReportWhere(period: Period, f: AdminReportFilters): Prisma.ReportWhereInput {
  const flag: Prisma.ReportWhereInput =
    f.flag === "duplicates"
      ? { duplicateOfId: { not: null }, duplicateDismissed: false, deletedAt: null }
      : f.flag === "late"
        ? { isLate: true }
        : f.flag === "deleted"
          ? { deletedAt: { not: null } }
          : f.flag === "photo"
            ? { photoPath: { not: null }, photoDeletedAt: null }
            : {};
  return {
    businessDate: { gte: dayToDbDate(period.from), lte: dayToDbDate(period.to) },
    ...(f.orgId ? { organizationId: f.orgId } : {}),
    ...(f.type ? { paymentTypeCode: f.type } : {}),
    ...(f.masterId ? { masterId: f.masterId } : {}),
    ...(f.comment === "with" ? { comment: { not: null } } : f.comment === "without" ? { comment: null } : {}),
    ...(f.q
      ? {
          OR: [
            { master: { name: { contains: f.q, mode: "insensitive" } } },
            { master: { login: { contains: f.q.toLowerCase() } } },
            { comment: { contains: f.q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...flag,
  };
}

export async function adminReports(period: Period, f: AdminReportFilters, page: number, sort: AdminSort = DEFAULT_ADMIN_SORT) {
  const where = adminReportWhere(period, f);
  const [reports, total, groups] = await Promise.all([
    db.report.findMany({
      where,
      select: { ...reportListSelect, businessDate: true },
      orderBy: adminOrderBy(sort),
      skip: (page - 1) * ADMIN_PAGE,
      take: ADMIN_PAGE,
    }),
    db.report.count({ where }),
    db.report.groupBy({
      by: ["currency", "paymentTypeCode"],
      where: { ...where, deletedAt: f.flag === "deleted" ? { not: null } : null },
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);
  const totals =
    totalsByKey(
      groups.map((g) => ({ key: "t", amount: g._sum.amount ?? 0, currency: g.currency, paymentTypeCode: g.paymentTypeCode, count: g._count._all })),
    ).get("t") ?? EMPTY;
  return { reports, total, totals, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE)) };
}

/** Сотрудники с отчётами за период (с учётом остальных фильтров) — для фильтра в заголовке «Сотрудник». */
export async function adminReportMasters(period: Period, f: AdminReportFilters) {
  const groups = await db.report.groupBy({
    by: ["masterId"],
    where: adminReportWhere(period, { ...f, masterId: undefined }),
    _count: { _all: true },
    orderBy: { _count: { masterId: "desc" } },
    take: 100,
  });
  const users = await db.user.findMany({
    where: { id: { in: groups.map((g) => g.masterId) } },
    select: { id: true, name: true, login: true },
    orderBy: { name: "asc" },
  });
  return users;
}

/** «Отпечаток» отчётов: появился новый, изменён или удалён → другой (живое обновление, TZ 12д Б1). */
export async function reportsStamp(organizationId?: string): Promise<string> {
  const where = organizationId ? { organizationId } : {};
  const [agg, count] = await Promise.all([
    db.report.aggregate({ where, _max: { serverReceivedAt: true, editedAt: true, deletedAt: true } }),
    db.report.count({ where }),
  ]);
  const m = agg._max;
  return [count, m.serverReceivedAt?.getTime() ?? 0, m.editedAt?.getTime() ?? 0, m.deletedAt?.getTime() ?? 0].join(":");
}

/** Все точки для фильтра: «Барбершоп — Точка». */
export function allOrgs() {
  return db.organization.findMany({
    orderBy: [{ business: { name: "asc" } }, { name: "asc" }],
    select: { id: true, name: true, business: { select: { name: true } } },
  });
}

// ---------- Пользователи ----------

export async function adminUsers(q: string, page = 1) {
  const query = q.trim();
  const where: Prisma.UserWhereInput = query
    ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { login: { contains: query.toLowerCase() } }] }
    : {};
  const [total, users] = await Promise.all([db.user.count({ where }), db.user.findMany({
    where,
    orderBy: [{ isAdmin: "desc" }, { name: "asc" }],
    skip: (page - 1) * ADMIN_PAGE,
    take: ADMIN_PAGE,
    select: {
      id: true,
      name: true,
      login: true,
      isAdmin: true,
      blockedAt: true,
      mustChangePassword: true,
      createdAt: true,
      ownedBusinesses: { select: { name: true } },
      memberships: {
        orderBy: { active: "desc" },
        select: { role: true, active: true, organization: { select: { name: true, archivedAt: true } } },
      },
    },
  })]);

  // «Есть ли отчёты» одним запросом через индексы. Связь с take:1 на миллионах строк — десятки секунд.
  const ids = users.map((u) => u.id);
  const rows = ids.length
    ? await db.$queryRaw<{ id: string }[]>`
        SELECT u.id FROM "User" u
        WHERE u.id = ANY(${ids})
          AND (EXISTS (SELECT 1 FROM "Report" r WHERE r."masterId" = u.id)
            OR EXISTS (SELECT 1 FROM "Report" r WHERE r."createdById" = u.id))`
    : [];
  const withReports = new Set(rows.map((r) => r.id));
  return {
    total,
    pages: Math.max(1, Math.ceil(total / ADMIN_PAGE)),
    users: users.map((u) => ({ ...u, hasReports: withReports.has(u.id) })),
  };
}

// ---------- Журнал ----------

export async function adminLogList(page = 1) {
  const [total, rows] = await Promise.all([
    db.adminLog.count(),
    db.adminLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ADMIN_PAGE,
      take: ADMIN_PAGE,
      select: { id: true, action: true, targetType: true, summary: true, createdAt: true, admin: { select: { name: true } } },
    }),
  ]);
  return { rows, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE)) };
}
