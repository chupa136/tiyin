"use server";

import { refresh } from "next/cache";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { dayToDbDate, isValidDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { CURRENCY_RE, DEFAULT_CURRENCY, MAX_AMOUNT_MINOR } from "@/config/app";
import { parseAmount, parseAmountOrZero } from "@/lib/money";
import { parsePercent } from "@/lib/payroll";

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

/** Выплата сотруднику: только владелец, только человеку своей точки. Статус — «ждёт подтверждения». */
export async function createPayoutAction(targetUserId: string, _prev: PayoutState, fd: FormData): Promise<PayoutState> {
  const t = await getT();
  const scope = await ownerScope();
  if (!scope || !(await isStaff(scope.orgId, targetUserId))) return { error: t.common.forbidden };
  const amount = parseAmount(String(fd.get("amount") ?? ""));
  if (amount === null || amount <= 0 || amount > MAX_AMOUNT_MINOR) return { error: t.payroll.payInvalid };
  const currency = String(fd.get("currency") ?? DEFAULT_CURRENCY).trim().toUpperCase();
  if (!CURRENCY_RE.test(currency)) return { error: t.currency.invalid };
  const comment = String(fd.get("comment") ?? "").trim().slice(0, 500) || null;

  await db.payout.create({
    data: { organizationId: scope.orgId, userId: targetUserId, amount, currency, comment, createdById: scope.userId },
  });
  refresh();
  return { ok: true };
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
