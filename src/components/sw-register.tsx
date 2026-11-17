"use client";

import { useEffect } from "react";

/** Регистрирует public/sw.js. Только в рабочей сборке: в dev кэш мешал бы видеть изменения. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Основные экраны — в кэш заранее, чтобы без сети открывались с любой вкладки (только при входе в приложение)
        if (navigator.onLine && !["/login"].includes(location.pathname) && !location.pathname.startsWith("/admin")) {
          reg.active?.postMessage({ type: "precache", urls: ["/report/new", "/reports", "/stats"] });
        }
      })
      .catch(() => {
        // Нет HTTPS (кроме localhost) или запрещено браузером — приложение работает и так, просто без офлайна
      });
  }, []);
  return null;
}
