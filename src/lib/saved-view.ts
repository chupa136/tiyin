// Последний выбор на экране с чипами (точка, период) — помнится на телефоне в cookie (TZ 12е Ж9).
// Зашёл на экран без параметров в адресе (из меню) — открывается то, что выбирал в прошлый раз.
// Период помнится только в пределах месяца: «Прошлый месяц», выбранный в ноябре, в декабре не нужен —
// с нового месяца снова «Этот месяц». Точка и «Всё время» помнятся всегда. Значения из cookie проверяются так же,
// как из адреса (чужая точка не найдётся среди своих, даты обрезаются periodFromParams).
import type { DayString } from "@/lib/dates";

export const VIEW_COOKIES = { myPay: "view_mypay", payroll: "view_payroll" } as const;
export type ViewName = (typeof VIEW_COOKIES)[keyof typeof VIEW_COOKIES];

/** Что запоминаем: точка и период. Остальное (limit и т. п.) — нет. */
export const VIEW_KEYS = ["org", "from", "to", "day", "all"] as const;
// Конкретные даты устаревают с новым месяцем; «Всё время» (all) и точка — нет
const DATED_KEYS: readonly string[] = ["from", "to", "day"];

type Params = Record<string, string | string[] | undefined>;

/** Чистая часть (тесты): параметры адреса, а если их нет — сохранённые, с учётом месяца. */
export function applySaved(sp: Params, saved: string | undefined, today: DayString): Params {
  if (VIEW_KEYS.some((k) => sp[k] !== undefined) || !saved) return sp;
  // В cookie значение закодировано (encodeURIComponent); раскодировано ли оно уже — зависит от того, кто читал
  let text = saved;
  if (!text.includes("=")) {
    try {
      text = decodeURIComponent(text);
    } catch {
      return sp;
    }
  }
  const q = new URLSearchParams(text);
  const out: Params = { ...sp };
  const sameMonth = q.get("ym") === today.slice(0, 7);
  for (const k of VIEW_KEYS) {
    const v = q.get(k);
    if (v === null || v.length > 64) continue;
    if (DATED_KEYS.includes(k) && !sameMonth) continue;
    out[k] = v;
  }
  return out;
}

/** Строка для cookie: выбранное + месяц, когда выбрали. */
export function viewValue(params: Record<string, string>, today: DayString): string {
  const q = new URLSearchParams();
  for (const k of VIEW_KEYS) if (params[k]) q.set(k, params[k]);
  q.set("ym", today.slice(0, 7));
  return q.toString();
}
