"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { logoutAction } from "../actions";

/** Выход с полной перезагрузкой: в памяти браузера не остаётся страниц прошлого пользователя. */
export function useLogout() {
  const [pending, start] = useTransition();
  const logout = () =>
    start(async () => {
      await logoutAction();
      window.location.replace("/login");
    });
  return { pending, logout };
}

export function LogoutButton() {
  const { pending, logout } = useLogout();

  return (
    <Button variant="danger" className="w-full" disabled={pending} onClick={logout}>
      {pending ? t.common.loading : t.settings.logout}
    </Button>
  );
}
