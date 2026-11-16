"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { logoutAction } from "../actions";

/** Выход с полной перезагрузкой: в памяти браузера не остаётся страниц прошлого пользователя. */
export function LogoutButton() {
  const [pending, start] = useTransition();

  return (
    <Button
      variant="danger"
      className="w-full"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await logoutAction();
          window.location.replace("/login");
        })
      }
    >
      {pending ? t.common.loading : t.settings.logout}
    </Button>
  );
}
