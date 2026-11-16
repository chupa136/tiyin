"use client";

import type { Role } from "@prisma/client";
import { useActionState, useState, useTransition } from "react";
import { Dropdown } from "@/components/dropdown";
import { Button, Card, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { t } from "@/i18n";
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

function RoleSelect({ roles }: { roles: Role[] }) {
  return (
    <Field label={t.team.role}>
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
  const [state, action, pending] = useActionState<CreateMemberState, FormData>(createMemberAction, {});
  return (
    <Card>
      <form action={action} className="flex flex-col gap-3">
        <h2 className="font-semibold">{t.team.addTitle}</h2>
        <Field label={t.team.name}>
          <Input name="name" required />
        </Field>
        <Field label={t.team.login} hint={t.team.loginHint}>
          <Input name="login" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
        </Field>
        {roles.length > 1 ? <RoleSelect roles={roles} /> : <input type="hidden" name="role" value={roles[0]} />}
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
        <ErrorText>{state.error}</ErrorText>
        {state.ok && <SuccessText>{t.team.invited}</SuccessText>}
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? t.common.loading : t.team.invite}
        </Button>
      </form>
    </Card>
  );
}

/** Роль сотрудника — выбор для владельца (управляющий ↔ мастер). */
export function RolePicker({ userId, role }: { userId: string; role: Role }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <span className="flex flex-col items-end gap-1">
      <Dropdown
        size="sm"
        value={role}
        disabled={pending}
        ariaLabel={t.team.role}
        onChange={(v) => start(async () => setError((await changeRoleAction(userId, v as Role)).error))}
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

export function MemberActions({ userId, name, canReset }: { userId: string; name: string; canReset: boolean }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<SimpleState>({});

  const run = (confirmText: string, fn: () => Promise<SimpleState>) => {
    if (!window.confirm(confirmText)) return;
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
            onClick={() => run(t.team.confirmReset(name), () => resetPasswordAction(userId))}
          >
            {t.team.resetPassword}
          </Button>
        )}
        <Button
          variant="danger"
          className="flex-1 text-sm"
          disabled={pending}
          onClick={() => run(t.team.confirmDeactivate(name), () => deactivateMemberAction(userId))}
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
