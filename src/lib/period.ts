// Период «с … по …» (включительно, дни по Бишкеку). Чистые функции — см. period.test.ts.
import { addDays, isValidDay, type DayString } from "@/lib/dates";

export type Period = { from: DayString; to: DayString };

/** Быстрые варианты: «последние N дней», включая сегодня. */
export const PERIOD_PRESETS = [7, 30, 60, 90] as const;
/** Самый длинный период — чтобы один запрос не тянул всю базу. */
export const MAX_PERIOD_DAYS = 366;

type Params = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Число дней в периоде (from = to → 1). */
export function periodDays(p: Period): number {
  return Math.round((Date.parse(p.to) - Date.parse(p.from)) / 86_400_000) + 1;
}

/**
 * Период из адреса: ?from=&to=, иначе ?day= (старые ссылки), иначе сегодня.
 * Будущее обрезается до сегодня, перепутанные даты меняются местами, длина ≤ MAX_PERIOD_DAYS.
 */
export function periodFromParams(sp: Params, today: DayString): Period {
  let from = str(sp.from);
  let to = str(sp.to);
  if (!isValidDay(from) || !isValidDay(to)) {
    const day = str(sp.day);
    from = to = isValidDay(day) ? day : today;
  }
  if (from > to) [from, to] = [to, from];
  if (to > today) to = today;
  if (from > to) from = to;
  if (periodDays({ from, to }) > MAX_PERIOD_DAYS) from = addDays(to, -(MAX_PERIOD_DAYS - 1));
  return { from, to };
}

/** Последние n дней, включая сегодня. */
export function presetPeriod(n: number, today: DayString): Period {
  return { from: addDays(today, -(n - 1)), to: today };
}

/** Какой быстрый вариант совпадает с периодом (7/30/60/90), иначе null. */
export function matchPreset(p: Period, today: DayString): number | null {
  if (p.to !== today) return null;
  return PERIOD_PRESETS.find((n) => presetPeriod(n, today).from === p.from) ?? null;
}

/** Параметры адреса: один день — ?day=, иначе ?from=&to=. */
export function periodQuery(p: Period): Record<string, string> {
  return p.from === p.to ? { day: p.from } : { from: p.from, to: p.to };
}

/** Длиннее этого — разбивка «по месяцам», а не «по дням» (365 карточек тяжелы для телефона). */
export const MONTHLY_AFTER_DAYS = 62;

export function isMonthly(p: Period): boolean {
  return periodDays(p) > MONTHLY_AFTER_DAYS;
}

/** Ключ разбивки: день YYYY-MM-DD или месяц YYYY-MM → параметры адреса для перехода. */
export function bucketQuery(key: string): Record<string, string> {
  if (key.length === 10) return { day: key };
  const [y, m] = key.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, "0")}` };
}
