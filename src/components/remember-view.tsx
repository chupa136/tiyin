"use client";

import { useEffect } from "react";
import type { ViewName } from "@/lib/saved-view";

/**
 * Запоминает выбор на экране (точка, период) в cookie на этом телефоне на год (TZ 12е Ж9).
 * Сервер читает его, когда экран открыли без параметров (из меню). value — из viewValue().
 */
export function RememberView({ name, value }: { name: ViewName; value: string }) {
  useEffect(() => {
    try {
      document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // cookie запрещены — просто не запомним
    }
  }, [name, value]);
  return null;
}
