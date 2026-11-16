"use client";

import { useActionState, type ReactNode } from "react";
import { Button, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { t } from "@/i18n";
import { Credentials } from "../team/team-forms";
import {
  adminResetPasswordAction,
  createBusinessAction,
  createOrgAction,
  type AdminState,
  type CreateBusinessState,
} from "./actions";

const loginInput = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

/** Сворачиваемая карточка-форма: страница админки не превращается в простыню полей. */
function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <details className="group rounded-3xl border border-border bg-surface shadow-card">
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
        <Input name="name" placeholder={t.admin.orgName} aria-label={t.admin.orgName} required />
        <Button type="submit" variant="secondary" disabled={pending} className="shrink-0">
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
