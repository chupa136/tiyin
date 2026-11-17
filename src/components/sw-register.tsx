"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Экраны, которых нет у роли, отвечают перенаправлением — такие не сохраняются (см. public/sw.js)
const PRECACHE = ["/report/new", "/reports", "/stats", "/team", "/settings", "/settings/services", "/notifications"];

let precached = false; // один раз за открытие приложения

/**
 * Регистрирует public/sw.js и просит заранее сохранить основные экраны, чтобы без сети они открывались
 * с любой вкладки. Только в рабочей сборке: в dev кэш мешал бы видеть изменения.
 * Смотрим на адрес, а не только на первую загрузку: после входа приложение открывается без перезагрузки.
 */
export function ServiceWorkerRegister() {
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Нет HTTPS (кроме localhost) или запрещено браузером — приложение работает и так, просто без офлайна
    });
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    if (precached || !navigator.onLine || pathname === "/login" || pathname.startsWith("/admin")) return;
    precached = true;
    void navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: "precache", urls: PRECACHE }));
  }, [pathname]);

  return null;
}
