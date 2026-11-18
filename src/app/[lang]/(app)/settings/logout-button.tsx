"use client";

import { askConfirm } from "@/components/app-dialog";
import { useTransition } from "react";
import { Button } from "@/components/ui";
import { useT } from "@/i18n/client";
import { clearPageCache, countPending } from "@/lib/outbox";
import { logoutAction } from "../actions";

/** Выход с полной перезагрузкой: в памяти браузера не остаётся страниц прошлого пользователя. */
export function useLogout() {
  const t = useT();
  const [pending, start] = useTransition();
  const logout = () =>
    start(async () => {
      // Неотправленные отчёты не удаляем: они уйдут, когда этот человек снова войдёт.
      const waiting = await countPending();
      if (waiting > 0 && !(await askConfirm({ text: t.outbox.logoutPending(waiting), ok: t.settings.logout, tone: "danger" }))) return;
      await logoutAction();
      await clearPageCache();
      window.location.replace("/login");
    });
  return { pending, logout };
}

export function LogoutButton() {
  const t = useT();
  const { pending, logout } = useLogout();

  return (
    <Button variant="danger" className="w-full" disabled={pending} onClick={logout}>
      {pending ? t.common.loading : t.settings.logout}
    </Button>
  );
}
