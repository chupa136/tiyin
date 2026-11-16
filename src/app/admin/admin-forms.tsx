"use client";

import type { Role } from "@prisma/client";
import { useActionState, useState, useTransition } from "react";
import { Dropdown } from "@/components/dropdown";
import { LazyDialog } from "@/components/lazy-dialog";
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

export function CreateBusinessForm() {
  const [state, action, pending] = useActionState<CreateBusinessState, FormData>(createBusinessAction, {});
  return (
    <>
      <p className="text-sm text-muted">{t.admin.newBusinessHint}</p>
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
    </>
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
    <>
      <p className="text-sm text-muted">{t.admin.resetHint}</p>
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
    </>
  );
}

/** «Сбросить пароль» в строке человека: подтверждение, потом новый пароль в окне. */
export function ResetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [isOpen, setOpen] = useState(false);
  const [state, setState] = useState<AdminState>({});
  const [pending, start] = useTransition();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setState({});
          setOpen(true);
        }}
        className="rounded-xl border border-border px-2.5 py-1 text-xs font-medium transition hover:bg-surface-2 active:scale-95"
      >
        {t.team.resetPassword}
      </button>
      <LazyDialog open={isOpen} onClose={() => setOpen(false)}>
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
            <button type="button" onClick={() => setOpen(false)} className="rounded-2xl px-4 py-2 text-sm font-medium hover:bg-surface-2">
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
      </LazyDialog>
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
      <Dropdown
        size="sm"
        value={role}
        disabled={pending}
        ariaLabel={t.team.role}
        onChange={(v) =>
          start(async () => {
            const r = await setRoleAction(membershipId, v as Role);
            setError(r.error);
          })
        }
        options={[
          { value: "MANAGER", label: t.roles.MANAGER },
          { value: "MASTER", label: t.roles.MASTER },
        ]}
        className="w-40"
      />
      {error && <span className="text-xs text-danger">{error}</span>}
    </span>
  );
}

/** Кнопки в шапке обзора: формы открываются в окне, а не занимают место на странице. */
export function AdminHeaderActions() {
  const [open, setOpen] = useState<"business" | "reset" | null>(null);
  const btn = "rounded-2xl px-4 py-2 text-sm font-semibold transition active:scale-95";
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => setOpen("business")} className={`${btn} bg-accent text-accent-foreground`}>
        + {t.admin.newBusiness}
      </button>
      <button type="button" onClick={() => setOpen("reset")} className={`${btn} border border-border bg-surface hover:bg-surface-2`}>
        {t.admin.resetTitle}
      </button>
      <LazyDialog open={open !== null} onClose={() => setOpen(null)}>
        <div className="flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{open === "business" ? t.admin.newBusiness : t.admin.resetTitle}</h2>
            <button type="button" onClick={() => setOpen(null)} aria-label={t.common.cancel} className="text-2xl leading-none text-muted">
              ×
            </button>
          </div>
          {open === "business" ? <CreateBusinessForm /> : <ResetPasswordForm />}
        </div>
      </LazyDialog>
    </div>
  );
}
