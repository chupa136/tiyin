import { Suspense } from "react";
import { ConfirmAction, RenameAction } from "@/components/confirm-action";
import { Badge, Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { adminUsers, requireAdmin } from "@/lib/admin";
import { deleteUserAction, renameAction, setUserBlockedAction } from "../actions";
import { ResetPasswordButton } from "../admin-forms";
import { Pager, pageFromParam } from "../pager";

export default async function AdminUsersPage({ searchParams }: PageProps<"/[lang]/admin/users">) {
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{t.admin.nav.users}</h1>
      <Suspense fallback={<Skeleton lines={8} />}>
        <Users searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Users({ searchParams }: { searchParams: PageProps<"/[lang]/admin/users">["searchParams"] }) {
  const t = await getT();
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 50) : "";
  const page = pageFromParam(sp.page);
  const { users, total, pages } = await adminUsers(q, page);

  return (
    <>
      <form method="get" className="flex max-w-xl gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder={t.admin.usersSearch}
          className="min-h-10 flex-1 rounded-xl border border-border bg-surface px-3 text-sm"
        />
        <button type="submit" className="min-h-10 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground">
          {t.admin.filters.apply}
        </button>
      </form>
      <p className="text-sm text-muted">{t.admin.found(total)}</p>

      {users.length === 0 ? (
        <Card className="text-center text-muted">—</Card>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[60rem] text-sm">
            <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">{t.admin.usersTable.user}</th>
                <th className="px-3 py-2">{t.admin.usersTable.where}</th>
                <th className="px-3 py-2">{t.admin.usersTable.status}</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((u) => {
                const self = u.id === admin.id;
                const blocked = u.blockedAt !== null;
                return (
                  <tr key={u.id} className={blocked ? "bg-danger/5" : ""}>
                    <td className="px-3 py-2">
                      <div className="font-medium">{u.name}</div>
                      <div className="text-xs text-muted">@{u.login}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {u.ownedBusinesses.map((b) => (
                          <Badge key={b.name} tone="accent">
                            {t.admin.owns} «{b.name}»
                          </Badge>
                        ))}
                        {u.memberships.map((m, i) => (
                          <Badge key={i} tone={m.active && !m.organization.archivedAt ? "muted" : "danger"}>
                            {m.organization.name} — {t.roles[m.role]}
                            {!m.active && ` (${t.admin.removed})`}
                          </Badge>
                        ))}
                        {u.memberships.length === 0 && u.ownedBusinesses.length === 0 && <span className="text-muted">—</span>}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {u.isAdmin && <Badge tone="accent">{t.admin.platformAdmin}</Badge>}
                        {blocked && <Badge tone="danger">🔒 {t.admin.blocked}</Badge>}
                        {u.mustChangePassword && <Badge tone="warning">{t.admin.tempPassword}</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <RenameAction current={u.name} run={renameAction.bind(null, "user", u.id)} />
                        {!self && <ResetPasswordButton userId={u.id} name={u.name} />}
                        {!self && !u.isAdmin && (
                          <ConfirmAction
                            label={blocked ? t.admin.unblock : t.admin.block}
                            tone={blocked ? "accent" : "danger"}
                            description={blocked ? "" : t.admin.confirmBlockUser}
                            confirmWord={blocked ? undefined : u.login}
                            run={setUserBlockedAction.bind(null, u.id, !blocked)}
                          />
                        )}
                        {!self && !u.isAdmin && !u.hasReports && u.ownedBusinesses.length === 0 && (
                          <ConfirmAction
                            label={t.admin.delete}
                            description={t.admin.confirmDelete}
                            confirmWord={u.login}
                            run={deleteUserAction.bind(null, u.id)}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} pages={pages} href={(n) => `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(n) })}`} />
    </>
  );
}
