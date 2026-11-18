"use server";

import { refresh } from "next/cache";
import { destroySession, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function switchOrgAction(organizationId: string): Promise<void> {
  const user = await requireUser();
  const membership = await db.membership.findFirst({
    where: { userId: user.id, organizationId, active: true },
    select: { id: true },
  });
  if (!membership) return;
  await db.user.update({ where: { id: user.id }, data: { lastOrganizationId: organizationId } });
  refresh();
}

export async function logoutAction(): Promise<void> {
  // Переход на /login делает кнопка полной перезагрузкой (см. settings/logout-button.tsx).
  await destroySession();
}

/** Ответ сотрудника на выплату: «получил» / «не получал». Только свою и только ждущую ответа. */
export async function answerPayoutAction(payoutId: string, accept: boolean): Promise<{ ok: boolean }> {
  const user = await requireUser();
  const { count } = await db.payout.updateMany({
    where: { id: payoutId, userId: user.id, status: "PENDING", deletedAt: null },
    data: { status: accept ? "ACCEPTED" : "REJECTED", answeredAt: new Date() },
  });
  refresh();
  return { ok: count === 1 };
}
