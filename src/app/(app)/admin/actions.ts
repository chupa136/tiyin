"use server";

import { refresh } from "next/cache";
import { t } from "@/i18n";
import { adminOrNull } from "@/lib/admin";
import { db } from "@/lib/db";
import { LOGIN_RE, generatePassword, hashPassword, normalizeLogin } from "@/lib/password";

export type CreateBusinessState = {
  error?: string;
  created?: { name: string; login: string; password: string };
};
export type AdminState = { error?: string; ok?: boolean; name?: string; password?: string };

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

/** Барбершоп + первая точка + владелец (новый аккаунт с временным паролем). */
export async function createBusinessAction(_prev: CreateBusinessState, fd: FormData): Promise<CreateBusinessState> {
  if (!(await adminOrNull())) return { error: t.common.forbidden };

  const businessName = text(fd, "businessName");
  const orgName = text(fd, "orgName");
  const ownerName = text(fd, "ownerName");
  const login = normalizeLogin(text(fd, "ownerLogin"));

  if (!businessName) return { error: t.admin.invalidBusinessName };
  if (!orgName) return { error: t.admin.invalidOrgName };
  if (!ownerName) return { error: t.team.invalidName };
  if (!LOGIN_RE.test(login)) return { error: t.team.invalidLogin };
  if (await db.user.findUnique({ where: { login }, select: { id: true } })) return { error: t.team.loginTaken };

  const password = generatePassword();
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    const owner = await tx.user.create({ data: { login, name: ownerName, passwordHash, mustChangePassword: true } });
    const business = await tx.business.create({ data: { name: businessName, ownerId: owner.id } });
    const org = await tx.organization.create({
      data: { name: orgName, businessId: business.id, memberships: { create: { userId: owner.id, role: "OWNER" } } },
    });
    await tx.user.update({ where: { id: owner.id }, data: { lastOrganizationId: org.id } });
  });

  refresh();
  return { created: { name: ownerName, login, password } };
}

/** Новая точка барбершопа; владелец барбершопа сразу в ней владелец. */
export async function createOrgAction(businessId: string, _prev: AdminState, fd: FormData): Promise<AdminState> {
  if (!(await adminOrNull())) return { error: t.common.forbidden };
  const name = text(fd, "name");
  if (!name) return { error: t.admin.invalidOrgName };

  const business = await db.business.findUnique({ where: { id: businessId }, select: { ownerId: true } });
  if (!business) return { error: t.common.error };

  await db.organization.create({
    data: { name, businessId, memberships: { create: { userId: business.ownerId, role: "OWNER" } } },
  });
  refresh();
  return { ok: true };
}

/** Сброс пароля любому пользователю (кроме себя): временный пароль, все входы сбрасываются. */
export async function adminResetPasswordAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await adminOrNull();
  if (!admin) return { error: t.common.forbidden };

  const login = normalizeLogin(text(fd, "login"));
  const target = await db.user.findUnique({ where: { login }, select: { id: true, name: true } });
  if (!target) return { error: t.team.userNotFound };
  if (target.id === admin.id) return { error: t.admin.resetSelf };

  const password = generatePassword();
  await db.$transaction([
    db.user.update({
      where: { id: target.id },
      data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLogins: 0, lockedUntil: null },
    }),
    db.session.deleteMany({ where: { userId: target.id } }),
  ]);
  return { ok: true, name: target.name, password };
}
