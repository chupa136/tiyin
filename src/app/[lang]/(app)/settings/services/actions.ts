"use server";

import { refresh } from "next/cache";
import { CURRENCY_RE, DEFAULT_CURRENCY } from "@/config/app";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { parseAmount } from "@/lib/money";

export type ServiceState = { error?: string; ok?: boolean };
const MAX_SERVICES = 30;
const NAME_MAX = 40;

/** Быстрые кнопки — личные: каждый правит только свои (решение пользователя 2026-11-17). */
async function scope() {
  const { user } = await getContext();
  return user.id;
}

export async function addServiceAction(_prev: ServiceState, formData: FormData): Promise<ServiceState> {
  const t = await getT();
  const userId = await scope();
  const name = String(formData.get("name") ?? "").trim().slice(0, NAME_MAX);
  const amount = parseAmount(String(formData.get("amount") ?? ""));
  const currencyRaw = String(formData.get("currency") ?? DEFAULT_CURRENCY).toUpperCase();
  const currency = CURRENCY_RE.test(currencyRaw) ? currencyRaw : DEFAULT_CURRENCY;
  if (!name || amount === null) return { error: t.services.invalid };
  if ((await db.servicePrice.count({ where: { userId } })) >= MAX_SERVICES) {
    return { error: t.services.limit };
  }
  const last = await db.servicePrice.findFirst({
    where: { userId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  await db.servicePrice.create({
    data: { userId, name, amount, currency, sortOrder: (last?.sortOrder ?? 0) + 1 },
  });
  refresh();
  return { ok: true };
}

export async function removeServiceAction(id: string): Promise<ServiceState> {
  const userId = await scope();
  // deleteMany + userId: чужую кнопку не удалить, даже зная id
  await db.servicePrice.deleteMany({ where: { id, userId } });
  refresh();
  return { ok: true };
}
