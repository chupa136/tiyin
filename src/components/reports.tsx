// Общие блоки для отчётов и итогов (серверные, без хуков).
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Badge, Card } from "@/components/ui";
import { t } from "@/i18n";
import { addDays, formatDay, formatTime, todayInBishkek, type DayString } from "@/lib/dates";
import { formatMoney, sortCurrencies } from "@/lib/money";
import type { ReportListItem } from "@/lib/queries";
import type { Totals } from "@/lib/report-rules";

export function dayLabel(day: DayString): string {
  const today = todayInBishkek();
  if (day === today) return t.common.today;
  if (day === addDays(today, -1)) return t.common.yesterday;
  return formatDay(day);
}

/** ← 15 ноября → — переключение дня через ?day=. */
export function DayNav({ day, path, params = {} }: { day: DayString; path: string; params?: Record<string, string> }) {
  const href = (d: DayString) => `${path}?${new URLSearchParams({ ...params, day: d })}`;
  const isToday = day >= todayInBishkek();
  const arrow =
    "flex size-11 items-center justify-center rounded-full text-accent transition active:scale-90 active:bg-accent/10";

  return (
    <div className="flex items-center justify-between rounded-full border border-border bg-surface p-1 shadow-card">
      <Link href={href(addDays(day, -1))} className={arrow} aria-label={t.common.prevDay}>
        <Icon name="chevronLeft" />
      </Link>
      <span className="font-semibold">{dayLabel(day)}</span>
      {isToday ? (
        <span className={`${arrow} opacity-25`} aria-hidden>
          <Icon name="chevronRight" />
        </span>
      ) : (
        <Link href={href(addDays(day, 1))} className={arrow} aria-label={t.common.nextDay}>
          <Icon name="chevronRight" />
        </Link>
      )}
    </div>
  );
}

function byTypeLine(byType: Record<string, number>, currency: string): string {
  return Object.entries(byType)
    .map(([type, sum]) => `${t.paymentTypes[type] ?? type} ${formatMoney(sum, currency)}`)
    .join(" · ");
}

/** Крупный итог дня на цветной карточке: сумма по каждой валюте и разбивка QR/нал. */
export function HeroTotals({ title, totals }: { title: string; totals: Totals }) {
  const present = sortCurrencies(Object.keys(totals.currencies));
  return (
    <section className="rounded-3xl bg-gradient-to-br from-accent to-accent-strong p-5 text-accent-foreground shadow-card">
      <div className="flex items-baseline justify-between gap-3 text-sm font-medium opacity-80">
        <span>{title}</span>
        <span>{t.report.count(totals.count)}</span>
      </div>
      {present.length === 0 ? (
        <div className="tabular mt-2 text-4xl font-bold tracking-tight">{formatMoney(0, "KGS")}</div>
      ) : (
        <div className="mt-2 flex flex-col gap-3">
          {present.map((c, i) => {
            const m = totals.currencies[c]!;
            return (
              <div key={c} className="tabular">
                <div className={`font-bold tracking-tight ${i === 0 ? "text-4xl" : "text-2xl"}`}>{formatMoney(m.total, c)}</div>
                <div className="mt-0.5 text-sm opacity-80">{byTypeLine(m.byType, c)}</div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Строки «QR 1 300 · Нал. 300 · Всего 1 600 сом» по каждой валюте. */
export function TotalsLines({ totals, compact = false }: { totals: Totals; compact?: boolean }) {
  const present = sortCurrencies(Object.keys(totals.currencies));
  if (present.length === 0) return <span className="text-sm text-muted">{formatMoney(0, "KGS")}</span>;

  return (
    <div className="flex flex-col gap-1">
      {present.map((c) => {
        const m = totals.currencies[c]!;
        return (
          <div key={c} className="tabular flex flex-wrap items-baseline justify-between gap-x-3">
            {!compact && (
              <span className="text-sm text-muted">{byTypeLine(m.byType, c)}</span>
            )}
            <span className="font-semibold">{formatMoney(m.total, c)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ReportBadges({ r }: { r: ReportListItem }) {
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

export function ReportRow({ r, showMaster = false }: { r: ReportListItem; showMaster?: boolean }) {
  return (
    <li>
      <Link
        href={`/reports/${r.id}`}
        className={`flex flex-col gap-1 rounded-3xl border border-border bg-surface px-4 py-3 shadow-card transition active:scale-[0.98] ${r.deletedAt ? "opacity-60" : ""}`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-muted">
            {formatTime(r.deviceCreatedAt)} · {t.paymentTypes[r.paymentTypeCode] ?? r.paymentTypeCode}
            {showMaster && <> · <span className="text-foreground">{r.master.name}</span></>}
          </span>
          <span className={`tabular text-lg font-semibold ${r.deletedAt ? "line-through" : ""}`}>
            {formatMoney(r.amount, r.currency)}
          </span>
        </div>
        {r.comment && <span className="truncate text-sm">{r.comment}</span>}
        <ReportBadges r={r} />
      </Link>
    </li>
  );
}

export function ReportList({ reports, showMaster = false }: { reports: ReportListItem[]; showMaster?: boolean }) {
  if (reports.length === 0) return <Card className="text-center text-muted">{t.report.noReports}</Card>;
  return (
    <ul className="flex flex-col gap-2">
      {reports.map((r) => (
        <ReportRow key={r.id} r={r} showMaster={showMaster} />
      ))}
    </ul>
  );
}
