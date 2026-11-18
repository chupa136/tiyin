"use server";

import type { Role } from "@prisma/client";
import { refresh } from "next/cache";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { canChangeRole, canManageMember, canResetPassword } from "@/lib/permissions";
import { LOGIN_RE, generatePassword, hashPassword, normalizeLogin } from "@/lib/password";
import { businessesOf } from "@/lib/queries";

export type CreateMemberState = { error?: string; created?: { name: string; login: string; password: string } };
export type SimpleState = { error?: string; ok?: boolean; password?: string };

function parseRole(v: FormDataEntryValue | null): Role | null {
  return v === "MANAGER" || v === "MASTER" ? v : null;
}

/** Текущая точка и права — всё действие работает только в ней. */
async function orgScope() {
  const ctx = await getContext();
  if (!ctx.current) throw new Error("no org");
  return {
    actor: ctx.actor,
    orgId: ctx.current.organizationId,
    businessId: ctx.current.businessId,
    userId: ctx.user.id,
  };
}

/** Членство сотрудника в текущей точке, если актор может им управлять. */
async function manageableMember(targetUserId: string) {
  const { actor, orgId, userId } = await orgScope();
  if (targetUserId === userId) return null;
  const m = await db.membership.findUnique({
    where: { userId_organizationId: { userId: targetUserId, organizationId: orgId } },
    include: { user: { select: { name: true } } },
  });
  if (!m || !canManageMember(actor, orgId, m.role)) return null;
  return m;
}

export async function createMemberAction(_prev: CreateMemberState, formData: FormData): Promise<CreateMemberState> {
  const t = await getT();
  const { actor, orgId } = await orgScope();
  const name = String(formData.get("name") ?? "").trim();
  const login = normalizeLogin(String(formData.get("login") ?? ""));
  const role = parseRole(formData.get("role"));

  if (!name) return { error: t.team.invalidName };
  if (!LOGIN_RE.test(login)) return { error: t.team.invalidLogin };
  if (!role || !canManageMember(actor, orgId, role)) return { error: t.common.forbidden };
  if (await db.user.findUnique({ where: { login }, select: { id: true } })) return { error: t.team.loginTaken };

  const password = generatePassword();
  await db.user.create({
    data: {
      login,
      name,
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
      lastOrganizationId: orgId,
      memberships: { create: { organizationId: orgId, role } },
    },
  });
  refresh();
  return { created: { name, login, password } };
}

export async function resetPasswordAction(targetUserId: string): Promise<SimpleState> {
  const t = await getT();
  const m = await manageableMember(targetUserId);
  if (!m || !m.active) return { error: t.common.forbidden };
  const { actor, orgId, businessId } = await orgScope();
  const businesses = (await businessesOf([targetUserId])).get(targetUserId) ?? [];
  if (!canResetPassword(actor, orgId, m.role, businessId, businesses)) return { error: t.team.resetOtherBusiness };

  const password = generatePassword();
  await db.$transaction([
    db.user.update({
      where: { id: targetUserId },
      data: {
        passwordHash: await hashPassword(password),
        mustChangePassword: true,
        failedLogins: 0,
        lockedUntil: null,
      },
    }),
    db.session.deleteMany({ where: { userId: targetUserId } }),
  ]);
  return { ok: true, password };
}

/** Управляющий ↔ мастер. Только владелец точки (canChangeRole). */
export async function changeRoleAction(targetUserId: string, role: Role): Promise<SimpleState> {
  const t = await getT();
  const m = await manageableMember(targetUserId);
  if (!m || !m.active) return { error: t.common.forbidden };
  const { actor, orgId } = await orgScope();
  if (!canChangeRole(actor, orgId, m.role, role)) return { error: t.common.forbidden };
  await db.membership.update({ where: { id: m.id }, data: { role } });
  refresh();
  return { ok: true };
}

export async function deactivateMemberAction(targetUserId: string): Promise<SimpleState> {
  const t = await getT();
  const m = await manageableMember(targetUserId);
  if (!m || !m.active) return { error: t.common.forbidden };
  await db.membership.update({ where: { id: m.id }, data: { active: false, deactivatedAt: new Date() } });
  refresh();
  return { ok: true };
}

export async function inviteAction(_prev: SimpleState, formData: FormData): Promise<SimpleState> {
  const t = await getT();
  const { actor, orgId, userId } = await orgScope();
  const login = normalizeLogin(String(formData.get("login") ?? ""));
  const role = parseRole(formData.get("role"));
  if (!role || !canManageMember(actor, orgId, role)) return { error: t.common.forbidden };

  const target = await db.user.findUnique({ where: { login }, select: { id: true } });
  if (!target) return { error: t.team.userNotFound };

  const [membership, pending] = await Promise.all([
    db.membership.findUnique({ where: { userId_organizationId: { userId: target.id, organizationId: orgId } } }),
    db.invitation.findFirst({ where: { invitedUserId: target.id, organizationId: orgId, status: "PENDING" } }),
  ]);
  if (membership?.active) return { error: t.team.alreadyMember };
  if (pending) return { error: t.team.alreadyInvited };

  await db.invitation.create({ data: { organizationId: orgId, invitedUserId: target.id, role, invitedById: userId } });
  refresh();
  return { ok: true };
}

export async function cancelInviteAction(invitationId: string): Promise<SimpleState> {
  const t = await getT();
  const { actor, orgId } = await orgScope();
  const inv = await db.invitation.findFirst({ where: { id: invitationId, organizationId: orgId, status: "PENDING" } });
  if (!inv || !canManageMember(actor, orgId, inv.role)) return { error: t.common.forbidden };
  await db.invitation.update({ where: { id: inv.id }, data: { status: "CANCELLED", respondedAt: new Date() } });
  refresh();
  return { ok: true };
}
