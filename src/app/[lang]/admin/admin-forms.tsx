"use client";

import { askConfirm } from "@/components/app-dialog";
import type { Role } from "@prisma/client";
import { useActionState, useState, useTransition } from "react";
import { RoleChange } from "@/components/role-change";
import { LazyDialog } from "@/components/lazy-dialog";
import { Button, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { useT } from "@/i18n/client";
import { Credentials, JobTitleField, TempPasswordField } from "../(app)/team/team-forms";
import {
  adminAddMemberAction,
  adminResetPasswordAction,
  createBusinessAction,
  createOrgAction,
  resetPasswordByIdAction,
  setRoleAction,
  setSubscriptionAction,
  type AddMemberState,
  type AdminState,
  type CreateBusinessState,
} from "./actions";

const loginInput = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

export function CreateBusinessForm() {
  const t = useT();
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
        <TempPasswordField />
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
  const t = useT();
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
  const t = useT();
  const [state, action, pending] = useActionState<AdminState, FormData>(adminResetPasswordAction, {});
  return (
    <>
      <p className="text-sm text-muted">{t.admin.resetHint}</p>
      <form action={action} className="flex flex-col gap-3">
        <Field label={t.admin.userLogin}>
          <Input name="login" required {...loginInput} />
        </Field>
        <TempPasswordField />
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
  const t = useT();
  const [isOpen, setOpen] = useState(false);
  const [temp, setTemp] = useState("");
  const [state, setState] = useState<AdminState>({});
  const [pending, start] = useTransition();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setState({});
          setTemp("");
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
            <>
              <p className="text-sm text-muted">{t.team.confirmReset(name)}</p>
              <Field label={t.team.tempPassword} hint={t.team.tempPasswordHint}>
                <Input value={temp} onChange={(e) => setTemp(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100} />
              </Field>
            </>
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
                onClick={() => start(async () => setState(await resetPasswordByIdAction(userId, temp)))}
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

/** Роль в точке (управляющий / мастер) с подтверждением; владельца не меняем. */
export function RoleSelect({ membershipId, name, role }: { membershipId: string; name: string; role: Role }) {
  const t = useT();
  if (role === "OWNER") return <span className="text-xs font-medium text-accent">{t.roles.OWNER}</span>;
  return <RoleChange name={name} role={role} run={(r) => setRoleAction(membershipId, r)} />;
}

/** Кнопки в шапке обзора: формы открываются в окне, а не занимают место на странице. */
export function AdminHeaderActions() {
  const t = useT();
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

const chipBtn = "rounded-xl border px-2.5 py-1 text-xs font-medium transition active:scale-95 disabled:opacity-50";

/** Подписка барбершопа: статус + «+1 месяц», «+1 год», своя дата, «не вести». */
export function SubscriptionControls({
  businessId,
  statusText,
  tone,
}: {
  businessId: string;
  statusText: string;
  tone: "ok" | "warn" | "bad" | "none";
}) {
  const t = useT();
  const [pending, start] = useTransition();
  const [dateOpen, setDateOpen] = useState(false);
  const [date, setDate] = useState("");
  const [error, setError] = useState<string>();
  const run = (mode: "month" | "year" | "date" | "clear", d?: string) =>
    start(async () => {
      const r = await setSubscriptionAction(businessId, mode, d);
      setError(r.error);
      if (!r.error) setDateOpen(false);
    });
  const color = { ok: "text-accent", warn: "text-warning", bad: "font-semibold text-danger", none: "text-muted" }[tone];

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-surface-2 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{t.admin.subscription}:</span>
        <span className={color}>{statusText}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={pending} onClick={() => run("month")} className={`${chipBtn} border-accent/30 text-accent hover:bg-accent/5`}>
          {t.admin.subMonth}
        </button>
        <button type="button" disabled={pending} onClick={() => run("year")} className={`${chipBtn} border-accent/30 text-accent hover:bg-accent/5`}>
          {t.admin.subYear}
        </button>
        <button type="button" disabled={pending} onClick={() => setDateOpen((v) => !v)} className={`${chipBtn} border-border hover:bg-surface`}>
          {t.admin.subDate}
        </button>
        {tone !== "none" && (
          <button
            type="button"
            disabled={pending}
            onClick={async () => (await askConfirm({ text: t.admin.subConfirmClear, ok: t.admin.subClear, tone: "danger" })) && run("clear")}
            className={`${chipBtn} border-border text-muted hover:bg-surface`}
          >
            {t.admin.subClear}
          </button>
        )}
      </div>
      {dateOpen && (
        <div className="flex gap-2">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label={t.admin.subDate} className="min-h-10" />
          <Button type="button" variant="secondary" disabled={pending || !date} onClick={() => run("date", date)} className="min-h-10 shrink-0 text-sm">
            {t.admin.subSave}
          </Button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/** «Добавить сотрудника» в точку — окно с формой: имя, логин, роль. */
export function AddMemberButton({ orgId, orgName }: { orgId: string; orgName: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${chipBtn} border-accent/30 text-accent hover:bg-accent/5`}>
        + {t.admin.addMember}
      </button>
      <LazyDialog open={open} onClose={() => setOpen(false)}>
        <AddMemberForm orgId={orgId} orgName={orgName} onClose={() => setOpen(false)} />
      </LazyDialog>
    </>
  );
}

function AddMemberForm({ orgId, orgName, onClose }: { orgId: string; orgName: string; onClose: () => void }) {
  const t = useT();
  const [state, action, pending] = useActionState<AddMemberState, FormData>(adminAddMemberAction.bind(null, orgId), {});
  const [role, setRole] = useState<"MASTER" | "MANAGER">("MASTER");
  const [mode, setMode] = useState<"new" | "invite">("new");
  const done = !!state.created || !!state.invited;
  return (
    <div className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {t.admin.addMember} · {orgName}
        </h2>
        <button type="button" onClick={onClose} aria-label={t.common.cancel} className="text-2xl leading-none text-muted">
          ×
        </button>
      </div>
      {state.created ? (
        <>
          <SuccessText>{t.admin.memberCreated}</SuccessText>
          <Credentials login={state.created.login} password={state.created.password} />
        </>
      ) : state.invited ? (
        <SuccessText>{state.invitedName ? t.admin.inviteSent(state.invitedName) : t.admin.memberInvited}</SuccessText>
      ) : (
        <form action={action} className="flex flex-col gap-3">
          {/* Явный выбор: завести нового человека или пригласить того, у кого уже есть аккаунт (TZ 12д Е2) */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label={t.admin.addMember}>
            {(["new", "invite"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => setMode(m)}
                className={`min-h-10 rounded-xl px-2 text-sm font-semibold transition ${mode === m ? "bg-surface text-accent shadow-card" : "text-muted"}`}
              >
                {m === "new" ? t.admin.addModeNew : t.admin.addModeInvite}
              </button>
            ))}
          </div>
          <input type="hidden" name="mode" value={mode} />
          <p className="text-sm text-muted">{mode === "new" ? t.admin.addMemberHint : t.team.inviteHint}</p>
          {mode === "new" && (
            <Field label={t.team.name}>
              <Input name="name" />
            </Field>
          )}
          <Field label={t.team.login} hint={mode === "new" ? t.team.loginHint : undefined}>
            <Input name="login" required {...loginInput} />
          </Field>
          {mode === "new" && <TempPasswordField />}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label={t.team.role}>
            {(["MASTER", "MANAGER"] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={role === r}
                onClick={() => setRole(r)}
                className={`min-h-10 rounded-xl text-sm font-semibold transition ${role === r ? "bg-surface text-accent shadow-card" : "text-muted"}`}
              >
                {t.roles[r]}
              </button>
            ))}
          </div>
          <input type="hidden" name="role" value={role} />
          <JobTitleField />
          <ErrorText>{state.error}</ErrorText>
          <Button type="submit" disabled={pending}>
            {pending ? t.common.loading : mode === "new" ? t.team.create : t.team.invite}
          </Button>
        </form>
      )}
      {done && (
        <Button type="button" variant="secondary" onClick={onClose}>
          {t.common.back}
        </Button>
      )}
    </div>
  );
}
