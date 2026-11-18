"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function respondInvitationAction(invitationId: string, accept: boolean): Promise<void> {
  const user = await requireUser();
  const inv = await db.invitation.findFirst({
    where: { id: invitationId, invitedUserId: user.id, status: "PENDING" },
  });
  if (!inv) return;

  await db.$transaction(async (tx) => {
    await tx.invitation.update({
      where: { id: inv.id },
      data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() },
    });
    if (!accept) return;
    // Если человек раньше работал в точке — возвращаем членство с новой ролью.
    await tx.membership.upsert({
      where: { userId_organizationId: { userId: user.id, organizationId: inv.organizationId } },
      update: { role: inv.role, title: inv.title, active: true, deactivatedAt: null },
      create: { userId: user.id, organizationId: inv.organizationId, role: inv.role, title: inv.title },
    });
    await tx.user.update({ where: { id: user.id }, data: { lastOrganizationId: inv.organizationId } });
  });
  refresh();
}
