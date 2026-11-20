import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { isAllTime, LeftRows, money, PayPeriodBar, payPeriod, PeriodLines, rateSummary, splitLeft } from "@/components/payroll";
import { RememberView } from "@/components/remember-view";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { formatDateTime, formatDay, todayInBishkek } from "@/lib/dates";
import { roleLabel } from "@/lib/job-title";
import { defaultRateStart } from "@/lib/payroll";
import { firstPayDay, loadPayroll } from "@/lib/payroll-data";
import { periodQuery } from "@/lib/period";
import { applySaved, VIEW_COOKIES, viewValue } from "@/lib/saved-view";
import { BackToDefaultButton, RateEditor, StaffSeesToggle } from "./rate-form";

export default async function PayrollPage({ searchParams }: PageProps<"/[lang]/payroll">) {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.payroll.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Payroll searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Payroll({ searchParams }: { searchParams: PageProps<"/[lang]/payroll">["searchParams"] }) {
  const t = await getT();
  // Сначала сессия, потом «сегодня» (иначе Next считает дату при пререндере)
  const { current } = await getContext();
  if (!current || current.role !== "OWNER") redirect("/");
  const today = todayInBishkek();
  // Из меню, без параметров, — последний выбранный период (TZ 12е Ж9); общий со страницей человека
  const sp = applySaved(await searchParams, (await cookies()).get(VIEW_COOKIES.payroll)?.value, today);
  const all = isAllTime(sp);
  const period = payPeriod(sp, today, all ? await firstPayDay(current.organizationId) : null);

  const data = await loadPayroll(current.organizationId, period, today);
  const total: Record<string, number> = {};
  for (const l of data.lines.values()) for (const [c, v] of Object.entries(l.pay)) total[c] = (total[c] ?? 0) + v;
  // «Осталось выплатить всем» — только долги: переплата одному не уменьшает то, что должны другому
  const totalLeft: Record<string, number> = {};
  for (const b of data.balances.values())
    for (const [c, v] of Object.entries(splitLeft(b.left).owed)) totalLeft[c] = (totalLeft[c] ?? 0) + v;
  const q = all ? "all=1" : new URLSearchParams(periodQuery(period)).toString();

  return (
    <>
      <p className="text-sm text-muted">{t.payroll.hint}</p>
      <RememberView name={VIEW_COOKIES.payroll} value={viewValue(all ? { all: "1" } : periodQuery(period), today)} />
      <PayPeriodBar period={period} today={today} path="/payroll" all={all} />

      <Card className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-muted">{t.payroll.total}</span>
          <span className="tabular text-xl font-bold">{money(t, total)}</span>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
          <span className="text-sm text-muted">{t.payroll.totalLeft}</span>
          <span className={`tabular text-xl font-bold ${Object.keys(totalLeft).length ? "text-danger" : ""}`}>{money(t, totalLeft)}</span>
        </div>
      </Card>

      {data.people.length === 0 && <Card className="text-center text-muted">{t.payroll.nobody}</Card>}

      {data.people.map((p) => {
        const line = data.lines.get(p.userId)!;
        const cur = data.current.get(p.userId);
        const bal = data.balances.get(p.userId)!;
        const rejected = data.lastStatus.get(p.userId) === "REJECTED";
        return (
          // Карточка целиком — ссылка на страницу человека
          <Link
            key={p.userId}
            href={`/payroll/${p.userId}?${q}`}
            className="flex flex-col gap-2 rounded-3xl border border-border bg-surface p-4 shadow-card transition active:scale-[0.99]"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                {p.name} <span className="text-sm font-normal text-muted">· {roleLabel(t, p.role, p.title)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-sm text-accent">
                {!p.active && <Badge>{t.team.inactive}</Badge>}
                <Icon name="chevronRight" className="size-5" />
              </span>
            </div>
            <div className="text-sm text-muted">
              {rateSummary(t, cur?.effective ?? null)} {cur?.own ? "" : <span>({t.payroll.asDefault})</span>}
            </div>
            {/* Выручка → заработано → выплачено (зелёным) за период; остаток за всё время — красным (TZ 12д Д1) */}
            <PeriodLines line={line} paid={data.periodPaid.get(p.userId)} compact />
            <div className="flex flex-col gap-1 border-t border-border pt-2">
              <LeftRows left={bal.left} />
            </div>
            {rejected && (
              <div className="flex flex-wrap gap-1">
                <Badge tone="danger">{t.payroll.rejectedBadge}</Badge>
              </div>
            )}
          </Link>
        );
      })}
      <p className="px-1 text-xs text-muted">{t.payroll.shiftNote}</p>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-lg font-semibold">{t.payroll.rates}</h2>
        <p className="px-1 text-sm text-muted">{t.payroll.ratesHint}</p>

        <Card className="flex flex-col gap-2">
          <div className="font-semibold">{t.payroll.staffSees}</div>
          <p className="text-sm text-muted">{t.payroll.staffSeesHint}</p>
          <StaffSeesToggle on={data.staffSeesBalance} />
        </Card>

        <Card className="flex flex-col gap-2">
          <div className="font-semibold">{t.payroll.defaultTitle}</div>
          <div className="text-sm text-muted">{rateSummary(t, data.defaultNow)}</div>
          <RateEditor
            targetUserId={null}
            start={defaultRateStart(data.defaultNow, data.orgFirstReport, today)}
            initial={data.defaultNow}
            label={t.payroll.edit}
          />
        </Card>

        {data.people
          .filter((p) => p.active)
          .map((p) => {
            const cur = data.current.get(p.userId);
            return (
              <Card key={p.userId} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-xs text-muted">{cur?.own ? t.payroll.own : t.payroll.asDefault}</span>
                </div>
                <div className="text-sm text-muted">{rateSummary(t, cur?.effective ?? null)}</div>
                <div className="flex flex-wrap gap-2">
                  <RateEditor
                    targetUserId={p.userId}
                    start={defaultRateStart(cur?.effective ?? null, data.firstReport.get(p.userId) ?? null, today)}
                    initial={cur?.own ?? cur?.effective ?? null}
                    label={cur?.own ? t.payroll.edit : t.payroll.setOwn}
                  />
                  {cur?.own && <BackToDefaultButton userId={p.userId} name={p.name} today={today} />}
                </div>
              </Card>
            );
          })}
      </section>

      {data.history.length > 0 && (
        <details className="rounded-3xl border border-border bg-surface px-4 py-3">
          <summary className="cursor-pointer font-semibold">{t.payroll.history}</summary>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {data.history.map((h) => (
              <li key={h.id} className="flex flex-col">
                <span>
                  {h.useDefault ? t.payroll.asDefault : rateSummary(t, h.values)} —{" "}
                  {t.payroll.historyItem(h.who ?? t.payroll.forAll, formatDay(h.values.effectiveFrom, t.lang))}
                </span>
                <span className="text-xs text-muted">
                  {h.by}, {formatDateTime(h.at, t.lang)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
