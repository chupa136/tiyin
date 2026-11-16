// Общие блоки для отчётов и итогов (серверные, без хуков).
import Link from "next/link";
import type { Currency } from "@prisma/client";
import { Badge, Card } from "@/components/ui";
import { t } from "@/i18n";
import { addDays, formatDay, formatTime, todayInBishkek, type DayString } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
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
  const arrow = "flex min-h-11 min-w-11 items-center justify-center rounded-xl text-xl text-accent";

  return (
    <div className="flex items-center justify-between rounded-2xl border border-border bg-surface px-1">
      <Link href={href(addDays(day, -1))} className={arrow} aria-label={t.common.prevDay}>
        ←
      </Link>
      <span className="font-semibold">{dayLabel(day)}</span>
      {isToday ? (
        <span className={`${arrow} opacity-20`}>→</span>
      ) : (
        <Link href={href(addDays(day, 1))} className={arrow} aria-label={t.common.nextDay}>
          →
        </Link>
      )}
    </div>
  );
}

const CURRENCY_ORDER: Currency[] = ["KGS", "USD"];

/** Строки «QR 1 300 · Нал. 300 · Всего 1 600 сом» по каждой валюте. */
export function TotalsLines({ totals, compact = false }: { totals: Totals; compact?: boolean }) {
  const present = CURRENCY_ORDER.filter((c) => totals.currencies[c]);
  if (present.length === 0) return <span className="text-sm text-muted">{formatMoney(0, "KGS")}</span>;

  return (
    <div className="flex flex-col gap-1">
      {present.map((c) => {
        const m = totals.currencies[c]!;
        return (
          <div key={c} className="tabular flex flex-wrap items-baseline justify-between gap-x-3">
            {!compact && (
              <span className="text-sm text-muted">
                {Object.entries(m.byType)
                  .map(([type, sum]) => `${t.paymentTypes[type] ?? type} ${formatMoney(sum, c)}`)
                  .join(" · ")}
              </span>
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
        className={`flex flex-col gap-1 rounded-2xl border border-border bg-surface px-4 py-3 ${r.deletedAt ? "opacity-60" : ""}`}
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
