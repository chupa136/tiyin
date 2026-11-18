import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HeroTotals, PeriodBar, TotalsLines, bucketLabel } from "@/components/reports";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { CashCheck } from "./cash-check";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { todayInBishkek } from "@/lib/dates";
import { bucketQuery, isMonthly, periodFromParams, periodQuery, type Period } from "@/lib/period";
import { cashForDay } from "@/lib/cash";
import { isManagerial } from "@/lib/permissions";
import { myStats, orgStats } from "@/lib/queries";
import type { TotalsRow } from "@/lib/report-rules";

export default function StatsPage({ searchParams }: PageProps<"/[lang]/stats">) {
  return (
    <Suspense fallback={<Skeleton lines={5} />}>
      <Stats searchParams={searchParams} />
    </Suspense>
  );
}

const rowClass = "flex flex-col gap-1 rounded-3xl border border-border bg-surface px-4 py-3 shadow-card";

async function RowCard({ row, href, title = row.label }: { row: TotalsRow; href?: string; title?: string }) {
  const t = await getT();
  const body = (
    <>
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-muted">{t.report.count(row.count)}</span>
      </div>
      <TotalsLines totals={row} />
    </>
  );
  return href ? (
    <Link href={href} prefetch={false} className={`${rowClass} transition active:scale-[0.98]`}>
      {body}
    </Link>
  ) : (
    <Card className="flex flex-col gap-1 py-3">{body}</Card>
  );
}

/** «По дням»: только если в периоде больше одного дня. Нажатие — открыть этот день. */
async function DaysSection({ days, period, params = {} }: { days: TotalsRow[]; period: Period; params?: Record<string, string> }) {
  const t = await getT();
  if (period.from === period.to || days.length === 0) return null;
  return (
    <section className="cv-auto flex flex-col gap-2">
      <h2 className="px-1 font-semibold">{isMonthly(period) ? t.period.byMonths : t.period.byDays}</h2>
      {days.map((d) => (
        <RowCard
          key={d.key}
          row={d}
          title={bucketLabel(t, d.key)}
          href={`/stats?${new URLSearchParams({ ...params, ...bucketQuery(d.key) })}`}
        />
      ))}
    </section>
  );
}

async function Stats({ searchParams }: { searchParams: PageProps<"/[lang]/stats">["searchParams"] }) {
  const t = await getT();
  // Сначала сессия (динамика), потом «сегодня» — иначе Next пытается посчитать дату при пререндере.
  const { user, current, memberships } = await getContext();
  const sp = await searchParams;
  if (!current) redirect("/");
  const period = periodFromParams(sp, todayInBishkek());
  const pq = periodQuery(period);

  // Мастер — свои итоги
  if (!isManagerial(current.role)) {
    const { rows, total, days } = await myStats(user.id, period);
    return (
      <>
        <PageTitle>{t.stats.myTitle}</PageTitle>
        <PeriodBar period={period} path="/stats" />
        <HeroTotals title={t.common.total} totals={total} />
        {rows.length > 1 && rows.map((r) => <RowCard key={r.key} row={r} />)}
        <DaysSection days={days} period={period} />
      </>
    );
  }

  const ownerOrgs = memberships.filter((m) => m.role === "OWNER").map((m) => m.organizationId);
  const canSeeAll = ownerOrgs.length > 1;
  const all = canSeeAll && sp.scope === "all";
  const scope: Record<string, string> = all ? { scope: "all" } : {};

  const stats = all
    ? await orgStats(ownerOrgs, period, "org")
    : await orgStats([current.organizationId], period, "master");

  // Сверка наличных — для одного дня одной точки
  const cashRows = !all && period.from === period.to ? await cashForDay(current.organizationId, period.from) : null;

  const tab = (active: boolean) =>
    `flex-1 rounded-full py-2 text-center text-sm font-medium transition ${active ? "bg-surface text-accent shadow-card" : "text-muted"}`;

  return (
    <>
      <PageTitle>{t.stats.title}</PageTitle>
      {canSeeAll && (
        <div className="flex gap-1 rounded-full bg-surface-2 p-1">
          <Link href={`/stats?${new URLSearchParams(pq)}`} className={tab(!all)}>
            {current.orgName}
          </Link>
          <Link href={`/stats?${new URLSearchParams({ ...pq, scope: "all" })}`} className={tab(all)}>
            {t.org.allOrgs}
          </Link>
        </div>
      )}
      <PeriodBar period={period} path="/stats" params={scope} />

      <HeroTotals title={all ? t.stats.allOrgsTotal : t.stats.orgTotal} totals={stats.total} />

      {stats.rows.map((r) => (
        <RowCard
          key={r.key}
          row={r}
          href={all ? undefined : `/reports?${new URLSearchParams({ ...pq, master: r.key })}`}
        />
      ))}

      {(stats.deleted > 0 || stats.duplicates > 0 || stats.late > 0) && (
        // Нажатие — список именно этих отчётов (по всем точкам — только бейджи: список отчётов по одной точке)
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["duplicates", stats.duplicates, t.stats.duplicatesNote(stats.duplicates), "warning"],
              ["late", stats.late, t.stats.lateNote(stats.late), "warning"],
              ["deleted", stats.deleted, t.stats.deletedNote(stats.deleted), "muted"],
            ] as const
          )
            .filter(([, n]) => n > 0)
            .map(([flag, , text, tone]) =>
              all ? (
                <Badge key={flag} tone={tone}>
                  {text}
                </Badge>
              ) : (
                <Link key={flag} href={`/reports?${new URLSearchParams({ ...pq, flag })}`} className="transition active:scale-95">
                  <Badge tone={tone}>{text} →</Badge>
                </Link>
              ),
            )}
        </div>
      )}

      <DaysSection days={stats.days} period={period} params={scope} />

      {cashRows && <CashCheck day={period.from} rows={cashRows} />}
    </>
  );
}
