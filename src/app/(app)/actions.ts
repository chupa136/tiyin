"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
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
  await destroySession();
  redirect("/login");
}
