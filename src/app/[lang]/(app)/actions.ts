"use server";

import { refresh } from "next/cache";
import { destroySession, requireUser } from "@/lib/auth";
import { dayToDbDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { notifyUser } from "@/lib/notifications";
import { orgPickDay } from "@/lib/org-pick";

/** Сменить текущую точку. Это же — ответ на «Выберите точку» в начале дня (TZ 12е Ж6). */
export async function switchOrgAction(organizationId: string): Promise<void> {
  const user = await requireUser();
  const membership = await db.membership.findFirst({
    where: { userId: user.id, organizationId, active: true },
    select: { id: true },
  });
  if (!membership) return;
  await db.user.update({
    where: { id: user.id },
    data: { lastOrganizationId: organizationId, orgPickedOn: dayToDbDate(orgPickDay()) },
  });
  refresh();
}

export async function logoutAction(): Promise<void> {
  // Переход на /login делает кнопка полной перезагрузкой (см. settings/logout-button.tsx).
  await destroySession();
}

/**
 * Ответ сотрудника на выплату: «получил» / «не получал». Только свою и только ждущую ответа.
 * Тот, кто отправил, получает уведомление на своём языке (TZ 12е Ж2).
 */
export async function answerPayoutAction(payoutId: string, accept: boolean): Promise<{ ok: boolean }> {
  const user = await requireUser();
  if (typeof payoutId !== "string" || typeof accept !== "boolean") return { ok: false };
  const { count } = await db.payout.updateMany({
    where: { id: payoutId, userId: user.id, status: "PENDING", deletedAt: null },
    data: { status: accept ? "ACCEPTED" : "REJECTED", answeredAt: new Date() },
  });
  if (count === 1) {
    const p = await db.payout.findUniqueOrThrow({
      where: { id: payoutId },
      select: { amount: true, currency: true, createdById: true, organization: { select: { name: true } } },
    });
    await notifyUser(
      p.createdById,
      user.id,
      (d) => {
        const amount = formatMoney(p.amount, p.currency, d.lang);
        return {
          title: accept ? d.payoutNotify.acceptedTitle : d.payoutNotify.rejectedTitle,
          body: (accept ? d.payoutNotify.acceptedBody : d.payoutNotify.rejectedBody)(user.name, amount, p.organization.name),
        };
      },
      `/payroll/${user.id}`,
      accept ? "payout_accepted" : "payout_rejected",
    );
  }
  refresh();
  return { ok: count === 1 };
}
