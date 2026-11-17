"use client";

import type { Role } from "@prisma/client";
import { useActionState, useState } from "react";
import { Dropdown } from "@/components/dropdown";
import { Button, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { t } from "@/i18n";
import { sendNotificationAction, type NotifyState } from "../actions";

export type NotifyOrg = {
  id: string;
  label: string;
  people: { id: string; name: string; login: string; role: Role }[];
};

const ROLES: Role[] = ["OWNER", "MANAGER", "MASTER"];

/**
 * Кому: «Всем» (отметить роли) или «Точке / людям» (выбрать точку → отметить людей, по умолчанию все).
 * Просто и без мороки: два шага максимум.
 */
export function NotifyForm({ orgs }: { orgs: NotifyOrg[] }) {
  const [state, action, pending] = useActionState<NotifyState, FormData>(sendNotificationAction, {});
  const [mode, setMode] = useState<"all" | "org">("all");
  const [roles, setRoles] = useState<Role[]>(ROLES);
  const [orgId, setOrgId] = useState(orgs[0]?.id ?? "");
  const org = orgs.find((o) => o.id === orgId);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(org?.people.map((p) => p.id)));
  // Сменили точку — по умолчанию отмечены все её люди
  const chooseOrg = (id: string) => {
    setOrgId(id);
    setPicked(new Set(orgs.find((o) => o.id === id)?.people.map((p) => p.id)));
  };
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const seg = (active: boolean) =>
    `min-h-10 rounded-xl text-sm font-semibold transition ${active ? "bg-surface text-accent shadow-card" : "text-muted"}`;

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label={t.admin.notifyHeading}>
        <Input name="title" maxLength={100} required />
      </Field>
      <Field label={t.admin.notifyBody}>
        <textarea
          name="body"
          maxLength={1000}
          required
          rows={4}
          className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-base outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
      </Field>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-muted">{t.admin.notifyTo}</span>
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label={t.admin.notifyTo}>
          <button type="button" role="radio" aria-checked={mode === "all"} onClick={() => setMode("all")} className={seg(mode === "all")}>
            {t.admin.notifyAll}
          </button>
          <button type="button" role="radio" aria-checked={mode === "org"} onClick={() => setMode("org")} className={seg(mode === "org")}>
            {t.admin.notifyOrg}
          </button>
        </div>
        <input type="hidden" name="mode" value={mode} />
      </div>

      {mode === "all" ? (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 text-sm font-medium text-muted">{t.admin.notifyRoles}</legend>
          {ROLES.map((r) => (
            <label key={r} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 text-sm">
              <input
                type="checkbox"
                name="role"
                value={r}
                checked={roles.includes(r)}
                onChange={(e) => setRoles((prev) => (e.target.checked ? [...prev, r] : prev.filter((x) => x !== r)))}
                className="size-4 accent-[var(--accent)]"
              />
              {t.admin.rolesPlural[r]}
            </label>
          ))}
        </fieldset>
      ) : (
        <div className="flex flex-col gap-3">
          <Field label={t.admin.notifyPickOrg}>
            <Dropdown ariaLabel={t.admin.notifyPickOrg} value={orgId} onChange={chooseOrg} options={orgs.map((o) => ({ value: o.id, label: o.label }))} />
          </Field>
          <input type="hidden" name="orgId" value={orgId} />
          {org && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted">
                  {t.admin.notifyPeople} ({picked.size}/{org.people.length})
                </span>
                <button
                  type="button"
                  className="text-sm font-medium text-accent"
                  onClick={() => setPicked(picked.size === org.people.length ? new Set() : new Set(org.people.map((p) => p.id)))}
                >
                  {picked.size === org.people.length ? t.admin.notifySelectNone : t.admin.notifySelectAll}
                </button>
              </div>
              <div className="flex max-h-72 flex-col divide-y divide-border overflow-y-auto rounded-2xl border border-border">
                {org.people.map((p) => (
                  <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm">
                    <input
                      type="checkbox"
                      name="userId"
                      value={p.id}
                      checked={picked.has(p.id)}
                      onChange={() => toggle(p.id)}
                      className="size-4 accent-[var(--accent)]"
                    />
                    <span className="flex-1">
                      {p.name} <span className="text-muted">@{p.login}</span>
                    </span>
                    <span className="text-xs text-muted">{t.roles[p.role]}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ErrorText>{state.error}</ErrorText>
      {state.sent !== undefined && <SuccessText>{t.admin.notifySent(state.sent)}</SuccessText>}
      <Button type="submit" disabled={pending}>
        {pending ? t.common.loading : t.admin.notifySend}
      </Button>
    </form>
  );
}
