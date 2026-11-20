import "server-only";
import type { Role } from "@prisma/client";
import { businessDayOf, dayToDbDate, dbDateToDay, type DayString } from "@/lib/dates";
import { db } from "@/lib/db";
import type { Period } from "@/lib/period";
import {
  computeBalance,
  computePayroll,
  isEmptyRate,
  payoutsInPeriod,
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
  /** Должность словами (Membership.title), null — по роли */
  title: string | null;
};

/** Выплаты за период: выплачено (подтверждено) и ждёт ответа. */
export type PeriodPaid = { paid: Record<string, number>; pending: Record<string, number> };

export type PayoutItem = {
  id: string;
  amount: number;
  currency: string;
  comment: string | null;
  status: PayoutStatus;
  createdAt: Date;
  answeredAt: Date | null;
  by: string;
  editedAt: Date | null;
  editedBy: string | null;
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
  const [members, rateRecords, history, payouts, org] = await Promise.all([
    db.membership.findMany({
      where: { organizationId, role: { not: "OWNER" } },
      select: { role: true, title: true, active: true, seesBalance: true, user: { select: { id: true, name: true } } },
    }),
    db.payRate.findMany({ where: { organizationId }, orderBy: { effectiveFrom: "asc" } }),
    db.payRate.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { user: { select: { name: true } }, createdBy: { select: { name: true } } },
    }),
    db.payout.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      select: { userId: true, amount: true, currency: true, status: true, createdAt: true },
    }),
    db.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { staffSeesBalance: true } }),
  ]);
  const rows = rateRecords.map(toRow);
  // Один запрос по отчётам и на период, и на остаток за всё время (TZ 12е Ж4: раньше было два)
  const { periodStats: stats, allStats, first } = await periodAndAllTimeStats(organizationId, rows, period, today);

  // Работающие сейчас + ушедшие, у которых были оплаты в периоде (им тоже причитается)
  const withStats = new Set(stats.map((s) => s.userId));
  const people: PayrollPerson[] = members
    .filter((m) => m.active || withStats.has(m.user.id))
    .map((m) => ({
      userId: m.user.id,
      name: m.user.name,
      role: m.role,
      title: m.title,
      active: m.active,
      seesBalanceOwn: m.seesBalance,
    }))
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
  const accrued = accruedFromStats(people.map((p) => p.userId), rows, allStats, first, today);

  // День первого отчёта — для «Действует с» по умолчанию (TZ 12е Ж3). Нужен, только если у кого-то
  // ставки ещё нет или она нулевая; когда ставки заданы — лишний запрос не делаем
  const needFirst =
    !defaultNow || isEmptyRate(defaultNow) || [...current.values()].some((c) => !c.effective || isEmptyRate(c.effective));
  const firsts = needFirst
    ? await db.report.groupBy({ by: ["masterId"], where: { organizationId, deletedAt: null }, _min: { businessDate: true } })
    : [];
  const firstReport = new Map(
    firsts.filter((f) => f._min.businessDate).map((f) => [f.masterId, dbDateToDay(f._min.businessDate!)]),
  );
  const orgFirstReport = [...firstReport.values()].sort()[0] ?? null;
  const balances = new Map<string, Balance>(
    people.map((p) => [p.userId, computeBalance(accrued.get(p.userId) ?? {}, payouts.filter((x) => x.userId === p.userId))]),
  );
  // Выплачено за выбранный период (по дню выплаты)
  const withDay = payouts.map((x) => ({ ...x, day: businessDayOf(x.createdAt) }));
  const periodPaid = new Map<string, PeriodPaid>(
    people.map((p) => [p.userId, payoutsInPeriod(withDay.filter((x) => x.userId === p.userId), period.from, period.to)]),
  );
  // Последняя выплата отклонена — владельцу видно отдельным цветом
  const lastStatus = new Map<string, PayoutStatus>();
  for (const x of payouts) if (!lastStatus.has(x.userId)) lastStatus.set(x.userId, x.status);

  return {
    people,
    lines,
    balances,
    periodPaid,
    lastStatus,
    staffSeesBalance: org.staffSeesBalance,
    defaultNow,
    current,
    firstReport,
    orgFirstReport,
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

/** Первая ставка точки — с неё начинается «начислено за всё время». */
function firstRateDay(rows: RateRow[]): DayString | null {
  return rows.reduce<DayString | null>((min, r) => (min === null || r.effectiveFrom < min ? r.effectiveFrom : min), null);
}

/** Начислено за всё время из уже загруженных оплат: с первой ставки по сегодня. До первой ставки начислять нечего. */
function accruedFromStats(
  userIds: string[],
  rows: RateRow[],
  stats: DayStat[],
  first: DayString | null,
  today: DayString,
): Map<string, Record<string, number>> {
  if (!first || first > today || userIds.length === 0) return new Map();
  return new Map(computePayroll(userIds, rows, stats, first, today).map((l) => [l.userId, l.pay]));
}

/**
 * Оплаты за период и за всё время (с первой ставки) — ОДНИМ запросом по общему диапазону (TZ 12е Ж4).
 * Период всегда кончается не позже сегодня, «всё время» — сегодня, поэтому диапазон — от раннего начала до сегодня.
 */
async function periodAndAllTimeStats(organizationId: string, rows: RateRow[], period: Period, today: DayString) {
  const first = firstRateDay(rows);
  const from = first && first < period.from ? first : period.from;
  const to = period.to > today ? period.to : today;
  const allStats = await dayStats(organizationId, from, to);
  const periodStats = allStats.filter((s) => s.day >= period.from && s.day <= period.to);
  return { periodStats, allStats, first };
}

/** Начислено за всё время одному-нескольким людям (отдельный запрос — для проверки «больше остатка»). */
async function accruedAllTime(
  organizationId: string,
  userIds: string[],
  rows: RateRow[],
  today: DayString,
): Promise<Map<string, Record<string, number>>> {
  const first = firstRateDay(rows);
  if (!first || first > today || userIds.length === 0) return new Map();
  return accruedFromStats(userIds, rows, await dayStats(organizationId, first, today), first, today);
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
      select: { role: true, title: true, active: true, seesBalance: true, user: { select: { name: true, login: true } } },
    }),
    db.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { staffSeesBalance: true } }),
    db.payRate.findMany({ where: { organizationId }, orderBy: { effectiveFrom: "asc" } }),
    db.payout.findMany({
      where: { organizationId, userId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { createdBy: { select: { name: true } }, editedBy: { select: { name: true } } },
    }),
  ]);
  if (!member || member.role === "OWNER") return null;

  const rows = rateRecords.map(toRow);
  const { periodStats, allStats, first } = await periodAndAllTimeStats(organizationId, rows, period, today);
  const accrued = accruedFromStats([userId], rows, allStats, first, today);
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
    editedAt: p.editedAt,
    editedBy: p.editedBy?.name ?? null,
  }));
  // Для остатка нужны все выплаты, а не только последние 200 в списке
  const allPayouts =
    payoutRows.length < 200
      ? payouts
      : await db.payout.findMany({
          where: { organizationId, userId, deletedAt: null },
          select: { amount: true, currency: true, status: true },
        });
  const own = rows.filter((r) => r.userId === userId && r.effectiveFrom <= today).at(-1);

  return {
    name: member.user.name,
    login: member.user.login,
    role: member.role,
    title: member.title,
    active: member.active,
    seesBalanceOwn: member.seesBalance,
    staffSeesBalance: org.staffSeesBalance,
    visible: seesBalance(org.staffSeesBalance, member.seesBalance),
    line,
    periodPaid: payoutsInPeriod(
      payouts.map((p) => ({ ...p, day: businessDayOf(p.createdAt) })),
      period.from,
      period.to,
    ),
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

/**
 * Остаток человека в валюте без одной выплаты (её правят) — для предупреждения «больше остатка» (TZ 12д Г2).
 */
export async function leftInCurrency(
  organizationId: string,
  userId: string,
  currency: string,
  today: DayString,
  excludePayoutId?: string,
): Promise<number> {
  const rows = (await db.payRate.findMany({ where: { organizationId }, orderBy: { effectiveFrom: "asc" } })).map(toRow);
  const [accrued, payouts] = await Promise.all([
    accruedAllTime(organizationId, [userId], rows, today),
    db.payout.findMany({
      where: { organizationId, userId, deletedAt: null, ...(excludePayoutId ? { id: { not: excludePayoutId } } : {}) },
      select: { amount: true, currency: true, status: true },
    }),
  ]);
  return computeBalance(accrued.get(userId) ?? {}, payouts).left[currency] ?? 0;
}

/** Первый день, с которого есть данные точки (отчёт или ставка) — для «Всё время». */
export async function firstPayDay(organizationId: string): Promise<DayString | null> {
  const [report, rate] = await Promise.all([
    db.report.findFirst({ where: { organizationId, deletedAt: null }, orderBy: { businessDate: "asc" }, select: { businessDate: true } }),
    db.payRate.findFirst({ where: { organizationId }, orderBy: { effectiveFrom: "asc" }, select: { effectiveFrom: true } }),
  ]);
  const days = [report?.businessDate, rate?.effectiveFrom].filter((d): d is Date => !!d).map(dbDateToDay);
  return days.length ? days.sort()[0]! : null;
}
