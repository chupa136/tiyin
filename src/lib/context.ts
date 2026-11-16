import "server-only";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/permissions";

export type OrgMembership = {
  organizationId: string;
  orgName: string;
  businessId: string;
  role: Role;
  largeAmountKgs: number;
  largeAmountUsd: number;
};

export type AppContext = {
  user: CurrentUser;
  actor: Actor;
  memberships: OrgMembership[];
  /** Текущая точка: последняя использованная, иначе первая. null — нет ни одной. */
  current: OrgMembership | null;
};

/** Пользователь + его активные точки + текущая точка. Один раз на рендер. */
export const getContext = cache(async (allowMustChange = false): Promise<AppContext> => {
  const user = await requireUser({ allowMustChange });
  const rows = await db.membership.findMany({
    where: { userId: user.id, active: true, organization: { archivedAt: null } },
    select: {
      organizationId: true,
      role: true,
      organization: { select: { name: true, businessId: true, largeAmountKgs: true, largeAmountUsd: true } },
    },
    orderBy: { organization: { name: "asc" } },
  });

  const memberships: OrgMembership[] = rows.map((m) => ({
    organizationId: m.organizationId,
    orgName: m.organization.name,
    businessId: m.organization.businessId,
    role: m.role,
    largeAmountKgs: m.organization.largeAmountKgs,
    largeAmountUsd: m.organization.largeAmountUsd,
  }));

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
