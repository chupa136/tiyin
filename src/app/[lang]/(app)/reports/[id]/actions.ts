"use server";

import { Prisma } from "@prisma/client";
import { refresh } from "next/cache";
import { CURRENCY_RE } from "@/config/app";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { parseAmount } from "@/lib/money";
import {
  AccessError,
  InputError,
  deleteReport,
  dismissDuplicate,
  restoreReport,
  updateReport,
  updateReportSchema,
} from "@/lib/reports";

export type EditState = { error?: string; ok?: boolean };

async function toMessage(e: unknown): Promise<string> {
  const t = await getT();
  if (e instanceof AccessError) return t.report.cannotEdit;
  if (e instanceof InputError) return t.common.error;
  // Отчёт изменили параллельно (не совпала версия)
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") return t.common.error;
  throw e;
}

export async function updateReportAction(id: string, _prev: EditState, formData: FormData): Promise<EditState> {
  const t = await getT();
  const { actor } = await getContext();
  const amount = parseAmount(String(formData.get("amount") ?? ""));
  if (amount === null) return { error: t.report.invalidAmount };
  if (!CURRENCY_RE.test(String(formData.get("currency") ?? ""))) return { error: t.currency.invalid };

  const parsed = updateReportSchema.safeParse({
    amount,
    currency: formData.get("currency"),
    paymentType: formData.get("paymentType"),
    comment: formData.get("comment"),
  });
  if (!parsed.success) return { error: t.common.error };

  try {
    await updateReport(actor, id, parsed.data);
  } catch (e) {
    return { error: await toMessage(e) };
  }
  refresh();
  return { ok: true };
}

async function run(fn: () => Promise<void>): Promise<EditState> {
  try {
    await fn();
  } catch (e) {
    return { error: await toMessage(e) };
  }
  refresh();
  return { ok: true };
}

export async function deleteReportAction(id: string): Promise<EditState> {
  const { actor } = await getContext();
  return run(() => deleteReport(actor, id));
}

export async function restoreReportAction(id: string): Promise<EditState> {
  const { actor } = await getContext();
  return run(() => restoreReport(actor, id));
}

export async function dismissDuplicateAction(id: string): Promise<EditState> {
  const { actor } = await getContext();
  return run(() => dismissDuplicate(actor, id));
}
