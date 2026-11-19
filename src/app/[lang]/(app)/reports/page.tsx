import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PendingReports } from "@/components/outbox";
import { LiveRefresh } from "@/components/live-refresh";
import { PeriodBar, ReportList } from "@/components/reports";
import { Icon } from "@/components/icons";
import { PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import { periodFromParams, periodQuery } from "@/lib/period";
import { isManagerial } from "@/lib/permissions";
import {
  REPORTS_PAGE,
  REPORT_FLAGS,
  limitFromParam,
  listMyReports,
  listOrgReports,
  myDayTotals,
  orgDayTotals,
  orgMembers,
} from "@/lib/queries";
import { ReportFilters } from "./filters";

export default function ReportsPage({ searchParams }: PageProps<"/[lang]/reports">) {
  return (
    <Suspense fallback={<Skeleton lines={5} />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/[lang]/reports">["searchParams"] }) {
  const t = await getT();
  // Сначала сессия (динамика), потом «сегодня» — иначе Next пытается посчитать дату при пререндере.
  const { user, current, memberships } = await getContext();
  const sp = await searchParams;
  if (!current) redirect("/");
  const period = periodFromParams(sp, todayInBishkek());
  const limit = limitFromParam(sp.limit);
  const more = (params: Record<string, string>) =>
    `/reports?${new URLSearchParams({ ...params, ...periodQuery(period), limit: String(limit + REPORTS_PAGE) })}`;

  if (!isManagerial(current.role)) {
    const [{ reports, hasMore }, totals] = await Promise.all([
      listMyReports(user.id, period, limit),
      myDayTotals(user.id, period),
    ]);
    return (
      <>
        <PageTitle>{t.nav.myReports}</PageTitle>
        <PendingReports userId={user.id} />
        <PeriodBar period={period} path="/reports" />
        <ReportList
          reports={reports}
          dayTotals={totals}
          showOrg={memberships.length > 1}
          moreHref={hasMore ? more({}) : undefined}
        />
      </>
    );
  }

  const master = typeof sp.master === "string" ? sp.master : "";
  const type = typeof sp.type === "string" ? sp.type : "";
  const flag = REPORT_FLAGS.find((f) => f === sp.flag);
  const filters = { masterId: master || undefined, paymentType: type || undefined, flag };
  const [{ reports, hasMore }, totals, members, paymentTypes] = await Promise.all([
    listOrgReports(current.organizationId, period, filters, limit),
    orgDayTotals(current.organizationId, period, filters),
    orgMembers(current.organizationId, true),
    db.paymentType.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const filterParams = Object.fromEntries(Object.entries({ master, type, flag: flag ?? "" }).filter(([, v]) => v));
  const withoutFlag = Object.fromEntries(Object.entries({ master, type }).filter(([, v]) => v));

  return (
    <>
      <PageTitle
        aside={
          // Небольшая кнопка в заголовке: выгрузка за выбранный период и с теми же фильтрами
          <a
            href={`/api/export?${new URLSearchParams({ ...periodQuery(period), org: current.organizationId, ...withoutFlag })}`}
            download
            aria-label={t.exportXlsx.hint}
            title={t.exportXlsx.hint}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-sm font-medium text-muted shadow-card transition active:scale-95"
          >
            <Icon name="download" className="size-4" />
            {t.exportXlsx.button}
          </a>
        }
      >
        {t.nav.reports}
      </PageTitle>
      <PendingReports userId={user.id} showMaster />
      <PeriodBar period={period} path="/reports" params={filterParams} />
      {/* Новые отчёты мастеров появляются сами, без обновления страницы (TZ 12д Б1) */}
      <LiveRefresh org={current.organizationId} />
      {flag && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-warning/10 px-3 py-2 text-sm">
          <span>
            {t.period.showingOnly} <b>{t.period.flags[flag]}</b>
          </span>
          <Link href={`/reports?${new URLSearchParams({ ...withoutFlag, ...periodQuery(period) })}`} className="font-semibold text-accent">
            {t.period.showAll} ×
          </Link>
        </div>
      )}
      <ReportFilters
        params={{ ...periodQuery(period), ...(flag ? { flag } : {}), master, type }}
        // Себя — «Тимур (я)» (TZ 12е Ж13)
        masters={members.map((m) => ({ id: m.user.id, name: m.user.id === user.id ? t.report.myselfName(m.user.name) : m.user.name }))}
        paymentTypes={paymentTypes.map((p) => p.code)}
      />
      <ReportList
        reports={reports}
        dayTotals={totals}
        showMaster
        moreHref={hasMore ? more(filterParams) : undefined}
      />
    </>
  );
}
