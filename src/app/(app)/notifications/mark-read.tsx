"use client";

import { useEffect } from "react";
import { markUnreadSeen } from "@/lib/notify-store";
import { markAllReadAction } from "./actions";

/** Отмечает уведомления прочитанными после показа (запись — действием, а не во время рендера). */
export function MarkRead() {
  useEffect(() => {
    // Колокольчик гаснет сразу; на сервере — отметка «прочитано»
    markUnreadSeen();
    void markAllReadAction();
  }, []);
  return null;
}
