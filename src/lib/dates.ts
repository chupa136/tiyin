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

const timeFmt = new Intl.DateTimeFormat("ru-RU", {
  timeZone: TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
});

const dayMonthFmt = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
});

/** «14:32» по Бишкеку. */
export function formatTime(date: Date): string {
  return timeFmt.format(date);
}

/** «16 ноября» для дня YYYY-MM-DD. */
export function formatDay(day: DayString): string {
  return dayMonthFmt.format(dayToDbDate(day));
}

/** «16 ноября, 14:32» по Бишкеку. */
export function formatDateTime(date: Date): string {
  return `${formatDay(businessDayOf(date))}, ${formatTime(date)}`;
}
