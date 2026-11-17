"use server";

import { refresh } from "next/cache";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { dayToDbDate, isValidDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { parseAmountOrZero } from "@/lib/money";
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
