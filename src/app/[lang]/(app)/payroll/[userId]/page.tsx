// Страница человека в «Зарплате» (только владелец): начислено и из чего, остаток, выплаты, его отчёты.
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BalanceCard, Breakdown, PayoutList, PayPeriodBar, payPeriod, rateSummary } from "@/components/payroll";
import { ReportList } from "@/components/reports";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { todayInBishkek } from "@/lib/dates";
import { loadPersonPay } from "@/lib/payroll-data";
import { periodQuery } from "@/lib/period";
import { REPORTS_PAGE, limitFromParam, listOrgReports, orgDayTotals, usedCurrencies } from "@/lib/queries";
import { PayoutButton, PersonSeesPicker } from "../rate-form";

export default function PersonPayPage({ params, searchParams }: PageProps<"/[lang]/payroll/[userId]">) {
  return (
    <Suspense fallback={<Skeleton lines={6} />}>
      <PersonPay params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PersonPay({
  params,
  searchParams,
}: {
  params: PageProps<"/[lang]/payroll/[userId]">["params"];
  searchParams: PageProps<"/[lang]/payroll/[userId]">["searchParams"];
}) {
  const t = await getT();
  // Сначала сессия, потом «сегодня» (иначе Next считает дату при пререндере)
  const { current } = await getContext();
  const [{ userId }, sp] = await Promise.all([params, searchParams]);
  if (!current || current.role !== "OWNER") redirect("/");
  const today = todayInBishkek();
  const period = payPeriod(sp, today);
  const limit = limitFromParam(sp.limit);
  const orgId = current.organizationId;

  const [person, list, totals, currencies] = await Promise.all([
    loadPersonPay(orgId, userId, period, today),
    listOrgReports(orgId, period, { masterId: userId }, limit),
    orgDayTotals(orgId, period, { masterId: userId }),
    usedCurrencies(orgId),
  ]);
  const back = `/payroll?${new URLSearchParams(periodQuery(period))}`;
  if (!person) {
    return (
      <>
        <Link href={back} className="text-sm font-medium text-accent">
          {t.payroll.backToList}
        </Link>
        <Card className="text-center text-muted">{t.payroll.notStaff}</Card>
      </>
    );
  }
  const path = `/payroll/${userId}`;
  const more = `${path}?${new URLSearchParams({ ...periodQuery(period), limit: String(limit + REPORTS_PAGE) })}`;

  return (
    <>
      <Link href={back} className="text-sm font-medium text-accent">
        {t.payroll.backToList}
      </Link>
      <PageTitle aside={!person.active ? <Badge>{t.team.inactive}</Badge> : undefined}>{person.name}</PageTitle>
      <p className="-mt-3 text-sm text-muted">
        {t.roles[person.role]} · {t.payroll.rate}: {rateSummary(t, person.rateNow)}
        {!person.hasOwnRate && ` (${t.payroll.asDefault})`}
      </p>

      <BalanceCard balance={person.balance} />
      <PayoutButton userId={userId} name={person.name} currencies={currencies} />

      <PayPeriodBar period={period} today={today} path={path} />
      <h2 className="px-1 text-lg font-semibold">{t.payroll.breakdown}</h2>
      <Breakdown line={person.line} />

      <PayoutList payouts={person.payouts} />

      <Card className="flex flex-col gap-2">
        <div className="font-semibold">{t.payroll.personSees}</div>
        <p className="text-sm text-muted">{t.payroll.staffSeesHint}</p>
        <PersonSeesPicker userId={userId} own={person.seesBalanceOwn} orgDefault={person.staffSeesBalance} />
      </Card>

      <h2 className="px-1 text-lg font-semibold">{t.payroll.reportsTitle}</h2>
      <ReportList reports={list.reports} dayTotals={totals} moreHref={list.hasMore ? more : undefined} />
    </>
  );
}
