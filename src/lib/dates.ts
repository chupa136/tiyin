import { INTL_LOCALE, type Lang } from "@/i18n/langs";
// Все расчёты «дня» — только здесь. День считается по Бишкеку (UTC+6). См. TZ 5.
import { TIMEZONE, TIMEZONE_OFFSET_MINUTES } from "@/config/app";

/** Дата в формате YYYY-MM-DD. */
export type DayString = string;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Какой это день по Бишкеку для момента `date`. */
export function businessDayOf(date: Date): DayString {
  const shifted = new Date(date.getTime() + TIMEZONE_OFFSET_MINUTES * 60_000);
  return shifted.toISOString().slice(0, 10);
}

export function todayInBishkek(now: Date = new Date()): DayString {
  return businessDayOf(now);
}

export function isValidDay(s: string): s is DayString {
  if (!DAY_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** YYYY-MM-DD → Date для колонки @db.Date (полночь UTC). */
export function dayToDbDate(day: DayString): Date {
  return new Date(`${day}T00:00:00Z`);
}

/** Date из колонки @db.Date → YYYY-MM-DD. */
export function dbDateToDay(date: Date): DayString {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: DayString, n: number): DayString {
  const d = dayToDbDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return dbDateToDay(d);
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(lang: Lang, key: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const k = `${lang}|${key}`;
  let f = fmtCache.get(k);
  if (!f) {
    f = new Intl.DateTimeFormat(INTL_LOCALE[lang], opts);
    fmtCache.set(k, f);
  }
  return f;
}

/** «14:32» по Бишкеку. */
export function formatTime(date: Date, lang: Lang = "ru"): string {
  return fmt(lang, "time", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

/** «16 ноября» / «16-ноябрь» / «16 November» для дня YYYY-MM-DD. */
export function formatDay(day: DayString, lang: Lang = "ru"): string {
  return fmt(lang, "day", { timeZone: "UTC", day: "numeric", month: "long" }).format(dayToDbDate(day));
}

/** «16 ноября, 14:32» по Бишкеку. */
export function formatDateTime(date: Date, lang: Lang = "ru"): string {
  return `${formatDay(businessDayOf(date), lang)}, ${formatTime(date, lang)}`;
}

/** «Ноябрь 2026 г.» для месяца YYYY-MM. */
export function formatMonth(month: string, lang: Lang = "ru"): string {
  const s = fmt(lang, "month", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${month}-01T00:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** «Сентябрь» — только название месяца YYYY-MM (чип в «Зарплате»). */
export function formatMonthName(month: string, lang: Lang = "ru"): string {
  const s = fmt(lang, "monthName", { timeZone: "UTC", month: "long" }).format(new Date(`${month}-01T00:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
