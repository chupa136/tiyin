// Чистые правила отчётов (TZ 3.2). Без БД — покрыты тестами.
import { FUTURE_TOLERANCE_MINUTES, LATE_THRESHOLD_HOURS } from "@/config/app";

/** Время устройства в будущем (> допуска) заменяем временем сервера. */
export function normalizeDeviceTime(device: Date, serverNow: Date): Date {
  return device.getTime() - serverNow.getTime() > FUTURE_TOLERANCE_MINUTES * 60_000 ? serverNow : device;
}

/** «Отправлен позже»: сервер получил отчёт сильно позже создания. */
export function isLateReport(device: Date, received: Date): boolean {
  return received.getTime() - device.getTime() > LATE_THRESHOLD_HOURS * 3600_000;
}

/** Что сохраняем в истории перед изменением. */
export type ReportSnapshot = {
  amount: number;
  currency: string;
  paymentTypeCode: string;
  comment: string | null;
  masterId: string;
  deleted: boolean;
};

export function snapshotOf(r: {
  amount: number;
  currency: string;
  paymentTypeCode: string;
  comment: string | null;
  masterId: string;
  deletedAt: Date | null;
}): ReportSnapshot {
  return {
    amount: r.amount,
    currency: r.currency,
    paymentTypeCode: r.paymentTypeCode,
    comment: r.comment,
    masterId: r.masterId,
    deleted: r.deletedAt !== null,
  };
}

/** Поля, которые отличаются между двумя версиями (для подсветки в истории). */
export function changedFields(a: ReportSnapshot, b: ReportSnapshot): (keyof ReportSnapshot)[] {
  return (Object.keys(a) as (keyof ReportSnapshot)[]).filter((k) => a[k] !== b[k]);
}

/** Итоги: по каждому мастеру и общий, отдельно по валютам и типам оплаты (TZ 7, этап 6). */
export type MoneyByType = { byType: Record<string, number>; total: number };
export type Totals = { count: number; currencies: Record<string, MoneyByType> };
export type TotalsRow = Totals & { key: string; label: string };

/** Одна оплата, либо готовая группа из БД (groupBy): тогда `count` — сколько оплат в ней. */
type Item = { key: string; label: string; amount: number; currency: string; paymentTypeCode: string; count?: number };

function emptyTotals(): Totals {
  return { count: 0, currencies: {} };
}

function add(t: Totals, i: Item) {
  t.count += i.count ?? 1;
  const c = (t.currencies[i.currency] ??= { byType: {}, total: 0 });
  c.byType[i.paymentTypeCode] = (c.byType[i.paymentTypeCode] ?? 0) + i.amount;
  c.total += i.amount;
}

export function summarize(items: Item[]): { rows: TotalsRow[]; total: Totals } {
  const rows = new Map<string, TotalsRow>();
  const total = emptyTotals();
  for (const i of items) {
    let row = rows.get(i.key);
    if (!row) rows.set(i.key, (row = { key: i.key, label: i.label, ...emptyTotals() }));
    add(row, i);
    add(total, i);
  }
  return { rows: [...rows.values()].sort((a, b) => a.label.localeCompare(b.label, "ru")), total };
}
