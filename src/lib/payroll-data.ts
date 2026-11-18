import "server-only";
import type { Role } from "@prisma/client";
import { dayToDbDate, dbDateToDay, type DayString } from "@/lib/dates";
import { db } from "@/lib/db";
import type { Period } from "@/lib/period";
import {
  computeBalance,
  computePayroll,
  rateFor,
  seesBalance,
  type Balance,
  type DayStat,
  type PayLine,
  type PayoutStatus,
  type RateRow,
} from "@/lib/payroll";

export type PayrollPerson = {
  userId: string;
  name: string;
  role: Role;
  active: boolean;
  /** Своё решение владельца: null — как у всех в точке */
  seesBalanceOwn: boolean | null;
};

export type PayoutItem = {
  id: string;
  amount: number;
  currency: string;
  comment: string | null;
  status: PayoutStatus;
  createdAt: Date;
  answeredAt: Date | null;
  by: string;
};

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
      select: { role: true, active: true, seesBalance: true, user: { select: { id: true, name: true } } },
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
    .map((m) => ({ userId: m.user.id, name: m.user.name, role: m.role, active: m.active, seesBalanceOwn: m.seesBalance }))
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

  // Остаток каждого: начислено за всё время − выплаты (кроме отклонённых)
  const [accrued, payouts, org] = await Promise.all([
    accruedAllTime(organizationId, people.map((p) => p.userId), rows, today),
    db.payout.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      select: { userId: true, amount: true, currency: true, status: true },
    }),
    db.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { staffSeesBalance: true } }),
  ]);
  const balances = new Map<string, Balance>(
    people.map((p) => [p.userId, computeBalance(accrued.get(p.userId) ?? {}, payouts.filter((x) => x.userId === p.userId))]),
  );
  // Последняя выплата отклонена — владельцу видно отдельным цветом
  const lastStatus = new Map<string, PayoutStatus>();
  for (const x of payouts) if (!lastStatus.has(x.userId)) lastStatus.set(x.userId, x.status);

  return {
    people,
    lines,
    balances,
    lastStatus,
    staffSeesBalance: org.staffSeesBalance,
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

/** Оплаты точки по дням (все люди — нужно для «% от всей точки»). */
async function dayStats(organizationId: string, from: DayString, to: DayString): Promise<DayStat[]> {
  const groups = await db.report.groupBy({
    by: ["masterId", "businessDate", "currency"],
    where: { organizationId, deletedAt: null, businessDate: { gte: dayToDbDate(from), lte: dayToDbDate(to) } },
    _sum: { amount: true },
    _count: { _all: true },
  });
  return groups.map((g) => ({
    userId: g.masterId,
    day: dbDateToDay(g.businessDate),
    currency: g.currency,
    amount: g._sum.amount ?? 0,
    count: g._count._all,
  }));
}

/** Начислено за всё время: с первой ставки точки по сегодня. До первой ставки начислять нечего. */
async function accruedAllTime(
  organizationId: string,
  userIds: string[],
  rows: RateRow[],
  today: DayString,
): Promise<Map<string, Record<string, number>>> {
  const first = rows.reduce<DayString | null>((min, r) => (min === null || r.effectiveFrom < min ? r.effectiveFrom : min), null);
  if (!first || first > today || userIds.length === 0) return new Map();
  const stats = await dayStats(organizationId, first, today);
  return new Map(computePayroll(userIds, rows, stats, first, today).map((l) => [l.userId, l.pay]));
}

/**
 * Деньги одного человека в точке: начислено за период (и из чего), остаток за всё время, выплаты.
 * null — человек никогда не работал в этой точке или он владелец.
 * Права проверяет вызывающий: владельцу — всё, самому сотруднику — без ставки (её не показывать).
 */
export async function loadPersonPay(organizationId: string, userId: string, period: Period, today: DayString) {
  const [member, org, rateRecords, payoutRows] = await Promise.all([
    db.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
      select: { role: true, active: true, seesBalance: true, user: { select: { name: true, login: true } } },
    }),
    db.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { staffSeesBalance: true } }),
    db.payRate.findMany({ where: { organizationId }, orderBy: { effectiveFrom: "asc" } }),
    db.payout.findMany({
      where: { organizationId, userId },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { createdBy: { select: { name: true } } },
    }),
  ]);
  if (!member || member.role === "OWNER") return null;

  const rows = rateRecords.map(toRow);
  const [periodStats, accrued] = await Promise.all([
    dayStats(organizationId, period.from, period.to),
    accruedAllTime(organizationId, [userId], rows, today),
  ]);
  const line = computePayroll([userId], rows, periodStats, period.from, period.to)[0]!;
  const payouts: PayoutItem[] = payoutRows.map((p) => ({
    id: p.id,
    amount: p.amount,
    currency: p.currency,
    comment: p.comment,
    status: p.status,
    createdAt: p.createdAt,
    answeredAt: p.answeredAt,
    by: p.createdBy.name,
  }));
  // Для остатка нужны все выплаты, а не только последние 200 в списке
  const allPayouts =
    payoutRows.length < 200
      ? payouts
      : await db.payout.findMany({ where: { organizationId, userId }, select: { amount: true, currency: true, status: true } });
  const own = rows.filter((r) => r.userId === userId && r.effectiveFrom <= today).at(-1);

  return {
    name: member.user.name,
    login: member.user.login,
    role: member.role,
    active: member.active,
    seesBalanceOwn: member.seesBalance,
    staffSeesBalance: org.staffSeesBalance,
    visible: seesBalance(org.staffSeesBalance, member.seesBalance),
    line,
    balance: computeBalance(accrued.get(userId) ?? {}, allPayouts),
    payouts,
    rateNow: rateFor(rows, userId, today),
    hasOwnRate: !!own && !own.useDefault,
  };
}

/** Видит ли человек свои деньги в этой точке (меню «Мои деньги» и прямая ссылка). */
export async function canSeeOwnPay(organizationId: string, userId: string): Promise<boolean> {
  const m = await db.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
    select: { role: true, active: true, seesBalance: true, organization: { select: { staffSeesBalance: true } } },
  });
  if (!m || !m.active || m.role === "OWNER") return false;
  return seesBalance(m.organization.staffSeesBalance, m.seesBalance);
}
