"use client";

import { useActionState, useEffect } from "react";
import { PasswordField } from "@/components/password-input";
import { Button, ErrorText } from "@/components/ui";
import { PASSWORD_MIN_LENGTH } from "@/config/app";
import { useT } from "@/i18n/client";
import { changePasswordAction, type PasswordState } from "./actions";

export function PasswordForm({ mustChange = false }: { mustChange?: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePasswordAction, {});

  // Пароль сменён → полная перезагрузка на «/», а главная разводит по ролям:
  // админ → /admin, владелец/управляющий → «Итоги», мастер → «Новый отчёт».
  useEffect(() => {
    if (state.ok) window.location.replace("/");
  }, [state.ok]);

  return (
    <form action={action} className="flex flex-col gap-4">
      {/* После входа по временному паролю его второй раз не спрашиваем — только новый и повтор */}
      {!mustChange && (
        <PasswordField label={t.password.current} name="current" autoComplete="current-password" required />
      )}
      <PasswordField
        label={t.password.new}
        hint={t.password.tooShort(PASSWORD_MIN_LENGTH)}
        name="next"
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        required
      />
      <PasswordField label={t.password.repeat} name="repeat" autoComplete="new-password" required />
      <ErrorText>{state.error}</ErrorText>
      <Button type="submit" disabled={pending || state.ok}>
        {pending || state.ok ? t.common.loading : t.common.save}
      </Button>
    </form>
  );
}
