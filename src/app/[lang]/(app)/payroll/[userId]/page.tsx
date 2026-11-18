// Страница человека в «Зарплате» (только владелец): начислено и из чего, остаток, выплаты, его отчёты.
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PayoutButton } from "@/components/payout-form";
import { BalanceCard, Breakdown, isAllTime, PayoutList, PayPeriodBar, payPeriod, rateSummary } from "@/components/payroll";
import { ReportList } from "@/components/reports";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { todayInBishkek } from "@/lib/dates";
import { roleLabel } from "@/lib/job-title";
import { firstPayDay, loadPersonPay } from "@/lib/payroll-data";
import { periodQuery } from "@/lib/period";
import { REPORTS_PAGE, limitFromParam, listOrgReports, orgDayTotals, usedCurrencies } from "@/lib/queries";
import { PersonSeesPicker } from "../rate-form";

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
  const all = isAllTime(sp);
  const period = payPeriod(sp, today, all ? await firstPayDay(current.organizationId) : null);
  const limit = limitFromParam(sp.limit);
  const orgId = current.organizationId;

  const [person, list, totals, currencies] = await Promise.all([
    loadPersonPay(orgId, userId, period, today),
    listOrgReports(orgId, period, { masterId: userId }, limit),
    orgDayTotals(orgId, period, { masterId: userId }),
    usedCurrencies(orgId),
  ]);
  const back = all ? "/payroll?all=1" : `/payroll?${new URLSearchParams(periodQuery(period))}`;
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
        {roleLabel(t, person.role, person.title)} · {t.payroll.rate}: {rateSummary(t, person.rateNow)}
        {!person.hasOwnRate && ` (${t.payroll.asDefault})`}
      </p>

      <BalanceCard balance={person.balance} />
      <PayoutButton userId={userId} name={person.name} currencies={currencies} left={person.balance.left} />

      <PayPeriodBar period={period} today={today} path={path} all={all} />
      <h2 className="px-1 text-lg font-semibold">{t.payroll.breakdown}</h2>
      <Breakdown line={person.line} paid={person.periodPaid} />

      <PayoutList payouts={person.payouts} manage={{ mode: "owner", currencies, left: person.balance.left }} />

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
