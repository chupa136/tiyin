import Link from "next/link";
import { Suspense } from "react";
import { Dropdown } from "@/components/dropdown";
import { PeriodBar, ReportBadges } from "@/components/reports";
import { Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { ADMIN_FLAGS, adminReports, allOrgs, requireAdmin, type AdminFlag } from "@/lib/admin";
import { dbDateToDay, formatDay, formatTime, todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatMoney, sortCurrencies } from "@/lib/money";
import { periodFromParams, periodQuery } from "@/lib/period";
import { Pager, pageFromParam } from "../pager";

export default async function AdminReportsPage({ searchParams }: PageProps<"/[lang]/admin/reports">) {
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{t.admin.nav.reports}</h1>
      <Suspense fallback={<Skeleton lines={8} />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const control = "min-h-9 rounded-xl border border-border bg-surface px-3 text-sm";

async function Reports({ searchParams }: { searchParams: PageProps<"/[lang]/admin/reports">["searchParams"] }) {
  const t = await getT();
  await requireAdmin();
  const sp = await searchParams;
  const period = periodFromParams(sp, todayInBishkek());
  const flag = str(sp.flag);
  const filters = {
    orgId: str(sp.org) || undefined,
    type: str(sp.type) || undefined,
    flag: (ADMIN_FLAGS as readonly string[]).includes(flag) ? (flag as AdminFlag) : undefined,
    q: str(sp.q).slice(0, 50) || undefined,
  };
  const page = pageFromParam(sp.page);

  const [{ reports, total, totals, pages }, orgs, types] = await Promise.all([
    adminReports(period, filters, page),
    allOrgs(),
    db.paymentType.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const keep: Record<string, string> = {};
  if (filters.orgId) keep.org = filters.orgId;
  if (filters.type) keep.type = filters.type;
  if (filters.flag) keep.flag = filters.flag;
  if (filters.q) keep.q = filters.q;
  const pageHref = (p: number) => `/admin/reports?${new URLSearchParams({ ...keep, ...periodQuery(period), page: String(p) })}`;
  const sums = sortCurrencies(Object.keys(totals.currencies))
    .map((c) => formatMoney(totals.currencies[c]!.total, c))
    .join(" · ");

  return (
    <>
      <div className="grid gap-3 lg:grid-cols-[22rem_1fr]">
        <PeriodBar period={period} path="/admin/reports" params={keep} />
        <form method="get" className="flex flex-wrap items-center gap-2">
          {Object.entries(periodQuery(period)).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <Dropdown
            name="org"
            size="sm"
            ariaLabel={t.admin.filters.org}
            defaultValue={filters.orgId ?? ""}
            options={[
              { value: "", label: `${t.admin.filters.org}: ${t.admin.filters.all}` },
              ...orgs.map((o) => ({ value: o.id, label: `${o.business.name} — ${o.name}` })),
            ]}
            className="w-64"
          />
          <Dropdown
            name="type"
            size="sm"
            ariaLabel={t.admin.filters.type}
            defaultValue={filters.type ?? ""}
            options={[
              { value: "", label: `${t.admin.filters.type}: ${t.admin.filters.all}` },
              ...types.map((p) => ({ value: p.code, label: t.paymentTypes[p.code] ?? p.code })),
            ]}
            className="w-44"
          />
          <Dropdown
            name="flag"
            size="sm"
            ariaLabel={t.admin.filters.flag}
            defaultValue={filters.flag ?? ""}
            options={[
              { value: "", label: `${t.admin.filters.flag}: ${t.admin.filters.all}` },
              ...ADMIN_FLAGS.map((f) => ({ value: f, label: t.admin.flags[f] })),
            ]}
            className="w-48"
          />
          <input name="q" defaultValue={filters.q ?? ""} placeholder={t.admin.filters.search} className={`${control} min-w-48 flex-1`} />
          <button type="submit" className="min-h-10 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground">
            {t.admin.filters.apply}
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="text-muted">{t.admin.found(total)}</span>
        {sums && <span className="tabular font-semibold">{sums}</span>}
      </div>

      {reports.length === 0 ? (
        <Card className="text-center text-muted">{t.report.noReports}</Card>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[56rem] text-sm">
            <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">{t.admin.table.date}</th>
                <th className="px-3 py-2">{t.admin.table.org}</th>
                <th className="px-3 py-2">{t.admin.table.master}</th>
                <th className="px-3 py-2 text-right">{t.admin.table.amount}</th>
                <th className="px-3 py-2">{t.admin.table.type}</th>
                <th className="px-3 py-2">{t.admin.table.comment}</th>
                <th className="px-3 py-2">{t.admin.table.marks}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {reports.map((r) => (
                <tr key={r.id} className={`hover:bg-surface-2 ${r.deletedAt ? "opacity-60" : ""}`}>
                  <td className="whitespace-nowrap px-3 py-2">
                    <Link href={`/admin/reports/${r.id}`} prefetch={false} className="font-medium text-accent hover:underline">
                      {formatDay(dbDateToDay(r.businessDate), t.lang)}, {formatTime(r.deviceCreatedAt, t.lang)}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{r.organization.name}</td>
                  <td className="px-3 py-2">{r.master.name}</td>
                  <td className={`tabular whitespace-nowrap px-3 py-2 text-right font-semibold ${r.deletedAt ? "line-through" : ""}`}>
                    {formatMoney(r.amount, r.currency)}
                  </td>
                  <td className="px-3 py-2">{t.paymentTypes[r.paymentTypeCode] ?? r.paymentTypeCode}</td>
                  <td className="max-w-56 truncate px-3 py-2 text-muted">{r.comment}</td>
                  <td className="px-3 py-2">
                    <ReportBadges r={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager page={page} pages={pages} href={pageHref} />
    </>
  );
}
