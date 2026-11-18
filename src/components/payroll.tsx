// Общие блоки «Зарплаты» (владелец) и «Моих денег» (сотрудник). Серверные, без хуков.
import Link from "next/link";
import { PeriodBar } from "@/components/reports";
import { Badge, Card } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { getT } from "@/i18n/server";
import { addDays, formatDateTime, type DayString } from "@/lib/dates";
import { formatMoney, sortCurrencies } from "@/lib/money";
import { formatPercent, isEmptyRate, type Balance, type PayLine, type RateValues } from "@/lib/payroll";
import type { PayoutItem } from "@/lib/payroll-data";
import { periodFromParams, periodQuery, type Period } from "@/lib/period";

/** Сумма по валютам строкой: «12 500 сом · $40». Пусто — «0 сом». */
export function money(rec: Record<string, number>): string {
  const cur = sortCurrencies(Object.keys(rec).filter((c) => rec[c] !== 0));
  return cur.length ? cur.map((c) => formatMoney(rec[c], c)).join(" · ") : formatMoney(0, "KGS");
}

/** Ставка словами: «40 % от своих клиентов + 500 сом за смену». */
export function rateSummary(t: Dictionary, r: RateValues | null): string {
  if (!r || isEmptyRate(r)) return t.payroll.noRate;
  const parts: string[] = [];
  if (r.percentBp) parts.push(t.payroll.percentShort(formatPercent(r.percentBp), r.percentBase === "ORG"));
  if (r.perClient) parts.push(t.payroll.perClientShort(formatMoney(r.perClient, "KGS")));
  if (r.perShift) parts.push(t.payroll.perShiftShort(formatMoney(r.perShift, "KGS")));
  if (r.perMonth) parts.push(t.payroll.perMonthShort(formatMoney(r.perMonth, "KGS")));
  return parts.join(" + ");
}

/** Месяц дня (shift = -1 — прошлый). Текущий месяц — только по сегодня. */
export function monthOf(day: DayString, shift = 0): Period {
  const [y, m] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + shift, 1)).toISOString().slice(0, 10);
  const last = addDays(new Date(Date.UTC(y, m + shift, 1)).toISOString().slice(0, 10), -1);
  return { from: first, to: last < day ? last : day };
}

/** Период из адреса; по умолчанию — этот месяц (зарплату считают за месяц, а не за день). */
export function payPeriod(sp: Record<string, string | string[] | undefined>, today: DayString): Period {
  return sp.from || sp.to || sp.day ? periodFromParams(sp, today) : monthOf(today);
}

/** Чипы «Этот месяц / Прошлый месяц» + полоса выбора периода. */
export async function PayPeriodBar({ period, today, path }: { period: Period; today: DayString; path: string }) {
  const t = await getT();
  const chip = (p: Period, label: string) => {
    const active = p.from === period.from && p.to === period.to;
    return (
      <Link
        href={`${path}?${new URLSearchParams(periodQuery(p))}`}
        className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${active ? "bg-accent text-accent-foreground" : "bg-surface-2 text-muted"}`}
      >
        {label}
      </Link>
    );
  };
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {chip(monthOf(today), t.payroll.thisMonth)}
        {chip(monthOf(today, -1), t.payroll.lastMonth)}
      </div>
      <PeriodBar period={period} path={path} />
    </>
  );
}

/** Клиенты, смены, выручка и из каких частей начислено. Без ставки — её сотрудник не видит. */
export async function Breakdown({ line }: { line: PayLine }) {
  const t = await getT();
  return (
    <Card className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span>{t.payroll.clients(line.clients)}</span>
        <span>{t.payroll.shifts(line.shifts)}</span>
        <span className="text-muted">
          {t.payroll.revenue}: <span className="tabular text-foreground">{money(line.revenue)}</span>
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
        <span className="text-sm text-muted">{t.payroll.earned}</span>
        <span className="tabular text-xl font-bold">{money(line.pay)}</span>
      </div>
      {Object.keys(line.pay).length > 0 && (
        <div className="flex flex-wrap gap-x-3 text-xs text-muted">
          {Object.keys(line.parts.percent).length > 0 && (
            <span>
              {t.payroll.partPercent}: {money(line.parts.percent)}
            </span>
          )}
          {line.parts.perClient > 0 && (
            <span>
              {t.payroll.partClient}: {formatMoney(line.parts.perClient, "KGS")}
            </span>
          )}
          {line.parts.perShift > 0 && (
            <span>
              {t.payroll.partShift}: {formatMoney(line.parts.perShift, "KGS")}
            </span>
          )}
          {line.parts.perMonth > 0 && (
            <span>
              {t.payroll.partMonth}: {formatMoney(line.parts.perMonth, "KGS")}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}

/** Остаток крупно + начислено за всё время, получено, ждёт подтверждения. */
export async function BalanceCard({ balance, title }: { balance: Balance; title?: string }) {
  const t = await getT();
  title ??= t.payroll.left;
  const hasPending = Object.values(balance.pending).some((v) => v !== 0);
  return (
    <section className="rounded-3xl bg-gradient-to-br from-accent to-accent-strong p-5 text-accent-foreground shadow-card">
      <div className="text-sm font-medium opacity-80">{title}</div>
      <div className="tabular mt-2 text-3xl font-bold tracking-tight">{money(balance.left)}</div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
        <dt className="opacity-80">{t.payroll.accruedAll}</dt>
        <dd className="tabular text-right">{money(balance.accrued)}</dd>
        <dt className="opacity-80">{t.payroll.paidTotal}</dt>
        <dd className="tabular text-right">{money(balance.paid)}</dd>
        {hasPending && (
          <>
            <dt className="opacity-80">{t.payroll.pendingTotal}</dt>
            <dd className="tabular text-right">{money(balance.pending)}</dd>
          </>
        )}
      </dl>
    </section>
  );
}

const statusTone = { PENDING: "warning", ACCEPTED: "accent", REJECTED: "danger" } as const;

/** История выплат: сумма, когда, кто отправил, статус (отклонённые — красным). */
export async function PayoutList({ payouts }: { payouts: PayoutItem[] }) {
  const t = await getT();
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-lg font-semibold">{t.payroll.payouts}</h2>
      {payouts.length === 0 ? (
        <Card className="text-center text-muted">{t.payroll.noPayouts}</Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {payouts.map((p) => (
            <li
              key={p.id}
              className={`flex flex-col gap-1 rounded-2xl border bg-surface px-4 py-3 shadow-card ${p.status === "REJECTED" ? "border-danger/40" : "border-border"}`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className={`tabular text-lg font-semibold ${p.status === "REJECTED" ? "text-muted line-through" : ""}`}>
                  {formatMoney(p.amount, p.currency)}
                </span>
                <Badge tone={statusTone[p.status]}>{t.payroll.payoutStatus[p.status]}</Badge>
              </div>
              <span className="text-xs text-muted">
                {formatDateTime(p.createdAt, t.lang)} · {t.payroll.payoutBy(p.by)}
              </span>
              {p.comment && <span className="text-sm">{p.comment}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
