// «Выберите точку» в начале дня (TZ 12е Ж6). Чистая логика — без БД, покрыта тестом.
import type { Role } from "@prisma/client";
import { businessDayOf, type DayString } from "@/lib/dates";

/** Рабочий день для выбора точки начинается в 6:00 по Бишкеку, а не в полночь. */
export const ORG_PICK_DAY_START_HOUR = 6;

/** Какой «день выбора точки» сейчас: до 6:00 — ещё вчерашний. */
export function orgPickDay(now: Date = new Date()): DayString {
  return businessDayOf(new Date(now.getTime() - ORG_PICK_DAY_START_HOUR * 3_600_000));
}

/**
 * Спрашивать ли точку: 2+ точки, хотя бы в одной человек не владелец,
 * и сегодня (с 6:00) ещё не выбирал.
 */
export function needsOrgPick(roles: Role[], pickedOn: DayString | null, now: Date = new Date()): boolean {
  if (roles.length < 2 || roles.every((r) => r === "OWNER")) return false;
  return pickedOn !== orgPickDay(now);
}
