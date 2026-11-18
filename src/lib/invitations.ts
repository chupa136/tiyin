import "server-only";
// Приглашение в точку (владелец/управляющий из «Команды», админ из админки) — TZ 12д Е2, Е3.
// Приглашённому сразу приходит уведомление в колокольчик на его языке, нажатие ведёт в «Приглашения».
import type { Role } from "@prisma/client";
import type { Dictionary } from "@/i18n";
import { db } from "@/lib/db";
import { roleLabel } from "@/lib/job-title";
import { notifyUser } from "@/lib/notifications";

export type InviteResult = { error?: string; ok?: boolean; name?: string };

export async function inviteToOrg(
  t: Dictionary,
  opts: { orgId: string; login: string; role: Role; title: string | null; invitedById: string; invitedByName: string },
): Promise<InviteResult> {
  const target = await db.user.findUnique({ where: { login: opts.login }, select: { id: true, name: true, isAdmin: true } });
  if (!target || target.isAdmin) return { error: t.team.userNotFound };

  const [membership, pending, org] = await Promise.all([
    db.membership.findUnique({ where: { userId_organizationId: { userId: target.id, organizationId: opts.orgId } } }),
    db.invitation.findFirst({ where: { invitedUserId: target.id, organizationId: opts.orgId, status: "PENDING" } }),
    db.organization.findUnique({ where: { id: opts.orgId }, select: { name: true } }),
  ]);
  if (!org) return { error: t.common.error };
  if (membership?.active) return { error: t.team.alreadyMember };
  if (pending) return { error: t.team.alreadyInvited };

  await db.invitation.create({
    data: { organizationId: opts.orgId, invitedUserId: target.id, role: opts.role, title: opts.title, invitedById: opts.invitedById },
  });
  await notifyUser(
    target.id,
    opts.invitedById,
    (d: Dictionary) => ({
      title: d.invitations.notifyTitle,
      body: d.invitations.text(org.name, roleLabel(d, opts.role, opts.title), opts.invitedByName),
    }),
    "/invitations",
  );
  return { ok: true, name: target.name };
}
