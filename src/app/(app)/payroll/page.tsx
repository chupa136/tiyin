import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PeriodBar } from "@/components/reports";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { addDays, formatDateTime, formatDay, todayInBishkek, type DayString } from "@/lib/dates";
import { formatMoney, sortCurrencies } from "@/lib/money";
import { formatPercent, isEmptyRate, type RateValues } from "@/lib/payroll";
import { loadPayroll } from "@/lib/payroll-data";
import { periodFromParams, periodQuery, type Period } from "@/lib/period";
import { BackToDefaultButton, RateEditor } from "./rate-form";

export default function PayrollPage({ searchParams }: PageProps<"/payroll">) {
  return (
    <>
      <PageTitle>{t.payroll.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Payroll searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Сумма по валютам строкой: «12 500 сом · $40». */
function money(rec: Record<string, number>): string {
  const cur = sortCurrencies(Object.keys(rec).filter((c) => rec[c] !== 0));
  return cur.length ? cur.map((c) => formatMoney(rec[c], c)).join(" · ") : formatMoney(0, "KGS");
}

/** Ставка словами: «40 % от своих + 500 сом за смену». */
function rateSummary(r: RateValues | null): string {
  if (!r || isEmptyRate(r)) return t.payroll.noRate;
  const parts: string[] = [];
  if (r.percentBp) parts.push(t.payroll.percentShort(formatPercent(r.percentBp), r.percentBase === "ORG"));
  if (r.perClient) parts.push(t.payroll.perClientShort(formatMoney(r.perClient, "KGS")));
  if (r.perShift) parts.push(t.payroll.perShiftShort(formatMoney(r.perShift, "KGS")));
  if (r.perMonth) parts.push(t.payroll.perMonthShort(formatMoney(r.perMonth, "KGS")));
  return parts.join(" + ");
}

function monthOf(day: DayString, shift = 0): Period {
  const [y, m] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + shift, 1)).toISOString().slice(0, 10);
  const last = addDays(new Date(Date.UTC(y, m + shift, 1)).toISOString().slice(0, 10), -1);
  return { from: first, to: last < day ? last : day };
}

async function Payroll({ searchParams }: { searchParams: PageProps<"/payroll">["searchParams"] }) {
  // Сначала сессия, потом «сегодня» (иначе Next считает дату при пререндере)
  const { current } = await getContext();
  const sp = await searchParams;
  if (!current || current.role !== "OWNER") redirect("/");
  const today = todayInBishkek();
  // По умолчанию — текущий месяц: зарплату считают за месяц, а не за день
  const hasPeriod = sp.from || sp.to || sp.day;
  const period = hasPeriod ? periodFromParams(sp, today) : monthOf(today);
  const thisMonth = monthOf(today);
  const lastMonth = monthOf(today, -1);

  const data = await loadPayroll(current.organizationId, period, today);
  const total: Record<string, number> = {};
  for (const l of data.lines.values()) for (const [c, v] of Object.entries(l.pay)) total[c] = (total[c] ?? 0) + v;

  const chip = (p: Period, label: string) => {
    const active = p.from === period.from && p.to === period.to;
    return (
      <Link
        href={`/payroll?${new URLSearchParams(periodQuery(p))}`}
        className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${active ? "bg-accent text-accent-foreground" : "bg-surface-2 text-muted"}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <>
      <p className="text-sm text-muted">{t.payroll.hint}</p>
      <div className="flex flex-wrap gap-2">
        {chip(thisMonth, t.payroll.thisMonth)}
        {chip(lastMonth, t.payroll.lastMonth)}
      </div>
      <PeriodBar period={period} path="/payroll" />

      <section className="rounded-3xl bg-gradient-to-br from-accent to-accent-strong p-5 text-accent-foreground shadow-card">
        <div className="text-sm font-medium opacity-80">{t.payroll.total}</div>
        <div className="tabular mt-2 text-3xl font-bold tracking-tight">{money(total)}</div>
      </section>

      {data.people.length === 0 && <Card className="text-center text-muted">{t.payroll.nobody}</Card>}

      {data.people.map((p) => {
        const line = data.lines.get(p.userId)!;
        const cur = data.current.get(p.userId);
        return (
          <Card key={p.userId} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                {p.name} <span className="text-sm font-normal text-muted">· {t.roles[p.role]}</span>
              </span>
              {!p.active && <Badge>{t.team.inactive}</Badge>}
            </div>
            <div className="text-sm text-muted">
              {rateSummary(cur?.effective ?? null)} {cur?.own ? "" : <span>({t.payroll.asDefault})</span>}
            </div>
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
                {Object.keys(line.parts.percent).length > 0 && <span>{t.payroll.partPercent}: {money(line.parts.percent)}</span>}
                {line.parts.perClient > 0 && <span>{t.payroll.partClient}: {formatMoney(line.parts.perClient, "KGS")}</span>}
                {line.parts.perShift > 0 && <span>{t.payroll.partShift}: {formatMoney(line.parts.perShift, "KGS")}</span>}
                {line.parts.perMonth > 0 && <span>{t.payroll.partMonth}: {formatMoney(line.parts.perMonth, "KGS")}</span>}
              </div>
            )}
          </Card>
        );
      })}
      <p className="px-1 text-xs text-muted">{t.payroll.shiftNote}</p>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-lg font-semibold">{t.payroll.rates}</h2>
        <p className="px-1 text-sm text-muted">{t.payroll.ratesHint}</p>

        <Card className="flex flex-col gap-2">
          <div className="font-semibold">{t.payroll.defaultTitle}</div>
          <div className="text-sm text-muted">{rateSummary(data.defaultNow)}</div>
          <RateEditor targetUserId={null} today={today} initial={data.defaultNow} label={t.payroll.edit} />
        </Card>

        {data.people
          .filter((p) => p.active)
          .map((p) => {
            const cur = data.current.get(p.userId);
            return (
              <Card key={p.userId} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-xs text-muted">{cur?.own ? t.payroll.own : t.payroll.asDefault}</span>
                </div>
                <div className="text-sm text-muted">{rateSummary(cur?.effective ?? null)}</div>
                <div className="flex flex-wrap gap-2">
                  <RateEditor
                    targetUserId={p.userId}
                    today={today}
                    initial={cur?.own ?? cur?.effective ?? null}
                    defaultBase={p.role === "MANAGER" ? "ORG" : "OWN"}
                    label={cur?.own ? t.payroll.edit : t.payroll.setOwn}
                  />
                  {cur?.own && <BackToDefaultButton userId={p.userId} name={p.name} today={today} />}
                </div>
              </Card>
            );
          })}
      </section>

      {data.history.length > 0 && (
        <details className="rounded-3xl border border-border bg-surface px-4 py-3">
          <summary className="cursor-pointer font-semibold">{t.payroll.history}</summary>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {data.history.map((h) => (
              <li key={h.id} className="flex flex-col">
                <span>
                  {h.useDefault ? t.payroll.asDefault : rateSummary(h.values)} —{" "}
                  {t.payroll.historyItem(h.who ?? t.payroll.forAll, formatDay(h.values.effectiveFrom))}
                </span>
                <span className="text-xs text-muted">
                  {h.by}, {formatDateTime(h.at)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
