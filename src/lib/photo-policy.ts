// Что делать с фото чека. Чистые функции — см. photo-policy.test.ts.
import { PHOTO_ARCHIVE_SKIP_BYTES, PHOTO_COMPRESS_AFTER_DAYS } from "@/config/app";
import type { DayString } from "@/lib/dates";

export type PhotoAction = "keep" | "compress" | "delete";

/**
 * С какого дня фото ещё хранятся: 1-е число месяца, (months − 1) месяцев назад.
 * 3 месяца, сегодня 2026-12-31 → 2026-10-01: весь октябрь, ноябрь и декабрь (TZ 12д Д5).
 */
export function photoKeepFrom(today: DayString, months: number): DayString {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const idx = y * 12 + (m - 1) - Math.max(months - 1, 0);
  const yy = Math.floor(idx / 12);
  const mm = (idx % 12) + 1;
  return `${yy}-${String(mm).padStart(2, "0")}-01`;
}

/** reportDay — день отчёта (по нему же выбираются месяцы в «Отчётах» и «Зарплате»). */
export function photoAction(ageDays: number, sizeBytes: number, reportDay: DayString, keepFrom: DayString): PhotoAction {
  if (reportDay < keepFrom) return "delete";
  if (ageDays >= PHOTO_COMPRESS_AFTER_DAYS && sizeBytes > PHOTO_ARCHIVE_SKIP_BYTES) return "compress";
  return "keep";
}
