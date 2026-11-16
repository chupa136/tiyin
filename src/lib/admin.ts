// Админка платформы (этап 10): только для user.isAdmin. Права проверяются здесь и в каждом действии.
import "server-only";
import { redirect } from "next/navigation";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { dayToDbDate, type DayString } from "@/lib/dates";
import { db } from "@/lib/db";
import { summarize, type Totals } from "@/lib/report-rules";

/** Для страниц: не админ — на главную. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/");
  return user;
}

/** Для действий: не админ — null (действие вернёт «нет доступа»). */
export async function adminOrNull(): Promise<CurrentUser | null> {
  const user = await requireUser();
  return user.isAdmin ? user : null;
}

export type AdminOrg = {
  id: string;
  name: string;
  archived: boolean;
  staff: number;
  today: Totals;
};

export type AdminBusiness = {
  id: string;
  name: string;
  owner: { name: string; login: string };
  orgs: AdminOrg[];
};

/** Все барбершопы с точками: сотрудники и оплаты за сегодня. */
export async function adminOverview(today: DayString) {
  const [businesses, staff, todayGroups, users] = await Promise.all([
    db.business.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        owner: { select: { name: true, login: true } },
        organizations: { orderBy: { name: "asc" }, select: { id: true, name: true, archivedAt: true } },
      },
    }),
    db.membership.groupBy({ by: ["organizationId"], where: { active: true }, _count: { _all: true } }),
    db.report.groupBy({
      by: ["organizationId", "currency", "paymentTypeCode"],
      where: { businessDate: dayToDbDate(today), deletedAt: null },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    db.user.count(),
  ]);

  const staffOf = new Map(staff.map((s) => [s.organizationId, s._count._all]));
  const { rows } = summarize(
    todayGroups.map((g) => ({
      key: g.organizationId,
      label: "",
      amount: g._sum.amount ?? 0,
      currency: g.currency,
      paymentTypeCode: g.paymentTypeCode,
      count: g._count._all,
    })),
  );
  const todayOf = new Map(rows.map((r) => [r.key, r]));
  const empty: Totals = { count: 0, currencies: {} };

  const list: AdminBusiness[] = businesses.map((b) => ({
    id: b.id,
    name: b.name,
    owner: b.owner,
    orgs: b.organizations.map((o) => ({
      id: o.id,
      name: o.name,
      archived: o.archivedAt !== null,
      staff: staffOf.get(o.id) ?? 0,
      today: todayOf.get(o.id) ?? empty,
    })),
  }));

  return {
    businesses: list,
    counts: { businesses: list.length, orgs: list.reduce((n, b) => n + b.orgs.length, 0), users },
  };
}
