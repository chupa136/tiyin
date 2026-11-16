import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DayNav, TotalsLines } from "@/components/reports";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { isManagerial } from "@/lib/permissions";
import { dayFromParam, myDayStats, orgDayStats } from "@/lib/queries";
import type { Totals, TotalsRow } from "@/lib/report-rules";

export default function StatsPage({ searchParams }: PageProps<"/stats">) {
  return (
    <Suspense fallback={<Skeleton lines={5} />}>
      <Stats searchParams={searchParams} />
    </Suspense>
  );
}

function RowCard({ row, href }: { row: TotalsRow; href?: string }) {
  const body = (
    <>
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">{row.label}</span>
        <span className="text-sm text-muted">{t.report.count(row.count)}</span>
      </div>
      <TotalsLines totals={row} />
    </>
  );
  return href ? (
    <Link href={href} className="flex flex-col gap-1 rounded-2xl border border-border bg-surface px-4 py-3">
      {body}
    </Link>
  ) : (
    <Card className="flex flex-col gap-1 py-3">{body}</Card>
  );
}

function TotalCard({ title, totals }: { title: string; totals: Totals }) {
  return (
    <Card className="flex flex-col gap-1 border-accent/40 bg-accent/5">
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-muted">{t.report.count(totals.count)}</span>
      </div>
      <TotalsLines totals={totals} />
    </Card>
  );
}

async function Stats({ searchParams }: { searchParams: PageProps<"/stats">["searchParams"] }) {
  // Сначала сессия (динамика), потом «сегодня» — иначе Next пытается посчитать дату при пререндере.
  const { user, current, memberships } = await getContext();
  const sp = await searchParams;
  const day = dayFromParam(sp.day);
  if (!current) redirect("/");

  // Мастер — свои итоги
  if (!isManagerial(current.role)) {
    const { rows, total } = await myDayStats(user.id, day);
    return (
      <>
        <PageTitle>{t.stats.myTitle}</PageTitle>
        <DayNav day={day} path="/stats" />
        <TotalCard title={t.common.total} totals={total} />
        {rows.length > 1 && rows.map((r) => <RowCard key={r.key} row={r} />)}
      </>
    );
  }

  const ownerOrgs = memberships.filter((m) => m.role === "OWNER").map((m) => m.organizationId);
  const canSeeAll = ownerOrgs.length > 1;
  const all = canSeeAll && sp.scope === "all";

  const stats = all
    ? await orgDayStats(ownerOrgs, day, "org")
    : await orgDayStats([current.organizationId], day, "master");

  const tab = (active: boolean) =>
    `flex-1 rounded-lg py-2 text-center text-sm font-medium ${active ? "bg-surface text-accent shadow-sm" : "text-muted"}`;

  return (
    <>
      <PageTitle>{t.stats.title}</PageTitle>
      {canSeeAll && (
        <div className="flex gap-1 rounded-xl bg-border/50 p-1">
          <Link href={`/stats?day=${day}`} className={tab(!all)}>
            {current.orgName}
          </Link>
          <Link href={`/stats?day=${day}&scope=all`} className={tab(all)}>
            {t.org.allOrgs}
          </Link>
        </div>
      )}
      <DayNav day={day} path="/stats" params={all ? { scope: "all" } : {}} />

      <TotalCard title={all ? t.stats.allOrgsTotal : t.stats.orgTotal} totals={stats.total} />

      {stats.rows.map((r) => (
        <RowCard key={r.key} row={r} href={all ? undefined : `/reports?day=${day}&master=${r.key}`} />
      ))}

      {(stats.deleted > 0 || stats.duplicates > 0 || stats.late > 0) && (
        <Link href={`/reports?day=${day}`} className="flex flex-wrap gap-2">
          {stats.duplicates > 0 && <Badge tone="warning">{t.stats.duplicatesNote(stats.duplicates)}</Badge>}
          {stats.late > 0 && <Badge tone="warning">{t.stats.lateNote(stats.late)}</Badge>}
          {stats.deleted > 0 && <Badge>{t.stats.deletedNote(stats.deleted)}</Badge>}
        </Link>
      )}
    </>
  );
}
