"use client";

import type { Role } from "@prisma/client";
import { useActionState, useRef, useState, useTransition, type ReactNode } from "react";
import { Button, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { t } from "@/i18n";
import { Credentials } from "../(app)/team/team-forms";
import {
  adminResetPasswordAction,
  createBusinessAction,
  createOrgAction,
  resetPasswordByIdAction,
  setRoleAction,
  type AdminState,
  type CreateBusinessState,
} from "./actions";

const loginInput = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

/** Сворачиваемая карточка-форма. */
function Panel({ title, hint, children, open = false }: { title: string; hint?: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-3xl border border-border bg-surface shadow-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold">
        {title}
        <span className="text-xl text-accent transition group-open:rotate-45">+</span>
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4">
        {hint && <p className="text-sm text-muted">{hint}</p>}
        {children}
      </div>
    </details>
  );
}

export function CreateBusinessForm() {
  const [state, action, pending] = useActionState<CreateBusinessState, FormData>(createBusinessAction, {});
  return (
    <Panel title={t.admin.newBusiness} hint={t.admin.newBusinessHint}>
      <form action={action} className="flex flex-col gap-3">
        <Field label={t.admin.businessName}>
          <Input name="businessName" required />
        </Field>
        <Field label={t.admin.firstOrgName}>
          <Input name="orgName" required />
        </Field>
        <Field label={t.admin.ownerName}>
          <Input name="ownerName" required />
        </Field>
        <Field label={t.admin.ownerLogin} hint={t.team.loginHint}>
          <Input name="ownerLogin" required {...loginInput} />
        </Field>
        <ErrorText>{state.error}</ErrorText>
        {state.created && (
          <>
            <SuccessText>{t.admin.businessCreated}</SuccessText>
            <Credentials login={state.created.login} password={state.created.password} />
          </>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? t.common.loading : t.admin.createBusiness}
        </Button>
      </form>
    </Panel>
  );
}

export function AddOrgForm({ businessId }: { businessId: string }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(createOrgAction.bind(null, businessId), {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input name="name" placeholder={t.admin.orgName} aria-label={t.admin.orgName} required className="min-h-10" />
        <Button type="submit" variant="secondary" disabled={pending} className="min-h-10 shrink-0 text-sm">
          {t.admin.addOrg}
        </Button>
      </div>
      <ErrorText>{state.error}</ErrorText>
      {state.ok && <SuccessText>{t.admin.orgCreated}</SuccessText>}
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<AdminState, FormData>(adminResetPasswordAction, {});
  return (
    <Panel title={t.admin.resetTitle} hint={t.admin.resetHint}>
      <form action={action} className="flex flex-col gap-3">
        <Field label={t.admin.userLogin}>
          <Input name="login" required {...loginInput} />
        </Field>
        <ErrorText>{state.error}</ErrorText>
        {state.password && (
          <>
            <SuccessText>{t.admin.resetDone(state.name ?? "")}</SuccessText>
            <Credentials password={state.password} />
          </>
        )}
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? t.common.loading : t.team.resetPassword}
        </Button>
      </form>
    </Panel>
  );
}

/** «Сбросить пароль» в строке человека: подтверждение, потом новый пароль в окне. */
export function ResetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<AdminState>({});
  const [pending, start] = useTransition();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setState({});
          dialog.current?.showModal();
        }}
        className="rounded-xl border border-border px-2.5 py-1 text-xs font-medium transition hover:bg-surface-2 active:scale-95"
      >
        {t.team.resetPassword}
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(92vw,26rem)] rounded-3xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="flex flex-col gap-3 p-5">
          <h2 className="text-lg font-semibold">{t.team.resetPassword}</h2>
          {state.password ? (
            <>
              <SuccessText>{t.admin.resetDone(state.name ?? name)}</SuccessText>
              <Credentials password={state.password} />
            </>
          ) : (
            <p className="text-sm text-muted">{t.team.confirmReset(name)}</p>
          )}
          <ErrorText>{state.error}</ErrorText>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()} className="rounded-2xl px-4 py-2 text-sm font-medium hover:bg-surface-2">
              {state.password ? t.common.back : t.common.cancel}
            </button>
            {!state.password && (
              <button
                type="button"
                disabled={pending}
                onClick={() => start(async () => setState(await resetPasswordByIdAction(userId)))}
                className="rounded-2xl bg-danger px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                {pending ? t.common.loading : t.team.resetPassword}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

/** Роль в точке (управляющий / мастер); владельца не меняем. */
export function RoleSelect({ membershipId, role }: { membershipId: string; role: Role }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  if (role === "OWNER") return <span className="text-xs font-medium text-accent">{t.roles.OWNER}</span>;
  return (
    <span className="flex flex-col">
      <select
        value={role}
        disabled={pending}
        aria-label={t.team.role}
        onChange={(e) =>
          start(async () => {
            const r = await setRoleAction(membershipId, e.target.value as Role);
            setError(r.error);
          })
        }
        className="rounded-lg border border-border bg-surface px-2 py-1 text-xs"
      >
        <option value="MANAGER">{t.roles.MANAGER}</option>
        <option value="MASTER">{t.roles.MASTER}</option>
      </select>
      {error && <span className="text-xs text-danger">{error}</span>}
    </span>
  );
}
