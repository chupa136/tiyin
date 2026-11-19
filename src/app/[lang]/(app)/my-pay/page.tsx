// «Мои деньги» (мастер, управляющий): заработано за период, выплаты, остаток. Ставку не показываем.
// Владелец может выключить заработок и остаток всем или отдельному человеку (TZ 12в п. 4) —
// тогда здесь «Мои выплаты»: только список выплат (TZ 12д Г3).
// Работает в нескольких точках — чипы точек сверху (?org=), у каждой точки свои деньги (TZ 12е Ж1).
import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BalanceCard,
  Breakdown,
  chipClass,
  isAllTime,
  money,
  PayoutList,
  PayPeriodBar,
  payPeriod,
  splitLeft,
} from "@/components/payroll";
import { RememberView } from "@/components/remember-view";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { todayInBishkek } from "@/lib/dates";
import { firstPayDay, loadPersonPay } from "@/lib/payroll-data";
import { periodQuery } from "@/lib/period";
import { applySaved, VIEW_COOKIES, viewValue } from "@/lib/saved-view";

export default async function MyPayPage({ searchParams }: PageProps<"/[lang]/my-pay">) {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.myPay.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={5} />}>
        <MyPay searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function MyPay({ searchParams }: { searchParams: PageProps<"/[lang]/my-pay">["searchParams"] }) {
  const t = await getT();
  const { user, current, memberships } = await getContext();
  if (!current) redirect("/");
  const today = todayInBishkek();
  // Открыли из меню, без параметров, — последняя выбранная точка и период (TZ 12е Ж9)
  const sp = applySaved(await searchParams, (await cookies()).get(VIEW_COOKIES.myPay)?.value, today);
  // Точки, где человек сотрудник (у владельца своих денег нет — у него «Зарплата»)
  const mine = memberships.filter((m) => m.role !== "OWNER");
  if (mine.length === 0) redirect("/payroll");
  const org =
    mine.find((m) => m.organizationId === sp.org) ?? mine.find((m) => m.organizationId === current.organizationId) ?? mine[0]!;
  const keep: Record<string, string> = mine.length > 1 ? { org: org.organizationId } : {};
  const all = isAllTime(sp);
  const period = payPeriod(sp, today, all ? await firstPayDay(org.organizationId) : null);
  const periodParams: Record<string, string> = all ? { all: "1" } : periodQuery(period);
  const remember = <RememberView name={VIEW_COOKIES.myPay} value={viewValue({ org: org.organizationId, ...periodParams }, today)} />;

  const me = await loadPersonPay(org.organizationId, user.id, period, today);
  if (!me || !me.active) return <Card className="text-center text-muted">{t.common.forbidden}</Card>;

  // Смена точки сохраняет выбранный период
  const orgChips = (
    <>
      {remember}
      {mine.length > 1 && (
        <nav aria-label={t.myPay.orgs} className="flex flex-wrap gap-2">
          {mine.map((m) => (
            <Link
              key={m.organizationId}
              href={`/my-pay?${new URLSearchParams({ org: m.organizationId, ...periodParams })}`}
              aria-current={m.organizationId === org.organizationId ? "page" : undefined}
              className={chipClass(m.organizationId === org.organizationId)}
            >
              {m.orgName}
            </Link>
          ))}
        </nav>
      )}
    </>
  );

  // Владелец выключил показ денег — всё равно видно свои выплаты, без заработка и остатка (TZ 12д Г3)
  if (!me.visible) {
    return (
      <>
        {orgChips}
        <p className="text-sm text-muted">{t.myPay.payoutsHint}</p>
        <PayoutList payouts={me.payouts} title={t.myPay.payoutsTitle} />
      </>
    );
  }
  const over = splitLeft(me.balance.left).over;
  const overpaid = Object.keys(over).length > 0;

  return (
    <>
      {orgChips}
      <p className="text-sm text-muted">{t.myPay.hint}</p>
      <BalanceCard balance={me.balance} title={t.myPay.left} calm />
      {overpaid && <p className="px-1 text-sm text-warning">{t.myPay.overpaid(money(t, over))}</p>}
      <PayPeriodBar period={period} today={today} path="/my-pay" all={all} params={keep} />
      <h2 className="px-1 text-lg font-semibold">{t.myPay.earnedPeriod}</h2>
      <Breakdown line={me.line} paid={me.periodPaid} />
      <p className="px-1 text-xs text-muted">{t.payroll.shiftNote}</p>
      <PayoutList payouts={me.payouts} />
    </>
  );
}
