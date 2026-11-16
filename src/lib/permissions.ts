// Все проверки прав — здесь. Матрица — docs/TZ.md, раздел 2.2.
// Чистые функции без БД: данные передаются аргументами, поэтому легко тестировать.
import type { Role } from "@prisma/client";

export type ActorMembership = { organizationId: string; role: Role; active: boolean };

export type Actor = {
  userId: string;
  isAdmin: boolean;
  memberships: ActorMembership[];
};

export type ReportForAccess = {
  organizationId: string;
  masterId: string;
  createdById: string;
  businessDay: string; // YYYY-MM-DD
  deleted: boolean;
};

/** Активная роль человека в точке или null. */
export function roleIn(actor: Actor, organizationId: string): Role | null {
  return actor.memberships.find((m) => m.organizationId === organizationId && m.active)?.role ?? null;
}

export function isManagerial(role: Role | null): role is "OWNER" | "MANAGER" {
  return role === "OWNER" || role === "MANAGER";
}

/** Видеть все отчёты, статистику и команду точки. */
export function canViewOrg(actor: Actor, organizationId: string): boolean {
  return actor.isAdmin || isManagerial(roleIn(actor, organizationId));
}

/**
 * Создать отчёт в точке. `masterRole` — роль того, чей это отчёт (null, если он не в точке).
 * Свой — любой активный участник; за другого — владелец/управляющий, и только за мастера
 * (владелец — ещё и за управляющего).
 */
export function canCreateReport(
  actor: Actor,
  organizationId: string,
  masterId: string,
  masterRole: Role | null,
): boolean {
  const role = roleIn(actor, organizationId);
  if (!role) return false;
  if (masterId === actor.userId) return true;
  if (!masterRole) return false;
  return canActOnMember(role, masterRole);
}

/**
 * Изменить/удалить отчёт. `masterRole` — роль автора отчёта в этой точке (может быть null, если ушёл).
 * Восстановление удалённого — только владелец/управляющий.
 */
export function canEditReport(
  actor: Actor,
  report: ReportForAccess,
  today: string,
  masterRole: Role | null,
): boolean {
  const role = roleIn(actor, report.organizationId);
  if (!role) return false;
  if (role === "OWNER") return true;

  const own = report.masterId === actor.userId;
  if (role === "MANAGER") {
    if (own) return true;
    // Мастер, который ушёл из точки (masterRole === null), тоже считается мастером точки:
    // его старые отчёты управляющий править может.
    return masterRole === "MASTER" || masterRole === null;
  }

  // MASTER: только свой, только созданный им самим, только сегодня, не удалённый
  return own && report.createdById === actor.userId && report.businessDay === today && !report.deleted;
}

export function canRestoreReport(actor: Actor, report: ReportForAccess, masterRole: Role | null): boolean {
  const role = roleIn(actor, report.organizationId);
  return isManagerial(role) && canEditReport(actor, report, "", masterRole);
}

/** Видеть отчёт: автор — всегда, руководство точки — все. */
export function canViewReport(actor: Actor, report: ReportForAccess): boolean {
  if (actor.isAdmin) return true;
  if (canViewOrg(actor, report.organizationId)) return true;
  return report.masterId === actor.userId && roleIn(actor, report.organizationId) !== null;
}

/** Может ли человек с ролью `actorRole` управлять сотрудником с ролью `targetRole`. */
export function canActOnMember(actorRole: Role | null, targetRole: Role): boolean {
  if (actorRole === "OWNER") return targetRole !== "OWNER";
  if (actorRole === "MANAGER") return targetRole === "MASTER";
  return false;
}

/** Создать/пригласить/сбросить пароль/убрать сотрудника с ролью `targetRole` в точке. */
export function canManageMember(actor: Actor, organizationId: string, targetRole: Role): boolean {
  if (actor.isAdmin) return true;
  return canActOnMember(roleIn(actor, organizationId), targetRole);
}

/**
 * Сброс пароля: аккаунт один на все точки, поэтому сбрасывать можно только тому,
 * кто работает исключительно в точках этого бизнеса (решение пользователя, TZ 2.2).
 * `targetBusinessIds` — бизнесы всех активных точек сотрудника.
 */
export function canResetPassword(
  actor: Actor,
  organizationId: string,
  targetRole: Role,
  businessId: string,
  targetBusinessIds: string[],
): boolean {
  if (actor.isAdmin) return true;
  if (!canManageMember(actor, organizationId, targetRole)) return false;
  return targetBusinessIds.every((b) => b === businessId);
}

/** Какие роли актор может выдавать в точке (для формы «новый сотрудник»). */
/**
 * Сменить роль в точке (управляющий ↔ мастер): только владелец точки (и админ).
 * Управляющий роли не меняет — иначе мог бы повысить кого-то до себя. Владельца не трогаем.
 */
export function canChangeRole(actor: Actor, organizationId: string, from: Role, to: Role): boolean {
  if (from === "OWNER" || to === "OWNER" || from === to) return false;
  return actor.isAdmin || roleIn(actor, organizationId) === "OWNER";
}

/** Порядок в списке команды: владелец, управляющие, мастера. */
export const ROLE_ORDER: Record<Role, number> = { OWNER: 0, MANAGER: 1, MASTER: 2 };

export function assignableRoles(actor: Actor, organizationId: string): Role[] {
  return (["MANAGER", "MASTER"] as const).filter((r) => canManageMember(actor, organizationId, r));
}
