import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DayNav, ReportList } from "@/components/reports";
import { PageTitle, Skeleton } from "@/components/ui";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { isManagerial } from "@/lib/permissions";
import { dayFromParam, listMyReports, listOrgReports, orgMembers, type ReportListItem } from "@/lib/queries";
import { ReportFilters } from "./filters";

export default function ReportsPage({ searchParams }: PageProps<"/reports">) {
  return (
    <Suspense fallback={<Skeleton lines={5} />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/reports">["searchParams"] }) {
  // Сначала сессия (динамика), потом «сегодня» — иначе Next пытается посчитать дату при пререндере.
  const { user, current, memberships } = await getContext();
  const sp = await searchParams;
  const day = dayFromParam(sp.day);
  if (!current) redirect("/");

  if (!isManagerial(current.role)) {
    const reports = await listMyReports(user.id, day);
    // Мастер в нескольких точках — с разбивкой по точкам
    const byOrg = new Map<string, ReportListItem[]>();
    for (const r of reports) byOrg.set(r.organization.name, [...(byOrg.get(r.organization.name) ?? []), r]);

    return (
      <>
        <PageTitle>{t.nav.myReports}</PageTitle>
        <DayNav day={day} path="/reports" />
        {memberships.length > 1 && byOrg.size > 0 ? (
          [...byOrg].map(([org, list]) => (
            <section key={org} className="flex flex-col gap-2">
              <h2 className="font-semibold">{org}</h2>
              <ReportList reports={list} />
            </section>
          ))
        ) : (
          <ReportList reports={reports} />
        )}
      </>
    );
  }

  const master = typeof sp.master === "string" ? sp.master : "";
  const type = typeof sp.type === "string" ? sp.type : "";
  const [reports, members, paymentTypes] = await Promise.all([
    listOrgReports(current.organizationId, day, { masterId: master || undefined, paymentType: type || undefined }),
    orgMembers(current.organizationId, true),
    db.paymentType.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const params = { day, master, type };

  return (
    <>
      <PageTitle>{t.nav.reports}</PageTitle>
      <DayNav day={day} path="/reports" params={{ master, type }} />
      <ReportFilters
        params={params}
        masters={members.map((m) => ({ id: m.user.id, name: m.user.name }))}
        paymentTypes={paymentTypes.map((p) => p.code)}
      />
      <ReportList reports={reports} showMaster />
    </>
  );
}
