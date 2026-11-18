import Link from "next/link";
import { Suspense } from "react";
import { HeaderMenu } from "@/components/header-menu";
import { LiveRefresh } from "@/components/live-refresh";
import { PeriodBar, ReportBadges } from "@/components/reports";
import { Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import {
  ADMIN_FLAGS,
  ADMIN_SORTS,
  DEFAULT_ADMIN_SORT,
  adminReportMasters,
  adminReports,
  allOrgs,
  requireAdmin,
  type AdminFlag,
  type AdminReportFilters,
  type AdminSort,
  type AdminSortBy,
} from "@/lib/admin";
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
  const comment = str(sp.comment);
  const filters: AdminReportFilters = {
    orgId: str(sp.org) || undefined,
    type: str(sp.type) || undefined,
    flag: (ADMIN_FLAGS as readonly string[]).includes(flag) ? (flag as AdminFlag) : undefined,
    q: str(sp.q).slice(0, 50) || undefined,
    masterId: str(sp.master) || undefined,
    comment: comment === "with" || comment === "without" ? comment : undefined,
  };
  const sortBy = (ADMIN_SORTS as readonly string[]).includes(str(sp.sort)) ? (str(sp.sort) as AdminSortBy) : DEFAULT_ADMIN_SORT.by;
  const dirParam = str(sp.dir);
  const sort: AdminSort = {
    by: sortBy,
    dir: dirParam === "asc" || dirParam === "desc" ? dirParam : sortBy === "date" || sortBy === "amount" ? "desc" : "asc",
  };
  const page = pageFromParam(sp.page);

  const [{ reports, total, totals, pages }, orgs, types, masters] = await Promise.all([
    adminReports(period, filters, page, sort),
    allOrgs(),
    db.paymentType.findMany({ orderBy: { sortOrder: "asc" } }),
    adminReportMasters(period, filters),
  ]);

  // Всё, что выбрано, — в адресе: переживает обновление и пересылку ссылки (TZ 12д Б2)
  const keep: Record<string, string> = {};
  if (filters.orgId) keep.org = filters.orgId;
  if (filters.type) keep.type = filters.type;
  if (filters.flag) keep.flag = filters.flag;
  if (filters.q) keep.q = filters.q;
  if (filters.masterId) keep.master = filters.masterId;
  if (filters.comment) keep.comment = filters.comment;
  const isDefaultSort = sort.by === DEFAULT_ADMIN_SORT.by && sort.dir === DEFAULT_ADMIN_SORT.dir;
  if (!isDefaultSort) {
    keep.sort = sort.by;
    keep.dir = sort.dir;
  }
  // Ссылка с изменением: null — убрать параметр. Страница всегда сбрасывается на первую.
  const href = (change: Record<string, string | null>) => {
    const q: Record<string, string> = { ...keep, ...periodQuery(period) };
    for (const [k, v] of Object.entries(change)) {
      if (v === null) delete q[k];
      else q[k] = v;
    }
    return `/admin/reports?${new URLSearchParams(q)}`;
  };
  const pageHref = (p: number) => href({ page: String(p) });
  const sortItem = (by: AdminSortBy, dir: "asc" | "desc", label: string) => ({
    label,
    href: by === DEFAULT_ADMIN_SORT.by && dir === DEFAULT_ADMIN_SORT.dir ? href({ sort: null, dir: null }) : href({ sort: by, dir }),
    active: sort.by === by && sort.dir === dir,
  });
  const filterItems = (key: string, current: string | undefined, options: { value: string; label: string }[]) => [
    { label: t.admin.sort.all, href: href({ [key]: null }), active: !current },
    ...options.map((o) => ({ label: o.label, href: href({ [key]: o.value }), active: current === o.value })),
  ];
  const sortedDir = (by: AdminSortBy) => (sort.by === by ? sort.dir : undefined);
  const s = t.admin.sort;
  const anyActive = Object.keys(keep).length > 0;

  const sums = sortCurrencies(Object.keys(totals.currencies))
    .map((c) => formatMoney(totals.currencies[c]!.total, c, t.lang))
    .join(" · ");
  const th = "px-2 py-1.5 font-medium";

  return (
    <>
      <div className="grid gap-3 lg:grid-cols-[22rem_1fr]">
        <PeriodBar period={period} path="/admin/reports" params={keep} />
        <form method="get" className="flex flex-wrap items-center gap-2">
          {Object.entries({ ...keep, ...periodQuery(period) })
            .filter(([k]) => k !== "q")
            .map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
          <input name="q" defaultValue={filters.q ?? ""} placeholder={t.admin.filters.search} className={`${control} min-w-48 flex-1`} />
          <button type="submit" className="min-h-10 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground">
            {t.admin.filters.apply}
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="flex flex-wrap items-baseline gap-3">
          <span className="text-muted">{t.admin.found(total)}</span>
          <LiveRefresh />
          {anyActive && (
            <Link href={`/admin/reports?${new URLSearchParams(periodQuery(period))}`} className="text-accent underline">
              {s.reset}
            </Link>
          )}
        </span>
        {sums && <span className="tabular font-semibold">{sums}</span>}
      </div>

      {reports.length === 0 ? (
        <Card className="text-center text-muted">{t.report.noReports}</Card>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[56rem] text-sm">
            <thead className="bg-surface-2 text-left text-xs text-muted">
              {/* Каждый заголовок нажимается: сортировка и фильтр по колонке */}
              <tr>
                <th className={th}>
                  <HeaderMenu
                    label={t.admin.table.date}
                    sorted={sortedDir("date")}
                    groups={[{ title: s.sortTitle, items: [sortItem("date", "desc", s.newest), sortItem("date", "asc", s.oldest)] }]}
                  />
                </th>
                <th className={th}>
                  <HeaderMenu
                    label={t.admin.table.org}
                    sorted={sortedDir("org")}
                    filtered={!!filters.orgId}
                    groups={[
                      { title: s.sortTitle, items: [sortItem("org", "asc", s.az), sortItem("org", "desc", s.za)] },
                      {
                        title: s.filterTitle,
                        items: filterItems("org", filters.orgId, orgs.map((o) => ({ value: o.id, label: `${o.business.name} — ${o.name}` }))),
                      },
                    ]}
                  />
                </th>
                <th className={th}>
                  <HeaderMenu
                    label={t.admin.table.master}
                    sorted={sortedDir("master")}
                    filtered={!!filters.masterId}
                    groups={[
                      { title: s.sortTitle, items: [sortItem("master", "asc", s.az), sortItem("master", "desc", s.za)] },
                      {
                        title: s.filterTitle,
                        items: filterItems("master", filters.masterId, masters.map((m) => ({ value: m.id, label: `${m.name} @${m.login}` }))),
                      },
                    ]}
                  />
                </th>
                <th className={`${th} text-right`}>
                  <HeaderMenu
                    label={t.admin.table.amount}
                    align="right"
                    sorted={sortedDir("amount")}
                    groups={[{ title: s.sortTitle, items: [sortItem("amount", "desc", s.big), sortItem("amount", "asc", s.small)] }]}
                  />
                </th>
                <th className={th}>
                  <HeaderMenu
                    label={t.admin.table.type}
                    sorted={sortedDir("type")}
                    filtered={!!filters.type}
                    groups={[
                      { title: s.sortTitle, items: [sortItem("type", "asc", s.az), sortItem("type", "desc", s.za)] },
                      {
                        title: s.filterTitle,
                        items: filterItems("type", filters.type, types.map((p) => ({ value: p.code, label: t.paymentTypes[p.code] ?? p.code }))),
                      },
                    ]}
                  />
                </th>
                <th className={th}>
                  <HeaderMenu
                    label={t.admin.table.comment}
                    filtered={!!filters.comment}
                    groups={[
                      {
                        title: s.filterTitle,
                        items: filterItems("comment", filters.comment, [
                          { value: "with", label: s.withComment },
                          { value: "without", label: s.noComment },
                        ]),
                      },
                    ]}
                  />
                </th>
                <th className={th}>
                  <HeaderMenu
                    label={t.admin.table.marks}
                    align="right"
                    filtered={!!filters.flag}
                    groups={[
                      {
                        title: s.filterTitle,
                        items: filterItems("flag", filters.flag, ADMIN_FLAGS.map((f) => ({ value: f, label: t.admin.flags[f] }))),
                      },
                    ]}
                  />
                </th>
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
                    {formatMoney(r.amount, r.currency, t.lang)}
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
