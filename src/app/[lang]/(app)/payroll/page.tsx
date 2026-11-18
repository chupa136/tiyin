import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { money, PayPeriodBar, payPeriod, rateSummary } from "@/components/payroll";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { formatDateTime, formatDay, todayInBishkek } from "@/lib/dates";
import { loadPayroll } from "@/lib/payroll-data";
import { periodQuery } from "@/lib/period";
import { BackToDefaultButton, RateEditor, StaffSeesToggle } from "./rate-form";

export default async function PayrollPage({ searchParams }: PageProps<"/[lang]/payroll">) {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.payroll.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Payroll searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Payroll({ searchParams }: { searchParams: PageProps<"/[lang]/payroll">["searchParams"] }) {
  const t = await getT();
  // Сначала сессия, потом «сегодня» (иначе Next считает дату при пререндере)
  const { current } = await getContext();
  const sp = await searchParams;
  if (!current || current.role !== "OWNER") redirect("/");
  const today = todayInBishkek();
  const period = payPeriod(sp, today);

  const data = await loadPayroll(current.organizationId, period, today);
  const total: Record<string, number> = {};
  for (const l of data.lines.values()) for (const [c, v] of Object.entries(l.pay)) total[c] = (total[c] ?? 0) + v;
  const q = new URLSearchParams(periodQuery(period)).toString();

  return (
    <>
      <p className="text-sm text-muted">{t.payroll.hint}</p>
      <PayPeriodBar period={period} today={today} path="/payroll" />

      <section className="rounded-3xl bg-gradient-to-br from-accent to-accent-strong p-5 text-accent-foreground shadow-card">
        <div className="text-sm font-medium opacity-80">{t.payroll.total}</div>
        <div className="tabular mt-2 text-3xl font-bold tracking-tight">{money(total)}</div>
      </section>

      {data.people.length === 0 && <Card className="text-center text-muted">{t.payroll.nobody}</Card>}

      {data.people.map((p) => {
        const line = data.lines.get(p.userId)!;
        const cur = data.current.get(p.userId);
        const bal = data.balances.get(p.userId)!;
        const hasPending = Object.values(bal.pending).some((v) => v !== 0);
        const rejected = data.lastStatus.get(p.userId) === "REJECTED";
        return (
          // Карточка целиком — ссылка на страницу человека
          <Link
            key={p.userId}
            href={`/payroll/${p.userId}?${q}`}
            className="flex flex-col gap-2 rounded-3xl border border-border bg-surface p-4 shadow-card transition active:scale-[0.99]"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                {p.name} <span className="text-sm font-normal text-muted">· {t.roles[p.role]}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-sm text-accent">
                {!p.active && <Badge>{t.team.inactive}</Badge>}
                <Icon name="chevronRight" className="size-5" />
              </span>
            </div>
            <div className="text-sm text-muted">
              {rateSummary(t, cur?.effective ?? null)} {cur?.own ? "" : <span>({t.payroll.asDefault})</span>}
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
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted">{t.payroll.left}</span>
              <span className="tabular font-semibold">{money(bal.left)}</span>
            </div>
            {(hasPending || rejected) && (
              <div className="flex flex-wrap gap-1">
                {hasPending && <Badge tone="warning">{t.payroll.pendingBadge}: {money(bal.pending)}</Badge>}
                {rejected && <Badge tone="danger">{t.payroll.rejectedBadge}</Badge>}
              </div>
            )}
          </Link>
        );
      })}
      <p className="px-1 text-xs text-muted">{t.payroll.shiftNote}</p>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-lg font-semibold">{t.payroll.rates}</h2>
        <p className="px-1 text-sm text-muted">{t.payroll.ratesHint}</p>

        <Card className="flex flex-col gap-2">
          <div className="font-semibold">{t.payroll.staffSees}</div>
          <p className="text-sm text-muted">{t.payroll.staffSeesHint}</p>
          <StaffSeesToggle on={data.staffSeesBalance} />
        </Card>

        <Card className="flex flex-col gap-2">
          <div className="font-semibold">{t.payroll.defaultTitle}</div>
          <div className="text-sm text-muted">{rateSummary(t, data.defaultNow)}</div>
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
                <div className="text-sm text-muted">{rateSummary(t, cur?.effective ?? null)}</div>
                <div className="flex flex-wrap gap-2">
                  <RateEditor
                    targetUserId={p.userId}
                    today={today}
                    initial={cur?.own ?? cur?.effective ?? null}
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
                  {h.useDefault ? t.payroll.asDefault : rateSummary(t, h.values)} —{" "}
                  {t.payroll.historyItem(h.who ?? t.payroll.forAll, formatDay(h.values.effectiveFrom, t.lang))}
                </span>
                <span className="text-xs text-muted">
                  {h.by}, {formatDateTime(h.at, t.lang)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
