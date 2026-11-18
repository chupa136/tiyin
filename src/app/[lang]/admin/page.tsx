import Link from "next/link";
import { Suspense } from "react";
import { ConfirmAction, RenameAction } from "@/components/confirm-action";
import { TotalsLines } from "@/components/reports";
import { Badge, Card, Skeleton } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { getT } from "@/i18n/server";
import { adminKpis, adminTree, requireAdmin, type TreeBusiness, type TreeMember, type TreeOrg } from "@/lib/admin";
import { formatDay, todayInBishkek } from "@/lib/dates";
import { roleLabel } from "@/lib/job-title";
import { formatMoney, sortCurrencies } from "@/lib/money";
import {
  deleteBusinessAction,
  deleteOrgAction,
  deleteUserAction,
  renameAction,
  setBusinessBlockedAction,
  setMemberTitleAction,
  setMembershipActiveAction,
  setOrgBlockedAction,
  setUserBlockedAction,
} from "./actions";
import { subscriptionStatus } from "@/lib/subscription";
import { TitleEditButton } from "../(app)/team/team-forms";
import { AddMemberButton, AddOrgForm, AdminHeaderActions, ResetPasswordButton, RoleSelect, SubscriptionControls } from "./admin-forms";

export default async function AdminPage() {
  const t = await getT();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{t.admin.nav.overview}</h1>
        <AdminHeaderActions />
      </div>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Overview />
      </Suspense>
    </>
  );
}

function Tile({ label, value, tone }: { label: string; value: string | number; tone?: "warning" | "danger" }) {
  const color = tone === "warning" ? "text-warning" : tone === "danger" ? "text-danger" : "";
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className={`tabular mt-1 text-2xl font-bold tracking-tight ${color}`}>{value}</div>
    </div>
  );
}

async function Overview() {
  const t = await getT();
  // Сначала сессия, потом «сегодня» (иначе Next считает дату при пререндере)
  const admin = await requireAdmin();
  const today = todayInBishkek();
  const [kpi, tree] = await Promise.all([adminKpis(today), adminTree(today)]);
  const sums = sortCurrencies(Object.keys(kpi.today.currencies))
    .map((c) => formatMoney(kpi.today.currencies[c]!.total, c, t.lang))
    .join(" · ");

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-5">
        <Tile label={t.admin.kpi.today} value={kpi.today.count} />
        <div className="col-span-2 rounded-2xl bg-gradient-to-br from-accent to-accent-strong p-4 text-accent-foreground shadow-card">
          <div className="text-xs font-medium opacity-80">{t.admin.kpi.sum}</div>
          <div className="tabular mt-1 text-2xl font-bold tracking-tight">{sums || formatMoney(0, "KGS", t.lang)}</div>
        </div>
        <Tile label={t.admin.kpi.masters} value={kpi.activeMasters} />
        <Tile label={t.admin.kpi.orgs} value={kpi.orgs} />
        <Tile label={t.admin.kpi.duplicates} value={kpi.duplicates} tone={kpi.duplicates ? "warning" : undefined} />
        <Tile label={t.admin.kpi.late} value={kpi.late} tone={kpi.late ? "warning" : undefined} />
        <Tile label={t.admin.kpiUnpaid} value={kpi.unpaid} tone={kpi.unpaid ? "danger" : undefined} />
        <Tile label={t.admin.kpi.users} value={`${kpi.users}${kpi.blockedUsers ? ` / ${kpi.blockedUsers}🔒` : ""}`} />
        <Link href="/admin/feedback?status=NEW" className="contents">
          <Tile label={t.admin.kpi.feedback} value={kpi.newFeedback} tone={kpi.newFeedback ? "warning" : undefined} />
        </Link>
      </div>

      <section className="flex min-w-0 flex-col gap-3">
          <h2 className="text-lg font-semibold">{t.admin.tree}</h2>
          {tree.length === 0 && <Card className="text-center text-muted">{t.admin.noBusinesses}</Card>}
          {tree.map((b) => (
            <BusinessCard key={b.id} b={b} adminId={admin.id} />
          ))}
      </section>
    </>
  );
}

/** Статус подписки словами и цветом для карточки барбершопа. */
function subscriptionView(t: Dictionary, paidUntil: string | null): { statusText: string; tone: "ok" | "warn" | "bad" | "none" } {
  const s = subscriptionStatus(paidUntil, todayInBishkek());
  if (s.kind === "none") return { statusText: t.admin.subNone, tone: "none" };
  if (s.kind === "expired") return { statusText: t.admin.subExpired(formatDay(s.until, t.lang), s.daysOverdue), tone: "bad" };
  return { statusText: t.admin.subUntil(formatDay(s.until, t.lang), s.daysLeft), tone: s.kind === "soon" ? "warn" : "ok" };
}

async function BusinessCard({ b, adminId }: { b: TreeBusiness; adminId: string }) {
  const t = await getT();
  const empty = b.orgs.every((o) => !o.hasReports);
  return (
    <Card className={`flex flex-col gap-3 ${b.blocked ? "border-danger/40" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-lg font-bold">
            {b.name} {b.blocked && <Badge tone="danger">🔒 {t.admin.blocked}</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            {t.admin.owner}: <span className="text-foreground">{b.owner.name}</span> @{b.owner.login}
            {b.owner.blocked && <Badge tone="danger">🔒 {t.admin.blocked}</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <RenameAction current={b.name} run={renameAction.bind(null, "business", b.id)} />
          <ConfirmAction
            label={b.blocked ? t.admin.unblock : t.admin.block}
            tone={b.blocked ? "accent" : "danger"}
            description={b.blocked ? "" : t.admin.confirmBlockBusiness}
            confirmWord={b.blocked ? undefined : b.name}
            run={setBusinessBlockedAction.bind(null, b.id, !b.blocked)}
          />
          {b.owner.id !== adminId && (
            <ConfirmAction
              label={b.owner.blocked ? t.admin.unblockOwner : t.admin.blockOwner}
              tone={b.owner.blocked ? "accent" : "danger"}
              description={b.owner.blocked ? "" : t.admin.confirmBlockUser}
              confirmWord={b.owner.blocked ? undefined : b.owner.login}
              run={setUserBlockedAction.bind(null, b.owner.id, !b.owner.blocked)}
            />
          )}
          <ResetPasswordButton userId={b.owner.id} name={b.owner.name} />
          {empty && (
            <ConfirmAction
              label={t.admin.delete}
              description={t.admin.confirmDelete}
              confirmWord={b.name}
              run={deleteBusinessAction.bind(null, b.id)}
            />
          )}
        </div>
      </div>

      <SubscriptionControls businessId={b.id} {...subscriptionView(t, b.paidUntil)} />

      <div className="flex flex-col gap-2">
        {b.orgs.map((o) => (
          <OrgRow key={o.id} o={o} adminId={adminId} />
        ))}
      </div>
      <AddOrgForm businessId={b.id} />
    </Card>
  );
}

async function OrgRow({ o, adminId }: { o: TreeOrg; adminId: string }) {
  const t = await getT();
  const staff = o.members.filter((m) => m.active).length;
  return (
    <details className={`group rounded-2xl border ${o.blocked ? "border-danger/40" : "border-border"} bg-background/50`}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
        <span className="flex items-center gap-2 font-semibold">
          <span className="text-accent transition group-open:rotate-90">▸</span>
          {o.name}
          {o.blocked && <Badge tone="danger">🔒 {t.admin.blockedOrg}</Badge>}
        </span>
        <span className="flex flex-wrap items-baseline gap-x-4 text-sm text-muted">
          <span>{t.admin.staff(staff)}</span>
          <span className="flex items-baseline gap-2">
            {t.admin.today}:
            {o.today.count > 0 ? <TotalsLines totals={o.today} compact /> : <span>—</span>}
          </span>
        </span>
      </summary>

      <div className="flex flex-col gap-3 border-t border-border px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          <Link href={`/admin/orgs/${o.id}`} className="rounded-xl border border-accent/30 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/5">
            {t.admin.openStats}
          </Link>
          <Link href={`/admin/reports?org=${o.id}`} className="rounded-xl border border-accent/30 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/5">
            {t.admin.openReports}
          </Link>
          <AddMemberButton orgId={o.id} orgName={o.name} />
          <RenameAction current={o.name} run={renameAction.bind(null, "org", o.id)} />
          <ConfirmAction
            label={o.blocked ? t.admin.unblock : t.admin.block}
            tone={o.blocked ? "accent" : "danger"}
            description={o.blocked ? "" : t.admin.confirmBlockOrg}
            confirmWord={o.blocked ? undefined : o.name}
            run={setOrgBlockedAction.bind(null, o.id, !o.blocked)}
          />
          {!o.hasReports && (
            <ConfirmAction label={t.admin.delete} description={t.admin.confirmDelete} confirmWord={o.name} run={deleteOrgAction.bind(null, o.id)} />
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <tbody className="divide-y divide-border">
              {o.members.map((m) => (
                <MemberRow key={m.membershipId} m={m} adminId={adminId} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

async function MemberRow({ m, adminId }: { m: TreeMember; adminId: string }) {
  const t = await getT();
  const self = m.userId === adminId;
  return (
    <tr className={m.active ? "" : "opacity-50"}>
      <td className="py-2 pr-3">
        <div className="font-medium">{m.name}</div>
        <div className="text-xs text-muted">
          @{m.login}
          {m.title && <> · {roleLabel(t, m.role, m.title)}</>}
        </div>
      </td>
      <td className="py-2 pr-3">
        <RoleSelect membershipId={m.membershipId} name={m.name} role={m.role} />
      </td>
      <td className="py-2 pr-3">
        <span className="flex flex-wrap gap-1">
          {m.blocked && <Badge tone="danger">🔒 {t.admin.blocked}</Badge>}
          {!m.active && <Badge>{t.admin.removed}</Badge>}
        </span>
      </td>
      <td className="py-2">
        <div className="flex flex-wrap justify-end gap-1.5">
          {m.role !== "OWNER" && (
            <TitleEditButton name={m.name} title={m.title} run={setMemberTitleAction.bind(null, m.membershipId)} small />
          )}
          {!self && <ResetPasswordButton userId={m.userId} name={m.name} />}
          {!self && (
            <ConfirmAction
              label={m.blocked ? t.admin.unblock : t.admin.block}
              tone={m.blocked ? "accent" : "danger"}
              description={m.blocked ? "" : t.admin.confirmBlockUser}
              confirmWord={m.blocked ? undefined : m.login}
              run={setUserBlockedAction.bind(null, m.userId, !m.blocked)}
            />
          )}
          {m.role !== "OWNER" && (
            <ConfirmAction
              label={m.active ? t.admin.removeFromOrg : t.admin.returnToOrg}
              tone={m.active ? "neutral" : "accent"}
              description={m.active ? t.admin.confirmRemove : ""}
              run={setMembershipActiveAction.bind(null, m.membershipId, !m.active)}
            />
          )}
          {!self && m.role !== "OWNER" && (
            <ConfirmAction
              label={t.admin.delete}
              description={`${t.admin.confirmDelete} ${t.admin.userHasData}`}
              confirmWord={m.login}
              run={deleteUserAction.bind(null, m.userId)}
            />
          )}
        </div>
      </td>
    </tr>
  );
}
