"use client";

import { useActionState } from "react";
import { Button, ErrorText, Field, Input } from "@/components/ui";
import { t } from "@/i18n";
import { loginAction, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label={t.login.login}>
        <Input
          name="login"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          defaultValue={state.login}
          required
        />
      </Field>
      <Field label={t.login.password}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <ErrorText>{state.error}</ErrorText>
      <Button type="submit" disabled={pending}>
        {pending ? t.common.loading : t.login.submit}
      </Button>
    </form>
  );
}
