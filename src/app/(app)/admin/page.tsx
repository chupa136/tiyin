import Link from "next/link";
import { Suspense } from "react";
import { TotalsLines } from "@/components/reports";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { t } from "@/i18n";
import { adminOverview, requireAdmin, type AdminOrg } from "@/lib/admin";
import { todayInBishkek } from "@/lib/dates";
import { AddOrgForm, CreateBusinessForm, ResetPasswordForm } from "./admin-forms";

export default function AdminPage() {
  return (
    <>
      <PageTitle>{t.admin.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={4} />}>
        <Admin />
      </Suspense>
    </>
  );
}

function OrgRow({ org }: { org: AdminOrg }) {
  return (
    <Link
      href={`/admin/orgs/${org.id}`}
      className="flex flex-col gap-1 rounded-2xl bg-surface-2 px-3 py-2 transition active:scale-[0.98]"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">
          {org.name} {org.archived && <Badge>{t.admin.archived}</Badge>}
        </span>
        <span className="text-xs text-muted">{t.admin.staff(org.staff)}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted">{t.admin.today}</span>
        {org.today.count > 0 ? (
          <span className="flex items-baseline gap-2">
            <span className="text-xs text-muted">{t.report.count(org.today.count)}</span>
            <TotalsLines totals={org.today} compact />
          </span>
        ) : (
          <span className="text-muted">{t.admin.noReportsToday}</span>
        )}
      </div>
    </Link>
  );
}

async function Admin() {
  // Сначала сессия, потом «сегодня» (иначе Next считает дату при пререндере)
  await requireAdmin();
  const { businesses, counts } = await adminOverview(todayInBishkek());

  return (
    <>
      <p className="text-sm text-muted">{t.admin.summary(counts.businesses, counts.orgs, counts.users)}</p>
      <CreateBusinessForm />
      <ResetPasswordForm />

      <h2 className="px-1 text-lg font-semibold">{t.admin.businesses}</h2>
      {businesses.length === 0 && <Card className="text-center text-muted">{t.admin.noBusinesses}</Card>}
      {businesses.map((b) => (
        <Card key={b.id} className="flex flex-col gap-3">
          <div>
            <div className="text-lg font-bold">{b.name}</div>
            <div className="text-sm text-muted">
              {t.admin.owner}: {b.owner.name} · @{b.owner.login}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {b.orgs.map((o) => (
              <OrgRow key={o.id} org={o} />
            ))}
          </div>
          <AddOrgForm businessId={b.id} />
        </Card>
      ))}
    </>
  );
}
