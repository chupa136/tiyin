import "server-only";
import { dayToDbDate, type DayString } from "@/lib/dates";
import { db } from "@/lib/db";
import { sortCurrencies } from "@/lib/money";
import { DEFAULT_CURRENCY } from "@/config/app";

export type CashRow = { currency: string; expected: number; counted: number | null; countedBy: string | null };

/** Сверка наличных за день: «по отчётам» (CASH, без удалённых) против «в кассе» (CashCount). */
export async function cashForDay(organizationId: string, day: DayString): Promise<CashRow[]> {
  const businessDate = dayToDbDate(day);
  const [sums, counts] = await Promise.all([
    db.report.groupBy({
      by: ["currency"],
      where: { organizationId, businessDate, paymentTypeCode: "CASH", deletedAt: null },
      _sum: { amount: true },
    }),
    db.cashCount.findMany({
      where: { organizationId, businessDate },
      include: { countedBy: { select: { name: true } } },
    }),
  ]);
  const expected = new Map(sums.map((s) => [s.currency, s._sum.amount ?? 0]));
  const counted = new Map(counts.map((c) => [c.currency, c]));
  const currencies = sortCurrencies([...new Set([...expected.keys(), ...counted.keys(), DEFAULT_CURRENCY])]);
  return currencies.map((currency) => ({
    currency,
    expected: expected.get(currency) ?? 0,
    counted: counted.get(currency)?.counted ?? null,
    countedBy: counted.get(currency)?.countedBy.name ?? null,
  }));
}
