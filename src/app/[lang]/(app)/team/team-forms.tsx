"use client";

import { askConfirm, askPrompt } from "@/components/app-dialog";
import type { Role } from "@prisma/client";
import { useActionState, useState, useTransition } from "react";
import { Dropdown } from "@/components/dropdown";
import { LazyDialog } from "@/components/lazy-dialog";
import { RoleChange } from "@/components/role-change";
import { Button, Card, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { PASSWORD_MIN_LENGTH } from "@/config/app";
import { useT } from "@/i18n/client";
import { TITLE_MAX, TITLE_PRESETS } from "@/lib/job-title";
import {
  cancelInviteAction,
  changeRoleAction,
  createMemberAction,
  deactivateMemberAction,
  inviteAction,
  resetPasswordAction,
  type CreateMemberState,
  type SimpleState,
} from "./actions";

/** Логин и пароль — один раз, крупно, с кнопкой копирования. */
export function Credentials({ login, password }: { login?: string; password: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const text = login ? `${login} / ${password}` : password;
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-accent/10 p-3">
      <div className="tabular select-all text-center font-mono text-xl font-bold">{text}</div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>{t.team.passwordOnce}</span>
        <button
          type="button"
          className="font-medium text-accent"
          onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}
        >
          {copied ? t.common.copied : "⧉"}
        </button>
      </div>
    </div>
  );
}

/** «Временный пароль» — вписывает тот, кто добавляет человека. Пусто — приложение придумает само. */
export function TempPasswordField() {
  const t = useT();
  return (
    <Field label={t.team.tempPassword} hint={t.team.tempPasswordHint}>
      {/* Обычный текст, а не точки: старший должен видеть, что вписал, чтобы передать человеку */}
      <Input
        name="tempPassword"
        type="text"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        minLength={PASSWORD_MIN_LENGTH}
        maxLength={100}
      />
    </Field>
  );
}

/**
 * Должность (TZ 12д Е4): своё слово или подсказка-чип. Подсказки переводятся на язык каждого,
 * своё слово — как написано. Пусто — «Мастер»/«Управляющий».
 */
export function JobTitleField({ defaultValue = "" }: { defaultValue?: string }) {
  const t = useT();
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="flex flex-col gap-1.5">
      <Field label={t.team.jobTitle} hint={t.team.jobTitleHint}>
        <Input name="title" maxLength={TITLE_MAX} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
      </Field>
      <div className="flex flex-wrap gap-1.5">
        {TITLE_PRESETS.map((key) => {
          const label = t.jobTitles[key];
          const active = value.trim().toLowerCase() === label.toLowerCase();
          return (
            <button
              key={key}
              type="button"
              onClick={() => setValue(active ? "" : label)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition active:scale-95 ${
                active ? "bg-accent text-accent-foreground" : "bg-surface-2 text-muted"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Кнопка «Должность» → окно с полем и подсказками. Общая для «Команды» и админки:
 * run — серверное действие с уже привязанным человеком.
 */
export function TitleEditButton({
  name,
  title,
  run,
  small = false,
}: {
  name: string;
  title: string | null;
  run: (title: string) => Promise<{ error?: string }>;
  small?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const current = title ? ((t.jobTitles as Record<string, string>)[title] ?? title) : "";
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
        className={`rounded-xl border border-border font-medium text-muted transition active:scale-95 hover:bg-surface-2 ${
          small ? "px-2.5 py-1 text-xs" : "min-h-9 px-3 text-sm"
        }`}
      >
        {t.team.jobTitleEdit}
      </button>
      <LazyDialog open={open} onClose={() => setOpen(false)}>
        <form
          className="flex flex-col gap-3 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const value = String(new FormData(e.currentTarget).get("title") ?? "");
            start(async () => {
              const r = await run(value);
              if (r.error) setError(r.error);
              else setOpen(false);
            });
          }}
        >
          <h2 className="text-lg font-semibold">{t.team.jobTitleDialog(name)}</h2>
          <JobTitleField defaultValue={current} />
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" className="flex-1" disabled={pending}>
              {pending ? t.common.loading : t.team.jobTitleSave}
            </Button>
          </div>
        </form>
      </LazyDialog>
    </>
  );
}

function RoleSelect({ roles }: { roles: Role[] }) {
  const t = useT();
  return (
    <Field label={t.team.canDo}>
      <Dropdown
        name="role"
        ariaLabel={t.team.role}
        defaultValue={roles.includes("MASTER") ? "MASTER" : roles[0]}
        options={roles.map((r) => ({ value: r, label: t.roles[r] }))}
      />
    </Field>
  );
}

export function CreateMemberForm({ roles }: { roles: Role[] }) {
  const t = useT();
  const [state, action, pending] = useActionState<CreateMemberState, FormData>(createMemberAction, {});
  return (
    <Card>
      <form action={action} className="flex flex-col gap-3">
        <h2 className="font-semibold">{t.team.addTitle}</h2>
        {/* После ошибки React сбрасывает форму — возвращаем вписанное (state.values), чтобы не набирать заново */}
        <Field label={t.team.name}>
          <Input name="name" required defaultValue={state.values?.name} key={`n${state.at}`} />
        </Field>
        <Field label={t.team.login} hint={t.team.loginHint}>
          <Input name="login" autoCapitalize="none" autoCorrect="off" spellCheck={false} required defaultValue={state.values?.login} key={`l${state.at}`} />
        </Field>
        {roles.length > 1 ? <RoleSelect roles={roles} /> : <input type="hidden" name="role" value={roles[0]} />}
        <JobTitleField defaultValue={state.values?.title} key={`t${state.at}`} />
        <TempPasswordField />
        <ErrorText>{state.error}</ErrorText>
        {state.created && (
          <>
            <SuccessText>{t.team.created}</SuccessText>
            <Credentials login={state.created.login} password={state.created.password} />
          </>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? t.common.loading : t.team.create}
        </Button>
      </form>
    </Card>
  );
}

export function InviteForm({ roles }: { roles: Role[] }) {
  const t = useT();
  const [state, action, pending] = useActionState<SimpleState, FormData>(inviteAction, {});
  return (
    <Card>
      <form action={action} className="flex flex-col gap-3">
        <h2 className="font-semibold">{t.team.inviteTitle}</h2>
        <p className="text-sm text-muted">{t.team.inviteHint}</p>
        <Field label={t.team.login}>
          <Input name="login" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
        </Field>
        {roles.length > 1 ? <RoleSelect roles={roles} /> : <input type="hidden" name="role" value={roles[0]} />}
        <JobTitleField />
        <ErrorText>{state.error}</ErrorText>
        {state.ok && <SuccessText>{t.team.invited}</SuccessText>}
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? t.common.loading : t.team.invite}
        </Button>
      </form>
    </Card>
  );
}

/** Роль сотрудника — выбор для владельца (управляющий ↔ мастер), с подтверждением. */
export function RolePicker({ userId, name, role }: { userId: string; name: string; role: Role }) {
  return <RoleChange name={name} role={role} run={(r) => changeRoleAction(userId, r)} />;
}

export function MemberActions({ userId, name, canReset }: { userId: string; name: string; canReset: boolean }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [state, setState] = useState<SimpleState>({});

  const run = async (confirmText: string, okLabel: string, fn: () => Promise<SimpleState>) => {
    if (!(await askConfirm({ text: confirmText, ok: okLabel, tone: "danger" }))) return;
    start(async () => setState(await fn()));
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {canReset && (
          <Button
            variant="secondary"
            className="flex-1 text-sm"
            disabled={pending}
            onClick={async () => {
              // Окно с полем: вписать свой временный пароль или оставить пустым (Отмена — ничего не делать)
              const typed = await askPrompt({
                title: t.team.resetPassword,
                text: t.team.resetPrompt(name),
                placeholder: t.team.tempPassword,
                minLength: PASSWORD_MIN_LENGTH,
                maxLength: 100,
                hint: t.password.tooShort(PASSWORD_MIN_LENGTH),
                ok: t.team.resetPassword,
              });
              if (typed === null) return;
              start(async () => setState(await resetPasswordAction(userId, typed)));
            }}
          >
            {t.team.resetPassword}
          </Button>
        )}
        <Button
          variant="danger"
          className="flex-1 text-sm"
          disabled={pending}
          onClick={() => run(t.team.confirmDeactivate(name), t.team.deactivate, () => deactivateMemberAction(userId))}
        >
          {t.team.deactivate}
        </Button>
      </div>
      <ErrorText>{state.error}</ErrorText>
      {state.password && (
        <>
          <span className="text-sm">{t.team.newPassword}</span>
          <Credentials password={state.password} />
        </>
      )}
    </div>
  );
}

export function CancelInviteButton({ id }: { id: string }) {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => void (await cancelInviteAction(id)))}
      className="text-sm font-medium text-danger"
    >
      {t.team.cancelInvite}
    </button>
  );
}
