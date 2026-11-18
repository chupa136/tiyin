import "server-only";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { dbDateToDay } from "@/lib/dates";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/permissions";

export type OrgMembership = {
  organizationId: string;
  orgName: string;
  businessId: string;
  role: Role;
  /** Должность словами (TZ 12д Е4), null — по роли */
  title: string | null;
  largeAmountKgs: number;
  largeAmountUsd: number;
  /** Подписка барбершопа оплачена по этот день (null — срок не ведётся). */
  paidUntil: string | null;
};

export type AppContext = {
  user: CurrentUser;
  actor: Actor;
  memberships: OrgMembership[];
  /** Текущая точка: последняя использованная, иначе первая. null — нет ни одной. */
  current: OrgMembership | null;
};

/** Активные точки пользователя. Отдельный cache: шапка и страница зовут getContext с разным
 *  allowMustChange — без этого точки читались бы из БД дважды за рендер. */
const loadMemberships = cache(async (userId: string): Promise<OrgMembership[]> => {
  const rows = await db.membership.findMany({
    where: { userId, active: true, organization: { archivedAt: null, business: { blockedAt: null } } },
    select: {
      organizationId: true,
      role: true,
      title: true,
      organization: {
        select: { name: true, businessId: true, largeAmountKgs: true, largeAmountUsd: true, business: { select: { paidUntil: true } } },
      },
    },
    orderBy: { organization: { name: "asc" } },
  });

  return rows.map((m) => ({
    organizationId: m.organizationId,
    orgName: m.organization.name,
    businessId: m.organization.businessId,
    role: m.role,
    title: m.title,
    largeAmountKgs: m.organization.largeAmountKgs,
    largeAmountUsd: m.organization.largeAmountUsd,
    paidUntil: m.organization.business.paidUntil ? dbDateToDay(m.organization.business.paidUntil) : null,
  }));
});

/** Пользователь + его активные точки + текущая точка. Один раз на рендер. */
export const getContext = cache(async (allowMustChange = false): Promise<AppContext> => {
  const user = await requireUser({ allowMustChange });
  const memberships = await loadMemberships(user.id);

  return {
    user,
    actor: {
      userId: user.id,
      isAdmin: user.isAdmin,
      memberships: memberships.map((m) => ({ organizationId: m.organizationId, role: m.role, active: true })),
    },
    memberships,
    current: memberships.find((m) => m.organizationId === user.lastOrganizationId) ?? memberships[0] ?? null,
  };
});
