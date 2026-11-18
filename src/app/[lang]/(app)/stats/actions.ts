"use server";

import { refresh } from "next/cache";
import { CURRENCY_RE } from "@/config/app";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { dayToDbDate, isValidDay, todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import { parseAmountOrZero } from "@/lib/money";
import { isManagerial } from "@/lib/permissions";

export type CashState = { error?: string; ok?: boolean };

/** Сверка наличных: только владелец/управляющий, только в своей текущей точке, не за будущий день. */
export async function saveCashCountAction(day: string, _prev: CashState, formData: FormData): Promise<CashState> {
  const t = await getT();
  const { user, current } = await getContext();
  if (!current || !isManagerial(current.role)) return { error: t.common.forbidden };
  if (!isValidDay(day) || day > todayInBishkek()) return { error: t.common.error };

  const rows: { currency: string; counted: number }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("c_")) continue;
    const currency = key.slice(2);
    const text = String(value).trim();
    if (!text) continue; // пусто — не трогаем
    const counted = parseAmountOrZero(text);
    if (!CURRENCY_RE.test(currency) || counted === null) return { error: t.cash.invalid };
    rows.push({ currency, counted });
  }

  const businessDate = dayToDbDate(day);
  await db.$transaction(
    rows.map((r) =>
      db.cashCount.upsert({
        where: { organizationId_businessDate_currency: { organizationId: current.organizationId, businessDate, currency: r.currency } },
        create: { organizationId: current.organizationId, businessDate, currency: r.currency, counted: r.counted, countedById: user.id },
        update: { counted: r.counted, countedById: user.id },
      }),
    ),
  );
  refresh();
  return { ok: true };
}
