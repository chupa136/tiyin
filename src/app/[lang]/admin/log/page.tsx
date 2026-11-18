import { Suspense } from "react";
import { Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { adminLogList, requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { Pager, pageFromParam } from "../pager";

export default async function AdminLogPage({ searchParams }: PageProps<"/[lang]/admin/log">) {
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{t.admin.nav.log}</h1>
      <Suspense fallback={<Skeleton lines={8} />}>
        <Log searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Log({ searchParams }: { searchParams: PageProps<"/[lang]/admin/log">["searchParams"] }) {
  const t = await getT();
  await requireAdmin();
  const page = pageFromParam((await searchParams).page);
  const { rows, pages } = await adminLogList(page);
  if (rows.length === 0) return <Card className="text-center text-muted">{t.admin.noLog}</Card>;

  return (
    <>
    <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
      <table className="w-full min-w-[44rem] text-sm">
        <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="px-3 py-2">{t.admin.logTable.when}</th>
            <th className="px-3 py-2">{t.admin.logTable.who}</th>
            <th className="px-3 py-2">{t.admin.logTable.what}</th>
            <th className="px-3 py-2">{t.admin.logTable.target}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap px-3 py-2 text-muted">{formatDateTime(r.createdAt, t.lang)}</td>
              <td className="px-3 py-2">{r.admin.name}</td>
              <td className="px-3 py-2 font-medium">{r.action}</td>
              <td className="px-3 py-2">{r.summary}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <Pager page={page} pages={pages} href={(n) => `/admin/log?page=${n}`} />
    </>
  );
}
