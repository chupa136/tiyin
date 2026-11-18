// «Мои деньги» (мастер, управляющий): начислено за период, выплаты, остаток. Ставку не показываем.
// Владелец может выключить эту страницу всем или отдельному человеку (TZ 12в п. 4).
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BalanceCard, Breakdown, PayoutList, PayPeriodBar, payPeriod } from "@/components/payroll";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { todayInBishkek } from "@/lib/dates";
import { loadPersonPay } from "@/lib/payroll-data";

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
  const { user, current } = await getContext();
  const sp = await searchParams;
  if (!current) redirect("/");
  if (current.role === "OWNER") redirect("/payroll");
  const today = todayInBishkek();
  const period = payPeriod(sp, today);

  const me = await loadPersonPay(current.organizationId, user.id, period, today);
  if (!me || !me.visible || !me.active) return <Card className="text-center text-muted">{t.common.forbidden}</Card>;
  const overpaid = Object.values(me.balance.left).some((v) => v < 0);

  return (
    <>
      <p className="text-sm text-muted">{t.myPay.hint}</p>
      <BalanceCard balance={me.balance} title={t.myPay.left} />
      {overpaid && <p className="px-1 text-sm text-warning">{t.myPay.overpaid}</p>}
      <PayPeriodBar period={period} today={today} path="/my-pay" />
      <h2 className="px-1 text-lg font-semibold">{t.myPay.earnedPeriod}</h2>
      <Breakdown line={me.line} />
      <p className="px-1 text-xs text-muted">{t.payroll.shiftNote}</p>
      <PayoutList payouts={me.payouts} />
    </>
  );
}
