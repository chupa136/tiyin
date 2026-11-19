"use client";

import { useActionState, useEffect } from "react";
import { PasswordField } from "@/components/password-input";
import { Button, ErrorText, Field, Input } from "@/components/ui";
import { useT } from "@/i18n/client";
import { clearPageCache } from "@/lib/outbox";
import { loginAction, type LoginState } from "./actions";

export function LoginForm() {
  const t = useT();
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const busy = pending || state.ok === true;

  // Сохранённые для офлайна страницы прошлого пользователя — стираем сразу на экране входа,
  // до входа: после входа сервер сам переводит дальше, и стирание могло бы не успеть.
  useEffect(() => {
    void clearPageCache();
  }, []);

  // Полная перезагрузка, а не переход внутри приложения: иначе браузер может
  // показать страницы, запомненные у прошлого пользователя (например, /admin).
  useEffect(() => {
    if (state.ok) window.location.replace("/");
  }, [state.ok]);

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
      <PasswordField label={t.login.password} name="password" autoComplete="current-password" required />
      <ErrorText>{state.error}</ErrorText>
      <Button type="submit" disabled={busy}>
        {busy ? t.common.loading : t.login.submit}
      </Button>
    </form>
  );
}
