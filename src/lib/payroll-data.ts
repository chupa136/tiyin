import "server-only";
import type { Role } from "@prisma/client";
import { dayToDbDate, dbDateToDay, type DayString } from "@/lib/dates";
import { db } from "@/lib/db";
import type { Period } from "@/lib/period";
import { computePayroll, rateFor, type DayStat, type PayLine, type RateRow } from "@/lib/payroll";

export type PayrollPerson = { userId: string; name: string; role: Role; active: boolean };

const toRow = (r: {
  id: string;
  userId: string | null;
  useDefault: boolean;
  percentBp: number;
  percentBase: "OWN" | "ORG";
  perClient: number;
  perShift: number;
  perMonth: number;
  effectiveFrom: Date;
}): RateRow => ({ ...r, effectiveFrom: dbDateToDay(r.effectiveFrom) });

/** Всё для экрана «Зарплата» одной точки за период. Владелец сам себе зарплату не считает. */
export async function loadPayroll(organizationId: string, period: Period, today: DayString) {
  const [members, rateRecords, groups, history] = await Promise.all([
    db.membership.findMany({
      where: { organizationId, role: { not: "OWNER" } },
      select: { role: true, active: true, user: { select: { id: true, name: true } } },
    }),
    db.payRate.findMany({ where: { organizationId }, orderBy: { effectiveFrom: "asc" } }),
    db.report.groupBy({
      by: ["masterId", "businessDate", "currency"],
      where: {
        organizationId,
        deletedAt: null,
        businessDate: { gte: dayToDbDate(period.from), lte: dayToDbDate(period.to) },
      },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    db.payRate.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { user: { select: { name: true } }, createdBy: { select: { name: true } } },
    }),
  ]);

  const rows = rateRecords.map(toRow);
  const stats: DayStat[] = groups.map((g) => ({
    userId: g.masterId,
    day: dbDateToDay(g.businessDate),
    currency: g.currency,
    amount: g._sum.amount ?? 0,
    count: g._count._all,
  }));

  // Работающие сейчас + ушедшие, у которых были оплаты в периоде (им тоже причитается)
  const withStats = new Set(stats.map((s) => s.userId));
  const people: PayrollPerson[] = members
    .filter((m) => m.active || withStats.has(m.user.id))
    .map((m) => ({ userId: m.user.id, name: m.user.name, role: m.role, active: m.active }))
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name, "ru") : a.role === "MANAGER" ? -1 : 1));

  const lines = new Map<string, PayLine>(
    computePayroll(people.map((p) => p.userId), rows, stats, period.from, period.to).map((l) => [l.userId, l]),
  );

  // Текущие ставки (на сегодня): для всех и у каждого — своя или «как у всех»
  const defaultNow = rows.filter((r) => r.userId === null && r.effectiveFrom <= today).at(-1) ?? null;
  const current = new Map(
    people.map((p) => {
      const own = rows.filter((r) => r.userId === p.userId && r.effectiveFrom <= today).at(-1);
      return [p.userId, { effective: rateFor(rows, p.userId, today), own: own && !own.useDefault ? own : null }];
    }),
  );

  return {
    people,
    lines,
    defaultNow,
    current,
    history: history.map((h) => ({
      id: h.id,
      who: h.user?.name ?? null,
      useDefault: h.useDefault,
      values: toRow(h),
      by: h.createdBy.name,
      at: h.createdAt,
    })),
  };
}
