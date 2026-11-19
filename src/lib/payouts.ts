import "server-only";
// Выплаты: создать, изменить, удалить (TZ 12в п. 3, 12д Г2, Г4, Г5).
// Права: владелец точки — пока сотрудник не нажал «Получил(а)»; админ — всегда.
// Изменение или удаление — сотруднику уведомление «было → стало» на его языке.
import { CURRENCY_RE, DEFAULT_CURRENCY, MAX_AMOUNT_MINOR } from "@/config/app";
import type { Dictionary } from "@/i18n";
import { todayInBishkek } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatMoney, parseAmount } from "@/lib/money";
import { notifyUser } from "@/lib/notifications";
import { overLeft } from "@/lib/payroll";
import { leftInCurrency } from "@/lib/payroll-data";

export type PayoutInput = { amount: number; currency: string; comment: string | null };
export type PayoutResult = { error?: string; ok?: boolean };

/**
 * Сумма, валюта, комментарий из формы. Сумма больше остатка — можно, но только с комментарием (Г2).
 * excludeId — правим эту выплату: её саму из остатка не вычитаем.
 */
export async function readPayoutForm(
  t: Dictionary,
  fd: FormData,
  orgId: string,
  userId: string,
  excludeId?: string,
  previous?: { amount: number; currency: string },
): Promise<PayoutInput | { error: string }> {
  const amount = parseAmount(String(fd.get("amount") ?? ""));
  if (amount === null || amount <= 0 || amount > MAX_AMOUNT_MINOR) return { error: t.payroll.payInvalid };
  const currency = String(fd.get("currency") ?? DEFAULT_CURRENCY).trim().toUpperCase();
  if (!CURRENCY_RE.test(currency)) return { error: t.currency.invalid };
  const comment = String(fd.get("comment") ?? "").trim().slice(0, 500) || null;
  // Сумму уменьшили (та же валюта) — остаток от этого только лучше, комментарий не нужен
  const reduced = previous && previous.currency === currency && amount <= previous.amount;
  if (!comment && !reduced) {
    const left = await leftInCurrency(orgId, userId, currency, todayInBishkek(), excludeId);
    if (overLeft(left, amount) > 0) return { error: t.payroll.commentRequired };
  }
  return { amount, currency, comment };
}

type Editor = { id: string; name: string; isAdmin: boolean; ownerOf?: string };

/** Выплата, которую этот человек может менять, иначе null. */
async function editable(payoutId: string, editor: Editor) {
  const p = await db.payout.findUnique({
    where: { id: payoutId },
    select: {
      id: true,
      organizationId: true,
      userId: true,
      amount: true,
      currency: true,
      comment: true,
      status: true,
      deletedAt: true,
      createdById: true,
      user: { select: { name: true } },
    },
  });
  if (!p || p.deletedAt) return null;
  if (editor.isAdmin) return p;
  // Владелец — только в своей текущей точке и пока сотрудник не подтвердил
  if (editor.ownerOf !== p.organizationId || p.status === "ACCEPTED") return null;
  return p;
}

const money = (t: Dictionary, amount: number, currency: string) => formatMoney(amount, currency, t.lang);

export async function editPayout(t: Dictionary, payoutId: string, editor: Editor, fd: FormData): Promise<PayoutResult> {
  const p = await editable(payoutId, editor);
  if (!p) return { error: t.payroll.payoutNotFound };
  const input = await readPayoutForm(t, fd, p.organizationId, p.userId, p.id, p);
  if ("error" in input) return input;
  const changed = input.amount !== p.amount || input.currency !== p.currency || input.comment !== p.comment;
  if (!changed) return { ok: true };

  await db.payout.update({
    where: { id: p.id },
    data: {
      ...input,
      editedAt: new Date(),
      editedById: editor.id,
      // Владелец исправил «не получал(а)» — сотрудник отвечает заново. Подтверждённую правит только админ — остаётся подтверждённой.
      ...(p.status === "REJECTED" ? { status: "PENDING", answeredAt: null } : {}),
    },
  });
  // По строкам: кто что сделал, ниже — комментарий (TZ 12е Ж10)
  const body = (d: Dictionary) =>
    d.payoutNotify.changedBody(editor.name, money(d, p.amount, p.currency), money(d, input.amount, input.currency)) +
    (input.comment ? `\n${d.payoutNotify.comment(input.comment)}` : "");
  await notifyUser(
    p.userId,
    editor.id,
    (d) => ({ title: d.payoutNotify.changedTitle, body: body(d) }),
    `/my-pay?org=${p.organizationId}`,
    "payout_changed",
  );
  // Правил админ — владелец, который отправлял, тоже узнаёт. «Сотрудник: …» — отдельной строкой
  if (editor.isAdmin && p.createdById !== editor.id) {
    await notifyUser(
      p.createdById,
      editor.id,
      (d) => ({ title: d.payoutNotify.changedTitle, body: `${d.payoutNotify.forPerson(p.user.name)}\n${body(d)}` }),
      `/payroll/${p.userId}`,
      "payout_changed",
    );
  }
  return { ok: true };
}

export async function deletePayout(t: Dictionary, payoutId: string, editor: Editor): Promise<PayoutResult> {
  const p = await editable(payoutId, editor);
  if (!p) return { error: t.payroll.payoutNotFound };
  await db.payout.update({ where: { id: p.id }, data: { deletedAt: new Date(), deletedById: editor.id } });
  const body = (d: Dictionary) => d.payoutNotify.deletedBody(editor.name, money(d, p.amount, p.currency));
  await notifyUser(
    p.userId,
    editor.id,
    (d) => ({ title: d.payoutNotify.deletedTitle, body: body(d) }),
    `/my-pay?org=${p.organizationId}`,
    "payout_deleted",
  );
  if (editor.isAdmin && p.createdById !== editor.id) {
    await notifyUser(
      p.createdById,
      editor.id,
      (d) => ({ title: d.payoutNotify.deletedTitle, body: `${d.payoutNotify.forPerson(p.user.name)}\n${body(d)}` }),
      `/payroll/${p.userId}`,
      "payout_deleted",
    );
  }
  return { ok: true };
}
