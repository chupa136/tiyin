import "server-only";
import type { Prisma } from "@prisma/client";
import { addDays, dayToDbDate, dbDateToDay, todayInBishkek, type DayString } from "@/lib/dates";
import { db } from "@/lib/db";
import { isMonthly, type Period } from "@/lib/period";
import { summarize, type Totals, type TotalsRow } from "@/lib/report-rules";

export const reportListSelect = {
  id: true,
  amount: true,
  currency: true,
  paymentTypeCode: true,
  comment: true,
  deviceCreatedAt: true,
  businessDate: true,
  isLate: true,
  duplicateOfId: true,
  duplicateDismissed: true,
  deletedAt: true,
  editedAt: true,
  photoPath: true,
  photoUploadedAt: true,
  photoDeletedAt: true,
  masterId: true,
  createdById: true,
  organizationId: true,
  master: { select: { name: true } },
  createdBy: { select: { name: true } },
  organization: { select: { name: true } },
} satisfies Prisma.ReportSelect;

export type ReportListItem = Prisma.ReportGetPayload<{ select: typeof reportListSelect }>;

/** Сколько отчётов грузить за раз в списке; дальше — «Показать ещё». */
export const REPORTS_PAGE = 50;
const MAX_REPORTS = 2000;

export function periodWhere(p: Period) {
  return { businessDate: { gte: dayToDbDate(p.from), lte: dayToDbDate(p.to) } };
}

/** ?limit= из адреса: кратно REPORTS_PAGE, не больше MAX_REPORTS. */
export function limitFromParam(value: string | string[] | undefined): number {
  const n = Number(typeof value === "string" ? value : "");
  if (!Number.isInteger(n) || n <= REPORTS_PAGE) return REPORTS_PAGE;
  return Math.min(Math.ceil(n / REPORTS_PAGE) * REPORTS_PAGE, MAX_REPORTS);
}

async function listReports(where: Prisma.ReportWhereInput, limit: number) {
  const rows = await db.report.findMany({
    where,
    select: reportListSelect,
    orderBy: [{ businessDate: "desc" }, { deviceCreatedAt: "desc" }],
    take: limit + 1,
  });
  return { reports: rows.slice(0, limit), hasMore: rows.length > limit };
}

/** Свои отчёты мастера за период — по всем точкам, где он работает или работал. */
export function listMyReports(userId: string, period: Period, limit = REPORTS_PAGE) {
  return listReports({ masterId: userId, ...periodWhere(period) }, limit);
}

/** Отметки из «Итогов»: показать только дубли / отправленные позже / удалённые. */
export const REPORT_FLAGS = ["duplicates", "late", "deleted"] as const;
export type ReportFlag = (typeof REPORT_FLAGS)[number];
export type OrgReportFilters = { masterId?: string; paymentType?: string; flag?: ReportFlag };

const FLAG_WHERE: Record<ReportFlag, Prisma.ReportWhereInput> = {
  duplicates: { duplicateOfId: { not: null }, duplicateDismissed: false, deletedAt: null },
  late: { isLate: true, deletedAt: null },
  deleted: { deletedAt: { not: null } },
};

export function orgWhere(organizationId: string, period: Period, filters: OrgReportFilters): Prisma.ReportWhereInput {
  return {
    organizationId,
    ...periodWhere(period),
    ...(filters.masterId ? { masterId: filters.masterId } : {}),
    ...(filters.paymentType ? { paymentTypeCode: filters.paymentType } : {}),
    ...(filters.flag ? FLAG_WHERE[filters.flag] : {}),
  };
}

export function listOrgReports(organizationId: string, period: Period, filters: OrgReportFilters = {}, limit = REPORTS_PAGE) {
  return listReports(orgWhere(organizationId, period, filters), limit);
}

/** Итог каждого дня (без удалённых) — для заголовков дней в списке. Считает БД, не список. */
async function dayTotals(where: Prisma.ReportWhereInput): Promise<Map<DayString, Totals>> {
  const groups = await db.report.groupBy({
    by: ["businessDate", "currency", "paymentTypeCode"],
    where: { ...where, deletedAt: null },
    _sum: { amount: true },
    _count: { _all: true },
  });
  const { rows } = summarize(
    groups.map((g) => ({
      key: dbDateToDay(g.businessDate),
      label: "",
      amount: g._sum.amount ?? 0,
      currency: g.currency,
      paymentTypeCode: g.paymentTypeCode,
      count: g._count._all,
    })),
  );
  return new Map(rows.map((r) => [r.key, r]));
}

export function myDayTotals(userId: string, period: Period) {
  return dayTotals({ masterId: userId, ...periodWhere(period) });
}

export function orgDayTotals(organizationId: string, period: Period, filters: OrgReportFilters = {}) {
  return dayTotals(orgWhere(organizationId, period, filters));
}

/** Итог мастера за сегодня в точке — для шапки формы. */
export async function myTodayTotals(userId: string, organizationId: string) {
  const reports = await db.report.findMany({
    where: { masterId: userId, organizationId, businessDate: dayToDbDate(todayInBishkek()), deletedAt: null },
    select: { amount: true, currency: true, paymentTypeCode: true },
  });
  return summarize(reports.map((r) => ({ ...r, key: userId, label: "" }))).total;
}

/** Суммы за период, сгруппированные БД: мастер × точка × день × валюта × тип. */
async function groupedTotals(where: Prisma.ReportWhereInput) {
  const groups = await db.report.groupBy({
    by: ["masterId", "organizationId", "businessDate", "currency", "paymentTypeCode"],
    where: { ...where, deletedAt: null },
    _sum: { amount: true },
    _count: { _all: true },
  });
  return groups.map((g) => ({
    masterId: g.masterId,
    organizationId: g.organizationId,
    day: dbDateToDay(g.businessDate),
    amount: g._sum.amount ?? 0,
    currency: g.currency,
    paymentTypeCode: g.paymentTypeCode,
    count: g._count._all,
  }));
}

/** Строки «по дням», новые сверху. */
function byDay(groups: Awaited<ReturnType<typeof groupedTotals>>, monthly = false): TotalsRow[] {
  return summarize(groups.map((g) => { const key = monthly ? g.day.slice(0, 7) : g.day; return { ...g, key, label: key }; }))
    .rows.sort((a, b) => b.key.localeCompare(a.key));
}

/** Итоги мастера за период — с разбивкой по точкам и по дням. */
export async function myStats(userId: string, period: Period) {
  const groups = await groupedTotals({ masterId: userId, ...periodWhere(period) });
  const orgs = await db.organization.findMany({
    where: { id: { in: [...new Set(groups.map((g) => g.organizationId))] } },
    select: { id: true, name: true },
  });
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));
  const { rows, total } = summarize(groups.map((g) => ({ ...g, key: g.organizationId, label: orgName.get(g.organizationId) ?? "" })));
  return { rows, total, days: byDay(groups, isMonthly(period)) };
}

/** Статистика по точкам за период: строки по мастерам (или точкам), итог, по дням, пометки. */
export async function orgStats(organizationIds: string[], period: Period, groupBy: "master" | "org" = "master") {
  const where: Prisma.ReportWhereInput = { organizationId: { in: organizationIds }, ...periodWhere(period) };
  const [groups, deleted, duplicates, late] = await Promise.all([
    groupedTotals(where),
    db.report.count({ where: { ...where, deletedAt: { not: null } } }),
    db.report.count({ where: { ...where, deletedAt: null, duplicateOfId: { not: null }, duplicateDismissed: false } }),
    db.report.count({ where: { ...where, deletedAt: null, isLate: true } }),
  ]);

  const ids = [...new Set(groups.map((g) => (groupBy === "master" ? g.masterId : g.organizationId)))];
  const names =
    groupBy === "master"
      ? await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
      : await db.organization.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  const nameOf = new Map(names.map((n) => [n.id, n.name]));

  const { rows, total } = summarize(
    groups.map((g) => {
      const key = groupBy === "master" ? g.masterId : g.organizationId;
      return { ...g, key, label: nameOf.get(key) ?? "" };
    }),
  );
  return { rows, total, days: byDay(groups, isMonthly(period)), deleted, duplicates, late };
}

/** Сколько дней назад смотреть «уже встречавшиеся» валюты. */
const USED_CURRENCIES_DAYS = 180;

/**
 * Валюты, которые встречались в точке за последние полгода (добавятся в выбор).
 * groupBy считает база по индексу (organizationId, businessDate). Prisma distinct тянул
 * все отчёты точки в Node — на 60 тыс. отчётов это x5 к времени формы.
 */
export async function usedCurrencies(organizationId: string): Promise<string[]> {
  const rows = await db.report.groupBy({
    by: ["currency"],
    where: { organizationId, businessDate: { gte: dayToDbDate(addDays(todayInBishkek(), -USED_CURRENCIES_DAYS)) } },
  });
  return rows.map((r) => r.currency);
}

/** Бизнесы всех активных точек сотрудников: userId → businessId[] (для правила сброса пароля). */
export async function businessesOf(userIds: string[]): Promise<Map<string, string[]>> {
  const rows = await db.membership.findMany({
    where: { userId: { in: userIds }, active: true },
    select: { userId: true, organization: { select: { businessId: true } } },
  });
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(r.userId, [...(map.get(r.userId) ?? []), r.organization.businessId]);
  return map;
}

/** Сотрудники точки, за которых можно внести отчёт / по которым фильтровать. */
export function orgMembers(organizationId: string, includeInactive = false) {
  return db.membership.findMany({
    where: { organizationId, ...(includeInactive ? {} : { active: true }) },
    select: {
      role: true,
      title: true,
      active: true,
      user: { select: { id: true, name: true, login: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
}
