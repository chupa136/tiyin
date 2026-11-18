// Подписка барбершопа. paidUntil — последний оплаченный день (включительно).
// Неоплата ничего не блокирует: только полоса сверху у владельца.
import { addDays, type DayString } from "@/lib/dates";

/** За сколько дней до конца начинать предупреждать. */
export const SUBSCRIPTION_WARN_DAYS = 7;
/** С какого остатка полоса становится красной. */
export const SUBSCRIPTION_URGENT_DAYS = 3;

export type SubscriptionStatus =
  | { kind: "none" } // срок не ведётся
  | { kind: "ok"; until: DayString; daysLeft: number }
  | { kind: "soon"; until: DayString; daysLeft: number } // осталось ≤ 7 дней
  | { kind: "expired"; until: DayString; daysOverdue: number };

function daysBetween(a: DayString, b: DayString): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

export function subscriptionStatus(paidUntil: DayString | null, today: DayString): SubscriptionStatus {
  if (!paidUntil) return { kind: "none" };
  // daysLeft: сколько оплаченных дней осталось, включая сегодня (оплачено по сегодня → 1)
  const daysLeft = daysBetween(today, paidUntil) + 1;
  if (daysLeft <= 0) return { kind: "expired", until: paidUntil, daysOverdue: -daysLeft + 1 };
  return { kind: daysLeft <= SUBSCRIPTION_WARN_DAYS ? "soon" : "ok", until: paidUntil, daysLeft };
}

/** Цвет полосы: жёлтая за 7 дней, красная за ≤ 3 дня и после срока, null — полосы нет. */
export function subscriptionTone(s: SubscriptionStatus): "warning" | "danger" | null {
  if (s.kind === "expired") return "danger";
  if (s.kind === "soon") return s.daysLeft <= SUBSCRIPTION_URGENT_DAYS ? "danger" : "warning";
  return null;
}

function addMonths(day: DayString, n: number): DayString {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay)); // 31 января + 1 месяц → 28/29 февраля
  return target.toISOString().slice(0, 10);
}

/**
 * Продлить: если ещё оплачено — от конца срока, если нет — с сегодняшнего дня.
 * 1 месяц с 17.11 → по 16.12 включительно.
 */
export function extendSubscription(
  paidUntil: DayString | null,
  today: DayString,
  by: { months: number } | { days: number },
): DayString {
  const start = paidUntil && paidUntil >= today ? addDays(paidUntil, 1) : today;
  return "months" in by ? addDays(addMonths(start, by.months), -1) : addDays(start, by.days - 1);
}
