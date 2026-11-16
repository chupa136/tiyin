import "server-only";
import type { Prisma } from "@prisma/client";
import { dayToDbDate, isValidDay, todayInBishkek, type DayString } from "@/lib/dates";
import { db } from "@/lib/db";
import { summarize } from "@/lib/report-rules";

/** ?day=YYYY-MM-DD из адреса, иначе сегодня. Будущее не показываем. */
export function dayFromParam(value: string | string[] | undefined): DayString {
  const today = todayInBishkek();
  const v = typeof value === "string" ? value : "";
  return isValidDay(v) && v <= today ? v : today;
}

export const reportListSelect = {
  id: true,
  amount: true,
  currency: true,
  paymentTypeCode: true,
  comment: true,
  deviceCreatedAt: true,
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

/** Свои отчёты мастера за день — по всем точкам, где он работает или работал. */
export function listMyReports(userId: string, day: DayString) {
  return db.report.findMany({
    where: { masterId: userId, businessDate: dayToDbDate(day) },
    select: reportListSelect,
    orderBy: { deviceCreatedAt: "desc" },
  });
}

export function listOrgReports(
  organizationId: string,
  day: DayString,
  filters: { masterId?: string; paymentType?: string } = {},
) {
  return db.report.findMany({
    where: {
      organizationId,
      businessDate: dayToDbDate(day),
      ...(filters.masterId ? { masterId: filters.masterId } : {}),
      ...(filters.paymentType ? { paymentTypeCode: filters.paymentType } : {}),
    },
    select: reportListSelect,
    orderBy: { deviceCreatedAt: "desc" },
  });
}

/** Итог мастера за сегодня в точке — для шапки формы. */
export async function myTodayTotals(userId: string, organizationId: string) {
  const reports = await db.report.findMany({
    where: { masterId: userId, organizationId, businessDate: dayToDbDate(todayInBishkek()), deletedAt: null },
    select: { amount: true, currency: true, paymentTypeCode: true },
  });
  return summarize(reports.map((r) => ({ ...r, key: userId, label: "" }))).total;
}

/** Итоги мастера за день — с разбивкой по точкам. */
export async function myDayStats(userId: string, day: DayString) {
  const reports = await db.report.findMany({
    where: { masterId: userId, businessDate: dayToDbDate(day), deletedAt: null },
    select: { amount: true, currency: true, paymentTypeCode: true, organizationId: true, organization: { select: { name: true } } },
  });
  return summarize(reports.map((r) => ({ ...r, key: r.organizationId, label: r.organization.name })));
}

/** Статистика по точкам за день: строки по мастерам, итог, пометки. */
export async function orgDayStats(organizationIds: string[], day: DayString, groupBy: "master" | "org" = "master") {
  const reports = await db.report.findMany({
    where: { organizationId: { in: organizationIds }, businessDate: dayToDbDate(day) },
    select: {
      amount: true,
      currency: true,
      paymentTypeCode: true,
      deletedAt: true,
      isLate: true,
      duplicateOfId: true,
      duplicateDismissed: true,
      masterId: true,
      organizationId: true,
      master: { select: { name: true } },
      organization: { select: { name: true } },
    },
  });
  const active = reports.filter((r) => r.deletedAt === null);
  const { rows, total } = summarize(
    active.map((r) =>
      groupBy === "master"
        ? { ...r, key: r.masterId, label: r.master.name }
        : { ...r, key: r.organizationId, label: r.organization.name },
    ),
  );
  return {
    rows,
    total,
    deleted: reports.length - active.length,
    duplicates: active.filter((r) => r.duplicateOfId && !r.duplicateDismissed).length,
    late: active.filter((r) => r.isLate).length,
  };
}

/** Валюты, которые уже встречались в точке (кроме стандартного списка добавятся в выбор). */
export async function usedCurrencies(organizationId: string): Promise<string[]> {
  const rows = await db.report.findMany({
    where: { organizationId },
    distinct: ["currency"],
    select: { currency: true },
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
      active: true,
      user: { select: { id: true, name: true, login: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
}
