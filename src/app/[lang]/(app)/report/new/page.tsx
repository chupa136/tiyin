import { Suspense } from "react";
import { redirect } from "next/navigation";
import { TotalsLines } from "@/components/reports";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { canActOnMember, isManagerial } from "@/lib/permissions";
import { myTodayTotals, orgMembers, usedCurrencies } from "@/lib/queries";
import { ReportForm } from "./report-form";

export default async function NewReportPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.report.newTitle}</PageTitle>
      <Suspense fallback={<Skeleton lines={5} />}>
        <NewReport />
      </Suspense>
    </>
  );
}

async function NewReport() {
  const t = await getT();
  const { user, current, memberships } = await getContext();
  if (!current) redirect("/");

  const [totals, paymentTypes, members, currencies, services] = await Promise.all([
    myTodayTotals(user.id, current.organizationId),
    db.paymentType.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    isManagerial(current.role) ? orgMembers(current.organizationId) : Promise.resolve([]),
    usedCurrencies(current.organizationId),
    db.servicePrice.findMany({
      where: { userId: user.id }, // личные кнопки того, кто заполняет
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true, amount: true, currency: true },
    }),
  ]);

  const masters = members
    .filter((m) => m.user.id !== user.id && canActOnMember(current.role, m.role))
    .map((m) => ({ id: m.user.id, name: m.user.name }));

  return (
    <>
      <Card className="flex items-center justify-between gap-3 py-3">
        <span className="text-sm text-muted">{t.report.todayTotal}</span>
        <TotalsLines totals={totals} compact />
      </Card>
      <Card>
        <ReportForm
          key={current.organizationId}
          userId={user.id}
          userName={user.name}
          organizationId={current.organizationId}
          orgName={current.orgName}
          showOrgName={memberships.length > 1}
          paymentTypes={paymentTypes.map((p) => p.code)}
          masters={masters}
          largeAmount={{ KGS: current.largeAmountKgs, USD: current.largeAmountUsd }}
          usedCurrencies={currencies}
          services={services}
        />
      </Card>
    </>
  );
}
