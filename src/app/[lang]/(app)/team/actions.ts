"use server";

import { PASSWORD_MIN_LENGTH } from "@/config/app";
import type { Role } from "@prisma/client";
import { refresh } from "next/cache";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { canChangeRole, canManageMember, canResetPassword } from "@/lib/permissions";
import { LOGIN_RE, chosenPassword, hashPassword, normalizeLogin } from "@/lib/password";
import { inviteToOrg } from "@/lib/invitations";
import { normalizeTitle } from "@/lib/job-title";
import { businessesOf } from "@/lib/queries";

export type CreateMemberState = {
  error?: string;
  created?: { name: string; login: string; password: string };
  /** Вписанное при ошибке — форма покажет его снова (React сбрасывает форму после отправки) */
  values?: { name: string; login: string; title: string };
  at?: number;
};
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
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const login = normalizeLogin(String(formData.get("login") ?? ""));
  const role = parseRole(formData.get("role"));
  const title = normalizeTitle(formData.get("title"));
  const fail = (error: string): CreateMemberState => ({
    error,
    values: { name, login, title: String(formData.get("title") ?? "") },
    at: Date.now(),
  });

  if (!name) return fail(t.team.invalidName);
  if (!LOGIN_RE.test(login)) return fail(t.team.invalidLogin);
  if (!role || !canManageMember(actor, orgId, role)) return fail(t.common.forbidden);
  if (await db.user.findUnique({ where: { login }, select: { id: true } })) return fail(t.team.loginTaken);

  const password = chosenPassword(formData.get("tempPassword"));
  if (!password) return fail(t.password.tooShort(PASSWORD_MIN_LENGTH));
  await db.user.create({
    data: {
      login,
      name,
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
      lastOrganizationId: orgId,
      memberships: { create: { organizationId: orgId, role, title } },
    },
  });
  refresh();
  return { created: { name, login, password } };
}

export async function resetPasswordAction(targetUserId: string, tempPassword = ""): Promise<SimpleState> {
  const t = await getT();
  const m = await manageableMember(targetUserId);
  if (!m || !m.active) return { error: t.common.forbidden };
  const { actor, orgId, businessId } = await orgScope();
  const businesses = (await businessesOf([targetUserId])).get(targetUserId) ?? [];
  if (!canResetPassword(actor, orgId, m.role, businessId, businesses)) return { error: t.team.resetOtherBusiness };

  const password = chosenPassword(tempPassword);
  if (!password) return { error: t.password.tooShort(PASSWORD_MIN_LENGTH) };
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
  const { actor, orgId } = await orgScope();
  const { user } = await getContext();
  const login = normalizeLogin(String(formData.get("login") ?? ""));
  const role = parseRole(formData.get("role"));
  if (!role || !canManageMember(actor, orgId, role)) return { error: t.common.forbidden };
  // Приглашённому сразу уходит уведомление в колокольчик (TZ 12д Е3)
  const r = await inviteToOrg(t, {
    orgId,
    login,
    role,
    title: normalizeTitle(formData.get("title")),
    invitedById: user.id,
    invitedByName: user.name,
  });
  if (r.error) return { error: r.error };
  refresh();
  return { ok: true };
}

/** Должность словами (TZ 12д Е4): тот, кто может управлять человеком. Пусто — снова «Мастер»/«Управляющий». */
export async function setTitleAction(targetUserId: string, title: string): Promise<SimpleState> {
  const t = await getT();
  const m = await manageableMember(targetUserId);
  if (!m || !m.active) return { error: t.common.forbidden };
  await db.membership.update({ where: { id: m.id }, data: { title: normalizeTitle(title) } });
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
