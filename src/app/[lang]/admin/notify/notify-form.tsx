"use client";

import type { Role } from "@prisma/client";
import { useActionState, useState } from "react";
import { Dropdown } from "@/components/dropdown";
import { Icon } from "@/components/icons";
import { Button, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { useT } from "@/i18n/client";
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
  const t = useT();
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
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-muted">{t.admin.notifyRoles}</span>
          <div className="flex flex-wrap gap-2">
            {ROLES.map((r) => {
              const on = roles.includes(r);
              return (
                <button
                  key={r}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => setRoles((prev) => (on ? prev.filter((x) => x !== r) : [...prev, r]))}
                  className={`flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition active:scale-95 ${
                    on ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface text-muted hover:bg-surface-2"
                  }`}
                >
                  {on && <Icon name="check" className="size-4" strokeWidth={2.6} />}
                  {t.admin.rolesPlural[r]}
                </button>
              );
            })}
          </div>
          {roles.map((r) => (
            <input key={r} type="hidden" name="role" value={r} />
          ))}
        </div>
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
              {/* Строка выделяется целиком: кружок с галочкой + подсветка — вместо системных квадратиков */}
              <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
                {org.people.map((p) => {
                  const on = picked.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(p.id)}
                      className={`flex min-h-12 items-center gap-3 rounded-2xl border px-3 text-left text-sm transition active:scale-[0.99] ${
                        on ? "border-accent/50 bg-accent/10" : "border-transparent hover:bg-surface-2"
                      }`}
                    >
                      <span
                        className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                          on ? "border-accent bg-accent text-accent-foreground" : "border-border"
                        }`}
                      >
                        {on && <Icon name="check" className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium">{p.name}</span> <span className="text-muted">@{p.login}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{t.roles[p.role]}</span>
                    </button>
                  );
                })}
              </div>
              {[...picked].map((id) => (
                <input key={id} type="hidden" name="userId" value={id} />
              ))}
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
