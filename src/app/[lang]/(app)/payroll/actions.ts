"use server";

import { refresh } from "next/cache";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { dayToDbDate, isValidDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatMoney, parseAmountOrZero } from "@/lib/money";
import { notifyUser } from "@/lib/notifications";
import { parsePercent } from "@/lib/payroll";
import { deletePayout, editPayout, readPayoutForm } from "@/lib/payouts";

export type RateState = { error?: string; ok?: boolean };

/** Ставки меняет только владелец, только в своей текущей точке. */
async function ownerScope() {
  const { user, current } = await getContext();
  if (!current || current.role !== "OWNER") return null;
  return { userId: user.id, orgId: current.organizationId };
}

/** Человек должен работать (или работал) в точке и не быть владельцем. */
async function isStaff(orgId: string, userId: string) {
  const m = await db.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId: orgId } },
    select: { role: true },
  });
  return !!m && m.role !== "OWNER";
}

/** Одна запись на (точка, человек/все, дата): повторное сохранение в тот же день — правка, а не новая строка. */
async function upsertRate(
  orgId: string,
  targetUserId: string | null,
  effectiveFrom: string,
  createdById: string,
  values: { useDefault: boolean; percentBp: number; percentBase: "OWN" | "ORG"; perClient: number; perShift: number; perMonth: number },
) {
  const date = dayToDbDate(effectiveFrom);
  const existing = await db.payRate.findFirst({
    where: { organizationId: orgId, userId: targetUserId, effectiveFrom: date },
    select: { id: true },
  });
  if (existing) {
    await db.payRate.update({ where: { id: existing.id }, data: { ...values, createdById } });
  } else {
    await db.payRate.create({ data: { organizationId: orgId, userId: targetUserId, effectiveFrom: date, createdById, ...values } });
  }
}

/** Сохранить ставку «для всех» (targetUserId = null) или свою ставку человека. */
export async function saveRateAction(targetUserId: string | null, _prev: RateState, fd: FormData): Promise<RateState> {
  const t = await getT();
  const scope = await ownerScope();
  if (!scope) return { error: t.common.forbidden };
  if (targetUserId && !(await isStaff(scope.orgId, targetUserId))) return { error: t.common.forbidden };

  const percentBp = parsePercent(String(fd.get("percent") ?? ""));
  if (percentBp === null) return { error: t.payroll.invalidPercent };
  const money = (key: string) => {
    const v = String(fd.get(key) ?? "").trim();
    return v === "" ? 0 : parseAmountOrZero(v);
  };
  const perClient = money("perClient");
  const perShift = money("perShift");
  const perMonth = money("perMonth");
  if (perClient === null || perShift === null || perMonth === null) return { error: t.payroll.invalidMoney };
  const effectiveFrom = String(fd.get("effectiveFrom") ?? "");
  if (!isValidDay(effectiveFrom)) return { error: t.payroll.invalidDate };
  const percentBase = fd.get("percentBase") === "ORG" ? "ORG" : "OWN";

  await upsertRate(scope.orgId, targetUserId, effectiveFrom, scope.userId, {
    useDefault: false,
    percentBp,
    percentBase,
    perClient,
    perShift,
    perMonth,
  });
  refresh();
  return { ok: true };
}

/** Своя ставка больше не нужна: с даты человек снова получает по ставке «для всех». */
export async function backToDefaultAction(targetUserId: string, effectiveFrom: string): Promise<RateState> {
  const t = await getT();
  const scope = await ownerScope();
  if (!scope || !(await isStaff(scope.orgId, targetUserId))) return { error: t.common.forbidden };
  if (!isValidDay(effectiveFrom)) return { error: t.payroll.invalidDate };
  await upsertRate(scope.orgId, targetUserId, effectiveFrom, scope.userId, {
    useDefault: true,
    percentBp: 0,
    percentBase: "OWN",
    perClient: 0,
    perShift: 0,
    perMonth: 0,
  });
  refresh();
  return { ok: true };
}

export type PayoutState = { error?: string; ok?: boolean };

/**
 * Выплата сотруднику: только владелец, только человеку своей точки. Статус — «ждёт подтверждения».
 * Больше остатка — можно, но с комментарием (TZ 12д Г2).
 */
export async function createPayoutAction(targetUserId: string, _prev: PayoutState, fd: FormData): Promise<PayoutState> {
  const t = await getT();
  const scope = await ownerScope();
  if (!scope || !(await isStaff(scope.orgId, targetUserId))) return { error: t.common.forbidden };
  const input = await readPayoutForm(t, fd, scope.orgId, targetUserId);
  if ("error" in input) return input;
  const p = await db.payout.create({
    data: { organizationId: scope.orgId, userId: targetUserId, ...input, createdById: scope.userId },
    select: { organization: { select: { name: true } }, createdBy: { select: { name: true } } },
  });
  // Сотруднику — сразу в колокольчик (TZ 12е Ж7); табличку «Получил(а)» он увидит по опросу, без перехода
  await notifyUser(
    targetUserId,
    scope.userId,
    (d) => ({
      title: d.payoutNotify.newTitle,
      body:
        d.payoutNotify.newBody(p.createdBy.name, formatMoney(input.amount, input.currency, d.lang), p.organization.name) +
        (input.comment ? `\n${d.payoutNotify.comment(input.comment)}` : ""),
    }),
    `/my-pay?org=${scope.orgId}`,
    "payout_new",
  );
  refresh();
  return { ok: true };
}

/** Владелец исправляет выплату, пока сотрудник не нажал «Получил(а)» (TZ 12д Г4). */
export async function editPayoutAction(payoutId: string, _prev: PayoutState, fd: FormData): Promise<PayoutState> {
  const t = await getT();
  const { user, current } = await getContext();
  if (!current || current.role !== "OWNER") return { error: t.common.forbidden };
  const r = await editPayout(t, payoutId, { id: user.id, name: user.name, isAdmin: false, ownerOf: current.organizationId }, fd);
  if (r.ok) refresh();
  return r;
}

export async function deletePayoutAction(payoutId: string): Promise<PayoutState> {
  const t = await getT();
  const { user, current } = await getContext();
  if (!current || current.role !== "OWNER") return { error: t.common.forbidden };
  const r = await deletePayout(t, payoutId, { id: user.id, name: user.name, isAdmin: false, ownerOf: current.organizationId });
  if (r.ok) refresh();
  return r;
}

/** Видят ли сотрудники точки свои деньги — сразу всем. */
export async function setStaffSeesBalanceAction(on: boolean): Promise<RateState> {
  const t = await getT();
  const scope = await ownerScope();
  if (!scope) return { error: t.common.forbidden };
  await db.organization.update({ where: { id: scope.orgId }, data: { staffSeesBalance: on } });
  refresh();
  return { ok: true };
}

/** Своё решение для одного человека: true / false, null — как у всех. */
export async function setPersonSeesBalanceAction(targetUserId: string, value: boolean | null): Promise<RateState> {
  const t = await getT();
  const scope = await ownerScope();
  if (!scope || !(await isStaff(scope.orgId, targetUserId))) return { error: t.common.forbidden };
  await db.membership.update({
    where: { userId_organizationId: { userId: targetUserId, organizationId: scope.orgId } },
    data: { seesBalance: value },
  });
  refresh();
  return { ok: true };
}
