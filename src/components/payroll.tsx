// Общие блоки «Зарплаты» (владелец) и «Моих денег» (сотрудник). Серверные, без хуков.
import Link from "next/link";
import { PayoutRowActions } from "@/components/payout-form";
import { PeriodBar } from "@/components/reports";
import { Badge, Card } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { getT } from "@/i18n/server";
import { addDays, formatDateTime, formatMonthName, type DayString } from "@/lib/dates";
import { formatMoney, sortCurrencies } from "@/lib/money";
import { formatPercent, isEmptyRate, splitLeft, type Balance, type PayLine, type RateValues } from "@/lib/payroll";

export { splitLeft };
import type { PayoutItem, PeriodPaid } from "@/lib/payroll-data";
import { periodFromParams, periodQuery, type Period } from "@/lib/period";

/** Сумма по валютам строкой: «12 500 сом · $40». Пусто — «0 сом». */
export function money(t: Dictionary, rec: Record<string, number>): string {
  const cur = sortCurrencies(Object.keys(rec).filter((c) => rec[c] !== 0));
  return cur.length ? cur.map((c) => formatMoney(rec[c], c, t.lang)).join(" · ") : formatMoney(0, "KGS", t.lang);
}

/** Ставка словами: «40 % от своих клиентов + 500 сом за смену». */
export function rateSummary(t: Dictionary, r: RateValues | null): string {
  if (!r || isEmptyRate(r)) return t.payroll.noRate;
  const parts: string[] = [];
  if (r.percentBp) parts.push(t.payroll.percentShort(formatPercent(r.percentBp), r.percentBase === "ORG"));
  if (r.perClient) parts.push(t.payroll.perClientShort(formatMoney(r.perClient, "KGS", t.lang)));
  if (r.perShift) parts.push(t.payroll.perShiftShort(formatMoney(r.perShift, "KGS", t.lang)));
  if (r.perMonth) parts.push(t.payroll.perMonthShort(formatMoney(r.perMonth, "KGS", t.lang)));
  return parts.join(" + ");
}

/** Месяц дня (shift = -1 — прошлый). Текущий месяц — только по сегодня. */
export function monthOf(day: DayString, shift = 0): Period {
  const [y, m] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + shift, 1)).toISOString().slice(0, 10);
  const last = addDays(new Date(Date.UTC(y, m + shift, 1)).toISOString().slice(0, 10), -1);
  return { from: first, to: last < day ? last : day };
}

/** «Всё время» в «Зарплате»: ?all=1 (TZ 12д Д2). */
export function isAllTime(sp: Record<string, string | string[] | undefined>): boolean {
  return sp.all === "1";
}

/**
 * Период из адреса; по умолчанию — этот месяц (зарплату считают за месяц, а не за день).
 * «Всё время» — с первого дня, когда у точки появились данные (first), по сегодня.
 */
export function payPeriod(sp: Record<string, string | string[] | undefined>, today: DayString, first?: DayString | null): Period {
  if (isAllTime(sp)) return { from: first && first < today ? first : today, to: today };
  return sp.from || sp.to || sp.day ? periodFromParams(sp, today) : monthOf(today);
}

/** Чипы «Этот месяц / Прошлый месяц / Сентябрь / Всё время» + полоса выбора периода. */
export async function PayPeriodBar({
  period,
  today,
  path,
  all = false,
  params = {},
}: {
  period: Period;
  today: DayString;
  path: string;
  all?: boolean;
  /** Что сохранить в адресе при смене периода (например, выбранную точку в «Моих деньгах») */
  params?: Record<string, string>;
}) {
  const t = await getT();
  const chip = (p: Period, label: string) => (
    <Link
      href={`${path}?${new URLSearchParams({ ...params, ...periodQuery(p) })}`}
      className={chipClass(!all && p.from === period.from && p.to === period.to)}
    >
      {label}
    </Link>
  );
  // Третий месяц — названием: фото чеков хранятся как раз 3 месяца (TZ 12д Д5)
  const third = monthOf(today, -2);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {chip(monthOf(today), t.payroll.thisMonth)}
        {chip(monthOf(today, -1), t.payroll.lastMonth)}
        {chip(third, formatMonthName(third.from.slice(0, 7), t.lang))}
        <Link href={`${path}?${new URLSearchParams({ ...params, all: "1" })}`} className={chipClass(all)}>
          {t.payroll.allTime}
        </Link>
      </div>
      {!all && <PeriodBar period={period} path={path} params={params} />}
    </>
  );
}

export const chipClass = (active: boolean) =>
  `rounded-full px-3 py-1.5 text-sm font-medium transition ${active ? "bg-accent text-accent-foreground" : "bg-surface-2 text-muted"}`;

const hasMoney = (rec: Record<string, number>) => Object.values(rec).some((v) => v !== 0);

/**
 * За период: выручка (клиенты, смены) → заработано (и из чего) → выплачено (зелёным) → ждёт ответа.
 * Без ставки — её сотрудник не видит. paid не передаётся — строк о выплатах нет.
 */
export function Breakdown({ line, paid }: { line: PayLine; paid?: PeriodPaid }) {
  return (
    <Card className="flex flex-col gap-2">
      <PeriodLines line={line} paid={paid} />
    </Card>
  );
}

/** Строки периода — и в карточке человека, и в списке «Зарплаты». */
export async function PeriodLines({ line, paid, compact = false }: { line: PayLine; paid?: PeriodPaid; compact?: boolean }) {
  const t = await getT();
  const row = "flex items-baseline justify-between gap-3";
  return (
    <>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span>{t.payroll.clients(line.clients)}</span>
        <span>{t.payroll.shifts(line.shifts)}</span>
        <span className="text-muted">
          {t.payroll.revenue}: <span className="tabular text-foreground">{money(t, line.revenue)}</span>
        </span>
      </div>
      <div className={`${row} border-t border-border pt-2`}>
        <span className="text-sm text-muted">{t.payroll.earned}</span>
        <span className={`tabular font-bold ${compact ? "text-lg" : "text-xl"}`}>{money(t, line.pay)}</span>
      </div>
      {!compact && hasMoney(line.pay) && (
        <div className="flex flex-wrap gap-x-3 text-xs text-muted">
          {Object.keys(line.parts.percent).length > 0 && (
            <span>
              {t.payroll.partPercent}: {money(t, line.parts.percent)}
            </span>
          )}
          {line.parts.perClient > 0 && (
            <span>
              {t.payroll.partClient}: {formatMoney(line.parts.perClient, "KGS", t.lang)}
            </span>
          )}
          {line.parts.perShift > 0 && (
            <span>
              {t.payroll.partShift}: {formatMoney(line.parts.perShift, "KGS", t.lang)}
            </span>
          )}
          {line.parts.perMonth > 0 && (
            <span>
              {t.payroll.partMonth}: {formatMoney(line.parts.perMonth, "KGS", t.lang)}
            </span>
          )}
        </div>
      )}
      {paid && (
        <div className={row}>
          <span className="text-sm text-muted">{t.payroll.paidTotal}</span>
          <span className="tabular font-semibold text-accent">{money(t, paid.paid)}</span>
        </div>
      )}
      {paid && hasMoney(paid.pending) && (
        <div className={row}>
          <span className="text-sm text-muted">{t.payroll.pendingTotal}</span>
          <span className="tabular font-semibold text-warning">{money(t, paid.pending)}</span>
        </div>
      )}
    </>
  );
}

/** Строки остатка: «Остаток» красным (если должны) и/или «Переплата» жёлтым. Ноль — «Остаток: 0». */
export async function LeftRows({ left, label, size = "lg" }: { left: Record<string, number>; label?: string; size?: "lg" | "xl" }) {
  const t = await getT();
  const { owed, over } = splitLeft(left);
  const hasOver = hasMoney(over);
  const row = "flex items-baseline justify-between gap-3";
  const num = `tabular font-bold ${size === "xl" ? "text-xl" : "text-lg"}`;
  return (
    <>
      {(hasMoney(owed) || !hasOver) && (
        <div className={row}>
          <span className="text-sm text-muted">{label ?? t.payroll.leftAll}</span>
          <span className={`${num} ${hasMoney(owed) ? "text-danger" : ""}`}>{money(t, owed)}</span>
        </div>
      )}
      {hasOver && (
        <div className={row}>
          <span className="text-sm text-muted">{t.payroll.overpaidLabel}</span>
          <span className={`${num} text-warning`}>{money(t, over)}</span>
        </div>
      )}
    </>
  );
}

/** Остаток (за всё время) крупно + заработано за всё время, выплачено, ждёт подтверждения. Переплата — словами. */
// calm — для самого сотрудника: «Осталось получить» без красного и чуть мельче (это не долг сотрудника, не тревога).
export async function BalanceCard({ balance, title, calm }: { balance: Balance; title?: string; calm?: boolean }) {
  const t = await getT();
  const { owed, over } = splitLeft(balance.left);
  const onlyOver = hasMoney(over) && !hasMoney(owed);
  const tone = onlyOver ? "text-warning" : hasMoney(owed) && !calm ? "text-danger" : "";
  return (
    <Card className="flex flex-col gap-1">
      <div className="text-sm font-medium text-muted">{onlyOver ? t.payroll.overpaidLabel : (title ?? t.payroll.leftAll)}</div>
      <div className={`tabular tracking-tight ${calm ? "text-2xl font-semibold" : "text-3xl font-bold"} ${tone}`}>
        {money(t, onlyOver ? over : owed)}
      </div>
      {onlyOver && <div className="text-sm text-warning">{t.payroll.overpaidHint}</div>}
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t border-border pt-2 text-sm">
        <dt className="text-muted">{t.payroll.accruedAll}</dt>
        <dd className="tabular text-right">{money(t, balance.accrued)}</dd>
        <dt className="text-muted">{t.payroll.paidTotal}</dt>
        <dd className="tabular text-right font-medium text-accent">{money(t, balance.paid)}</dd>
        {hasMoney(balance.pending) && (
          <>
            <dt className="text-muted">{t.payroll.pendingTotal}</dt>
            <dd className="tabular text-right text-warning">{money(t, balance.pending)}</dd>
          </>
        )}
        {/* В одной валюте должны, в другой переплата — переплату отдельной строкой */}
        {!onlyOver && hasMoney(over) && (
          <>
            <dt className="text-muted">{t.payroll.overpaidLabel}</dt>
            <dd className="tabular text-right text-warning">{money(t, over)}</dd>
          </>
        )}
      </dl>
    </Card>
  );
}

const statusTone = { PENDING: "warning", ACCEPTED: "accent", REJECTED: "danger" } as const;

/** Кто может править выплаты в этом списке: владелец (пока нет «Получил(а)») или админ (всегда). */
export type PayoutManage = { mode: "owner" | "admin"; currencies: string[]; left?: Record<string, number> };

/** История выплат: сумма, когда, кто отправил, статус (отклонённые — красным), правки. */
export async function PayoutList({ payouts, manage, title }: { payouts: PayoutItem[]; manage?: PayoutManage; title?: string }) {
  const t = await getT();
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-lg font-semibold">{title ?? t.payroll.payouts}</h2>
      {payouts.length === 0 ? (
        <Card className="text-center text-muted">{t.payroll.noPayouts}</Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {payouts.map((p) => {
            const canEdit = manage && (manage.mode === "admin" || p.status !== "ACCEPTED");
            return (
              <li
                key={p.id}
                className={`flex flex-col gap-1 rounded-2xl border bg-surface px-4 py-3 shadow-card ${p.status === "REJECTED" ? "border-danger/40" : "border-border"}`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className={`tabular text-lg font-semibold ${p.status === "REJECTED" ? "text-muted line-through" : p.status === "ACCEPTED" ? "text-accent" : ""}`}
                  >
                    {formatMoney(p.amount, p.currency, t.lang)}
                  </span>
                  <Badge tone={statusTone[p.status]}>{t.payroll.payoutStatus[p.status]}</Badge>
                </div>
                <span className="text-xs text-muted">
                  {formatDateTime(p.createdAt, t.lang)} · {t.payroll.payoutBy(p.by)}
                </span>
                {p.editedAt && p.editedBy && (
                  <span className="text-xs text-muted">{t.payroll.payoutEdited(p.editedBy, formatDateTime(p.editedAt, t.lang))}</span>
                )}
                {p.comment && <span className="text-sm">{p.comment}</span>}
                {canEdit && (
                  <div className="mt-1">
                    <PayoutRowActions
                      payout={{ id: p.id, amount: p.amount, currency: p.currency, comment: p.comment, status: p.status }}
                      mode={manage.mode}
                      currencies={manage.currencies}
                      left={manage.left}
                    />
                  </div>
                )}
                {manage?.mode === "owner" && p.status === "ACCEPTED" && (
                  <span className="text-xs text-muted">{t.payroll.payoutLocked}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
