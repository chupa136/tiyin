import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Badge, Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { ROLE_ORDER, assignableRoles, canChangeRole, canManageMember, canResetPassword, isManagerial } from "@/lib/permissions";
import { businessesOf, orgMembers } from "@/lib/queries";
import { roleLabel } from "@/lib/job-title";
import { setTitleAction } from "./actions";
import { CancelInviteButton, CreateMemberForm, InviteForm, MemberActions, RolePicker, TitleEditButton } from "./team-forms";

export default async function TeamPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.team.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={4} />}>
        <Team />
      </Suspense>
    </>
  );
}

async function Team() {
  const t = await getT();
  const { user, actor, current } = await getContext();
  if (!current || !isManagerial(current.role)) redirect("/");
  const orgId = current.organizationId;

  const [members, invitations] = await Promise.all([
    orgMembers(orgId, true),
    db.invitation.findMany({
      where: { organizationId: orgId, status: "PENDING" },
      select: { id: true, role: true, title: true, invitedUser: { select: { name: true, login: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  // Сверху вниз: владелец → управляющие → мастера (внутри — по имени, orgMembers уже сортирует)
  const active = members.filter((m) => m.active).sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
  const businesses = await businessesOf(active.map((m) => m.user.id));
  const inactive = members.filter((m) => !m.active).sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
  const roles = assignableRoles(actor, orgId);

  return (
    <>
      <ul className="flex flex-col gap-2">
        {active.map((m) => {
          const me = m.user.id === user.id;
          const theirBusinesses = businesses.get(m.user.id) ?? [];
          const shared = theirBusinesses.some((b) => b !== current.businessId);
          return (
            <li key={m.user.id}>
              <Card className="flex flex-col gap-2 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">
                    {m.user.name} {me && <span className="text-sm font-normal text-muted">({t.team.you})</span>}
                  </span>
                  {!me && canChangeRole(actor, orgId, m.role, m.role === "MASTER" ? "MANAGER" : "MASTER") ? (
                    <RolePicker userId={m.user.id} name={m.user.name} role={m.role} />
                  ) : (
                    <Badge tone={m.role === "OWNER" ? "accent" : "muted"}>{roleLabel(t, m.role, m.title)}</Badge>
                  )}
                </div>
                <span className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                  <span>
                    @{m.user.login}
                    {m.title && <> · {roleLabel(t, m.role, m.title)}</>}
                    {shared && <> · {t.team.sharedEmployee}</>}
                  </span>
                  {!me && canManageMember(actor, orgId, m.role) && (
                    <TitleEditButton name={m.user.name} title={m.title} run={setTitleAction.bind(null, m.user.id)} />
                  )}
                </span>
                {!me && canManageMember(actor, orgId, m.role) && (
                  <MemberActions
                    userId={m.user.id}
                    name={m.user.name}
                    canReset={canResetPassword(actor, orgId, m.role, current.businessId, theirBusinesses)}
                  />
                )}
              </Card>
            </li>
          );
        })}
      </ul>

      {invitations.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">{t.team.pendingInvites}</h2>
          {invitations.map((inv) => (
            <Card key={inv.id} className="flex items-center justify-between gap-2 py-3">
              <span>
                {inv.invitedUser.name} <span className="text-sm text-muted">@{inv.invitedUser.login} · {roleLabel(t, inv.role, inv.title)}</span>
              </span>
              <CancelInviteButton id={inv.id} />
            </Card>
          ))}
        </section>
      )}

      {roles.length > 0 && (
        <>
          <CreateMemberForm roles={roles} />
          <InviteForm roles={roles} />
        </>
      )}

      {inactive.length > 0 && (
        <section className="flex flex-col gap-1 text-sm text-muted">
          <h2 className="font-semibold">{t.team.inactive}</h2>
          {inactive.map((m) => (
            <span key={m.user.id}>
              {m.user.name} @{m.user.login} · {roleLabel(t, m.role, m.title)}
            </span>
          ))}
        </section>
      )}
    </>
  );
}
