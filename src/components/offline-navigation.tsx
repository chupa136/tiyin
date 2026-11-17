"use client";

import { useEffect } from "react";

/**
 * Без сети обычный переход внутри приложения (ссылка, кнопка/жест «назад») ждёт данные с сервера и зависает.
 * Поэтому без сети открываем страницу целиком — её отдаёт Service Worker из сохранённых
 * (а несохранённую заменяет формой нового отчёта или заглушкой «Нет интернета»).
 */
export function OfflineNavigation() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (navigator.onLine || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
      e.preventDefault();
      e.stopPropagation(); // ссылка Next не должна начать свой (зависающий) переход
      window.location.assign(url.href);
    };
    // Адрес уже сменился на предыдущий — просто загружаем его целиком
    const onPopState = () => {
      if (!navigator.onLine) window.location.reload();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);
  return null;
}
