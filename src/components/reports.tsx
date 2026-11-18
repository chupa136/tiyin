// Общие блоки для отчётов и итогов (серверные, без хуков).
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Badge, Card } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { getT } from "@/i18n/server";
import { PeriodPicker } from "@/components/period-picker";
import { addDays, dbDateToDay, formatDay, formatMonth, formatTime, todayInBishkek, type DayString } from "@/lib/dates";
import { matchPreset, type Period } from "@/lib/period";
import { formatMoney, sortCurrencies } from "@/lib/money";
import type { ReportListItem } from "@/lib/queries";
import type { Totals } from "@/lib/report-rules";

/** Подпись строки разбивки: день («Вчера», «12 ноября») или месяц («ноябрь 2026 г.»). */
export function bucketLabel(t: Dictionary, key: string): string {
  if (key.length === 10) return dayLabel(t, key);
  return formatMonth(key, t.lang);
}

export function dayLabel(t: Dictionary, day: DayString): string {
  const today = todayInBishkek();
  if (day === today) return t.common.today;
  if (day === addDays(today, -1)) return t.common.yesterday;
  return formatDay(day, t.lang);
}

/** «Сегодня», «Последние 30 дней», «1 нояб. – 16 нояб.». */
export function periodLabel(t: Dictionary, p: Period, today: DayString = todayInBishkek()): string {
  if (p.from === p.to) return dayLabel(t, p.from);
  const n = matchPreset(p, today);
  if (n) return t.period.lastDaysLong(n);
  return `${formatDay(p.from, t.lang)} – ${formatDay(p.to, t.lang)}`;
}

/**
 * Полоса периода: в середине — выбор периода; для одного дня по бокам стрелки ← →.
 * `params` — остальные параметры адреса (фильтры), сохраняются при смене периода.
 */
export async function PeriodBar({ period, path, params = {} }: { period: Period; path: string; params?: Record<string, string> }) {
  const t = await getT();
  const today = todayInBishkek();
  const single = period.from === period.to;
  const href = (d: DayString) => `${path}?${new URLSearchParams({ ...params, day: d })}`;
  const arrow =
    "flex size-11 shrink-0 items-center justify-center rounded-full text-accent transition active:scale-90 active:bg-accent/10";

  return (
    <div className="flex items-start justify-between rounded-[1.75rem] border border-border bg-surface p-1 shadow-card">
      {single && (
        <Link href={href(addDays(period.from, -1))} className={arrow} aria-label={t.common.prevDay}>
          <Icon name="chevronLeft" />
        </Link>
      )}
      <PeriodPicker
        key={`${period.from}_${period.to}`}
        label={periodLabel(t, period, today)}
        period={period}
        today={today}
        path={path}
        params={params}
      />
      {single &&
        (period.from >= today ? (
          <span className={`${arrow} opacity-25`} aria-hidden>
            <Icon name="chevronRight" />
          </span>
        ) : (
          <Link href={href(addDays(period.from, 1))} className={arrow} aria-label={t.common.nextDay}>
            <Icon name="chevronRight" />
          </Link>
        ))}
    </div>
  );
}

function byTypeLine(t: Dictionary, byType: Record<string, number>, currency: string): string {
  return Object.entries(byType)
    .map(([type, sum]) => `${t.paymentTypes[type] ?? type} ${formatMoney(sum, currency, t.lang)}`)
    .join(" · ");
}

/** Крупный итог дня на цветной карточке: сумма по каждой валюте и разбивка QR/нал. */
export async function HeroTotals({ title, totals }: { title: string; totals: Totals }) {
  const t = await getT();
  const present = sortCurrencies(Object.keys(totals.currencies));
  return (
    <section className="rounded-3xl bg-gradient-to-br from-accent to-accent-strong p-5 text-accent-foreground shadow-card">
      <div className="flex items-baseline justify-between gap-3 text-sm font-medium opacity-80">
        <span>{title}</span>
        <span>{t.report.count(totals.count)}</span>
      </div>
      {present.length === 0 ? (
        <div className="tabular mt-2 text-4xl font-bold tracking-tight">{formatMoney(0, "KGS", t.lang)}</div>
      ) : (
        <div className="mt-2 flex flex-col gap-3">
          {present.map((c, i) => {
            const m = totals.currencies[c]!;
            return (
              <div key={c} className="tabular">
                <div className={`font-bold tracking-tight ${i === 0 ? "text-4xl" : "text-2xl"}`}>{formatMoney(m.total, c, t.lang)}</div>
                <div className="mt-0.5 text-sm opacity-80">{byTypeLine(t, m.byType, c)}</div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Строки «QR 1 300 · Нал. 300 · Всего 1 600 сом» по каждой валюте. */
export async function TotalsLines({ totals, compact = false }: { totals: Totals; compact?: boolean }) {
  const t = await getT();
  const present = sortCurrencies(Object.keys(totals.currencies));
  if (present.length === 0) return <span className="text-sm text-muted">{formatMoney(0, "KGS", t.lang)}</span>;

  return (
    <div className="flex flex-col gap-1">
      {present.map((c) => {
        const m = totals.currencies[c]!;
        return (
          <div key={c} className="tabular flex flex-wrap items-baseline justify-between gap-x-3">
            {!compact && (
              <span className="text-sm text-muted">{byTypeLine(t, m.byType, c)}</span>
            )}
            <span className="font-semibold">{formatMoney(m.total, c, t.lang)}</span>
          </div>
        );
      })}
    </div>
  );
}

export async function ReportBadges({ r }: { r: ReportListItem }) {
  const t = await getT();
  return (
    <span className="flex flex-wrap gap-1">
      {r.photoPath && !r.photoDeletedAt && <Badge>📷 {t.photo.badge}</Badge>}
      {r.deletedAt && <Badge tone="danger">{t.report.deleted}</Badge>}
      {r.editedAt && !r.deletedAt && <Badge>{t.report.edited}</Badge>}
      {r.duplicateOfId && !r.duplicateDismissed && !r.deletedAt && <Badge tone="warning">{t.report.duplicate}</Badge>}
      {r.isLate && <Badge tone="warning">{t.report.late}</Badge>}
      {r.createdById !== r.masterId && <Badge tone="accent">{t.report.addedBy(r.createdBy.name)}</Badge>}
    </span>
  );
}

export async function ReportRow({ r, showMaster = false, showOrg = false }: { r: ReportListItem; showMaster?: boolean; showOrg?: boolean }) {
  const t = await getT();
  return (
    <li>
      <Link
        href={`/reports/${r.id}`}
        // Длинный список: без заранее подгрузки каждой карточки (иначе десятки запросов при прокрутке)
        prefetch={false}
        className={`flex flex-col gap-1 rounded-3xl border border-border bg-surface px-4 py-3 shadow-card transition active:scale-[0.98] ${r.deletedAt ? "opacity-60" : ""}`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-muted">
            {formatTime(r.deviceCreatedAt, t.lang)} · {t.paymentTypes[r.paymentTypeCode] ?? r.paymentTypeCode}
            {showMaster && <> · <span className="text-foreground">{r.master.name}</span></>}
            {showOrg && <> · {r.organization.name}</>}
          </span>
          <span className={`tabular text-lg font-semibold ${r.deletedAt ? "line-through" : ""}`}>
            {formatMoney(r.amount, r.currency, t.lang)}
          </span>
        </div>
        {r.comment && <span className="truncate text-sm">{r.comment}</span>}
        <ReportBadges r={r} />
      </Link>
    </li>
  );
}

/**
 * Отчёты, сгруппированные по дням (новые сверху); у дня — заголовок с итогом из БД.
 * `moreHref` — ссылка «Показать ещё», если загружены не все.
 */
export async function ReportList({
  reports,
  dayTotals,
  showMaster = false,
  showOrg = false,
  moreHref,
}: {
  reports: ReportListItem[];
  dayTotals?: Map<DayString, Totals>;
  showMaster?: boolean;
  showOrg?: boolean;
  moreHref?: string;
}) {
  const t = await getT();
  if (reports.length === 0) return <Card className="text-center text-muted">{t.report.noReports}</Card>;

  const days = new Map<DayString, ReportListItem[]>();
  for (const r of reports) {
    const d = dbDateToDay(r.businessDate);
    days.set(d, [...(days.get(d) ?? []), r]);
  }
  const showHeaders = days.size > 1 || dayTotals !== undefined;

  return (
    <div className="flex flex-col gap-4">
      {[...days].map(([day, list]) => {
        const totals = dayTotals?.get(day);
        return (
          <section key={day} className="cv-auto flex flex-col gap-2">
            {showHeaders && (
              <h2 className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-[5] -mx-1 flex items-baseline justify-between gap-3 rounded-xl bg-background px-1 py-1">
                <span className="font-semibold">{dayLabel(t, day)}</span>
                {totals && (
                  <span className="tabular text-sm text-muted">
                    {sortCurrencies(Object.keys(totals.currencies))
                      .map((cur) => formatMoney(totals.currencies[cur]!.total, cur, t.lang))
                      .join(" · ")}
                  </span>
                )}
              </h2>
            )}
            <ul className="flex flex-col gap-2">
              {list.map((r) => (
                <ReportRow key={r.id} r={r} showMaster={showMaster} showOrg={showOrg} />
              ))}
            </ul>
          </section>
        );
      })}
      {moreHref && (
        <Link href={moreHref} scroll={false} prefetch={false} className="flex min-h-12 items-center justify-center rounded-2xl border border-border bg-surface font-semibold text-accent shadow-card active:scale-[0.98]">
          {t.period.showMore}
        </Link>
      )}
    </div>
  );
}
