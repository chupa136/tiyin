import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HeroTotals, PeriodBar, TotalsLines, bucketLabel } from "@/components/reports";
import { Badge, Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin";
import { todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import { bucketQuery, isMonthly, periodFromParams } from "@/lib/period";
import { orgMembers, orgStats } from "@/lib/queries";

// Админ смотрит любую точку (только чтение): итоги за период по мастерам и сотрудники.
export default async function AdminOrgPage({ params, searchParams }: PageProps<"/[lang]/admin/orgs/[id]">) {
  const t = await getT();
  return (
    <>
      <Link href="/admin" className="text-sm font-medium text-accent">
        {t.admin.back}
      </Link>
      <Suspense fallback={<Skeleton lines={5} />}>
        <AdminOrg params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AdminOrg({ params, searchParams }: Pick<PageProps<"/[lang]/admin/orgs/[id]">, "params" | "searchParams">) {
  const t = await getT();
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const org = await db.organization.findUnique({
    where: { id },
    select: { id: true, name: true, business: { select: { name: true } } },
  });
  if (!org) notFound();

  const period = periodFromParams(sp, todayInBishkek());
  const [stats, members] = await Promise.all([orgStats([org.id], period, "master"), orgMembers(org.id, true)]);
  const multiDay = period.from !== period.to;

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{org.name}</h1>
        <p className="text-sm text-muted">{org.business.name}</p>
      </div>
      <PeriodBar period={period} path={`/admin/orgs/${org.id}`} />
      <HeroTotals title={t.stats.orgTotal} totals={stats.total} />

      {stats.rows.map((r) => (
        <Card key={r.key} className="flex flex-col gap-1 py-3">
          <div className="flex items-baseline justify-between">
            <span className="font-semibold">{r.label}</span>
            <span className="text-sm text-muted">{t.report.count(r.count)}</span>
          </div>
          <TotalsLines totals={r} />
        </Card>
      ))}

      {multiDay && stats.days.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 font-semibold">{isMonthly(period) ? t.period.byMonths : t.period.byDays}</h2>
          {stats.days.map((d) => (
            <Link
              key={d.key}
              href={`/admin/orgs/${org.id}?${new URLSearchParams(bucketQuery(d.key))}`}
              prefetch={false}
              className="flex items-baseline justify-between gap-3 rounded-2xl bg-surface-2 px-3 py-2 active:scale-[0.98]"
            >
              <span className="font-medium">{bucketLabel(t, d.key)}</span>
              <TotalsLines totals={d} compact />
            </Link>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="px-1 font-semibold">{t.admin.orgStaff}</h2>
        <Card className="flex flex-col divide-y divide-border py-1">
          {members.map((m) => (
            <div key={m.user.id} className={`flex items-center justify-between gap-3 py-2 ${m.active ? "" : "opacity-50"}`}>
              <span>
                <span className="font-medium">{m.user.name}</span>{" "}
                <span className="text-sm text-muted">@{m.user.login}</span>
              </span>
              <span className="flex gap-1">
                <Badge tone={m.role === "MASTER" ? "muted" : "accent"}>{t.roles[m.role]}</Badge>
                {!m.active && <Badge>{t.team.inactive}</Badge>}
              </span>
            </div>
          ))}
        </Card>
      </section>
    </>
  );
}
