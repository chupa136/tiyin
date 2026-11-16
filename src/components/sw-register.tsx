"use client";

import { useEffect } from "react";

/** Регистрирует public/sw.js. Только в рабочей сборке: в dev кэш мешал бы видеть изменения. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Нет HTTPS (кроме localhost) или запрещено браузером — приложение работает и так, просто без офлайна
    });
  }, []);
  return null;
}
